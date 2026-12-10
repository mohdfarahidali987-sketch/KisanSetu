import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  browseListingsApi,
  getListingByIdApi,
  getMyOffersApi,
  submitOfferApi,
  withdrawOfferApi,
} from "../services/marketplace";
import { MarketplaceNavbar } from "../components/MarketplaceNavbar";
import { ListingCard } from "../components/ListingCard";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmModal } from "../components/ConfirmModal";
import { getApiErrorMessage, getApiErrorStatus } from "../utils/error";
import type {
  MarketplaceListing,
  OfferStatus,
  PurchaseOffer,
  TransportResponsibility,
} from "../types/marketplace";

export default function BuyerMarketplace() {
  const navigate = useNavigate();

  const [tab, setTab] = useState<"BROWSE" | "MY_OFFERS">("BROWSE");

  // Browse filters
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [minQuantity, setMinQuantity] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [browsePage, setBrowsePage] = useState(1);
  const [browseTotalPages, setBrowseTotalPages] = useState(1);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);

  // My offers
  const [offerFilter, setOfferFilter] = useState<"ALL" | OfferStatus>("ALL");
  const [offersPage, setOffersPage] = useState(1);
  const [offersTotalPages, setOffersTotalPages] = useState(1);
  const [myOffers, setMyOffers] = useState<PurchaseOffer[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Selected listing modal for details + submit offer
  const [selectedListing, setSelectedListing] =
    useState<MarketplaceListing | null>(null);
  const [offeredPrice, setOfferedPrice] = useState("");
  const [requestedQuantity, setRequestedQuantity] = useState("");
  const [transportResponsibility, setTransportResponsibility] =
    useState<TransportResponsibility>("BUYER");
  const [transportCost, setTransportCost] = useState("0");
  const [farmerTransportCost, setFarmerTransportCost] = useState("0");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingOffer, setSubmittingOffer] = useState(false);

  // Withdraw confirm
  const [withdrawTarget, setWithdrawTarget] = useState<PurchaseOffer | null>(
    null
  );
  const [withdrawing, setWithdrawing] = useState(false);

  const loadBrowse = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setError("");
      const data = await browseListingsApi({
        search: search.trim() || undefined,
        location: location.trim() || undefined,
        minQuantity: minQuantity ? Number(minQuantity) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sortBy,
        page: browsePage,
        limit: 8,
      });
      setListings(data.items);
      setBrowseTotalPages(data.pagination.totalPages);
    } catch (err: unknown) {
      if (getApiErrorStatus(err) === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
        return;
      }
      setError(getApiErrorMessage(err, "Failed to load marketplace listings"));
    } finally {
      setLoading(false);
    }
  }, [navigate, search, location, minQuantity, maxPrice, sortBy, browsePage]);

  const loadMyOffers = useCallback(async () => {
    try {
      setError("");
      const data = await getMyOffersApi({
        status: offerFilter === "ALL" ? undefined : offerFilter,
        page: offersPage,
        limit: 8,
      });
      setMyOffers(data.items);
      setOffersTotalPages(data.pagination.totalPages);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to load your offers"));
    } finally {
      setLoading(false);
    }
  }, [offerFilter, offersPage]);

  useEffect(() => {
    setLoading(true);
    if (tab === "BROWSE") {
      void loadBrowse();
    } else {
      void loadMyOffers();
    }
  }, [tab, loadBrowse, loadMyOffers]);

  const openListingDetails = async (listing: MarketplaceListing) => {
    setError("");
    setSuccess("");
    try {
      const detailed = await getListingByIdApi(listing.id);
      setSelectedListing(detailed);
      setOfferedPrice(String(detailed.expectedPricePerQuintal));
      setRequestedQuantity(String(detailed.remainingQuantity));
      setTransportResponsibility("BUYER");
      setTransportCost(
        detailed.estimatedTransportCost !== null
          ? String(detailed.estimatedTransportCost)
          : "0"
      );
      setFarmerTransportCost("0");
      setExpiresAt("");
      setNotes("");
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to load listing details"));
    }
  };

  const handleSubmitOffer = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedListing) return;

    const priceNum = Number(offeredPrice);
    const qtyNum = Number(requestedQuantity);
    const transportNum = Number(transportCost);
    const farmerShareNum = Number(farmerTransportCost);

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError("Please enter a valid offered price.");
      return;
    }

    if (
      !Number.isFinite(qtyNum) ||
      qtyNum <= 0 ||
      qtyNum > selectedListing.remainingQuantity
    ) {
      setError(
        `Requested quantity must be between 1 and ${selectedListing.remainingQuantity} qtl.`
      );
      return;
    }

    if (!Number.isFinite(transportNum) || transportNum < 0) {
      setError("Transport cost cannot be negative.");
      return;
    }

    try {
      setSubmittingOffer(true);
      setError("");

      await submitOfferApi(selectedListing.id, {
        offeredPricePerQuintal: priceNum,
        requestedQuantity: qtyNum,
        transportCost: transportNum,
        farmerTransportCost:
          transportResponsibility === "SHARED" ? farmerShareNum : undefined,
        transportResponsibility,
        notes: notes.trim() || undefined,
        expiresAt: expiresAt || undefined,
      });

      setSuccess("Purchase offer submitted successfully!");
      setSelectedListing(null);
      await loadBrowse();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to submit purchase offer"));
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleWithdrawConfirm = async () => {
    if (!withdrawTarget) return;
    try {
      setWithdrawing(true);
      setError("");
      await withdrawOfferApi(withdrawTarget.id);
      setSuccess("Purchase offer withdrawn.");
      setWithdrawTarget(null);
      await loadMyOffers();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to withdraw offer"));
    } finally {
      setWithdrawing(false);
    }
  };

  const previewGross =
    (Number(offeredPrice) || 0) * (Number(requestedQuantity) || 0);
  const previewFarmerExpense =
    transportResponsibility === "BUYER"
      ? 0
      : transportResponsibility === "FARMER"
        ? Number(transportCost) || 0
        : Number(farmerTransportCost) || 0;
  const previewNet = previewGross - previewFarmerExpense;

  return (
    <div className="min-h-screen bg-gray-100">
      <MarketplaceNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
              🏭 Buyer Marketplace
            </h1>
            <p className="text-gray-600 mt-2">
              Browse available farmer sugarcane listings, calculate transport,
              and submit purchase offers.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/marketplace/orders")}
            className="bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-xl font-semibold w-fit"
          >
            Active Orders →
          </button>
        </div>

        {/* TABS */}
        <div className="flex flex-wrap gap-3 mb-6">
          <button
            type="button"
            onClick={() => setTab("BROWSE")}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm ${
              tab === "BROWSE"
                ? "bg-green-700 text-white"
                : "bg-white border text-gray-700 hover:bg-gray-50"
            }`}
          >
            🌾 Browse Farmer Listings
          </button>

          <button
            type="button"
            onClick={() => setTab("MY_OFFERS")}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm ${
              tab === "MY_OFFERS"
                ? "bg-green-700 text-white"
                : "bg-white border text-gray-700 hover:bg-gray-50"
            }`}
          >
            📨 My Submitted Offers
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 mb-6">
            ✓ {success}
          </div>
        )}

        {tab === "BROWSE" && (
          <>
            {/* SEARCH & FILTER BAR */}
            <div className="bg-white rounded-2xl shadow-sm border p-5 mb-6">
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setBrowsePage(1);
                  }}
                  placeholder="Search farmer, farm, notes..."
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
                />

                <input
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setBrowsePage(1);
                  }}
                  placeholder="Village / District / State"
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
                />

                <input
                  type="number"
                  min="1"
                  value={minQuantity}
                  onChange={(e) => {
                    setMinQuantity(e.target.value);
                    setBrowsePage(1);
                  }}
                  placeholder="Min Qty (qtl)"
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
                />

                <input
                  type="number"
                  min="1"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setBrowsePage(1);
                  }}
                  placeholder="Max Expected ₹/qtl"
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
                />

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white"
                >
                  <option value="newest">Newest Listings</option>
                  <option value="price_asc">Lowest Price First</option>
                  <option value="price_desc">Highest Price First</option>
                  <option value="quantity_desc">Largest Quantity First</option>
                  <option value="harvest_asc">Earliest Harvest</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-16 text-gray-600 font-semibold">
                Loading available listings...
              </div>
            ) : listings.length === 0 ? (
              <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">
                <p className="text-5xl mb-3">🌾</p>
                <h2 className="text-xl font-bold text-gray-900">
                  No Matching Listings
                </h2>
                <p className="text-gray-500 mt-2 text-sm">
                  Try clearing your search or location filters.
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    showBuyerDistance
                    actions={
                      <button
                        type="button"
                        onClick={() => void openListingDetails(listing)}
                        className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold"
                      >
                        View Details & Submit Offer →
                      </button>
                    }
                  />
                ))}
              </div>
            )}

            {browseTotalPages > 1 && (
              <div className="flex justify-center items-center gap-3 mt-8">
                <button
                  type="button"
                  disabled={browsePage <= 1}
                  onClick={() => setBrowsePage((p) => p - 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  ← Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {browsePage} of {browseTotalPages}
                </span>
                <button
                  type="button"
                  disabled={browsePage >= browseTotalPages}
                  onClick={() => setBrowsePage((p) => p + 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}

        {tab === "MY_OFFERS" && (
          <>
            <div className="bg-white rounded-2xl shadow-sm border p-5 mb-6 flex flex-wrap justify-between items-center gap-3">
              <h2 className="text-lg font-bold text-gray-900">
                Your Submitted Offers
              </h2>
              <select
                value={offerFilter}
                onChange={(e) => {
                  setOfferFilter(e.target.value as "ALL" | OfferStatus);
                  setOffersPage(1);
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
                <option value="WITHDRAWN">Withdrawn</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </div>

            {loading ? (
              <div className="text-center py-16 text-gray-600 font-semibold">
                Loading your offers...
              </div>
            ) : myOffers.length === 0 ? (
              <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">
                <p className="text-5xl mb-3">📨</p>
                <h2 className="text-xl font-bold text-gray-900">
                  No Offers Submitted Yet
                </h2>
                <p className="text-gray-500 mt-2 text-sm">
                  Browse open farmer listings to submit your first purchase
                  offer.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-white rounded-2xl shadow-sm border p-6"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">
                          {offer.listing.farm.name} — {offer.listing.farmerName}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          📍 {offer.listing.farm.village},{" "}
                          {offer.listing.farm.district}
                        </p>
                      </div>
                      <StatusBadge status={offer.status} />
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-500">Offered Price</p>
                        <p className="font-bold">
                          ₹{offer.offeredPricePerQuintal.toLocaleString("en-IN")}
                          /qtl
                        </p>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-500">Quantity</p>
                        <p className="font-bold">
                          {offer.requestedQuantity} qtl
                        </p>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-500">Transport</p>
                        <p className="font-bold">
                          {offer.transportResponsibility} (₹
                          {offer.transportCost.toLocaleString("en-IN")})
                        </p>
                      </div>
                      <div className="bg-green-50 rounded-xl p-3">
                        <p className="text-xs text-green-700">Gross Amount</p>
                        <p className="font-bold text-green-800">
                          ₹{offer.grossAmount.toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-between items-center gap-3 mt-4 pt-4 border-t">
                      <span className="text-xs text-gray-500">
                        Submitted{" "}
                        {new Date(offer.createdAt).toLocaleDateString("en-IN")}
                      </span>

                      <div className="flex gap-2.5">
                        {offer.status === "PENDING" && !offer.isExpired && (
                          <button
                            type="button"
                            onClick={() => setWithdrawTarget(offer)}
                            className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-4 py-2 rounded-lg text-sm font-semibold"
                          >
                            Withdraw Offer
                          </button>
                        )}
                        {offer.order && (
                          <button
                            type="button"
                            onClick={() => navigate("/marketplace/orders")}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 px-4 py-2 rounded-lg text-sm font-semibold"
                          >
                            View Order {offer.order.orderNumber} →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {offersTotalPages > 1 && (
              <div className="flex justify-center items-center gap-3 mt-8">
                <button
                  type="button"
                  disabled={offersPage <= 1}
                  onClick={() => setOffersPage((p) => p - 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  ← Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {offersPage} of {offersTotalPages}
                </span>
                <button
                  type="button"
                  disabled={offersPage >= offersTotalPages}
                  onClick={() => setOffersPage((p) => p + 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* SUBMIT OFFER MODAL */}
      {selectedListing && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl border max-w-2xl w-full p-6 my-8">
            <div className="flex justify-between items-start gap-3 pb-4 border-b">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Submit Purchase Offer
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  {selectedListing.farm.name} ({selectedListing.farm.village},{" "}
                  {selectedListing.farm.district}) • Farmer:{" "}
                  {selectedListing.farmer.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                className="text-gray-500 hover:text-gray-800 font-bold text-xl"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 my-4 text-sm">
              <div className="bg-gray-50 p-3 rounded-xl">
                <p className="text-xs text-gray-500">Available</p>
                <p className="font-bold">
                  {selectedListing.remainingQuantity} qtl
                </p>
              </div>
              <div className="bg-gray-50 p-3 rounded-xl">
                <p className="text-xs text-gray-500">Expected Price</p>
                <p className="font-bold">
                  ₹{selectedListing.expectedPricePerQuintal}/qtl
                </p>
              </div>
              <div className="bg-blue-50 p-3 rounded-xl">
                <p className="text-xs text-blue-700">Distance / Est.</p>
                <p className="font-bold text-blue-900">
                  {selectedListing.distanceKm !== null
                    ? `${selectedListing.distanceKm} km`
                    : "N/A"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitOffer} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Offered Price (₹ / qtl)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={offeredPrice}
                    onChange={(e) => setOfferedPrice(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Requested Quantity (max {selectedListing.remainingQuantity}{" "}
                    qtl)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={selectedListing.remainingQuantity}
                    step="0.01"
                    value={requestedQuantity}
                    onChange={(e) => setRequestedQuantity(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Transportation Responsibility
                  </label>
                  <select
                    value={transportResponsibility}
                    onChange={(e) =>
                      setTransportResponsibility(
                        e.target.value as TransportResponsibility
                      )
                    }
                    className="w-full border border-gray-300 rounded-xl p-2.5 bg-white"
                  >
                    <option value="BUYER">Buyer Pays Transport</option>
                    <option value="FARMER">Farmer Pays Transport</option>
                    <option value="SHARED">Shared Cost</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Total Transport Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={transportCost}
                    onChange={(e) => setTransportCost(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                    required
                  />
                </div>
              </div>

              {transportResponsibility === "SHARED" && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Farmer's Share of Transport Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={Number(transportCost) || 0}
                    step="0.01"
                    value={farmerTransportCost}
                    onChange={(e) => setFarmerTransportCost(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                    required
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Offer Valid Until (Optional)
                  </label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Pickup schedule / weighing terms"
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                  />
                </div>
              </div>

              {/* LIVE PREVIEW */}
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-sm space-y-1">
                <div className="flex justify-between">
                  <span>Gross Value:</span>
                  <strong>₹{previewGross.toLocaleString("en-IN")}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Farmer Transport Expense:</span>
                  <strong>
                    {previewFarmerExpense === 0
                      ? "₹0 (Covered by Buyer)"
                      : `-₹${previewFarmerExpense.toLocaleString("en-IN")}`}
                  </strong>
                </div>
                <div className="flex justify-between text-base text-green-800 pt-1 border-t border-green-200">
                  <span className="font-semibold">
                    Estimated Farmer Net Earnings:
                  </span>
                  <strong>₹{previewNet.toLocaleString("en-IN")}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedListing(null)}
                  className="px-4 py-2.5 border rounded-xl text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOffer}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-6 py-2.5 rounded-xl text-sm font-bold"
                >
                  {submittingOffer ? "Submitting..." : "Submit Offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={withdrawTarget !== null}
        title="Withdraw Purchase Offer?"
        description="Are you sure you want to withdraw this pending offer? The farmer will be notified."
        confirmLabel="Withdraw Offer"
        confirmTone="red"
        loading={withdrawing}
        onConfirm={() => void handleWithdrawConfirm()}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}
