import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getCachedApi } from "../services/requestCache";
import {
  closeListingApi,
  createListingApi,
  getMyListingsApi,
  getOrdersApi,
  updateListingApi,
} from "../services/marketplace";
import { MarketplaceNavbar } from "../components/MarketplaceNavbar";
import { ListingCard } from "../components/ListingCard";
import { ConfirmModal } from "../components/ConfirmModal";
import { getApiErrorMessage, getApiErrorStatus } from "../utils/error";
import type {
  CropType,
  ListingStatus,
  MarketplaceListing,
} from "../types/marketplace";

interface FarmerFarm {
  id: string;
  name: string;
  village: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
}

interface FarmerCrop {
  id: string;
  type: CropType;
  quantity: number;
  unit: string;
}

export default function FarmerMarketplace() {
  const navigate = useNavigate();

  const [farms, setFarms] = useState<FarmerFarm[]>([]);
  const [crops, setCrops] = useState<FarmerCrop[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);

  const [statusFilter, setStatusFilter] = useState<"ALL" | ListingStatus>(
    "ALL"
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Create / Edit form state
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [farmId, setFarmId] = useState("");
  const [cropId, setCropId] = useState("");
  const [cropType, setCropType] = useState<CropType>("SUGARCANE");
  const [quantity, setQuantity] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [harvestReadyDate, setHarvestReadyDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [description, setDescription] = useState("");

  // Close confirmation modal
  const [closeTarget, setCloseTarget] = useState<MarketplaceListing | null>(
    null
  );
  const [closing, setClosing] = useState(false);

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setError("");
      const [profileRes, listingsRes, ordersRes] = await Promise.all([
        getCachedApi<{ data: { farms?: FarmerFarm[]; crops?: FarmerCrop[] } }>("/farmer/profile"),
        getMyListingsApi({
          status: statusFilter === "ALL" ? undefined : statusFilter,
          page,
          limit: 6,
        }),
        getOrdersApi({ page: 1, limit: 1 }),
      ]);

      const profile = profileRes.data.data as {
        farms?: FarmerFarm[];
        crops?: FarmerCrop[];
      };

      const farmerFarms = profile.farms ?? [];
      setFarms(farmerFarms);
      setCrops(profile.crops ?? []);
      setListings(listingsRes.items);
      setTotalPages(listingsRes.pagination.totalPages);
      setOrdersTotal(ordersRes.pagination.total);

      if (farmerFarms.length > 0 && !farmId) {
        setFarmId(farmerFarms[0].id);
      }
    } catch (err: unknown) {
      if (getApiErrorStatus(err) === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
        return;
      }
      setError(getApiErrorMessage(err, "Failed to load farmer marketplace"));
    } finally {
      setLoading(false);
    }
  }, [navigate, statusFilter, page, farmId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingListingId(null);
    setCropId("");
    setCropType("SUGARCANE");
    setQuantity("");
    setExpectedPrice("");
    setHarvestReadyDate(new Date().toISOString().split("T")[0]);
    setDescription("");
  };

  const handleCropChange = (selectedCropId: string) => {
    setCropId(selectedCropId);
    const found = crops.find((c) => c.id === selectedCropId);
    if (found) {
      setCropType(found.type);
      if (!quantity) {
        setQuantity(String(found.quantity));
      }
    }
  };

  const handleStartEdit = (listing: MarketplaceListing) => {
    setEditingListingId(listing.id);
    setFarmId(listing.farmId);
    setCropId(listing.cropId || "");
    setCropType(listing.cropType);
    setQuantity(String(listing.quantity));
    setExpectedPrice(String(listing.expectedPricePerQuintal));
    setHarvestReadyDate(listing.harvestReadyDate.slice(0, 10));
    setDescription(listing.description || "");
    setSuccess("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const numQty = Number(quantity);
    const numPrice = Number(expectedPrice);

    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError("Please enter a valid positive quantity in quintals.");
      return;
    }

    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setError("Please enter a valid expected price per quintal.");
      return;
    }

    try {
      setSubmitting(true);

      if (editingListingId) {
        await updateListingApi(editingListingId, {
          quantity: numQty,
          expectedPricePerQuintal: numPrice,
          harvestReadyDate,
          description: description.trim() || null,
        });
        setSuccess("Listing updated successfully.");
      } else {
        if (!farmId) {
          setError("Please add and select a farm first.");
          return;
        }
        await createListingApi({
          farmId,
          cropId: cropId || undefined,
          cropType,
          quantity: numQty,
          expectedPricePerQuintal: numPrice,
          harvestReadyDate,
          description: description.trim() || undefined,
        });
        setSuccess("Marketplace listing published successfully!");
      }

      resetForm();
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to save marketplace listing"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmClose = async () => {
    if (!closeTarget) return;
    try {
      setClosing(true);
      setError("");
      await closeListingApi(closeTarget.id);
      setSuccess("Listing closed and any pending offers were notified.");
      setCloseTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to close listing"));
    } finally {
      setClosing(false);
    }
  };

  const selectedFarm = farms.find((f) => f.id === farmId);
  const activeListings = listings.filter(
    (l) => l.status === "OPEN" || l.status === "PARTIALLY_FILLED"
  );
  const totalAvailableQty = activeListings.reduce(
    (sum, item) => sum + item.remainingQuantity,
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100">
        <MarketplaceNavbar />
        <div className="flex items-center justify-center py-24">
          <p className="text-xl font-semibold text-gray-700">
            Loading Farmer Marketplace...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <MarketplaceNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
              🌾 Farmer Marketplace
            </h1>
            <p className="text-gray-600 mt-2">
              Publish available sugarcane quantities, compare offers from Sugar
              Mills & Kolhus, and confirm orders.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/marketplace/orders")}
            className="bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-xl font-semibold w-fit"
          >
            View My Orders ({ordersTotal}) →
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

        {/* SUMMARY STATS */}
        <div className="grid sm:grid-cols-3 gap-5 mb-8">
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <p className="text-sm text-gray-500">Active Listings (Page)</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {activeListings.length}
            </p>
          </div>
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <p className="text-sm text-gray-500">Available Quantity (Page)</p>
            <p className="text-3xl font-bold text-green-700 mt-1">
              {totalAvailableQty.toLocaleString("en-IN")} qtl
            </p>
          </div>
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <p className="text-sm text-gray-500">Confirmed Orders</p>
            <p className="text-3xl font-bold text-blue-700 mt-1">
              {ordersTotal}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          {/* CREATE / EDIT LISTING FORM */}
          <section className="lg:col-span-5 bg-white rounded-2xl shadow-sm border p-6 h-fit">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold text-gray-900">
                {editingListingId
                  ? "✏️ Edit Listing"
                  : "📢 Publish Crop Listing"}
              </h2>
              {editingListingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-sm text-gray-600 hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {farms.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
                <p className="font-semibold text-amber-900">
                  No farm registered yet
                </p>
                <p className="text-sm text-amber-800 mt-1">
                  Add your farm location before publishing a marketplace listing.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/farm")}
                  className="mt-4 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  Go to My Farm →
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {!editingListingId && (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Pickup Farm
                      </label>
                      <select
                        value={farmId}
                        onChange={(e) => setFarmId(e.target.value)}
                        className="w-full border border-gray-300 rounded-xl p-3 bg-white"
                        required
                      >
                        {farms.map((farm) => (
                          <option key={farm.id} value={farm.id}>
                            {farm.name} ({farm.village}, {farm.district})
                          </option>
                        ))}
                      </select>
                      {selectedFarm && (
                        <p className="text-xs text-gray-500 mt-1">
                          {selectedFarm.latitude !== null &&
                          selectedFarm.longitude !== null
                            ? `📍 GPS: ${selectedFarm.latitude.toFixed(
                                4
                              )}, ${selectedFarm.longitude.toFixed(4)}`
                            : "⚠️ No GPS coordinates saved on this farm (buyers won't see distance)"}
                        </p>
                      )}
                    </div>

                    {crops.length > 0 && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          Link Saved Crop (Optional)
                        </label>
                        <select
                          value={cropId}
                          onChange={(e) => handleCropChange(e.target.value)}
                          className="w-full border border-gray-300 rounded-xl p-3 bg-white"
                        >
                          <option value="">-- Enter manually --</option>
                          {crops.map((crop) => (
                            <option key={crop.id} value={crop.id}>
                              {crop.type} ({crop.quantity} {crop.unit})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Crop Type
                      </label>
                      <select
                        value={cropType}
                        onChange={(e) =>
                          setCropType(e.target.value as CropType)
                        }
                        className="w-full border border-gray-300 rounded-xl p-3 bg-white"
                      >
                        <option value="SUGARCANE">Sugarcane</option>
                        <option value="POTATO">Potato</option>
                        <option value="TOMATO">Tomato</option>
                        <option value="ONION">Onion</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Quantity (Quintal)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g. 500"
                      className="w-full border border-gray-300 rounded-xl p-3"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Expected ₹ / Quintal
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={expectedPrice}
                      onChange={(e) => setExpectedPrice(e.target.value)}
                      placeholder="e.g. 385"
                      className="w-full border border-gray-300 rounded-xl p-3"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Harvest Readiness Date
                  </label>
                  <input
                    type="date"
                    value={harvestReadyDate}
                    onChange={(e) => setHarvestReadyDate(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl p-3"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Description / Variety Notes
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Co-0238 sugarcane, clean harvest, road access available for trolley/truck"
                    className="w-full border border-gray-300 rounded-xl p-3"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-3 rounded-xl font-bold transition"
                >
                  {submitting
                    ? "Saving..."
                    : editingListingId
                      ? "Save Listing Changes"
                      : "Publish Listing"}
                </button>
              </form>
            )}
          </section>

          {/* MY LISTINGS */}
          <section className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-2xl shadow-sm border p-5 flex flex-wrap justify-between items-center gap-3">
              <h2 className="text-xl font-bold text-gray-900">
                My Marketplace Listings
              </h2>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "ALL" | ListingStatus);
                  setPage(1);
                }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="PARTIALLY_FILLED">Partially Filled</option>
                <option value="FILLED">Filled</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>

            {listings.length === 0 ? (
              <div className="bg-white rounded-2xl border shadow-sm p-10 text-center">
                <p className="text-5xl mb-3">🌾</p>
                <h3 className="text-xl font-bold text-gray-900">
                  No Listings Found
                </h3>
                <p className="text-gray-500 mt-2 text-sm">
                  Publish your available sugarcane quantity on the left to start
                  receiving offers from Sugar Mills and Kolhus.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {listings.map((listing) => {
                  const canModify =
                    listing.status === "OPEN" ||
                    listing.status === "PARTIALLY_FILLED";

                  return (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      actions={
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/marketplace/listings/${listing.id}/offers`)
                            }
                            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                          >
                            Compare Offers ({listing.offerCount ?? 0}) →
                          </button>

                          {canModify && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(listing)}
                                className="bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 rounded-lg text-sm font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setCloseTarget(listing)}
                                className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-4 py-2 rounded-lg text-sm font-semibold"
                              >
                                Close Listing
                              </button>
                            </>
                          )}
                        </>
                      }
                    />
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  ← Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  Next →
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <ConfirmModal
        open={closeTarget !== null}
        title="Close Marketplace Listing?"
        description="Closing this listing will stop new offers and automatically reject any remaining pending offers. Confirmed orders will not be affected."
        confirmLabel="Close Listing"
        confirmTone="red"
        loading={closing}
        onConfirm={() => void handleConfirmClose()}
        onCancel={() => setCloseTarget(null)}
      />
    </div>
  );
}
