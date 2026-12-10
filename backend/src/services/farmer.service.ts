import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/errors.js";

export const getFarmerProfile = async (userId: string) => {
  const farmer = await prisma.farmer.findUnique({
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
      farms: true,
      crops: true,
    },
  });

  if (!farmer) {
    throw new AppError("Farmer profile not found", 404);
  }

  return farmer;
};

export const addFarm = async (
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
  const farmer = await prisma.farmer.findUnique({
    where: {
      userId,
    },
  });

  if (!farmer) {
    throw new AppError("Farmer profile not found", 404);
  }

  return prisma.farm.create({
    data: {
      farmerId: farmer.id,
      ...data,
    },
  });
};

export const updateFarm = async (
  userId: string,
  farmId: string,
  data: {
    name: string;
    village: string;
    district: string;
    state: string;
    latitude?: number;
    longitude?: number;
  }
) => {
  const farm = await prisma.farm.findUnique({
    where: { id: farmId },
    include: { farmer: { select: { userId: true } } },
  });

  if (!farm) {
    throw new AppError("Farm not found", 404);
  }
  if (farm.farmer.userId !== userId) {
    throw new AppError("You can only update your own farm", 403);
  }

  return prisma.farm.update({
    where: { id: farmId },
    data: {
      ...data,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
    },
  });
};

export const addCrop = async (
  userId: string,
  data: {
    type: "SUGARCANE" | "TOMATO" | "POTATO" | "ONION" | "OTHER";
    quantity: number;
  }
) => {
  const farmer = await prisma.farmer.findUnique({
    where: {
      userId,
    },
  });

  if (!farmer) {
    throw new AppError("Farmer profile not found", 404);
  }

  return prisma.crop.create({
    data: {
      farmerId: farmer.id,
      type: data.type,
      quantity: data.quantity,
    },
  });
};
