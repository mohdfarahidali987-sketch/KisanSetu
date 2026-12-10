import {
  CropType,
  ListingStatus,
  MarketplaceEntityType,
  NotificationType,
  OfferStatus,
  OrderDeliveryStatus,
  OrderPaymentStatus,
  Prisma,
  TransportResponsibility,
  UserRole,
} from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";
import {
  computeOfferFinancials,
  decimalToNumber,
  round2,
  toDecimal,
} from "../utils/decimal.js";
import { createNotification } from "./notification.service.js";
import {
  buildOrderNumber,
  getOptionalBuyerProfile,
  LISTING_INCLUDE,
  OFFER_INCLUDE,
  ORDER_INCLUDE,
  ORDER_PAYMENT_TRANSITIONS,
  ORDER_STATUS_TRANSITIONS,
  recordAudit,
  resolveBuyerProfile,
  serializeListing,
  serializeOffer,
  serializeOrder,
} from "./marketplace.helpers.js";

// =====================================
// LISTINGS
// =====================================

export const createListing = async (
  farmerUserId: string,
  input: {
    farmId: string;
    cropId?: string;
    cropType?: CropType;
    quantity: number;
    expectedPricePerQuintal: number;
    harvestReadyDate: Date;
    description?: string;
  }
) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: farmerUserId },
  });

  if (!farmer) {
    throw new AppError("Farmer profile not found", 404);
  }

  const farm = await prisma.farm.findUnique({
    where: { id: input.farmId },
  });

  if (!farm) {
    throw new AppError("Farm not found", 404);
  }

  if (farm.farmerId !== farmer.id) {
    throw new AppError("You can only create listings for your own farm", 403);
  }

  let resolvedCropType: CropType = input.cropType ?? CropType.SUGARCANE;

  if (input.cropId) {
    const crop = await prisma.crop.findUnique({
      where: { id: input.cropId },
    });

    if (!crop) {
      throw new AppError("Crop record not found", 404);
    }

    if (crop.farmerId !== farmer.id) {
      throw new AppError(
        "You can only reference your own crop records",
        403
      );
    }

    resolvedCropType = crop.type;
  }

  const qtyDecimal = round2(toDecimal(input.quantity));
  const priceDecimal = round2(toDecimal(input.expectedPricePerQuintal));

  const created = await prisma.$transaction(async (tx) => {
    const listing = await tx.marketplaceListing.create({
      data: {
        farmerId: farmer.id,
        farmId: farm.id,
        cropId: input.cropId ?? null,
        cropType: resolvedCropType,
        quantity: qtyDecimal,
        remainingQuantity: qtyDecimal,
        expectedPricePerQuintal: priceDecimal,
        harvestReadyDate: input.harvestReadyDate,
        description: input.description ?? null,
        status: ListingStatus.OPEN,
      },
      include: LISTING_INCLUDE,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.LISTING,
      entityId: listing.id,
      actorUserId: farmerUserId,
      action: "LISTING_CREATED",
      newState: {
        status: listing.status,
        quantity: decimalToNumber(listing.quantity),
        expectedPricePerQuintal: decimalToNumber(
          listing.expectedPricePerQuintal
        ),
      },
    });

    return listing;
  });

  return serializeListing(created);
};

export const browseListings = async (
  requester: { userId: string; role: UserRole },
  query: {
    search?: string;
    location?: string;
    cropType?: CropType;
    status?: ListingStatus;
    minQuantity?: number;
    maxQuantity?: number;
    minPrice?: number;
    maxPrice?: number;
    sortBy: "newest" | "price_asc" | "price_desc" | "quantity_desc" | "harvest_asc";
    page: number;
    limit: number;
  }
) => {
  const andConditions: Prisma.MarketplaceListingWhereInput[] = [];

  if (query.status) {
    andConditions.push({ status: query.status });
  } else {
    andConditions.push({
      status: { in: [ListingStatus.OPEN, ListingStatus.PARTIALLY_FILLED] },
    });
  }

  if (query.cropType) {
    andConditions.push({ cropType: query.cropType });
  }

  if (query.minQuantity !== undefined) {
    andConditions.push({
      remainingQuantity: { gte: round2(toDecimal(query.minQuantity)) },
    });
  }

  if (query.maxQuantity !== undefined) {
    andConditions.push({
      remainingQuantity: { lte: round2(toDecimal(query.maxQuantity)) },
    });
  }

  if (query.minPrice !== undefined) {
    andConditions.push({
      expectedPricePerQuintal: { gte: round2(toDecimal(query.minPrice)) },
    });
  }

  if (query.maxPrice !== undefined) {
    andConditions.push({
      expectedPricePerQuintal: { lte: round2(toDecimal(query.maxPrice)) },
    });
  }

  if (query.location) {
    andConditions.push({
      farm: {
        OR: [
          { village: { contains: query.location, mode: "insensitive" } },
          { district: { contains: query.location, mode: "insensitive" } },
          { state: { contains: query.location, mode: "insensitive" } },
        ],
      },
    });
  }

  if (query.search) {
    andConditions.push({
      OR: [
        { description: { contains: query.search, mode: "insensitive" } },
        {
          farm: {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { village: { contains: query.search, mode: "insensitive" } },
              { district: { contains: query.search, mode: "insensitive" } },
              { state: { contains: query.search, mode: "insensitive" } },
            ],
          },
        },
        {
          farmer: {
            user: {
              name: { contains: query.search, mode: "insensitive" },
            },
          },
        },
      ],
    });
  }

  const where: Prisma.MarketplaceListingWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const orderByMap: Record<
    typeof query.sortBy,
    Prisma.MarketplaceListingOrderByWithRelationInput
  > = {
    newest: { createdAt: "desc" },
    price_asc: { expectedPricePerQuintal: "asc" },
    price_desc: { expectedPricePerQuintal: "desc" },
    quantity_desc: { remainingQuantity: "desc" },
    harvest_asc: { harvestReadyDate: "asc" },
  };

  const [buyerContext, items, total] = await Promise.all([
    getOptionalBuyerProfile(requester.userId, requester.role),
    prisma.marketplaceListing.findMany({
      where,
      include: {
        ...LISTING_INCLUDE,
        _count: { select: { offers: true, orders: true } },
      },
      orderBy: orderByMap[query.sortBy],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.marketplaceListing.count({ where }),
  ]);

  return {
    items: items.map((item) => serializeListing(item, buyerContext)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
};

export const getMyListings = async (
  farmerUserId: string,
  query: { status?: ListingStatus; page: number; limit: number }
) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: farmerUserId },
  });

  if (!farmer) {
    throw new AppError("Farmer profile not found", 404);
  }

  const where: Prisma.MarketplaceListingWhereInput = {
    farmerId: farmer.id,
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where,
      include: {
        ...LISTING_INCLUDE,
        _count: { select: { offers: true, orders: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.marketplaceListing.count({ where }),
  ]);

  return {
    items: items.map((item) => serializeListing(item)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
};

export const getListingById = async (
  requester: { userId: string; role: UserRole },
  listingId: string
) => {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: {
      ...LISTING_INCLUDE,
      _count: { select: { offers: true, orders: true } },
    },
  });

  if (!listing) {
    throw new AppError("Marketplace listing not found", 404);
  }

  const buyerContext = await getOptionalBuyerProfile(
    requester.userId,
    requester.role
  );

  const myOffers =
    buyerContext !== null
      ? await prisma.purchaseOffer.findMany({
          where: {
            listingId: listing.id,
            buyerUserId: requester.userId,
          },
          include: OFFER_INCLUDE,
          orderBy: { createdAt: "desc" },
        })
      : [];

  return {
    ...serializeListing(listing, buyerContext),
    myOffers: myOffers.map(serializeOffer),
  };
};

export const updateListing = async (
  farmerUserId: string,
  listingId: string,
  input: {
    quantity?: number;
    expectedPricePerQuintal?: number;
    harvestReadyDate?: Date;
    description?: string | null;
  }
) => {
  const existing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: LISTING_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Marketplace listing not found", 404);
  }

  if (existing.farmer.userId !== farmerUserId) {
    throw new AppError("You can only edit your own listings", 403);
  }

  if (
    existing.status === ListingStatus.CLOSED ||
    existing.status === ListingStatus.FILLED ||
    existing.status === ListingStatus.EXPIRED
  ) {
    throw new AppError(
      `Cannot edit a listing with status ${existing.status}`,
      400
    );
  }

  const acceptedQuantity = existing.quantity.sub(existing.remainingQuantity);
  let nextQuantity = existing.quantity;
  let nextRemaining = existing.remainingQuantity;
  let nextStatus: ListingStatus = existing.status;

  if (input.quantity !== undefined) {
    nextQuantity = round2(toDecimal(input.quantity));
    if (nextQuantity.lt(acceptedQuantity)) {
      throw new AppError(
        `Total quantity cannot be less than already accepted quantity (${decimalToNumber(
          acceptedQuantity
        )} qtl)`,
        400
      );
    }

    nextRemaining = round2(nextQuantity.sub(acceptedQuantity));
    if (nextRemaining.equals(0)) {
      nextStatus = ListingStatus.FILLED;
    } else if (acceptedQuantity.gt(0)) {
      nextStatus = ListingStatus.PARTIALLY_FILLED;
    } else {
      nextStatus = ListingStatus.OPEN;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const listing = await tx.marketplaceListing.update({
      where: { id: listingId },
      data: {
        quantity: nextQuantity,
        remainingQuantity: nextRemaining,
        status: nextStatus,
        ...(input.expectedPricePerQuintal !== undefined
          ? {
              expectedPricePerQuintal: round2(
                toDecimal(input.expectedPricePerQuintal)
              ),
            }
          : {}),
        ...(input.harvestReadyDate !== undefined
          ? { harvestReadyDate: input.harvestReadyDate }
          : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
      },
      include: LISTING_INCLUDE,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.LISTING,
      entityId: listing.id,
      actorUserId: farmerUserId,
      action: "LISTING_UPDATED",
      previousState: {
        status: existing.status,
        quantity: decimalToNumber(existing.quantity),
        remainingQuantity: decimalToNumber(existing.remainingQuantity),
        expectedPricePerQuintal: decimalToNumber(
          existing.expectedPricePerQuintal
        ),
      },
      newState: {
        status: listing.status,
        quantity: decimalToNumber(listing.quantity),
        remainingQuantity: decimalToNumber(listing.remainingQuantity),
        expectedPricePerQuintal: decimalToNumber(
          listing.expectedPricePerQuintal
        ),
      },
    });

    return listing;
  });

  return serializeListing(updated);
};

export const closeListing = async (farmerUserId: string, listingId: string) => {
  const existing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: LISTING_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Marketplace listing not found", 404);
  }

  if (existing.farmer.userId !== farmerUserId) {
    throw new AppError("You can only close your own listings", 403);
  }

  if (
    existing.status === ListingStatus.CLOSED ||
    existing.status === ListingStatus.FILLED ||
    existing.status === ListingStatus.EXPIRED
  ) {
    throw new AppError(
      `Listing is already ${existing.status.toLowerCase()}`,
      400
    );
  }

  const closed = await prisma.$transaction(async (tx) => {
    const updatedListing = await tx.marketplaceListing.update({
      where: { id: listingId },
      data: { status: ListingStatus.CLOSED },
      include: LISTING_INCLUDE,
    });

    const pendingOffers = await tx.purchaseOffer.findMany({
      where: { listingId, status: OfferStatus.PENDING },
      select: { id: true, buyerUserId: true },
    });

    if (pendingOffers.length > 0) {
      await tx.purchaseOffer.updateMany({
        where: { listingId, status: OfferStatus.PENDING },
        data: { status: OfferStatus.REJECTED },
      });

      await Promise.all(
        pendingOffers.map((pending) =>
          createNotification(tx, {
            userId: pending.buyerUserId,
            type: NotificationType.OFFER_REJECTED,
            title: "Listing Closed",
            message: `A farmer closed the ${updatedListing.cropType.toLowerCase()} listing (${updatedListing.farm.village}), so your pending offer was closed.`,
            entityType: MarketplaceEntityType.OFFER,
            entityId: pending.id,
          })
        )
      );
    }

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.LISTING,
      entityId: listingId,
      actorUserId: farmerUserId,
      action: "LISTING_CLOSED",
      previousState: { status: existing.status },
      newState: {
        status: ListingStatus.CLOSED,
        autoRejectedOffers: pendingOffers.length,
      },
    });

    return updatedListing;
  });

  return serializeListing(closed);
};

// =====================================
// OFFERS
// =====================================

export const submitOffer = async (
  buyerUserId: string,
  buyerRole: UserRole,
  listingId: string,
  input: {
    offeredPricePerQuintal: number;
    requestedQuantity: number;
    transportCost: number;
    farmerTransportCost?: number;
    transportResponsibility: TransportResponsibility;
    notes?: string;
    expiresAt?: Date;
  }
) => {
  const buyerProfile = await resolveBuyerProfile(buyerUserId, buyerRole);

  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: LISTING_INCLUDE,
  });

  if (!listing) {
    throw new AppError("Marketplace listing not found", 404);
  }

  if (
    listing.status !== ListingStatus.OPEN &&
    listing.status !== ListingStatus.PARTIALLY_FILLED
  ) {
    throw new AppError(
      `Cannot submit an offer for a listing with status ${listing.status}`,
      400
    );
  }

  const requestedQty = round2(toDecimal(input.requestedQuantity));
  if (requestedQty.gt(listing.remainingQuantity)) {
    throw new AppError(
      `Requested quantity (${decimalToNumber(
        requestedQty
      )} qtl) exceeds available quantity (${decimalToNumber(
        listing.remainingQuantity
      )} qtl)`,
      400
    );
  }

  if (input.expiresAt && input.expiresAt <= new Date()) {
    throw new AppError("Offer expiry date must be in the future", 400);
  }

  const totalTransport = round2(toDecimal(input.transportCost));
  let farmerTransportShare = new Prisma.Decimal(0);

  if (input.transportResponsibility === TransportResponsibility.FARMER) {
    farmerTransportShare = totalTransport;
  } else if (input.transportResponsibility === TransportResponsibility.SHARED) {
    if (input.farmerTransportCost === undefined) {
      throw new AppError(
        "farmerTransportCost is required when transport responsibility is SHARED",
        400
      );
    }
    farmerTransportShare = round2(toDecimal(input.farmerTransportCost));
    if (farmerTransportShare.gt(totalTransport)) {
      throw new AppError(
        "Farmer transport cost cannot exceed total transport cost",
        400
      );
    }
  }

  const offeredPrice = round2(toDecimal(input.offeredPricePerQuintal));

  const created = await prisma.$transaction(async (tx) => {
    const offer = await tx.purchaseOffer.create({
      data: {
        listingId,
        buyerUserId,
        buyerType: buyerProfile.buyerType,
        millId: buyerProfile.millId,
        kolhuId: buyerProfile.kolhuId,
        offeredPricePerQuintal: offeredPrice,
        requestedQuantity: requestedQty,
        transportCost: totalTransport,
        farmerTransportCost: farmerTransportShare,
        transportResponsibility: input.transportResponsibility,
        notes: input.notes ?? null,
        expiresAt: input.expiresAt ?? null,
        status: OfferStatus.PENDING,
      },
      include: OFFER_INCLUDE,
    });

    await createNotification(tx, {
      userId: listing.farmer.userId,
      type: NotificationType.NEW_OFFER,
      title: "New Purchase Offer Received",
      message: `${buyerProfile.name} offered ₹${decimalToNumber(
        offeredPrice
      )}/qtl for ${decimalToNumber(requestedQty)} qtl.`,
      entityType: MarketplaceEntityType.OFFER,
      entityId: offer.id,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.OFFER,
      entityId: offer.id,
      actorUserId: buyerUserId,
      action: "OFFER_SUBMITTED",
      newState: {
        listingId,
        offeredPricePerQuintal: decimalToNumber(offeredPrice),
        requestedQuantity: decimalToNumber(requestedQty),
        transportResponsibility: input.transportResponsibility,
      },
    });

    return offer;
  });

  return serializeOffer(created);
};

export const getOffersForListing = async (
  requesterUserId: string,
  requesterRole: UserRole,
  listingId: string,
  sortBy: "net_desc" | "price_desc" | "quantity_desc" | "newest" = "net_desc"
) => {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: LISTING_INCLUDE,
  });

  if (!listing) {
    throw new AppError("Marketplace listing not found", 404);
  }

  if (
    requesterRole !== UserRole.ADMIN &&
    listing.farmer.userId !== requesterUserId
  ) {
    throw new AppError(
      "You can only view offers for your own marketplace listings",
      403
    );
  }

  const offers = await prisma.purchaseOffer.findMany({
    where: { listingId },
    include: OFFER_INCLUDE,
    orderBy: { createdAt: "desc" },
  });

  const serialized = offers.map(serializeOffer);

  if (sortBy === "net_desc") {
    serialized.sort((a, b) => b.expectedNetEarnings - a.expectedNetEarnings);
  } else if (sortBy === "price_desc") {
    serialized.sort(
      (a, b) => b.offeredPricePerQuintal - a.offeredPricePerQuintal
    );
  } else if (sortBy === "quantity_desc") {
    serialized.sort((a, b) => b.requestedQuantity - a.requestedQuantity);
  }

  return {
    listing: serializeListing(listing),
    offers: serialized,
  };
};

export const getMyOffers = async (
  buyerUserId: string,
  query: { status?: OfferStatus; page: number; limit: number }
) => {
  const where: Prisma.PurchaseOfferWhereInput = {
    buyerUserId,
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.purchaseOffer.findMany({
      where,
      include: OFFER_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.purchaseOffer.count({ where }),
  ]);

  return {
    items: items.map(serializeOffer),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
};

export const withdrawOffer = async (buyerUserId: string, offerId: string) => {
  const existing = await prisma.purchaseOffer.findUnique({
    where: { id: offerId },
    include: OFFER_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Purchase offer not found", 404);
  }

  if (existing.buyerUserId !== buyerUserId) {
    throw new AppError("You can only withdraw your own purchase offers", 403);
  }

  if (existing.status !== OfferStatus.PENDING) {
    throw new AppError(
      `Cannot withdraw offer with status ${existing.status}`,
      400
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const offer = await tx.purchaseOffer.update({
      where: { id: offerId },
      data: { status: OfferStatus.WITHDRAWN },
      include: OFFER_INCLUDE,
    });

    await createNotification(tx, {
      userId: existing.listing.farmer.userId,
      type: NotificationType.OFFER_WITHDRAWN,
      title: "Purchase Offer Withdrawn",
      message: `${
        existing.mill?.name ?? existing.kolhu?.name ?? existing.buyerUser.name
      } withdrew their offer of ${decimalToNumber(
        existing.requestedQuantity
      )} qtl.`,
      entityType: MarketplaceEntityType.OFFER,
      entityId: offerId,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.OFFER,
      entityId: offerId,
      actorUserId: buyerUserId,
      action: "OFFER_WITHDRAWN",
      previousState: { status: existing.status },
      newState: { status: OfferStatus.WITHDRAWN },
    });

    return offer;
  });

  return serializeOffer(updated);
};

export const rejectOffer = async (farmerUserId: string, offerId: string) => {
  const existing = await prisma.purchaseOffer.findUnique({
    where: { id: offerId },
    include: OFFER_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Purchase offer not found", 404);
  }

  if (existing.listing.farmer.userId !== farmerUserId) {
    throw new AppError(
      "You can only reject offers on your own listings",
      403
    );
  }

  if (existing.status !== OfferStatus.PENDING) {
    throw new AppError(
      `Cannot reject offer with status ${existing.status}`,
      400
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const offer = await tx.purchaseOffer.update({
      where: { id: offerId },
      data: { status: OfferStatus.REJECTED },
      include: OFFER_INCLUDE,
    });

    await createNotification(tx, {
      userId: existing.buyerUserId,
      type: NotificationType.OFFER_REJECTED,
      title: "Purchase Offer Rejected",
      message: `Your offer for ${decimalToNumber(
        existing.requestedQuantity
      )} qtl at ₹${decimalToNumber(
        existing.offeredPricePerQuintal
      )}/qtl was declined by the farmer.`,
      entityType: MarketplaceEntityType.OFFER,
      entityId: offerId,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.OFFER,
      entityId: offerId,
      actorUserId: farmerUserId,
      action: "OFFER_REJECTED",
      previousState: { status: existing.status },
      newState: { status: OfferStatus.REJECTED },
    });

    return offer;
  });

  return serializeOffer(updated);
};

export const acceptOffer = async (farmerUserId: string, offerId: string) => {
  const existing = await prisma.purchaseOffer.findUnique({
    where: { id: offerId },
    include: OFFER_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Purchase offer not found", 404);
  }

  if (existing.listing.farmer.userId !== farmerUserId) {
    throw new AppError(
      "You can only accept offers on your own listings",
      403
    );
  }

  if (existing.status === OfferStatus.ACCEPTED) {
    throw new AppError("This offer has already been accepted", 409);
  }

  if (existing.status !== OfferStatus.PENDING) {
    throw new AppError(
      `Cannot accept offer with status ${existing.status}`,
      400
    );
  }

  if (existing.expiresAt && existing.expiresAt <= new Date()) {
    await prisma.purchaseOffer.update({
      where: { id: offerId },
      data: { status: OfferStatus.EXPIRED },
    });
    throw new AppError("Cannot accept an expired offer", 400);
  }

  if (
    existing.listing.status !== ListingStatus.OPEN &&
    existing.listing.status !== ListingStatus.PARTIALLY_FILLED
  ) {
    throw new AppError(
      `Cannot accept offer because listing is ${existing.listing.status}`,
      400
    );
  }

  const financials = computeOfferFinancials({
    offeredPricePerQuintal: existing.offeredPricePerQuintal,
    requestedQuantity: existing.requestedQuantity,
    transportCost: existing.transportCost,
    farmerTransportCost: existing.farmerTransportCost,
    transportResponsibility: existing.transportResponsibility,
  });

  const order = await prisma.$transaction(async (tx) => {
    // 1. Atomic claim on offer to prevent duplicate/concurrent acceptance of same offer
    const offerClaim = await tx.purchaseOffer.updateMany({
      where: {
        id: offerId,
        status: OfferStatus.PENDING,
      },
      data: {
        status: OfferStatus.ACCEPTED,
      },
    });

    if (offerClaim.count !== 1) {
      throw new AppError(
        "Offer has already been accepted, rejected, or withdrawn",
        409
      );
    }

    // 2. Atomic conditional decrement on listing to prevent concurrent overselling
    const listingDecrement = await tx.marketplaceListing.updateMany({
      where: {
        id: existing.listingId,
        status: { in: [ListingStatus.OPEN, ListingStatus.PARTIALLY_FILLED] },
        remainingQuantity: { gte: existing.requestedQuantity },
      },
      data: {
        remainingQuantity: { decrement: existing.requestedQuantity },
      },
    });

    if (listingDecrement.count !== 1) {
      throw new AppError(
        "Insufficient remaining quantity on listing or listing is closed",
        409
      );
    }

    const updatedListing = await tx.marketplaceListing.findUnique({
      where: { id: existing.listingId },
      select: { id: true, remainingQuantity: true, status: true },
    });

    if (!updatedListing) {
      throw new AppError("Listing not found during order confirmation", 404);
    }

    const nextListingStatus = toDecimal(updatedListing.remainingQuantity).lte(0)
      ? ListingStatus.FILLED
      : ListingStatus.PARTIALLY_FILLED;

    await tx.marketplaceListing.update({
      where: { id: existing.listingId },
      data: { status: nextListingStatus },
    });

    // If listing is completely filled, close out any other remaining PENDING offers
    if (nextListingStatus === ListingStatus.FILLED) {
      const otherPending = await tx.purchaseOffer.findMany({
        where: {
          listingId: existing.listingId,
          status: OfferStatus.PENDING,
          id: { not: offerId },
        },
        select: { id: true, buyerUserId: true },
      });

      if (otherPending.length > 0) {
        await tx.purchaseOffer.updateMany({
          where: {
            listingId: existing.listingId,
            status: OfferStatus.PENDING,
            id: { not: offerId },
          },
          data: { status: OfferStatus.REJECTED },
        });

        await Promise.all(
          otherPending.map((pending) =>
            createNotification(tx, {
              userId: pending.buyerUserId,
              type: NotificationType.OFFER_REJECTED,
              title: "Listing Filled",
              message:
                "The listing has been completely filled by another accepted offer.",
              entityType: MarketplaceEntityType.OFFER,
              entityId: pending.id,
            })
          )
        );
      }
    }

    const createdOrder = await tx.marketplaceOrder.create({
      data: {
        orderNumber: buildOrderNumber(),
        listingId: existing.listingId,
        offerId: existing.id,
        farmerId: existing.listing.farmerId,
        buyerUserId: existing.buyerUserId,
        buyerType: existing.buyerType,
        millId: existing.millId,
        kolhuId: existing.kolhuId,
        agreedQuantity: existing.requestedQuantity,
        agreedPricePerQuintal: existing.offeredPricePerQuintal,
        grossAmount: financials.grossAmount,
        transportCost: existing.transportCost,
        farmerTransportCost: financials.farmerTransportCost,
        transportResponsibility: existing.transportResponsibility,
        netAmount: financials.netAmount,
        deliveryStatus: OrderDeliveryStatus.CONFIRMED,
        paymentStatus: OrderPaymentStatus.PENDING,
      },
      include: ORDER_INCLUDE,
    });

    await createNotification(tx, {
      userId: existing.buyerUserId,
      type: NotificationType.OFFER_ACCEPTED,
      title: "Purchase Offer Accepted!",
      message: `Your offer for ${decimalToNumber(
        existing.requestedQuantity
      )} qtl at ₹${decimalToNumber(
        existing.offeredPricePerQuintal
      )}/qtl was accepted. Order ${createdOrder.orderNumber} is confirmed.`,
      entityType: MarketplaceEntityType.ORDER,
      entityId: createdOrder.id,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.OFFER,
      entityId: existing.id,
      actorUserId: farmerUserId,
      action: "OFFER_ACCEPTED",
      previousState: { status: OfferStatus.PENDING },
      newState: { status: OfferStatus.ACCEPTED, orderId: createdOrder.id },
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.LISTING,
      entityId: existing.listingId,
      actorUserId: farmerUserId,
      action: "LISTING_QUANTITY_ALLOCATED",
      previousState: {
        status: existing.listing.status,
        remainingQuantity: decimalToNumber(existing.listing.remainingQuantity),
      },
      newState: {
        status: nextListingStatus,
        remainingQuantity: decimalToNumber(updatedListing.remainingQuantity),
      },
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.ORDER,
      entityId: createdOrder.id,
      actorUserId: farmerUserId,
      action: "ORDER_CREATED",
      newState: {
        orderNumber: createdOrder.orderNumber,
        agreedQuantity: decimalToNumber(createdOrder.agreedQuantity),
        netAmount: decimalToNumber(createdOrder.netAmount),
        deliveryStatus: createdOrder.deliveryStatus,
      },
    });

    return createdOrder;
  });

  return serializeOrder(order);
};

// =====================================
// ORDERS
// =====================================

export const getOrders = async (
  requester: { userId: string; role: UserRole },
  query: {
    deliveryStatus?: OrderDeliveryStatus;
    paymentStatus?: OrderPaymentStatus;
    page: number;
    limit: number;
  }
) => {
  let scopeWhere: Prisma.MarketplaceOrderWhereInput = {};

  if (requester.role === UserRole.FARMER) {
    const farmer = await prisma.farmer.findUnique({
      where: { userId: requester.userId },
    });
    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }
    scopeWhere = { farmerId: farmer.id };
  } else if (
    requester.role === UserRole.MILL ||
    requester.role === UserRole.KOLHU
  ) {
    scopeWhere = { buyerUserId: requester.userId };
  } else if (requester.role !== UserRole.ADMIN) {
    throw new AppError("You do not have permission to view marketplace orders", 403);
  }

  const where: Prisma.MarketplaceOrderWhereInput = {
    ...scopeWhere,
    ...(query.deliveryStatus ? { deliveryStatus: query.deliveryStatus } : {}),
    ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.marketplaceOrder.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.marketplaceOrder.count({ where }),
  ]);

  return {
    items: items.map(serializeOrder),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
};

export const getOrderById = async (
  requester: { userId: string; role: UserRole },
  orderId: string
) => {
  const order = await prisma.marketplaceOrder.findUnique({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  if (!order) {
    throw new AppError("Marketplace order not found", 404);
  }

  const isFarmerOwner = order.farmer.userId === requester.userId;
  const isBuyerOwner = order.buyerUserId === requester.userId;

  if (
    requester.role !== UserRole.ADMIN &&
    !isFarmerOwner &&
    !isBuyerOwner
  ) {
    throw new AppError("You do not have permission to view this order", 403);
  }

  return serializeOrder(order);
};

export const updateOrderStatus = async (
  requester: { userId: string; role: UserRole },
  orderId: string,
  input: {
    deliveryStatus?: OrderDeliveryStatus;
    paymentStatus?: OrderPaymentStatus;
    scheduledDeliveryAt?: Date | null;
    weighedQuantity?: number;
    weighmentNotes?: string | null;
    vehicleNote?: string | null;
  }
) => {
  if (
    !input.deliveryStatus &&
    !input.paymentStatus &&
    input.scheduledDeliveryAt === undefined &&
    input.weighedQuantity === undefined &&
    input.weighmentNotes === undefined &&
    input.vehicleNote === undefined
  ) {
    throw new AppError(
      "Provide a status change or delivery detail to update",
      400
    );
  }

  const existing = await prisma.marketplaceOrder.findUnique({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  if (!existing) {
    throw new AppError("Marketplace order not found", 404);
  }

  const isFarmerOwner = existing.farmer.userId === requester.userId;
  const isBuyerOwner = existing.buyerUserId === requester.userId;
  const isAdmin = requester.role === UserRole.ADMIN;

  if (!isAdmin && !isFarmerOwner && !isBuyerOwner) {
    throw new AppError("You do not have permission to update this order", 403);
  }

  if (
    !isAdmin &&
    !isBuyerOwner &&
    (input.scheduledDeliveryAt !== undefined || input.vehicleNote !== undefined)
  ) {
    throw new AppError("Only the buyer or admin can update transport details", 403);
  }

  if (input.deliveryStatus) {
    const allowedNext = ORDER_STATUS_TRANSITIONS[existing.deliveryStatus];
    if (!allowedNext.includes(input.deliveryStatus)) {
      throw new AppError(
        `Invalid delivery status transition from ${existing.deliveryStatus} to ${input.deliveryStatus}`,
        400
      );
    }

    if (isFarmerOwner && !isAdmin) {
      const farmerAllowed: OrderDeliveryStatus[] = [
        OrderDeliveryStatus.CONFIRMED,
        OrderDeliveryStatus.IN_TRANSIT,
        OrderDeliveryStatus.CANCELLED,
        OrderDeliveryStatus.DISPUTED,
      ];
      if (!farmerAllowed.includes(input.deliveryStatus)) {
        throw new AppError(
          `Farmers cannot set delivery status to ${input.deliveryStatus}`,
          403
        );
      }
    }
  }

  if (input.paymentStatus) {
    if (!isBuyerOwner && !isAdmin) {
      throw new AppError(
        "Only the buyer or admin can update order payment status",
        403
      );
    }
    const allowedPayments = ORDER_PAYMENT_TRANSITIONS[existing.paymentStatus];
    if (!allowedPayments.includes(input.paymentStatus)) {
      throw new AppError(
        `Invalid payment status transition from ${existing.paymentStatus} to ${input.paymentStatus}`,
        400
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const data = {
      ...(input.deliveryStatus ? { deliveryStatus: input.deliveryStatus } : {}),
      ...(input.paymentStatus ? { paymentStatus: input.paymentStatus } : {}),
      ...(input.scheduledDeliveryAt !== undefined
        ? { scheduledDeliveryAt: input.scheduledDeliveryAt }
        : {}),
      ...(input.weighedQuantity !== undefined
        ? { weighedQuantity: round2(toDecimal(input.weighedQuantity)) }
        : {}),
      ...(input.weighmentNotes !== undefined
        ? { weighmentNotes: input.weighmentNotes }
        : {}),
      ...(input.vehicleNote !== undefined ? { vehicleNote: input.vehicleNote } : {}),
    };
    const claimed = await tx.marketplaceOrder.updateMany({
      where: {
        id: orderId,
        deliveryStatus: existing.deliveryStatus,
        paymentStatus: existing.paymentStatus,
      },
      data: {
        ...data,
      },
    });
    if (claimed.count !== 1) {
      throw new AppError("Order changed while you were editing it. Refresh and try again.", 409);
    }

    const updatedOrder = await tx.marketplaceOrder.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!updatedOrder) {
      throw new AppError("Marketplace order not found", 404);
    }

    // If an un-delivered order is cancelled, restore listing quantity if listing is still active/filled
    if (
      input.deliveryStatus === OrderDeliveryStatus.CANCELLED &&
      (existing.deliveryStatus === OrderDeliveryStatus.PENDING_CONFIRMATION ||
        existing.deliveryStatus === OrderDeliveryStatus.CONFIRMED ||
        existing.deliveryStatus === OrderDeliveryStatus.TRANSPORT_ASSIGNED)
    ) {
      const listing = await tx.marketplaceListing.findUnique({
        where: { id: existing.listingId },
        select: {
          id: true,
          quantity: true,
          remainingQuantity: true,
          status: true,
        },
      });

      if (
        listing &&
        (listing.status === ListingStatus.FILLED ||
          listing.status === ListingStatus.PARTIALLY_FILLED ||
          listing.status === ListingStatus.OPEN)
      ) {
        const restored = round2(
          toDecimal(listing.remainingQuantity).add(existing.agreedQuantity)
        );
        const capped = restored.gt(listing.quantity)
          ? listing.quantity
          : restored;
        const nextListingStatus = capped.equals(listing.quantity)
          ? ListingStatus.OPEN
          : ListingStatus.PARTIALLY_FILLED;

        await tx.marketplaceListing.update({
          where: { id: listing.id },
          data: {
            remainingQuantity: capped,
            status: nextListingStatus,
          },
        });
      }
    }

    const notifyTargetUserId = isFarmerOwner
      ? existing.buyerUserId
      : existing.farmer.userId;

    await createNotification(tx, {
      userId: notifyTargetUserId,
      type: input.paymentStatus
        ? NotificationType.PAYMENT_RECORDED
        : NotificationType.ORDER_STATUS_CHANGED,
      title: input.paymentStatus ? "Payment Status Updated" : "Order Status Updated",
      message: input.paymentStatus
        ? `Order ${existing.orderNumber} payment status is now ${updatedOrder.paymentStatus}.`
        : `Order ${existing.orderNumber} delivery status is now ${updatedOrder.deliveryStatus}.`,
      entityType: MarketplaceEntityType.ORDER,
      entityId: orderId,
    });

    await recordAudit(tx, {
      entityType: MarketplaceEntityType.ORDER,
      entityId: orderId,
      actorUserId: requester.userId,
      action: "ORDER_STATUS_UPDATED",
      previousState: {
        deliveryStatus: existing.deliveryStatus,
        paymentStatus: existing.paymentStatus,
      },
      newState: {
        deliveryStatus: updatedOrder.deliveryStatus,
        paymentStatus: updatedOrder.paymentStatus,
      },
    });

    return updatedOrder;
  });

  return serializeOrder(updated);
};
