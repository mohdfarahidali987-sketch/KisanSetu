import type { ReactNode } from "react";
import type { MarketplaceListing } from "../types/marketplace";
import { StatusBadge } from "./StatusBadge";

interface ListingCardProps {
  listing: MarketplaceListing;
  actions?: ReactNode;
  showBuyerDistance?: boolean;
}

export function ListingCard({
  listing,
  actions,
  showBuyerDistance = false,
}: ListingCardProps) {
  const harvestDate = new Date(listing.harvestReadyDate).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm border p-6 flex flex-col justify-between hover:shadow-md transition">
      <div>
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-green-700">
              🌾 {listing.cropType}
            </span>
            <h3 className="text-xl font-bold text-gray-900 mt-1">
              {listing.farm.name}
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              📍 {listing.farm.village}, {listing.farm.district},{" "}
              {listing.farm.state}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Farmer: {listing.farmer.name}
            </p>
          </div>

          <StatusBadge status={listing.status} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs text-gray-500">Available</p>
            <p className="font-bold text-gray-900 mt-0.5">
              {listing.remainingQuantity} / {listing.quantity} qtl
            </p>
          </div>

          <div className="bg-green-50 rounded-xl p-3">
            <p className="text-xs text-green-700">Expected Rate</p>
            <p className="font-bold text-green-800 mt-0.5">
              ₹{listing.expectedPricePerQuintal.toLocaleString("en-IN")}/qtl
            </p>
          </div>

          <div className="bg-gray-50 rounded-xl p-3 col-span-2 sm:col-span-1">
            <p className="text-xs text-gray-500">Harvest Ready</p>
            <p className="font-bold text-gray-900 mt-0.5">{harvestDate}</p>
          </div>
        </div>

        {showBuyerDistance &&
          (listing.distanceKm !== null ||
            listing.estimatedTransportCost !== null) && (
            <div className="mt-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-2.5 text-xs text-blue-900 flex flex-wrap gap-4">
              {listing.distanceKm !== null && (
                <span>
                  📏 Distance: <strong>{listing.distanceKm} km</strong>
                </span>
              )}
              {listing.estimatedTransportCost !== null && (
                <span>
                  🚚 Est. Transport:{" "}
                  <strong>
                    ₹{listing.estimatedTransportCost.toLocaleString("en-IN")}
                  </strong>
                </span>
              )}
            </div>
          )}

        {listing.description && (
          <p className="text-sm text-gray-600 mt-4 line-clamp-2">
            {listing.description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap gap-2.5 mt-5 pt-4 border-t">
          {actions}
        </div>
      )}
    </div>
  );
}
