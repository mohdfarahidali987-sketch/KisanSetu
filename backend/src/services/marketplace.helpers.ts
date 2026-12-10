import crypto from "node:crypto";
import {
  BuyerType,
  ListingStatus,
  MarketplaceEntityType,
  OrderDeliveryStatus,
  OrderPaymentStatus,
  OfferStatus,
  Prisma,
  UserRole,
} from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";
import {
  computeOfferFinancials,
  decimalToNumber,
  estimateBuyerDistanceAndTransport,
} from "../utils/decimal.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface BuyerProfileContext {
  userId: string;
  buyerType: BuyerType;
  millId: string | null;
  kolhuId: string | null;
  name: string;
  village: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  transportRateKm: number | null;
}

export const LISTING_INCLUDE = {
  farmer: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  farm: true,
  crop: true,
} satisfies Prisma.MarketplaceListingInclude;

export const OFFER_INCLUDE = {
  buyerUser: {
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
    },
  },
  mill: {
    select: {
      id: true,
      name: true,
      village: true,
      district: true,
      state: true,
      latitude: true,
      longitude: true,
    },
  },
  kolhu: {
    select: {
      id: true,
      name: true,
      village: true,
      district: true,
      state: true,
      latitude: true,
      longitude: true,
    },
  },
  listing: {
    include: LISTING_INCLUDE,
  },
  order: {
    select: {
      id: true,
      orderNumber: true,
      deliveryStatus: true,
      paymentStatus: true,
    },
  },
} satisfies Prisma.PurchaseOfferInclude;

export const ORDER_INCLUDE = {
  listing: {
    include: {
      farm: true,
    },
  },
  offer: {
    select: {
      id: true,
      notes: true,
      expiresAt: true,
    },
  },
  farmer: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  buyerUser: {
    select: {
      id: true,
      name: true,
      phone: true,
    },
  },
  mill: {
    select: {
      id: true,
      name: true,
      village: true,
      district: true,
      state: true,
    },
  },
  kolhu: {
    select: {
      id: true,
      name: true,
      village: true,
      district: true,
      state: true,
    },
  },
  reviews: {
    select: {
      id: true,
      authorUserId: true,
      subjectUserId: true,
      rating: true,
      comment: true,
      createdAt: true,
      author: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.MarketplaceOrderInclude;

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderDeliveryStatus,
  OrderDeliveryStatus[]
> = {
  PENDING_CONFIRMATION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["TRANSPORT_ASSIGNED", "IN_TRANSIT", "CANCELLED", "DISPUTED"],
  TRANSPORT_ASSIGNED: ["IN_TRANSIT", "CANCELLED", "DISPUTED"],
  IN_TRANSIT: ["DELIVERED", "DISPUTED"],
  DELIVERED: ["WEIGHED", "DISPUTED"],
  WEIGHED: ["COMPLETED", "DISPUTED"],
  DISPUTED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const ORDER_PAYMENT_TRANSITIONS: Record<
  OrderPaymentStatus,
  OrderPaymentStatus[]
> = {
  PENDING: ["PARTIAL", "PAID", "FAILED"],
  PARTIAL: ["PAID", "FAILED"],
  FAILED: ["PENDING", "PARTIAL", "PAID"],
  PAID: [],
};

export const buildOrderNumber = (): string => {
  const yyyymmdd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KSO-${yyyymmdd}-${suffix}`;
};

export const recordAudit = async (
  db: DbClient,
  input: {
    entityType: MarketplaceEntityType;
    entityId: string;
    actorUserId: string;
    action: string;
    previousState?: Prisma.InputJsonValue;
    newState?: Prisma.InputJsonValue;
    metadata?: Prisma.InputJsonValue;
  }
) => {
  return db.marketplaceAuditLog.create({
    data: {
      entityType: input.entityType,
      entityId: input.entityId,
      actorUserId: input.actorUserId,
      action: input.action,
      previousState: input.previousState,
      newState: input.newState,
      metadata: input.metadata,
    },
  });
};

export const resolveBuyerProfile = async (
  userId: string,
  role: UserRole
): Promise<BuyerProfileContext> => {
  if (role === UserRole.MILL) {
    const mill = await prisma.mill.findUnique({
      where: { userId },
      include: {
        rates: {
          where: { crop: "SUGARCANE" },
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!mill) {
      throw new AppError(
        "Please complete your Mill profile before participating in the marketplace",
        400
      );
    }

    return {
      userId,
      buyerType: BuyerType.MILL,
      millId: mill.id,
      kolhuId: null,
      name: mill.name,
      village: mill.village,
      district: mill.district,
      state: mill.state,
      latitude: mill.latitude,
      longitude: mill.longitude,
      transportRateKm: mill.rates[0]?.transportRateKm ?? null,
    };
  }

  if (role === UserRole.KOLHU) {
    const kolhu = await prisma.kolhu.findUnique({
      where: { userId },
      include: {
        rates: {
          where: { crop: "SUGARCANE" },
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!kolhu) {
      throw new AppError(
        "Please complete your Kolhu profile before participating in the marketplace",
        400
      );
    }

    return {
      userId,
      buyerType: BuyerType.KOLHU,
      millId: null,
      kolhuId: kolhu.id,
      name: kolhu.name,
      village: kolhu.village,
      district: kolhu.district,
      state: kolhu.state,
      latitude: kolhu.latitude,
      longitude: kolhu.longitude,
      transportRateKm: kolhu.rates[0]?.transportRateKm ?? null,
    };
  }

  throw new AppError(
    "Only Mill and Kolhu accounts can perform buyer marketplace actions",
    403
  );
};

export const getOptionalBuyerProfile = async (
  userId: string,
  role: UserRole
): Promise<BuyerProfileContext | null> => {
  if (role !== UserRole.MILL && role !== UserRole.KOLHU) {
    return null;
  }

  try {
    return await resolveBuyerProfile(userId, role);
  } catch {
    return null;
  }
};

type ListingWithRelations = Prisma.MarketplaceListingGetPayload<{
  include: typeof LISTING_INCLUDE;
}> & {
  _count?: { offers: number; orders: number };
};

export const serializeListing = (
  listing: ListingWithRelations,
  buyerContext: BuyerProfileContext | null = null
) => {
  const estimate = buyerContext
    ? estimateBuyerDistanceAndTransport({
        farmLat: listing.farm.latitude,
        farmLon: listing.farm.longitude,
        buyerLat: buyerContext.latitude,
        buyerLon: buyerContext.longitude,
        transportRateKm: buyerContext.transportRateKm,
      })
    : { distanceKm: null, estimatedTransportCost: null };

  return {
    id: listing.id,
    farmerId: listing.farmerId,
    farmId: listing.farmId,
    cropId: listing.cropId,
    cropType: listing.cropType,
    quantity: decimalToNumber(listing.quantity),
    remainingQuantity: decimalToNumber(listing.remainingQuantity),
    expectedPricePerQuintal: decimalToNumber(listing.expectedPricePerQuintal),
    harvestReadyDate: listing.harvestReadyDate,
    description: listing.description,
    status: listing.status,
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
    farmer: {
      id: listing.farmer.id,
      name: listing.farmer.user.name,
      phone: listing.farmer.user.phone,
    },
    farm: {
      id: listing.farm.id,
      name: listing.farm.name,
      village: listing.farm.village,
      district: listing.farm.district,
      state: listing.farm.state,
      latitude: listing.farm.latitude,
      longitude: listing.farm.longitude,
    },
    crop: listing.crop
      ? {
          id: listing.crop.id,
          type: listing.crop.type,
          quantity: listing.crop.quantity,
          unit: listing.crop.unit,
        }
      : null,
    distanceKm: estimate.distanceKm,
    estimatedTransportCost: estimate.estimatedTransportCost,
    offerCount: listing._count?.offers ?? undefined,
    orderCount: listing._count?.orders ?? undefined,
  };
};

type OfferWithRelations = Prisma.PurchaseOfferGetPayload<{
  include: typeof OFFER_INCLUDE;
}>;

export const serializeOffer = (offer: OfferWithRelations) => {
  const buyerProfile =
    offer.buyerType === BuyerType.MILL ? offer.mill : offer.kolhu;

  const financials = computeOfferFinancials({
    offeredPricePerQuintal: offer.offeredPricePerQuintal,
    requestedQuantity: offer.requestedQuantity,
    transportCost: offer.transportCost,
    farmerTransportCost: offer.farmerTransportCost,
    transportResponsibility: offer.transportResponsibility,
  });

  const distance = estimateBuyerDistanceAndTransport({
    farmLat: offer.listing.farm.latitude,
    farmLon: offer.listing.farm.longitude,
    buyerLat: buyerProfile?.latitude ?? null,
    buyerLon: buyerProfile?.longitude ?? null,
  });

  const isExpired =
    offer.status === OfferStatus.EXPIRED ||
    (offer.status === OfferStatus.PENDING &&
      offer.expiresAt !== null &&
      offer.expiresAt <= new Date());

  return {
    id: offer.id,
    listingId: offer.listingId,
    buyerUserId: offer.buyerUserId,
    buyerType: offer.buyerType,
    buyerName: buyerProfile?.name ?? offer.buyerUser.name,
    buyerLocation: buyerProfile
      ? {
          village: buyerProfile.village,
          district: buyerProfile.district,
          state: buyerProfile.state,
        }
      : null,
    millId: offer.millId,
    kolhuId: offer.kolhuId,
    offeredPricePerQuintal: decimalToNumber(offer.offeredPricePerQuintal),
    requestedQuantity: decimalToNumber(offer.requestedQuantity),
    transportCost: decimalToNumber(offer.transportCost),
    farmerTransportCost: decimalToNumber(financials.farmerTransportCost),
    transportResponsibility: offer.transportResponsibility,
    grossAmount: decimalToNumber(financials.grossAmount),
    expectedNetEarnings: decimalToNumber(financials.netAmount),
    distanceKm: distance.distanceKm,
    notes: offer.notes,
    expiresAt: offer.expiresAt,
    isExpired,
    status: isExpired && offer.status === OfferStatus.PENDING
      ? OfferStatus.EXPIRED
      : offer.status,
    order: offer.order,
    listing: {
      id: offer.listing.id,
      cropType: offer.listing.cropType,
      quantity: decimalToNumber(offer.listing.quantity),
      remainingQuantity: decimalToNumber(offer.listing.remainingQuantity),
      expectedPricePerQuintal: decimalToNumber(
        offer.listing.expectedPricePerQuintal
      ),
      harvestReadyDate: offer.listing.harvestReadyDate,
      status: offer.listing.status,
      farmerName: offer.listing.farmer.user.name,
      farm: {
        name: offer.listing.farm.name,
        village: offer.listing.farm.village,
        district: offer.listing.farm.district,
        state: offer.listing.farm.state,
      },
    },
    createdAt: offer.createdAt,
    updatedAt: offer.updatedAt,
  };
};

type OrderWithRelations = Prisma.MarketplaceOrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

export const serializeOrder = (order: OrderWithRelations) => {
  const buyerEntity =
    order.buyerType === BuyerType.MILL ? order.mill : order.kolhu;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    listingId: order.listingId,
    offerId: order.offerId,
    farmerId: order.farmerId,
    farmerName: order.farmer.user.name,
    farmerPhone: order.farmer.user.phone,
    buyerUserId: order.buyerUserId,
    buyerType: order.buyerType,
    buyerName: buyerEntity?.name ?? order.buyerUser.name,
    buyerPhone: order.buyerUser.phone,
    buyerLocation: buyerEntity
      ? {
          village: buyerEntity.village,
          district: buyerEntity.district,
          state: buyerEntity.state,
        }
      : null,
    farm: {
      id: order.listing.farm.id,
      name: order.listing.farm.name,
      village: order.listing.farm.village,
      district: order.listing.farm.district,
      state: order.listing.farm.state,
      latitude: order.listing.farm.latitude,
      longitude: order.listing.farm.longitude,
    },
    agreedQuantity: decimalToNumber(order.agreedQuantity),
    agreedPricePerQuintal: decimalToNumber(order.agreedPricePerQuintal),
    grossAmount: decimalToNumber(order.grossAmount),
    transportCost: decimalToNumber(order.transportCost),
    farmerTransportCost: decimalToNumber(order.farmerTransportCost),
    transportResponsibility: order.transportResponsibility,
    netAmount: decimalToNumber(order.netAmount),
    deliveryStatus: order.deliveryStatus,
    paymentStatus: order.paymentStatus,
    scheduledDeliveryAt: order.scheduledDeliveryAt ?? null,
    weighedQuantity:
      order.weighedQuantity == null
        ? null
        : decimalToNumber(order.weighedQuantity),
    weighmentNotes: order.weighmentNotes ?? null,
    vehicleNote: order.vehicleNote ?? null,
    reviews: order.reviews ?? [],
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};

export const assertValidListingStatusTransition = (
  current: ListingStatus,
  next: ListingStatus
) => {
  const allowed: Record<ListingStatus, ListingStatus[]> = {
    OPEN: ["PARTIALLY_FILLED", "FILLED", "CLOSED", "EXPIRED"],
    PARTIALLY_FILLED: ["OPEN", "FILLED", "CLOSED", "EXPIRED"],
    FILLED: ["PARTIALLY_FILLED", "OPEN"],
    CLOSED: [],
    EXPIRED: [],
  };
  if (!allowed[current].includes(next)) {
    throw new AppError(
      `Invalid listing status transition from ${current} to ${next}`,
      400
    );
  }
};
