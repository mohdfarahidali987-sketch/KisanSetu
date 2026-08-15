import { prisma } from "../config/prisma.js";

interface CreateSlipInput {
  farmerId: string;
  millId: string;
  quantity: number;
  pricePerQuintal: number;
  slipDate: Date;
  status?:
    | "GENERATED"
    | "SCHEDULED"
    | "DELIVERED"
    | "COMPLETED"
    | "CANCELLED";
}

export const getFarmerSlips = async (
  farmerId: string
) => {
  return prisma.sugarcaneSlip.findMany({
    where: {
      farmerId,
    },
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
    orderBy: {
      slipDate: "desc",
    },
  });
};

export const createSugarcaneSlip = async (
  data: CreateSlipInput
) => {
  const expectedAmount =
    data.quantity *
    data.pricePerQuintal;

  const slipNumber =
    `KS-${Date.now()}`;

  return prisma.sugarcaneSlip.create({
    data: {
      farmerId: data.farmerId,
      millId: data.millId,

      slipNumber,

      slipDate: data.slipDate,

      quantity: data.quantity,

      pricePerQuintal:
        data.pricePerQuintal,

      expectedAmount,

      status:
        data.status ?? "GENERATED",
    },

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
  });
};