import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import axios from "axios";
import { preloadRoute } from "../services/routePrefetch";

interface MillRate {
  id: string;
  crop: string;
  pricePerQuintal: number;
  transportRateKm: number;
}

interface Mill {
  id: string;
  userId: string;
  name: string;
  village: string;
  district: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  rates?: MillRate[];
}

export default function MillDashboard() {
  const navigate = useNavigate();

  const [mill, setMill] = useState<Mill | null>(null);

  const [pricePerQuintal, setPricePerQuintal] =
    useState("");

  const [transportRateKm, setTransportRateKm] =
    useState("");

  // Parchi
  const [farmerId, setFarmerId] = useState("");
  const [quantity, setQuantity] = useState("");

  const [slipDate, setSlipDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [creatingSlip, setCreatingSlip] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const token = localStorage.getItem("token");

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  // =====================================
  // LOGOUT
  // =====================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // =====================================
  // FETCH MILL PROFILE
  // =====================================

  const fetchMillProfile = async () => {
    const loadMillProfile = async () => {
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get(
          "/mills/profile",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = response.data.data;
        setMill(data);

        if (data.rates && data.rates.length > 0) {
          const rate = data.rates[0];
          setPricePerQuintal(String(rate.pricePerQuintal));
          setTransportRateKm(String(rate.transportRateKm));
        }
      } catch (loadError: unknown) {
        console.error(loadError);

        if (
          axios.isAxiosError(loadError) &&
          (loadError.response?.status === 401 ||
            loadError.response?.status === 403)
        ) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login");
          return;
        }

        setError(
          axios.isAxiosError<{ message?: string }>(loadError)
            ? loadError.response?.data?.message || "Failed to load mill profile"
            : "Failed to load mill profile"
        );
      } finally {
        setLoading(false);
      }
    };

    void loadMillProfile();
  };

  // =====================================
  // UPDATE RATE
  // =====================================

  const handleRateUpdate = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    try {
      setUpdating(true);
      setError("");
      setSuccess("");

      const price = Number(pricePerQuintal);
      const transport = Number(transportRateKm);

      if (price <= 0) {
        setError(
          "Sugarcane price must be greater than 0"
        );
        return;
      }

      if (transport < 0) {
        setError(
          "Transportation rate cannot be negative"
        );
        return;
      }

      await api.put(
        "/mills/rate",
        {
          pricePerQuintal: price,
          transportRateKm: transport,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setSuccess(
        "💰 Sugarcane rate updated successfully"
      );

      await fetchMillProfile();
    } catch (error: unknown) {
      console.error(error);

      setError(
        axios.isAxiosError<{ message?: string }>(error)
          ? error.response?.data?.message || "Failed to update rate"
          : "Failed to update rate"
      );
    } finally {
      setUpdating(false);
    }
  };

  // =====================================
  // CREATE PARCHI
  // =====================================

  const handleCreateSlip = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    try {
      setCreatingSlip(true);
      setError("");
      setSuccess("");

      if (!token) {
        navigate("/login");
        return;
      }

      if (!mill) {
        setError(
          "Mill profile is not loaded"
        );
        return;
      }

      if (!farmerId.trim()) {
        setError(
          "Please enter Farmer ID"
        );
        return;
      }

      const q = Number(quantity);
      const price = Number(pricePerQuintal);

      if (q <= 0) {
        setError(
          "Quantity must be greater than 0"
        );
        return;
      }

      if (price <= 0) {
        setError(
          "Please set a valid sugarcane rate first"
        );
        return;
      }

      await api.post(
        "/slips",
        {
          farmerId: farmerId.trim(),
          millId: mill.id,
          quantity: q,
          pricePerQuintal: price,
          slipDate,
          status: "GENERATED",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setSuccess(
        "🎫 Sugarcane Parchi created successfully"
      );

      // Clear form
      setFarmerId("");
      setQuantity("");
    } catch (error: unknown) {
      console.error(error);

      setError(
        axios.isAxiosError<{ message?: string }>(error)
          ? error.response?.data?.message || "Failed to create sugarcane Parchi"
          : "Failed to create sugarcane Parchi"
      );
    } finally {
      setCreatingSlip(false);
    }
  };

  // =====================================
  // CLEAR PARCHI FORM
  // =====================================

  const clearSlipForm = () => {
    setFarmerId("");
    setQuantity("");

    setSlipDate(
      new Date().toISOString().split("T")[0]
    );

    setError("");
  };

  // =====================================
  // FETCH ON PAGE LOAD
  // =====================================

  useEffect(() => {
    const loadMillProfile = async () => {
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get(
          "/mills/profile",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = response.data.data;
        setMill(data);

        if (data.rates && data.rates.length > 0) {
          const rate = data.rates[0];
          setPricePerQuintal(String(rate.pricePerQuintal));
          setTransportRateKm(String(rate.transportRateKm));
        }
      } catch (loadError: unknown) {
        console.error(loadError);

        if (
          axios.isAxiosError(loadError) &&
          (loadError.response?.status === 401 ||
            loadError.response?.status === 403)
        ) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login");
          return;
        }

        setError(
          axios.isAxiosError<{ message?: string }>(loadError)
            ? loadError.response?.data?.message || "Failed to load mill profile"
            : "Failed to load mill profile"
        );
      } finally {
        setLoading(false);
      }
    };

    void loadMillProfile();
  }, [navigate, token]);

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            🏭
          </div>

          <p className="text-xl font-semibold text-gray-700">
            Loading Mill Dashboard...
          </p>

        </div>

      </div>
    );
  }

  // =====================================
  // UI
  // =====================================

  return (
    <div className="min-h-screen bg-gray-100">

      {/* =================================
          NAVBAR
      ================================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

          <button
            onClick={() =>
              navigate("/mill-dashboard")
            }
            className="text-2xl md:text-3xl font-bold flex items-center gap-2"
          >
            🌾 KisanSetu
          </button>

          <div className="flex items-center gap-4">

            <button type="button" onMouseEnter={() => preloadRoute("/marketplace/buyer")} onFocus={() => preloadRoute("/marketplace/buyer")} onClick={() => navigate("/marketplace/buyer")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Marketplace</button>
            <button type="button" onMouseEnter={() => preloadRoute("/analytics")} onFocus={() => preloadRoute("/analytics")} onClick={() => navigate("/analytics")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Analytics</button>

            <div className="hidden md:block text-right">

              <p className="font-semibold">
                {user?.name || "Mill Admin"}
              </p>

              <p className="text-green-100 text-sm">
                MILL
              </p>

            </div>

            <button
              onClick={handleLogout}
              className="bg-green-800 hover:bg-green-900 px-5 py-2.5 rounded-lg font-semibold transition"
            >
              Logout
            </button>

          </div>

        </div>

      </nav>

      {/* =================================
          MAIN
      ================================= */}

      <main className="max-w-7xl mx-auto px-6 py-10">

        {/* TITLE */}

        <div className="mb-8">

          <h1 className="text-4xl font-bold text-gray-900">
            🏭 Mill Dashboard
          </h1>

          <p className="text-lg text-gray-600 mt-2">
            Manage your mill, purchasing rates,
            and sugarcane Parchis.
          </p>

        </div>

        {/* ERROR */}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-5 py-4 mb-6">
            ⚠️ {error}
          </div>
        )}

        {/* SUCCESS */}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-5 py-4 mb-6">
            {success}
          </div>
        )}

        {/* =================================
            MILL PROFILE
        ================================= */}

        {mill && (
          <div className="bg-white rounded-2xl shadow-sm border p-7 mb-8">

            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-5">

              <div>

                <p className="text-sm text-gray-500 font-semibold">
                  MILL PROFILE
                </p>

                <h2 className="text-3xl font-bold text-gray-900 mt-1">
                  {mill.name}
                </h2>

                <p className="text-gray-600 mt-2">
                  📍 {mill.village},{" "}
                  {mill.district},{" "}
                  {mill.state}
                </p>

              </div>

              <div className="bg-green-100 text-green-700 px-5 py-2 rounded-full font-bold w-fit">
                MILL
              </div>

            </div>

          </div>
        )}

        {/* =================================
            RATE CARDS
        ================================= */}

        <div className="grid md:grid-cols-2 gap-6 mb-8">

          <div className="bg-white rounded-2xl shadow-sm border p-7">

            <p className="text-gray-500 font-medium">
              Current Sugarcane Rate
            </p>

            <p className="text-4xl font-bold text-green-700 mt-2">
              ₹
              {(mill?.rates?.[0]?.pricePerQuintal ??
                pricePerQuintal) ||
                "0"}
            </p>

            <p className="text-gray-500 mt-1">
              per quintal
            </p>

          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-7">

            <p className="text-gray-500 font-medium">
              Transportation Rate
            </p>

            <p className="text-4xl font-bold text-blue-700 mt-2">
              ₹
              {(mill?.rates?.[0]?.transportRateKm ??
                transportRateKm) ||
                "0"}
            </p>

            <p className="text-gray-500 mt-1">
              per kilometer
            </p>

          </div>

        </div>

        {/* =================================
            UPDATE RATE
        ================================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7 mb-8">

          <div className="mb-6">

            <h2 className="text-2xl font-bold text-gray-900">
              💰 Update Sugarcane Rate
            </h2>

            <p className="text-gray-500 mt-1">
              Update the price offered to farmers
              and transportation charges.
            </p>

          </div>

          <form
            onSubmit={handleRateUpdate}
            className="space-y-5"
          >

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Price per Quintal
              </label>

              <input
                type="number"
                value={pricePerQuintal}
                onChange={(e) =>
                  setPricePerQuintal(
                    e.target.value
                  )
                }
                min="1"
                step="0.01"
                placeholder="Example: 400"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Transportation Cost per KM
              </label>

              <input
                type="number"
                value={transportRateKm}
                onChange={(e) =>
                  setTransportRateKm(
                    e.target.value
                  )
                }
                min="0"
                step="0.01"
                placeholder="Example: 50"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            <button
              type="submit"
              disabled={updating}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-7 py-3 rounded-lg font-semibold"
            >
              {updating
                ? "Updating..."
                : "Update Rate"}
            </button>

          </form>

        </div>

        {/* =================================
            CREATE PARCHI
        ================================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7">

          <div className="mb-7">

            <h2 className="text-2xl font-bold text-gray-900">
              🎫 Generate Sugarcane Parchi
            </h2>

            <p className="text-gray-500 mt-1">
              Create a digital sugarcane delivery
              slip for a farmer.
            </p>

          </div>

          <form
            onSubmit={handleCreateSlip}
            className="space-y-6"
          >

            {/* FARMER ID */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Farmer ID
              </label>

              <input
                type="text"
                value={farmerId}
                onChange={(e) =>
                  setFarmerId(e.target.value)
                }
                placeholder="Enter Farmer ID"
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

              <p className="text-sm text-gray-500 mt-2">
                Enter the Farmer ID associated
                with the farmer account.
              </p>

            </div>

            {/* QUANTITY */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Sugarcane Quantity
              </label>

              <div className="flex">

                <input
                  type="number"
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(e.target.value)
                  }
                  placeholder="Example: 500"
                  min="1"
                  step="0.01"
                  className="flex-1 border border-gray-300 rounded-l-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

                <span className="bg-gray-100 border border-l-0 border-gray-300 px-5 flex items-center rounded-r-lg">
                  Quintal
                </span>

              </div>

            </div>

            {/* PRICE */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Price per Quintal
              </label>

              <input
                type="number"
                value={pricePerQuintal}
                readOnly
                className="w-full bg-gray-100 border border-gray-300 rounded-lg px-4 py-3"
              />

            </div>

            {/* DATE */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Parchi Date
              </label>

              <input
                type="date"
                value={slipDate}
                onChange={(e) =>
                  setSlipDate(e.target.value)
                }
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* AMOUNT */}

            {quantity &&
              pricePerQuintal && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-5">

                  <p className="text-gray-600">
                    Expected Gross Amount
                  </p>

                  <p className="text-3xl font-bold text-green-700 mt-1">
                    ₹
                    {(
                      Number(quantity) *
                      Number(pricePerQuintal)
                    ).toLocaleString("en-IN")}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    {quantity} quintal × ₹
                    {pricePerQuintal}
                  </p>

                </div>
              )}

            {/* BUTTONS */}

            <div className="flex flex-col sm:flex-row gap-3">

              <button
                type="submit"
                disabled={creatingSlip}
                className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-3 rounded-lg font-semibold"
              >
                {creatingSlip
                  ? "Creating Parchi..."
                  : "🎫 Generate Parchi"}
              </button>

              <button
                type="button"
                onClick={clearSlipForm}
                className="sm:w-32 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-lg font-semibold"
              >
                Clear
              </button>

            </div>

          </form>

        </div>

      </main>

    </div>
  );
}
