import { OrderDeliveryStatus, Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";

const reviewSelect = {
  id: true,
  orderId: true,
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
} satisfies Prisma.ReviewSelect;

export const createOrderReview = async (
  authorUserId: string,
  orderId: string,
  input: { rating: number; comment?: string }
) => {
  const order = await prisma.marketplaceOrder.findUnique({
    where: { id: orderId },
    include: {
      farmer: { select: { userId: true } },
    },
  });

  if (!order) {
    throw new AppError("Marketplace order not found", 404);
  }

  const isFarmer = order.farmer.userId === authorUserId;
  const isBuyer = order.buyerUserId === authorUserId;

  if (!isFarmer && !isBuyer) {
    throw new AppError("Only the farmer or buyer on this order can review it", 403);
  }

  if (order.deliveryStatus !== OrderDeliveryStatus.COMPLETED) {
    throw new AppError("Reviews can only be submitted for completed orders", 400);
  }

  const subjectUserId = isFarmer ? order.buyerUserId : order.farmer.userId;

  if (subjectUserId === authorUserId) {
    throw new AppError("You cannot review your own account", 400);
  }

  const existing = await prisma.review.findUnique({
    where: {
      orderId_authorUserId: {
        orderId,
        authorUserId,
      },
    },
  });

  if (existing) {
    throw new AppError("You have already reviewed this order", 409);
  }

  return prisma.review.create({
    data: {
      orderId,
      authorUserId,
      subjectUserId,
      rating: input.rating,
      comment: input.comment ?? null,
    },
    select: reviewSelect,
  });
};

export const getOrderReviews = async (
  requesterUserId: string,
  requesterIsAdmin: boolean,
  orderId: string
) => {
  const order = await prisma.marketplaceOrder.findUnique({
    where: { id: orderId },
    include: {
      farmer: { select: { userId: true } },
    },
  });

  if (!order) {
    throw new AppError("Marketplace order not found", 404);
  }

  const isParticipant =
    order.farmer.userId === requesterUserId ||
    order.buyerUserId === requesterUserId;

  if (!requesterIsAdmin && !isParticipant) {
    throw new AppError("You do not have permission to view these reviews", 403);
  }

  return prisma.review.findMany({
    where: { orderId },
    select: reviewSelect,
    orderBy: { createdAt: "asc" },
  });
};
