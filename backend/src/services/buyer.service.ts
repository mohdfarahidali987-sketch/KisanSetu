import { prisma } from "../config/prisma.js";

export const getNearbyMills = async () => {
  return prisma.mill.findMany({
    include: {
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
};

export const getNearbyKolhus = async () => {
  return prisma.kolhu.findMany({
    include: {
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
};