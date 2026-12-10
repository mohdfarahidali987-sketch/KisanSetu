import {
  MarketplaceEntityType,
  NotificationType,
  Prisma,
} from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const createNotification = async (
  db: DbClient,
  input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    entityType?: MarketplaceEntityType;
    entityId?: string;
  }
) => {
  return db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      entityType: input.entityType,
      entityId: input.entityId,
    },
  });
};

export const getUserNotifications = async (
  userId: string,
  options: { page: number; limit: number; unreadOnly?: boolean }
) => {
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(options.unreadOnly ? { isRead: false } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (options.page - 1) * options.limit,
      take: options.limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  };
};

export const markNotificationRead = async (
  userId: string,
  notificationId: string
) => {
  const existing = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!existing) {
    throw new AppError("Notification not found", 404);
  }

  if (existing.userId !== userId) {
    throw new AppError("You do not have permission to update this notification", 403);
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
};

export const markAllNotificationsRead = async (userId: string) => {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  return { updatedCount: result.count };
};
