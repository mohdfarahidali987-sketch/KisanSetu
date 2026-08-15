import { prisma } from "../config/prisma.js";

export const getFarmerPayments = async (
  farmerId: string
) => {
  return prisma.payment.findMany({
    where: {
      slip: {
        farmerId,
      },
    },

    include: {
      slip: {
        include: {
          mill: {
            select: {
              id: true,
              name: true,
              village: true,
              district: true,
            },
          },
        },
      },
    },

    orderBy: {
      dueDate: "asc",
    },
  });
};

export const createPayment = async (
  slipId: string,
  amount: number,
  dueDate: Date
) => {
  return prisma.payment.create({
    data: {
      slipId,
      amount,
      dueDate,
      status: "PENDING",
    },

    include: {
      slip: {
        include: {
          mill: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });
};