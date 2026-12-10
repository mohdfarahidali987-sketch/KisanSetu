import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  acceptOfferApi,
  getListingOffersApi,
  rejectOfferApi,
} from "../services/marketplace";
import { MarketplaceNavbar } from "../components/MarketplaceNavbar";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmModal } from "../components/ConfirmModal";
import { getApiErrorMessage, getApiErrorStatus } from "../utils/error";
import type { MarketplaceListing, PurchaseOffer } from "../types/marketplace";

export default function ListingOffers() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [listing, setListing] = useState<MarketplaceListing | null>(null);
  const [offers, setOffers] = useState<PurchaseOffer[]>([]);
  const [sortBy, setSortBy] = useState<
    "net_desc" | "price_desc" | "quantity_desc" | "newest"
  >("net_desc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [pendingAction, setPendingAction] = useState<{
    type: "ACCEPT" | "REJECT";
    offer: PurchaseOffer;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  const loadOffers = useCallback(async () => {
    if (!id) return;
    try {
      setError("");
      const data = await getListingOffersApi(id, sortBy);
      setListing(data.listing);
      setOffers(data.offers);
    } catch (err: unknown) {
      if (getApiErrorStatus(err) === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
        return;
      }
      setError(getApiErrorMessage(err, "Failed to load offers for listing"));
    } finally {
      setLoading(false);
    }
  }, [id, sortBy, navigate]);

  useEffect(() => {
    void loadOffers();
  }, [loadOffers]);

  const bestPendingOfferId = useMemo(() => {
    const active = offers.filter((o) => o.status === "PENDING" && !o.isExpired);
    if (active.length === 0) return null;
    return active.reduce((best, cur) =>
      cur.expectedNetEarnings > best.expectedNetEarnings ? cur : best
    ).id;
  }, [offers]);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    try {
      setProcessing(true);
      setError("");
      setSuccess("");

      if (pendingAction.type === "ACCEPT") {
        const order = await acceptOfferApi(pendingAction.offer.id);
        setSuccess(
          `Offer accepted! Confirmed Order ${order.orderNumber} for ${order.agreedQuantity} qtl (Net ₹${order.netAmount.toLocaleString("en-IN")}).`
        );
      } else {
        await rejectOfferApi(pendingAction.offer.id);
        setSuccess("Purchase offer rejected.");
      }

      setPendingAction(null);
      await loadOffers();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to process offer"));
      setPendingAction(null);
    } finally {
      setProcessing(false);
    }
  };

  const money = (value: number) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100">
        <MarketplaceNavbar />
        <div className="flex items-center justify-center py-24">
          <p className="text-xl font-semibold text-gray-700">
            Loading Purchase Offers...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <MarketplaceNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <button
            type="button"
            onClick={() => navigate("/marketplace/farmer")}
            className="text-green-700 font-semibold hover:underline"
          >
            ← Back to My Listings
          </button>

          <button
            type="button"
            onClick={() => navigate("/marketplace/orders")}
            className="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg text-sm font-semibold"
          >
            View Confirmed Orders →
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 mb-6 flex flex-wrap justify-between items-center gap-3">
            <span>✓ {success}</span>
            <button
              type="button"
              onClick={() => navigate("/marketplace/orders")}
              className="text-sm font-bold underline"
            >
              Go to Orders →
            </button>
          </div>
        )}

        {listing && (
          <div className="bg-white rounded-2xl shadow-sm border p-6 mb-8">
            <div className="flex flex-wrap justify-between items-start gap-4">
              <div>
                <span className="text-xs font-semibold text-green-700 uppercase">
                  🌾 {listing.cropType} Listing
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  {listing.farm.name} — Offer Comparison
                </h1>
                <p className="text-sm text-gray-600 mt-1">
                  📍 {listing.farm.village}, {listing.farm.district},{" "}
                  {listing.farm.state}
                </p>
              </div>
              <StatusBadge status={listing.status} />
            </div>

            <div className="grid sm:grid-cols-3 gap-4 mt-5">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500">Remaining / Total</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {listing.remainingQuantity} / {listing.quantity} qtl
                </p>
              </div>
              <div className="bg-green-50 rounded-xl p-4">
                <p className="text-xs text-green-700">Your Expected Price</p>
                <p className="text-xl font-bold text-green-800 mt-1">
                  {money(listing.expectedPricePerQuintal)}/qtl
                </p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500">Total Offers Received</p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {offers.length}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SORT BAR */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <h2 className="text-xl font-bold text-gray-900">
            Compare Buyer Offers
          </h2>

          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium">
              Sort by:
            </label>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | "net_desc"
                    | "price_desc"
                    | "quantity_desc"
                    | "newest"
                )
              }
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="net_desc">Highest Net Earnings</option>
              <option value="price_desc">Highest Price / Quintal</option>
              <option value="quantity_desc">Highest Quantity</option>
              <option value="newest">Newest First</option>
            </select>
          </div>
        </div>

        {offers.length === 0 ? (
          <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">
            <p className="text-5xl mb-3">🤝</p>
            <h3 className="text-xl font-bold text-gray-900">
              No Offers Received Yet
            </h3>
            <p className="text-gray-500 mt-2 text-sm">
              Sugar Mills and Kolhu owners browsing the marketplace will submit
              purchase offers here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {offers.map((offer) => {
              const isBest = offer.id === bestPendingOfferId;
              const canRespond =
                offer.status === "PENDING" &&
                !offer.isExpired &&
                listing &&
                (listing.status === "OPEN" ||
                  listing.status === "PARTIALLY_FILLED") &&
                offer.requestedQuantity <= listing.remainingQuantity;

              const exceedsRemaining =
                offer.status === "PENDING" &&
                listing !== null &&
                offer.requestedQuantity > listing.remainingQuantity;

              return (
                <div
                  key={offer.id}
                  className={`bg-white rounded-2xl shadow-sm border p-6 ${
                    isBest ? "border-green-600 ring-1 ring-green-500" : ""
                  }`}
                >
                  <div className="flex flex-wrap justify-between items-start gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-2xl">
                          {offer.buyerType === "MILL" ? "🏭" : "🪵"}
                        </span>
                        <h3 className="text-xl font-bold text-gray-900">
                          {offer.buyerName}
                        </h3>
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-gray-100 text-gray-700">
                          {offer.buyerType}
                        </span>
                        {isBest && (
                          <span className="bg-green-100 text-green-800 text-xs font-bold px-3 py-1 rounded-full">
                            🏆 Best Net Offer
                          </span>
                        )}
                      </div>

                      {offer.buyerLocation && (
                        <p className="text-sm text-gray-600 mt-1">
                          📍 {offer.buyerLocation.village},{" "}
                          {offer.buyerLocation.district},{" "}
                          {offer.buyerLocation.state}
                          {offer.distanceKm !== null &&
                            ` • ${offer.distanceKm} km away`}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge status={offer.status} />
                    </div>
                  </div>

                  {/* CALCULATION BREAKDOWN */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-5">
                    <div className="bg-gray-50 rounded-xl p-3.5">
                      <p className="text-xs text-gray-500">Offered Rate</p>
                      <p className="text-lg font-bold text-gray-900 mt-0.5">
                        {money(offer.offeredPricePerQuintal)}/qtl
                      </p>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-3.5">
                      <p className="text-xs text-gray-500">Offered Quantity</p>
                      <p className="text-lg font-bold text-gray-900 mt-0.5">
                        {offer.requestedQuantity} qtl
                      </p>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-3.5">
                      <p className="text-xs text-gray-500">Gross Amount</p>
                      <p className="text-lg font-bold text-gray-900 mt-0.5">
                        {money(offer.grossAmount)}
                      </p>
                    </div>

                    <div className="bg-blue-50 rounded-xl p-3.5">
                      <p className="text-xs text-blue-800">
                        Transport ({offer.transportResponsibility})
                      </p>
                      <p className="text-lg font-bold text-blue-900 mt-0.5">
                        {offer.farmerTransportCost === 0
                          ? "₹0 (Buyer Pays)"
                          : `-${money(offer.farmerTransportCost)}`}
                      </p>
                    </div>

                    <div className="bg-green-50 border border-green-200 rounded-xl p-3.5">
                      <p className="text-xs text-green-700 font-semibold">
                        Expected Net Earnings
                      </p>
                      <p className="text-xl font-bold text-green-800 mt-0.5">
                        {money(offer.expectedNetEarnings)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-4 mt-4 pt-4 border-t text-xs text-gray-500">
                    <div className="space-y-1">
                      <p>
                        Validity:{" "}
                        {offer.expiresAt
                          ? new Date(offer.expiresAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )
                          : "No expiry set"}
                      </p>
                      {offer.notes && (
                        <p className="text-gray-700">Note: {offer.notes}</p>
                      )}
                      {exceedsRemaining && (
                        <p className="text-red-600 font-semibold">
                          ⚠️ Requested quantity exceeds remaining listing
                          quantity ({listing?.remainingQuantity} qtl).
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {canRespond && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "ACCEPT", offer })
                            }
                            className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold"
                          >
                            ✓ Accept & Create Order
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "REJECT", offer })
                            }
                            className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-4 py-2.5 rounded-lg text-sm font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {offer.order && (
                        <button
                          type="button"
                          onClick={() => navigate("/marketplace/orders")}
                          className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 px-4 py-2 rounded-lg text-sm font-semibold"
                        >
                          Order {offer.order.orderNumber} →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <ConfirmModal
        open={pendingAction !== null}
        title={
          pendingAction?.type === "ACCEPT"
            ? "Accept Purchase Offer?"
            : "Reject Purchase Offer?"
        }
        description={
          pendingAction?.type === "ACCEPT"
            ? `You are confirming an order with ${pendingAction.offer.buyerName} for ${pendingAction.offer.requestedQuantity} qtl at ₹${pendingAction.offer.offeredPricePerQuintal}/qtl. Expected net earnings: ₹${pendingAction.offer.expectedNetEarnings.toLocaleString("en-IN")}.`
            : `Are you sure you want to decline ${pendingAction?.offer.buyerName}'s offer?`
        }
        confirmLabel={
          pendingAction?.type === "ACCEPT"
            ? "Confirm & Create Order"
            : "Reject Offer"
        }
        confirmTone={pendingAction?.type === "ACCEPT" ? "green" : "red"}
        loading={processing}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
