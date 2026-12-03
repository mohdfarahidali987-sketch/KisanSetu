import crypto from "node:crypto";
import { prisma } from "../config/prisma.js";

interface CreateSlipInput {
  farmerId: string;
  millId: string;
  quantity: number;
  pricePerQuintal: number;
  slipDate: Date;
  status?: "GENERATED" | "SCHEDULED";
}

const buildSlipNumber = (date: Date): string => {
  const yyyymmdd = date.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KS-${yyyymmdd}-${suffix}`;
};

export const getFarmerSlips = async (farmerId: string) => {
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

export const createSugarcaneSlip = async (data: CreateSlipInput) => {
  const expectedAmount = Number(
    (data.quantity * data.pricePerQuintal).toFixed(2)
  );

  const slipNumber = buildSlipNumber(data.slipDate);

  return prisma.sugarcaneSlip.create({
    data: {
      farmerId: data.farmerId,
      millId: data.millId,
      slipNumber,
      slipDate: data.slipDate,
      quantity: data.quantity,
      pricePerQuintal: data.pricePerQuintal,
      expectedAmount,
      status: data.status ?? "GENERATED",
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
