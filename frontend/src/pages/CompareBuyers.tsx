import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getSugarcanePriceInsightApi, type SugarcanePriceInsight } from "../services/marketplace";
import { getApiErrorMessage } from "../utils/error";

interface Buyer {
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

type FilterType = "ALL" | "MILL" | "KOLHU";

export default function CompareBuyers() {
  const navigate = useNavigate();

  const [quantity, setQuantity] = useState(500);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [maxDistanceKm, setMaxDistanceKm] = useState("");
  const [minPricePerQuintal, setMinPricePerQuintal] = useState("");
  const [priceInsight, setPriceInsight] = useState<SugarcanePriceInsight | null>(null);

  // =========================
  // COMPARE BUYERS
  // =========================

  const compareBuyers = async () => {
    if (!quantity || quantity <= 0) {
      setError("Please enter a valid quantity.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await api.post(
        "/comparison",
        {
          quantity,
          maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
          minPricePerQuintal: minPricePerQuintal ? Number(minPricePerQuintal) : undefined,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result: Buyer[] =
        response.data.data || [];

      // Always sort by highest net earning
      result.sort(
        (a, b) => b.netAmount - a.netAmount
      );

      setBuyers(result);
      try {
        setPriceInsight(await getSugarcanePriceInsightApi(quantity));
      } catch {
        setPriceInsight(null);
      }
    } catch (error: unknown) {
      console.error(error);

      setError(
        getApiErrorMessage(error, "Unable to compare buyers")
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // FILTER BUYERS
  // =========================

  const filteredBuyers = useMemo(() => {
    if (filter === "ALL") {
      return buyers;
    }

    return buyers.filter(
      (buyer) =>
        buyer.buyerType === filter
    );
  }, [buyers, filter]);

  // =========================
  // BEST BUYERS
  // =========================

  const bestBuyer =
    buyers.length > 0
      ? buyers[0]
      : null;

  const mills = buyers.filter(
    (buyer) =>
      buyer.buyerType === "MILL"
  );

  const kolhus = buyers.filter(
    (buyer) =>
      buyer.buyerType === "KOLHU"
  );

  const bestMill =
    mills.length > 0
      ? mills.reduce((best, current) =>
          current.netAmount >
          best.netAmount
            ? current
            : best
        )
      : null;

  const bestKolhu =
    kolhus.length > 0
      ? kolhus.reduce((best, current) =>
          current.netAmount >
          best.netAmount
            ? current
            : best
        )
      : null;

  // =========================
  // FORMAT MONEY
  // =========================

  const money = (value: number) =>
    `₹${Number(value || 0).toLocaleString(
      "en-IN"
    )}`;

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

          <button
            onClick={() =>
              navigate("/dashboard")
            }
            className="text-2xl font-bold"
          >
            🌾 KisanSetu
          </button>

          <div className="flex gap-3">

            <button
              onClick={() =>
                navigate("/farm")
              }
              className="bg-green-800 hover:bg-green-900 px-4 py-2 rounded-lg"
            >
              My Farm
            </button>

            <button
              onClick={() =>
                navigate("/dashboard")
              }
              className="bg-green-800 hover:bg-green-900 px-4 py-2 rounded-lg"
            >
              Dashboard
            </button>

          </div>

        </div>

      </nav>

      {/* ================= MAIN ================= */}

      <main className="max-w-7xl mx-auto px-6 py-8">

        {/* ================= HEADER ================= */}

        <div className="mb-8">

          <h1 className="text-4xl font-bold text-gray-900">
            Compare Buyers 🏭
          </h1>

          <p className="text-gray-600 mt-2 text-lg">
            Compare sugar mills and kolhus
            based on rate, distance,
            transportation cost and net
            earning.
          </p>

        </div>

        {/* ================= QUANTITY ================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-6 mb-8">

          <h2 className="text-xl font-bold mb-4">
            🌾 Your Sugarcane
          </h2>

          <div className="flex flex-col md:flex-row gap-4">

            <div>

              <label className="block text-sm font-medium text-gray-600 mb-2">
                Quantity
              </label>

              <input
                type="number"
                value={quantity}
                min="1"
                onChange={(e) =>
                  setQuantity(
                    Number(e.target.value)
                  )
                }
                className="border border-gray-300 rounded-lg px-4 py-3 w-full md:w-64 outline-none focus:ring-2 focus:ring-green-500"
              />

            </div>

            <div className="flex items-end">

              <span className="pb-3 text-gray-600">
                Quintal
              </span>

            </div>

            <div className="flex items-end">

              <button
                onClick={compareBuyers}
                disabled={loading}
                className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-7 py-3 rounded-lg font-semibold"
              >
                {loading
                  ? "Comparing..."
                  : "Compare Buyers →"}
              </button>

            </div>

          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-600">Maximum buyer distance (km)
              <input type="number" min="1" max="5000" value={maxDistanceKm} onChange={(event) => setMaxDistanceKm(event.target.value)} className="mt-2 block w-full rounded-lg border px-4 py-3" placeholder="No distance limit" />
            </label>
            <label className="text-sm font-medium text-gray-600">Minimum buyer rate (₹ / quintal)
              <input type="number" min="0" max="100000" value={minPricePerQuintal} onChange={(event) => setMinPricePerQuintal(event.target.value)} className="mt-2 block w-full rounded-lg border px-4 py-3" placeholder="No minimum rate" />
            </label>
          </div>

          {error && (
            <div className="mt-5 bg-red-50 border border-red-200 text-red-600 p-4 rounded-lg">
              ⚠️ {error}
            </div>
          )}

        </div>

        {priceInsight && (
          <section className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Sugarcane price guide · {priceInsight.sampleSize.acceptedOffers} recent accepted offers</p>
            <h2 className="mt-2 text-xl font-bold text-gray-900">
              {priceInsight.recommendedPricePerQuintal === null
                ? "Price guide unavailable"
                : `₹${priceInsight.recommendedPricePerQuintal.toLocaleString("en-IN")} per quintal`}
            </h2>
            <p className="mt-1 text-sm text-gray-700">{priceInsight.explanation}</p>
            {priceInsight.estimatedGrossAtGuidePrice !== null && <p className="mt-2 text-sm font-semibold text-gray-800">Guide gross for {quantity.toLocaleString("en-IN")} qtl: ₹{priceInsight.estimatedGrossAtGuidePrice.toLocaleString("en-IN")}</p>}
          </section>
        )}

        {/* ================= RESULTS ================= */}

        {buyers.length > 0 && (

          <>

            {/* ================= BEST BUYER ================= */}

            {bestBuyer && (

              <div className="bg-green-700 text-white rounded-2xl p-7 mb-8">

                <div className="flex flex-col md:flex-row justify-between gap-6">

                  <div>

                    <p className="text-green-200 font-semibold">
                      🏆 RECOMMENDED BUYER
                    </p>

                    <h2 className="text-3xl font-bold mt-2">
                      {bestBuyer.buyerName}
                    </h2>

                    <p className="mt-2 text-green-100">
                      {bestBuyer.buyerType ===
                      "MILL"
                        ? "🏭 Sugar Mill"
                        : "🪵 Kolhu"}
                    </p>

                  </div>

                  <div className="text-left md:text-right">

                    <p className="text-green-200">
                      Estimated Net Earning
                    </p>

                    <p className="text-4xl font-bold mt-1">
                      {money(
                        bestBuyer.netAmount
                      )}
                    </p>

                  </div>

                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-7">

                  <div className="bg-white/10 rounded-xl p-4">

                    <p className="text-green-200 text-sm">
                      Rate
                    </p>

                    <p className="text-xl font-bold">
                      {money(
                        bestBuyer.pricePerQuintal
                      )}
                      <span className="text-sm">
                        /qtl
                      </span>
                    </p>

                  </div>

                  <div className="bg-white/10 rounded-xl p-4">

                    <p className="text-green-200 text-sm">
                      Distance
                    </p>

                    <p className="text-xl font-bold">
                      {bestBuyer.distanceKm} km
                    </p>

                  </div>

                  <div className="bg-white/10 rounded-xl p-4">

                    <p className="text-green-200 text-sm">
                      Transport
                    </p>

                    <p className="text-xl font-bold">
                      {money(
                        bestBuyer.transportCost
                      )}
                    </p>

                  </div>

                  <div className="bg-white/10 rounded-xl p-4">

                    <p className="text-green-200 text-sm">
                      Gross Amount
                    </p>

                    <p className="text-xl font-bold">
                      {money(
                        bestBuyer.grossAmount
                      )}
                    </p>

                  </div>

                </div>

              </div>
            )}

            {/* ================= BUYER TYPE SUMMARY ================= */}

            <div className="grid md:grid-cols-2 gap-6 mb-8">

              {/* BEST MILL */}

              <div className="bg-white border rounded-2xl shadow-sm p-6">

                <div className="text-4xl mb-3">
                  🏭
                </div>

                <h3 className="text-xl font-bold">
                  Best Sugar Mill
                </h3>

                {bestMill ? (

                  <>

                    <p className="text-lg font-semibold mt-3">
                      {bestMill.buyerName}
                    </p>

                    <p className="text-gray-500">
                      {money(
                        bestMill.pricePerQuintal
                      )}
                      /qtl
                    </p>

                    <div className="flex justify-between mt-4">

                      <span>
                        Net Earning
                      </span>

                      <strong className="text-green-700">
                        {money(
                          bestMill.netAmount
                        )}
                      </strong>

                    </div>

                  </>

                ) : (

                  <p className="text-gray-500 mt-3">
                    No sugar mills available.
                  </p>

                )}

              </div>

              {/* BEST KOLHU */}

              <div className="bg-white border rounded-2xl shadow-sm p-6">

                <div className="text-4xl mb-3">
                  🪵
                </div>

                <h3 className="text-xl font-bold">
                  Best Kolhu
                </h3>

                {bestKolhu ? (

                  <>

                    <p className="text-lg font-semibold mt-3">
                      {bestKolhu.buyerName}
                    </p>

                    <p className="text-gray-500">
                      {money(
                        bestKolhu.pricePerQuintal
                      )}
                      /qtl
                    </p>

                    <div className="flex justify-between mt-4">

                      <span>
                        Net Earning
                      </span>

                      <strong className="text-green-700">
                        {money(
                          bestKolhu.netAmount
                        )}
                      </strong>

                    </div>

                  </>

                ) : (

                  <p className="text-gray-500 mt-3">
                    No kolhus available.
                  </p>

                )}

              </div>

            </div>

            {/* ================= FILTER ================= */}

            <div className="bg-white border rounded-2xl p-5 mb-6">

              <div className="flex flex-wrap gap-3">

                <button
                  onClick={() =>
                    setFilter("ALL")
                  }
                  className={`px-5 py-2 rounded-lg font-semibold ${
                    filter === "ALL"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  All Buyers ({buyers.length})
                </button>

                <button
                  onClick={() =>
                    setFilter("MILL")
                  }
                  className={`px-5 py-2 rounded-lg font-semibold ${
                    filter === "MILL"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  🏭 Mills ({mills.length})
                </button>

                <button
                  onClick={() =>
                    setFilter("KOLHU")
                  }
                  className={`px-5 py-2 rounded-lg font-semibold ${
                    filter === "KOLHU"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  🪵 Kolhus ({kolhus.length})
                </button>

              </div>

            </div>

            {/* ================= ALL BUYERS ================= */}

            <h2 className="text-2xl font-bold mb-5">
              {filter === "ALL"
                ? "All Buyers"
                : filter === "MILL"
                ? "Sugar Mills"
                : "Kolhus"}
            </h2>

            <div className="space-y-5">

              {filteredBuyers.map(
                (buyer, index) => {

                  const transportPercentage =
                    buyer.grossAmount > 0
                      ? (
                          (buyer.transportCost /
                            buyer.grossAmount) *
                          100
                        ).toFixed(1)
                      : "0";

                  return (

                    <div
                      key={
                        buyer.buyerId
                      }
                      className="bg-white rounded-2xl shadow-sm border p-6"
                    >

                      {/* TOP */}

                      <div className="flex flex-col md:flex-row justify-between gap-4">

                        <div>

                          <div className="flex items-center gap-3 flex-wrap">

                            <h3 className="text-2xl font-bold">
                              {buyer.buyerName}
                            </h3>

                            {index === 0 &&
                              filter ===
                                "ALL" && (
                                <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-bold">
                                  🏆 Best
                                </span>
                              )}

                          </div>

                          <p className="text-gray-500 mt-2">

                            {buyer.buyerType ===
                            "MILL"
                              ? "🏭 Sugar Mill"
                              : "🪵 Kolhu"}

                          </p>

                        </div>

                        <div className="text-left md:text-right">

                          <p className="text-gray-500 text-sm">
                            Rate per Quintal
                          </p>

                          <p className="text-3xl font-bold">
                            {money(
                              buyer.pricePerQuintal
                            )}

                          </p>

                        </div>

                      </div>

                      {/* DETAILS */}

                      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-7">

                        <div className="bg-gray-50 rounded-xl p-4">

                          <p className="text-gray-500 text-sm">
                            Distance
                          </p>

                          <p className="font-bold text-lg">
                            {buyer.distanceKm} km
                          </p>

                        </div>

                        <div className="bg-gray-50 rounded-xl p-4">

                          <p className="text-gray-500 text-sm">
                            Transport Cost
                          </p>

                          <p className="font-bold text-lg">
                            {money(
                              buyer.transportCost
                            )}
                          </p>

                        </div>

                        <div className="bg-gray-50 rounded-xl p-4">

                          <p className="text-gray-500 text-sm">
                            Transport Impact
                          </p>

                          <p className="font-bold text-lg">
                            {transportPercentage}%
                          </p>

                        </div>

                        <div className="bg-gray-50 rounded-xl p-4">

                          <p className="text-gray-500 text-sm">
                            Gross Amount
                          </p>

                          <p className="font-bold text-lg">
                            {money(
                              buyer.grossAmount
                            )}
                          </p>

                        </div>

                        <div className="bg-green-50 rounded-xl p-4">

                          <p className="text-green-700 text-sm">
                            Net Earning
                          </p>

                          <p className="font-bold text-xl text-green-700">
                            {money(
                              buyer.netAmount
                            )}
                          </p>

                        </div>

                      </div>

                    </div>

                  );
                }
              )}

            </div>

          </>

        )}

        {/* ================= EMPTY STATE ================= */}

        {!loading &&
          buyers.length === 0 && (
            <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">

              <div className="text-6xl">
                🏭
              </div>

              <h2 className="text-2xl font-bold mt-4">
                Compare Sugar Mills
                & Kolhus
              </h2>

              <p className="text-gray-500 mt-2 max-w-xl mx-auto">
                Enter your sugarcane quantity
                above and we'll compare
                available buyers based on
                price, distance,
                transportation cost and
                expected net earning.
              </p>

            </div>
          )}

        {/* ================= FOOTER ACTIONS ================= */}

        <div className="flex flex-wrap gap-4 mt-10">

          <button
            onClick={() =>
              navigate("/farm")
            }
            className="bg-white border border-gray-300 hover:bg-gray-50 px-5 py-3 rounded-lg font-semibold"
          >
            ← My Farm
          </button>

          <button
            onClick={() =>
              navigate("/dashboard")
            }
            className="bg-gray-800 hover:bg-gray-900 text-white px-5 py-3 rounded-lg font-semibold"
          >
            Dashboard
          </button>

        </div>

      </main>

    </div>
  );
}
