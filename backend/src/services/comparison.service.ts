import { prisma } from "../config/prisma.js";
import { calculateDistance } from "../utils/distance.js";
import { AppError } from "../utils/errors.js";

interface ComparisonResult {
  buyerType: "MILL" | "KOLHU";
  buyerId: string;
  buyerName: string;

  pricePerQuintal: number;
  quantity: number;

  distanceKm: number;
  transportCost: number;

  grossAmount: number;
  netAmount: number;
}

export const compareBuyers = async (
  farmerId: string,
  quantity: number
): Promise<ComparisonResult[]> => {

  // --------------------------------
  // 1. Find farmer and farm location
  // --------------------------------

  const farmer =
    await prisma.farmer.findUnique({
      where: {
        id: farmerId,
      },
      include: {
        farms: true,
      },
    });

  if (
    !farmer ||
    farmer.farms.length === 0
  ) {
    throw new AppError(
      "Farmer does not have a farm",
      400
    );
  }

  // For now we use the farmer's first farm.
  const farm = farmer.farms[0];

  if (
    farm.latitude === null ||
    farm.longitude === null
  ) {
    throw new AppError(
      "Farm location is required for comparison",
      400
    );
  }

  // --------------------------------
  // 2. Get sugar mills
  // --------------------------------

  const mills =
    await prisma.mill.findMany({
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

  // --------------------------------
  // 3. Get kolhus
  // --------------------------------

  const kolhus =
    await prisma.kolhu.findMany({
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

  const results: ComparisonResult[] =
    [];

  // =================================
  // 4. COMPARE SUGAR MILLS
  // =================================

  for (const mill of mills) {

    const rate = mill.rates[0];

    // Skip incomplete buyers
    if (
      !rate ||
      mill.latitude === null ||
      mill.longitude === null
    ) {
      continue;
    }

    // Calculate GPS distance
    const distance = calculateDistance(
      farm.latitude,
      farm.longitude,
      mill.latitude,
      mill.longitude
    );

    // --------------------------------
    // Gross earning
    // --------------------------------

    const grossAmount =
      quantity *
      rate.pricePerQuintal;

    // --------------------------------
    // Transportation
    // --------------------------------

    const transportCost =
      distance *
      rate.transportRateKm;

    // --------------------------------
    // Net earning
    // --------------------------------

    const netAmount =
      grossAmount -
      transportCost;

    results.push({
      buyerType: "MILL",

      buyerId: mill.id,

      buyerName: mill.name,

      pricePerQuintal:
        rate.pricePerQuintal,

      quantity,

      distanceKm: Number(
        distance.toFixed(2)
      ),

      transportCost: Number(
        transportCost.toFixed(2)
      ),

      grossAmount: Number(
        grossAmount.toFixed(2)
      ),

      netAmount: Number(
        netAmount.toFixed(2)
      ),
    });
  }

  // =================================
  // 5. COMPARE KOLHUS
  // =================================

  for (const kolhu of kolhus) {

    const rate = kolhu.rates[0];

    // Skip incomplete buyers
    if (
      !rate ||
      kolhu.latitude === null ||
      kolhu.longitude === null
    ) {
      continue;
    }

    // Calculate GPS distance
    const distance = calculateDistance(
      farm.latitude,
      farm.longitude,
      kolhu.latitude,
      kolhu.longitude
    );

    // --------------------------------
    // Gross earning
    // --------------------------------

    const grossAmount =
      quantity *
      rate.pricePerQuintal;

    // --------------------------------
    // Transportation
    // --------------------------------

    const transportCost =
      distance *
      rate.transportRateKm;

    // --------------------------------
    // Net earning
    // --------------------------------

    const netAmount =
      grossAmount -
      transportCost;

    results.push({
      buyerType: "KOLHU",

      buyerId: kolhu.id,

      buyerName: kolhu.name,

      pricePerQuintal:
        rate.pricePerQuintal,

      quantity,

      distanceKm: Number(
        distance.toFixed(2)
      ),

      transportCost: Number(
        transportCost.toFixed(2)
      ),

      grossAmount: Number(
        grossAmount.toFixed(2)
      ),

      netAmount: Number(
        netAmount.toFixed(2)
      ),
    });
  }

  // =================================
  // 6. BEST BUYER FIRST
  // =================================

  results.sort(
    (a, b) =>
      b.netAmount - a.netAmount
  );

  return results;
};