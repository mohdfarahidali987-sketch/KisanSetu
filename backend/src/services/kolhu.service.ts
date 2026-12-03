import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";

export const getMyKolhu = async (
  userId: string
) => {
  const kolhu =
    await prisma.kolhu.findUnique({
      where: {
        userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            role: true,
          },
        },
        rates: {
          where: {
            crop: "SUGARCANE",
          },
          orderBy: {
            updatedAt: "desc",
          },
          take: 1,
        },
      },
    });

  if (!kolhu) {
    throw new AppError(
      "Kolhu profile not found",
      404
    );
  }

  return kolhu;
};

export const updateSugarcaneRate =
  async (
    userId: string,
    pricePerQuintal: number,
    transportRateKm: number
  ) => {

    const kolhu =
      await prisma.kolhu.findUnique({
        where: {
          userId,
        },
      });

    if (!kolhu) {
      throw new AppError(
        "Kolhu profile not found",
        404
      );
    }

    return prisma.kolhuRate.upsert({
      where: {
        kolhuId_crop: {
          kolhuId: kolhu.id,
          crop: "SUGARCANE",
        },
      },

      update: {
        pricePerQuintal,
        transportRateKm,
      },

      create: {
        kolhuId: kolhu.id,
        crop: "SUGARCANE",
        pricePerQuintal,
        transportRateKm,
      },
    });
  };
  export const createKolhuProfile = async (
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
  const existingKolhu =
    await prisma.kolhu.findUnique({
      where: {
        userId,
      },
    });

  if (existingKolhu) {
    throw new AppError(
      "Kolhu profile already exists",
      400
    );
  }

  return prisma.kolhu.create({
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