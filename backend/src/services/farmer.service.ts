import { prisma } from "../config/prisma.js";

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
    throw new Error("Farmer profile not found");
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
    throw new Error("Farmer profile not found");
  }

  return prisma.farm.create({
    data: {
      farmerId: farmer.id,
      ...data,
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
    throw new Error("Farmer profile not found");
  }

  return prisma.crop.create({
    data: {
      farmerId: farmer.id,
      type: data.type,
      quantity: data.quantity,
    },
  });
};