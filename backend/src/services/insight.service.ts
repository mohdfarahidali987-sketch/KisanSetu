import { OfferStatus, Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { decimalToNumber, round2, toDecimal } from "../utils/decimal.js";

const median = (values: Prisma.Decimal[]): number | null => {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a.comparedTo(b));
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return decimalToNumber(
      round2(sorted[mid - 1].add(sorted[mid]).div(2))
    );
  }

  return decimalToNumber(sorted[mid]);
};

export const getSugarcanePriceInsight = async (quantity: number) => {
  const [millRates, kolhuRates, acceptedOffers] = await Promise.all([
    prisma.millRate.findMany({
      where: { crop: "SUGARCANE" },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { pricePerQuintal: true },
    }),
    prisma.kolhuRate.findMany({
      where: { crop: "SUGARCANE" },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { pricePerQuintal: true },
    }),
    prisma.purchaseOffer.findMany({
      where: { status: OfferStatus.ACCEPTED },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { offeredPricePerQuintal: true },
    }),
  ]);

  const published = [...millRates, ...kolhuRates].map((rate) =>
    toDecimal(rate.pricePerQuintal)
  );
  const accepted = acceptedOffers.map((offer) =>
    toDecimal(offer.offeredPricePerQuintal)
  );

  const publishedRateMedian = median(published);
  const acceptedOfferMedian = median(accepted);

  const useAccepted = accepted.length >= 3 && acceptedOfferMedian !== null;
  const recommendedPricePerQuintal = useAccepted
    ? acceptedOfferMedian
    : publishedRateMedian;

  const basis = useAccepted
    ? "accepted_offers"
    : publishedRateMedian !== null
      ? "published_rates"
      : "insufficient_data";

  const explanation =
    basis === "accepted_offers"
      ? `Recent accepted marketplace offers cluster around ₹${acceptedOfferMedian} per quintal. Published mill and kolhu rates are shown beside that so you can see whether an offer is above or below what farmers have actually accepted.`
      : basis === "published_rates"
        ? `There are not yet enough accepted offers to learn a marketplace price. The guide price is the median of the latest published sugarcane rates from mills and kolhus.`
        : "No published sugarcane rates or accepted offers are available yet, so a guide price cannot be calculated.";

  const estimatedGross =
    recommendedPricePerQuintal === null
      ? null
      : decimalToNumber(
          round2(toDecimal(recommendedPricePerQuintal).mul(quantity))
        );

  return {
    crop: "SUGARCANE",
    quantity,
    sampleSize: {
      millRates: millRates.length,
      kolhuRates: kolhuRates.length,
      acceptedOffers: accepted.length,
    },
    publishedRateMedian,
    acceptedOfferMedian,
    recommendedPricePerQuintal,
    estimatedGrossAtGuidePrice: estimatedGross,
    basis,
    explanation,
  };
};
