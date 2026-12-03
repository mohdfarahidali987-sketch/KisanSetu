import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";

export const getMyMill = async (
  userId: string
) => {
  return prisma.mill.findUnique({
    where: {
      userId,
    },
    include: {
      rates: {
        where: {
          crop: "SUGARCANE",
        },
        orderBy: {
          updatedAt: "desc",
        },
      },
    },
  });
};

export const updateSugarcaneRate = async (
  userId: string,
  pricePerQuintal: number,
  transportRateKm: number
) => {
  const mill = await prisma.mill.findUnique({
    where: {
      userId,
    },
  });

  if (!mill) {
    throw new AppError("Mill profile not found", 404);
  }

  const existingRate =
    await prisma.millRate.findFirst({
      where: {
        millId: mill.id,
        crop: "SUGARCANE",
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

  if (existingRate) {
    return prisma.millRate.update({
      where: {
        id: existingRate.id,
      },
      data: {
        pricePerQuintal,
        transportRateKm,
      },
    });
  }

  return prisma.millRate.create({
    data: {
      millId: mill.id,
      crop: "SUGARCANE",
      pricePerQuintal,
      transportRateKm,
    },
  });
};
export const createMillProfile = async (
  userId: string,
  data: {
    name: string;
    village: string;
    district: string;
    state: string;
    latitude?: number;
    longitude?: number;
  }
) => {
  return prisma.mill.create({
    data: {
      userId,

      name: data.name,
      village: data.village,
      district: data.district,
      state: data.state,

      latitude: data.latitude,
      longitude: data.longitude,
    },
  });
};