import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCachedApi, invalidateApiCache } from "../services/requestCache";
import { preloadRoute } from "../services/routePrefetch";
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "../utils/error";

interface DashboardCardProps {
  icon: string;
  title: string;
  description: string;
  buttonText: string;
  onClick?: () => void;
  disabled?: boolean;
}

interface Farm {
  id: string;
  name: string;
  village: string;
  district: string;
  state: string;
}

interface Crop {
  id: string;
  type: string;
  quantity: number;
  unit: string;
}

interface Mill {
  id: string;
  name: string;
  village?: string;
  district?: string;
}

interface Slip {
  id: string;
  slipNumber: string;
  slipDate: string;
  quantity: number;
  pricePerQuintal: number;
  expectedAmount: number;
  status:
    | "GENERATED"
    | "SCHEDULED"
    | "DELIVERED"
    | "COMPLETED"
    | "CANCELLED";
  createdAt: string;
  mill: Mill;
}

function DashboardCard({
  icon,
  title,
  description,
  buttonText,
  onClick,
  disabled = false,
}: DashboardCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border p-6 flex flex-col justify-between hover:shadow-md transition">
      <div>
        <div className="text-5xl mb-5">
          {icon}
        </div>

        <h3 className="text-2xl font-bold text-gray-900">
          {title}
        </h3>

        <p className="text-gray-500 mt-3 leading-relaxed min-h-[56px]">
          {description}
        </p>
      </div>

      <button
        onClick={onClick}
        disabled={disabled}
        className={`mt-6 w-fit px-5 py-3 rounded-lg font-semibold transition ${
          disabled
            ? "bg-gray-200 text-gray-500 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700 text-white"
        }`}
      >
        {buttonText}
      </button>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  const farmerName =
    user?.name || "Farmer";

  // ================================
  // DASHBOARD STATE
  // ================================

  const [farms, setFarms] = useState<Farm[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [slips, setSlips] = useState<Slip[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  // ================================
  // FETCH DASHBOARD DATA
  // ================================

  // ================================
// FETCH DASHBOARD DATA
// ================================

const fetchDashboardData = async (
  showRefresh = false
) => {
  try {
    const token =
      localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (showRefresh) {
      setRefreshing(true);
      invalidateApiCache("/farmer/profile");
      invalidateApiCache("/slips");
    }

    setError("");

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    const [
      profileResponse,
      slipsResponse,
    ] = await Promise.all([
      getCachedApi<{ data: { farms?: Farm[]; crops?: Crop[] } }>("/farmer/profile", {
        headers,
      }),

      getCachedApi<{ data: Slip[] }>("/slips", {
        headers,
      }),
    ]);

    const profile =
      profileResponse.data.data;

    const fetchedSlips: Slip[] = [
      ...(slipsResponse.data.data || []),
    ];

    // Sort newest Parchi first
    fetchedSlips.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );

    setFarms(
      profile?.farms || []
    );

    setCrops(
      profile?.crops || []
    );

    setSlips(
      fetchedSlips
    );

  } catch (err: unknown) {
    console.error(
      "Dashboard error:",
      err
    );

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
      getApiErrorMessage(err, "Unable to load dashboard data")
    );
  } finally {
    setRefreshing(false);
  }
};


// ================================
// INITIAL LOAD
// ================================

useEffect(() => {
  let cancelled = false;

  const loadDashboard = async () => {
    try {
      const token =
        localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [
        profileResponse,
        slipsResponse,
      ] = await Promise.all([
        getCachedApi<{ data: { farms?: Farm[]; crops?: Crop[] } }>("/farmer/profile", {
          headers,
        }),

        getCachedApi<{ data: Slip[] }>("/slips", {
          headers,
        }),
      ]);

      // Component unmounted before request finished
      if (cancelled) {
        return;
      }

      const profile =
        profileResponse.data.data;

      const fetchedSlips: Slip[] = [
        ...(slipsResponse.data.data || []),
      ];

      fetchedSlips.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      setFarms(
        profile?.farms || []
      );

      setCrops(
        profile?.crops || []
      );

      setSlips(
        fetchedSlips
      );

    } catch (err: unknown) {
      if (cancelled) {
        return;
      }

      console.error(
        "Dashboard error:",
        err
      );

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
        getApiErrorMessage(err, "Unable to load dashboard data")
      );

    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  };

  loadDashboard();

  return () => {
    cancelled = true;
  };
}, [navigate]);

  // ==============================
  // LOGOUT
  // ================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // ================================
  // LATEST SLIP
  // ================================

  const latestSlip =
    slips.length > 0
      ? slips[0]
      : null;

  // ================================
  // LOADING SCREEN
  // ================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            🌾
          </div>

          <h2 className="text-2xl font-bold text-gray-800">
            Loading your dashboard...
          </h2>

          <p className="text-gray-500 mt-2">
            Fetching your farm information
          </p>

        </div>

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

          <button
            onClick={() =>
              navigate("/dashboard")
            }
            className="text-2xl md:text-3xl font-bold flex items-center gap-2"
          >
            🌾 KisanSetu
          </button>

          <div className="flex items-center gap-4">

            <button type="button" onMouseEnter={() => preloadRoute("/marketplace/farmer")} onFocus={() => preloadRoute("/marketplace/farmer")} onClick={() => navigate("/marketplace/farmer")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Marketplace</button>
            <button type="button" onMouseEnter={() => preloadRoute("/analytics")} onFocus={() => preloadRoute("/analytics")} onClick={() => navigate("/analytics")} className="bg-green-800 hover:bg-green-900 px-4 py-2.5 rounded-lg font-semibold transition">Analytics</button>

            <span className="hidden md:block font-semibold">
              {farmerName}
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

        {/* ================= HEADER ================= */}

        <div className="mb-10 flex flex-col md:flex-row md:justify-between md:items-end gap-5">

          <div>

            <h1 className="text-4xl md:text-5xl font-bold text-gray-900">
              Welcome, {farmerName} 👨‍🌾
            </h1>

            <p className="text-lg text-gray-600 mt-3">
              Manage your farm, crops and find
              the best buyer for your produce.
            </p>

          </div>

          <button
  onClick={() => fetchDashboardData(true)}
  disabled={refreshing}
  className="bg-white border border-gray-300 hover:bg-gray-50 px-5 py-3 rounded-lg font-semibold text-gray-700"
>
  {refreshing
    ? "Refreshing..."
    : "↻ Refresh"}
</button>

        </div>

        {/* ================= ERROR ================= */}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-8">
            ⚠️ {error}
          </div>
        )}

        {/* ================= QUICK STATS ================= */}

        <div className="grid md:grid-cols-3 gap-5 mb-10">

          {/* Farms */}

          <div className="bg-white rounded-2xl shadow-sm border p-6">

            <p className="text-gray-500">
              My Farms
            </p>

            <p className="text-4xl font-bold mt-2">
              {farms.length}
            </p>

            <p className="text-sm text-gray-400 mt-2">
              Registered farms
            </p>

          </div>

          {/* Crops */}

          <div className="bg-white rounded-2xl shadow-sm border p-6">

            <p className="text-gray-500">
              My Crops
            </p>

            <p className="text-4xl font-bold mt-2">
              {crops.length}
            </p>

            <p className="text-sm text-gray-400 mt-2">
              Active crop records
            </p>

          </div>

          {/* Parchis */}

          <div className="bg-white rounded-2xl shadow-sm border p-6">

            <p className="text-gray-500">
              My Parchis
            </p>

            <p className="text-4xl font-bold mt-2 text-green-700">
              {slips.length}
            </p>

            <p className="text-sm text-gray-400 mt-2">
              Digital sugarcane slips
            </p>

          </div>

        </div>

        {/* ================= FARM & CROPS ================= */}

        <h2 className="text-2xl font-bold mb-5">
          🌾 Farm Management
        </h2>

        <div className="grid md:grid-cols-2 gap-6 mb-10">

          <DashboardCard
            icon="🌾"
            title="My Farm"
            description="Manage your farm details, village, district, state and farm location."
            buttonText="Manage Farm →"
            onClick={() =>
              navigate("/farm")
            }
          />

          <DashboardCard
            icon="🌱"
            title="My Crops"
            description="Add crops, manage quantities and maintain your crop information."
            buttonText="Manage Crops →"
            onClick={() =>
              navigate("/farm")
            }
          />

        </div>

        {/* ================= BUYERS ================= */}

        <h2 className="text-2xl font-bold mb-5">
          🏭 Find Best Buyer
        </h2>

        <div className="grid md:grid-cols-2 gap-6 mb-10">

          <DashboardCard
            icon="🏭"
            title="Compare Buyers"
            description="Compare sugar mills and kolhus using rates, distance, transportation cost and expected net earning."
            buttonText="Compare Now →"
            onClick={() =>
              navigate("/compare")
            }
          />

          <DashboardCard
            icon="🚜"
            title="Transportation"
            description="Calculate transportation cost from your farm to different mills and kolhus."
            buttonText="Coming Soon"
            disabled
          />

        </div>

        {/* ================= SUGARCANE ================= */}

        <h2 className="text-2xl font-bold mb-5">
          🎋 Sugarcane
        </h2>

        <div className="grid md:grid-cols-2 gap-6 mb-10">

          <DashboardCard
            icon="🎫"
            title="Sugarcane Slips"
            description="View your digital sugarcane parchi, mill information, quantity and slip status."
            buttonText={`View My Slips (${slips.length}) →`}
            onClick={() =>
              navigate("/slips")
            }
          />

          <DashboardCard
            icon="💰"
            title="Payments"
            description="Track your sugarcane payments, expected payment dates, paid amounts and payment history."
            buttonText="View Payments →"
            onClick={() =>
              navigate("/payments")
            }
          />

        </div>

        {/* ================= LATEST PARCHI ================= */}

        {latestSlip && (
          <div className="mb-10">

            <div className="flex justify-between items-center mb-5">

              <h2 className="text-2xl font-bold">
                🎫 Latest Sugarcane Parchi
              </h2>

              <button
                onClick={() =>
                  navigate("/slips")
                }
                className="text-green-700 font-semibold hover:underline"
              >
                View All →
              </button>

            </div>

            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">

              {/* PARCHI HEADER */}

              <div className="bg-green-50 border-b border-green-100 px-6 py-5">

                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">

                  <div>

                    <p className="text-sm text-gray-500">
                      Slip Number
                    </p>

                    <h3 className="text-2xl font-bold text-gray-900">
                      {latestSlip.slipNumber}
                    </h3>

                  </div>

                  <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full font-semibold w-fit">
                    {latestSlip.status}
                  </span>

                </div>

              </div>

              {/* PARCHI BODY */}

              <div className="p-6">

                {/* MILL */}

                <div className="flex items-start gap-4 mb-7">

                  <div className="text-4xl">
                    🏭
                  </div>

                  <div>

                    <p className="text-sm text-gray-500">
                      Sugar Mill
                    </p>

                    <h3 className="text-xl font-bold">
                      {latestSlip.mill?.name ||
                        "Sugar Mill"}
                    </h3>

                    {(latestSlip.mill?.village ||
                      latestSlip.mill?.district) && (
                      <p className="text-gray-500 mt-1">

                        {latestSlip.mill?.village}

                        {latestSlip.mill?.village &&
                        latestSlip.mill?.district
                          ? ", "
                          : ""}

                        {latestSlip.mill?.district}

                      </p>
                    )}

                  </div>

                </div>

                {/* DETAILS */}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

                  {/* DATE */}

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Parchi Date
                    </p>

                    <p className="font-bold text-lg mt-1">

                      {new Date(
                        latestSlip.slipDate
                      ).toLocaleDateString(
                        "en-IN",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}

                    </p>

                  </div>

                  {/* QUANTITY */}

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Quantity
                    </p>

                    <p className="font-bold text-lg mt-1">
                      {latestSlip.quantity} qtl
                    </p>

                  </div>

                  {/* RATE */}

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Sugarcane Rate
                    </p>

                    <p className="font-bold text-lg mt-1">
                      ₹
                      {Number(
                        latestSlip.pricePerQuintal
                      ).toLocaleString(
                        "en-IN"
                      )}
                      <span className="text-sm text-gray-500">
                        /qtl
                      </span>
                    </p>

                  </div>

                  {/* EXPECTED AMOUNT */}

                  <div className="bg-green-50 rounded-xl p-4">

                    <p className="text-sm text-green-700">
                      Expected Amount
                    </p>

                    <p className="font-bold text-xl text-green-700 mt-1">
                      ₹
                      {Number(
                        latestSlip.expectedAmount
                      ).toLocaleString(
                        "en-IN"
                      )}
                    </p>

                  </div>

                </div>

                {/* VIEW BUTTON */}

                <button
                  onClick={() =>
                    navigate("/slips")
                  }
                  className="mt-6 bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-semibold"
                >
                  View Parchi Details →
                </button>

              </div>

            </div>

          </div>
        )}

        {/* ================= NO PARCHI ================= */}

        {!latestSlip && (
          <div className="mb-10">

            <h2 className="text-2xl font-bold mb-5">
              🎫 Sugarcane Parchi
            </h2>

            <div className="bg-white rounded-2xl border shadow-sm p-8 text-center">

              <div className="text-5xl mb-4">
                🎫
              </div>

              <h3 className="text-xl font-bold">
                No Parchi Yet
              </h3>

              <p className="text-gray-500 mt-2">
                Your digital sugarcane Parchi
                will appear here when a mill
                generates one for you.
              </p>

              <button
                onClick={() =>
                  navigate("/slips")
                }
                className="mt-5 bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-semibold"
              >
                View My Slips
              </button>

            </div>

          </div>
        )}

        {/* ================= MANDI ================= */}

        <h2 className="text-2xl font-bold mb-5">
          🥕 Mandi & Market
        </h2>

        <div className="grid md:grid-cols-2 gap-6 mb-10">

          <DashboardCard
            icon="🥕"
            title="Mandi Rates"
            description="Compare vegetable and fruit prices across different mandis and calculate transportation cost."
            buttonText="Coming Soon"
            disabled
          />

          <DashboardCard
            icon="📈"
            title="Price Prediction"
            description="View estimated future prices of vegetables and fruits based on historical market data."
            buttonText="Coming Soon"
            disabled
          />

        </div>

        {/* ================= NOTIFICATIONS ================= */}

        <h2 className="text-2xl font-bold mb-5">
          🔔 Updates
        </h2>

        <div className="grid md:grid-cols-2 gap-6">

          <DashboardCard
            icon="🔔"
            title="Notifications"
            description="Get alerts for new sugarcane slips, payment updates, buyer rates and important market changes."
            buttonText="Coming Soon"
            disabled
          />

          <div className="bg-green-700 text-white rounded-2xl p-7">

            <div className="text-5xl mb-5">
              🌾
            </div>

            <h3 className="text-2xl font-bold">
              KisanSetu
            </h3>

            <p className="text-green-100 mt-3 leading-relaxed">
              One platform to help farmers
              make better selling decisions
              using prices, distance and
              transportation costs.
            </p>

          </div>

        </div>

      </main>

    </div>
  );
}
