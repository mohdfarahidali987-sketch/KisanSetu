import {
  ListingStatus,
  OfferStatus,
  OrderDeliveryStatus,
  OrderPaymentStatus,
  PaymentStatus,
  UserRole,
} from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";
import { decimalToNumber } from "../utils/decimal.js";

const decimalSum = (value: { toString(): string } | null | undefined) =>
  value ? decimalToNumber(value.toString()) : 0;

export const getDashboardSummary = async (userId: string, role: UserRole) => {
  if (role === UserRole.FARMER) {
    const farmer = await prisma.farmer.findUnique({
      where: { userId },
      include: {
        crops: true,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }

    const sugarcaneQuantity = farmer.crops
      .filter((crop) => crop.type === "SUGARCANE")
      .reduce((sum, crop) => sum + crop.quantity, 0);

    const [
      openListings,
      orders,
      salesAggregate,
      pendingOrderAggregate,
      pendingSlipPayments,
    ] = await Promise.all([
      prisma.marketplaceListing.count({
        where: {
          farmerId: farmer.id,
          status: { in: [ListingStatus.OPEN, ListingStatus.PARTIALLY_FILLED] },
        },
      }),
      prisma.marketplaceOrder.groupBy({
        by: ["deliveryStatus"],
        where: { farmerId: farmer.id },
        _count: { _all: true },
      }),
      prisma.marketplaceOrder.aggregate({
        where: {
          farmerId: farmer.id,
          deliveryStatus: OrderDeliveryStatus.COMPLETED,
          paymentStatus: OrderPaymentStatus.PAID,
        },
        _sum: { netAmount: true, agreedQuantity: true },
        _count: { _all: true },
      }),
      prisma.marketplaceOrder.aggregate({
        where: {
          farmerId: farmer.id,
          deliveryStatus: { not: OrderDeliveryStatus.CANCELLED },
          paymentStatus: { in: [OrderPaymentStatus.PENDING, OrderPaymentStatus.PARTIAL] },
        },
        _sum: { netAmount: true },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({
        where: {
          status: PaymentStatus.PENDING,
          slip: { farmerId: farmer.id },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const completedOrders =
      orders.find((row) => row.deliveryStatus === OrderDeliveryStatus.COMPLETED)
        ?._count._all ?? 0;

    return {
      role,
      sugarcaneQuantity,
      openListings,
      completedOrders,
      completedSalesAmount: decimalSum(salesAggregate._sum.netAmount),
      completedSalesQuantity: decimalSum(salesAggregate._sum.agreedQuantity),
      pendingMarketplacePayments: decimalSum(pendingOrderAggregate._sum.netAmount),
      pendingMarketplacePaymentCount: pendingOrderAggregate._count._all,
      pendingSlipPayments: pendingSlipPayments._sum.amount ?? 0,
      pendingSlipPaymentCount: pendingSlipPayments._count._all,
      ordersByStatus: orders.map((row) => ({
        status: row.deliveryStatus,
        count: row._count._all,
      })),
    };
  }

  if (role === UserRole.MILL || role === UserRole.KOLHU) {
    const [offers, purchases, openListings] = await Promise.all([
      prisma.purchaseOffer.groupBy({
        by: ["status"],
        where: { buyerUserId: userId },
        _count: { _all: true },
      }),
      prisma.marketplaceOrder.aggregate({
        where: {
          buyerUserId: userId,
          deliveryStatus: OrderDeliveryStatus.COMPLETED,
        },
        _sum: { agreedQuantity: true, grossAmount: true },
        _count: { _all: true },
      }),
      prisma.marketplaceListing.count({
        where: {
          status: { in: [ListingStatus.OPEN, ListingStatus.PARTIALLY_FILLED] },
        },
      }),
    ]);

    const countStatus = (status: OfferStatus) =>
      offers.find((row) => row.status === status)?._count._all ?? 0;

    return {
      role,
      activeListings: openListings,
      pendingOffers: countStatus(OfferStatus.PENDING),
      acceptedOffers: countStatus(OfferStatus.ACCEPTED),
      rejectedOffers: countStatus(OfferStatus.REJECTED),
      withdrawnOffers: countStatus(OfferStatus.WITHDRAWN),
      completedPurchases: purchases._count._all,
      purchasedQuantity: decimalSum(purchases._sum.agreedQuantity),
      purchasedGrossAmount: decimalSum(purchases._sum.grossAmount),
    };
  }

  if (role === UserRole.ADMIN) {
    const [users, listings, orders, disputed, payments] = await Promise.all([
      prisma.user.groupBy({
        by: ["role"],
        _count: { _all: true },
      }),
      prisma.marketplaceListing.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.marketplaceOrder.groupBy({
        by: ["deliveryStatus"],
        _count: { _all: true },
      }),
      prisma.marketplaceOrder.count({
        where: { deliveryStatus: OrderDeliveryStatus.DISPUTED },
      }),
      prisma.payment.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { amount: true },
      }),
    ]);

    return {
      role,
      usersByRole: users.map((row) => ({
        role: row.role,
        count: row._count._all,
      })),
      listingsByStatus: listings.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      ordersByStatus: orders.map((row) => ({
        status: row.deliveryStatus,
        count: row._count._all,
      })),
      disputedOrders: disputed,
      paymentsByStatus: payments.map((row) => ({
        status: row.status,
        count: row._count._all,
        amount: row._sum.amount ?? 0,
      })),
    };
  }

  throw new AppError("Analytics are not available for this account", 403);
};
