import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { preloadRoute } from "../services/routePrefetch";
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "../utils/error";

interface KolhuRate {
  id: string;
  crop: string;
  pricePerQuintal: number;
  transportRateKm: number;
}

interface Kolhu {
  id: string;
  name: string;
  village: string;
  district: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  rates: KolhuRate[];
}

export default function KolhuDashboard() {
  const navigate = useNavigate();

  const [kolhu, setKolhu] =
    useState<Kolhu | null>(null);

  const [price, setPrice] =
    useState("");

  const [transportRate, setTransportRate] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [updating, setUpdating] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // =================================
  // FETCH KOLHU PROFILE
  // =================================

  const fetchKolhu = async () => {
    try {
      const token =
        localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response =
        await api.get(
          "/kolhus/profile",
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

      const data =
        response.data.data;

      setKolhu(data);

      const rate =
        data?.rates?.[0];

      if (rate) {
        setPrice(
          String(
            rate.pricePerQuintal
          )
        );

        setTransportRate(
          String(
            rate.transportRateKm
          )
        );
      }

    } catch (err: unknown) {

      console.error(err);

      if (
        getApiErrorStatus(err) === 401
      ) {
        localStorage.removeItem(
          "token"
        );

        localStorage.removeItem(
          "user"
        );

        navigate("/login");

        return;
      }

      setError(
        getApiErrorMessage(err, "Failed to load Kolhu profile")
      );

    } finally {
      setLoading(false);
    }
  };

  // =================================
  // LOAD PROFILE
  // =================================

 useEffect(() => {
  const loadKolhu = async () => {
    try {
      const token =
        localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await api.get(
        "/kolhus/profile",
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data =
        response.data.data;

      setKolhu(data);

      const rate =
        data?.rates?.[0];

      if (rate) {
        setPrice(
          String(
            rate.pricePerQuintal
          )
        );

        setTransportRate(
          String(
            rate.transportRateKm
          )
        );
      }

    } catch (err: unknown) {
      console.error(err);

      if (
        getApiErrorStatus(err) === 401
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/login");
        return;
      }

      setError(
        getApiErrorMessage(err, "Failed to load Kolhu profile")
      );

    } finally {
      setLoading(false);
    }
  };

  loadKolhu();
}, [navigate]);

  // =================================
  // UPDATE RATE
  // =================================

  const handleUpdateRate = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    try {

      setUpdating(true);
      setError("");
      setSuccess("");

      const token =
        localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response =
        await api.put(
          "/kolhus/rate",
          {
            pricePerQuintal:
              Number(price),

            transportRateKm:
              Number(
                transportRate
              ),
          },
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

      setSuccess(
        response.data.message ||
          "Sugarcane rate updated successfully"
      );

      // Refresh profile
      await fetchKolhu();

    } catch (err: unknown) {

      console.error(err);

      setError(
        getApiErrorMessage(err, "Failed to update rate")
      );

    } finally {
      setUpdating(false);
    }
  };

  // =================================
  // LOGOUT
  // =================================

  const handleLogout = () => {

    localStorage.removeItem(
      "token"
    );

    localStorage.removeItem(
      "user"
    );

    navigate("/login");
  };

  // =================================
  // LOADING
  // =================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            🏭
          </div>

          <h2 className="text-2xl font-bold text-gray-800">
            Loading Kolhu Dashboard...
          </h2>

        </div>

      </div>
    );
  }

  // =================================
  // CURRENT RATE
  // =================================

  const currentRate =
    kolhu?.rates?.[0];

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">

          <div>

            <h1 className="text-3xl font-bold">
              🌾 KisanSetu
            </h1>

            <p className="text-green-100 mt-1">
              Kolhu Management Dashboard
            </p>

          </div>

          <div className="flex items-center gap-4">

            <button type="button" onMouseEnter={() => preloadRoute("/marketplace/buyer")} onFocus={() => preloadRoute("/marketplace/buyer")} onClick={() => navigate("/marketplace/buyer")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Marketplace</button>
            <button type="button" onMouseEnter={() => preloadRoute("/analytics")} onFocus={() => preloadRoute("/analytics")} onClick={() => navigate("/analytics")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Analytics</button>

            <span className="hidden md:block font-semibold">
              {kolhu?.name}
            </span>

            <button
              onClick={handleLogout}
              className="bg-green-800 hover:bg-green-900 px-5 py-3 rounded-lg font-semibold"
            >
              Logout
            </button>

          </div>

        </div>

      </nav>

      {/* ================= MAIN ================= */}

      <main className="max-w-7xl mx-auto px-6 py-10">

        {/* HEADER */}

        <div className="mb-10">

          <h2 className="text-4xl font-bold text-gray-900">
            🏭 Kolhu Dashboard
          </h2>

          <p className="text-lg text-gray-600 mt-3">
            Manage your Kolhu, sugarcane purchasing
            rates, and farmer Parchis.
          </p>

        </div>

        {/* ================= SUCCESS ================= */}

        {success && (

          <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl mb-6">

            ✅ {success}

          </div>

        )}

        {/* ================= ERROR ================= */}

        {error && (

          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6">

            ⚠️ {error}

          </div>

        )}

        {/* ================= PROFILE ================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7 mb-8">

          <div className="flex flex-col md:flex-row md:justify-between gap-6">

            <div>

              <p className="text-gray-500 text-sm">
                KOLHU PROFILE
              </p>

              <h2 className="text-3xl font-bold mt-2">
                {kolhu?.name}
              </h2>

              <p className="text-gray-600 mt-3">
                📍 {kolhu?.village},{" "}
                {kolhu?.district},{" "}
                {kolhu?.state}
              </p>

            </div>

            <div className="flex items-start">

              <span className="bg-green-100 text-green-700 px-5 py-3 rounded-full font-bold">
                KOLHU
              </span>

            </div>

          </div>

        </div>

        {/* ================= CURRENT RATE ================= */}

        <div className="grid md:grid-cols-2 gap-6 mb-8">

          <div className="bg-white rounded-2xl shadow-sm border p-7">

            <p className="text-gray-500 text-lg">
              Current Sugarcane Rate
            </p>

            <p className="text-4xl font-bold text-green-700 mt-3">
              ₹
              {currentRate
                ? currentRate.pricePerQuintal
                : 0}
            </p>

            <p className="text-gray-500 mt-2">
              per quintal
            </p>

          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-7">

            <p className="text-gray-500 text-lg">
              Transportation Rate
            </p>

            <p className="text-4xl font-bold text-blue-600 mt-3">
              ₹
              {currentRate
                ? currentRate.transportRateKm
                : 0}
            </p>

            <p className="text-gray-500 mt-2">
              per kilometer
            </p>

          </div>

        </div>

        {/* ================= UPDATE RATE ================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7 mb-8">

          <h2 className="text-2xl font-bold mb-6">
            💰 Update Sugarcane Rate
          </h2>

          <form
            onSubmit={
              handleUpdateRate
            }
            className="space-y-6"
          >

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Price per Quintal
              </label>

              <input
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(e) =>
                  setPrice(
                    e.target.value
                  )
                }
                placeholder="Enter price"
                className="w-full border rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Transportation Rate per Kilometer
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={
                  transportRate
                }
                onChange={(e) =>
                  setTransportRate(
                    e.target.value
                  )
                }
                placeholder="Enter transportation rate"
                className="w-full border rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            <button
              type="submit"
              disabled={updating}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-6 py-3 rounded-xl font-semibold"
            >

              {updating
                ? "Updating..."
                : "Update Rate"}

            </button>

          </form>

        </div>

        {/* ================= PARCHI ================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7">

          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">

            <div>

              <h2 className="text-2xl font-bold">
                🎫 Sugarcane Parchis
              </h2>

              <p className="text-gray-500 mt-2">
                Manage sugarcane Parchis
                generated by your Kolhu.
              </p>

            </div>

            <button
              onClick={() =>
                navigate(
                  "/kolhu/slips"
                )
              }
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-xl font-semibold"
            >
              Manage Parchis →
            </button>

          </div>

        </div>

      </main>

    </div>
  );
}
