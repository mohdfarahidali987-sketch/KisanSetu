import { Prisma, TransportResponsibility } from "../generated/prisma/client.js";
import { calculateDistance } from "./distance.js";

export const toDecimal = (
  value: Prisma.Decimal | number | string
): Prisma.Decimal => {
  return value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value);
};

export const round2 = (value: Prisma.Decimal): Prisma.Decimal => {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
};

export const decimalToNumber = (
  value: Prisma.Decimal | number | string
): number => {
  return Number(toDecimal(value).toFixed(2));
};

export interface OfferFinancials {
  grossAmount: Prisma.Decimal;
  farmerTransportCost: Prisma.Decimal;
  netAmount: Prisma.Decimal;
}

export const computeOfferFinancials = (input: {
  offeredPricePerQuintal: Prisma.Decimal | number | string;
  requestedQuantity: Prisma.Decimal | number | string;
  transportCost: Prisma.Decimal | number | string;
  farmerTransportCost?: Prisma.Decimal | number | string;
  transportResponsibility: TransportResponsibility;
}): OfferFinancials => {
  const price = toDecimal(input.offeredPricePerQuintal);
  const qty = toDecimal(input.requestedQuantity);
  const totalTransport = round2(toDecimal(input.transportCost));

  const grossAmount = round2(price.mul(qty));

  let farmerExpense: Prisma.Decimal;
  if (input.transportResponsibility === TransportResponsibility.BUYER) {
    farmerExpense = new Prisma.Decimal(0);
  } else if (input.transportResponsibility === TransportResponsibility.FARMER) {
    farmerExpense = totalTransport;
  } else {
    farmerExpense = round2(
      toDecimal(input.farmerTransportCost ?? 0)
    );
  }

  const netAmount = round2(grossAmount.sub(farmerExpense));

  return {
    grossAmount,
    farmerTransportCost: farmerExpense,
    netAmount,
  };
};

export const estimateBuyerDistanceAndTransport = (input: {
  farmLat: number | null;
  farmLon: number | null;
  buyerLat: number | null;
  buyerLon: number | null;
  transportRateKm?: number | null;
}): {
  distanceKm: number | null;
  estimatedTransportCost: number | null;
} => {
  if (
    input.farmLat === null ||
    input.farmLon === null ||
    input.buyerLat === null ||
    input.buyerLon === null
  ) {
    return { distanceKm: null, estimatedTransportCost: null };
  }

  const distance = calculateDistance(
    input.farmLat,
    input.farmLon,
    input.buyerLat,
    input.buyerLon
  );
  const distanceKm = Number(distance.toFixed(2));

  if (
    input.transportRateKm === undefined ||
    input.transportRateKm === null
  ) {
    return { distanceKm, estimatedTransportCost: null };
  }

  const estimatedTransportCost = decimalToNumber(
    round2(new Prisma.Decimal(distance).mul(input.transportRateKm))
  );

  return { distanceKm, estimatedTransportCost };
};
