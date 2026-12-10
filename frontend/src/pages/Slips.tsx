import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCachedApi } from "../services/requestCache";
import { getApiErrorMessage } from "../utils/error";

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
  mill: Mill;
}

export default function Slips() {
  const navigate = useNavigate();

  const [slips, setSlips] =
    useState<Slip[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const token =
    localStorage.getItem("token");

  useEffect(() => {
    const fetchSlips = async () => {
      try {
        if (!token) {
          navigate("/login");
          return;
        }

        setLoading(true);
        setError("");

        const response = await getCachedApi<{ data: Slip[] }>(
          "/slips",
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

        setSlips(
          response.data.data || []
        );
      } catch (err: unknown) {
        console.error(err);

        setError(
          getApiErrorMessage(err, "Failed to load your slips")
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSlips();
  }, [token, navigate]);

  const formatDate = (
    date: string
  ) => {
    return new Date(
      date
    ).toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  };

  const formatMoney = (
    amount: number
  ) => {
    return `₹${Number(
      amount || 0
    ).toLocaleString("en-IN")}`;
  };

  const getStatusStyle = (
    status: Slip["status"]
  ) => {
    switch (status) {
      case "SCHEDULED":
        return "bg-blue-100 text-blue-700";

      case "DELIVERED":
        return "bg-yellow-100 text-yellow-700";

      case "COMPLETED":
        return "bg-green-100 text-green-700";

      case "CANCELLED":
        return "bg-red-100 text-red-700";

      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const getStatusText = (
    status: Slip["status"]
  ) => {
    switch (status) {
      case "SCHEDULED":
        return "Scheduled";

      case "DELIVERED":
        return "Delivered";

      case "COMPLETED":
        return "Completed";

      case "CANCELLED":
        return "Cancelled";

      default:
        return "Generated";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            🎫
          </div>

          <p className="text-xl font-semibold text-gray-700">
            Loading your slips...
          </p>

        </div>

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">

      {/* NAVBAR */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">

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

      {/* MAIN */}

      <main className="max-w-6xl mx-auto px-6 py-8">

        <div className="mb-8">

          <h1 className="text-4xl font-bold text-gray-900">
            🎫 My Sugarcane Slips
          </h1>

          <p className="text-gray-600 mt-2">
            View your digital sugarcane
            parchi without visiting the
            village center.
          </p>

        </div>

        {/* ERROR */}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6">
            ⚠️ {error}
          </div>
        )}

        {/* EMPTY */}

        {!error &&
          slips.length === 0 && (
            <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">

              <div className="text-7xl">
                🎫
              </div>

              <h2 className="text-2xl font-bold mt-5">
                No Sugarcane Slips
              </h2>

              <p className="text-gray-500 mt-2">
                Your digital parchi will
                appear here when a mill
                generates one for you.
              </p>

            </div>
          )}

        {/* SLIPS */}

        <div className="space-y-6">

          {slips.map((slip) => (

            <div
              key={slip.id}
              className="bg-white rounded-2xl shadow-sm border overflow-hidden"
            >

              {/* HEADER */}

              <div className="bg-green-50 border-b border-green-100 px-6 py-5">

                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">

                  <div>

                    <p className="text-sm text-gray-500">
                      Slip Number
                    </p>

                    <h2 className="text-2xl font-bold text-gray-900">
                      {slip.slipNumber}
                    </h2>

                  </div>

                  <span
                    className={`w-fit px-4 py-2 rounded-full font-semibold ${getStatusStyle(
                      slip.status
                    )}`}
                  >
                    {getStatusText(
                      slip.status
                    )}
                  </span>

                </div>

              </div>

              {/* BODY */}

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
                      {slip.mill.name}
                    </h3>

                    {(slip.mill.village ||
                      slip.mill.district) && (

                      <p className="text-gray-500 mt-1">
                        {slip.mill.village}
                        {slip.mill.village &&
                        slip.mill.district
                          ? ", "
                          : ""}
                        {slip.mill.district}
                      </p>

                    )}

                  </div>

                </div>

                {/* DETAILS */}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Parchi Date
                    </p>

                    <p className="font-bold text-lg mt-1">
                      {formatDate(
                        slip.slipDate
                      )}
                    </p>

                  </div>

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Quantity
                    </p>

                    <p className="font-bold text-lg mt-1">
                      {slip.quantity}{" "}
                      Quintal
                    </p>

                  </div>

                  <div className="bg-gray-50 rounded-xl p-4">

                    <p className="text-sm text-gray-500">
                      Sugarcane Rate
                    </p>

                    <p className="font-bold text-lg mt-1">
                      {formatMoney(
                        slip.pricePerQuintal
                      )}
                      <span className="text-sm text-gray-500">
                        /qtl
                      </span>
                    </p>

                  </div>

                  <div className="bg-green-50 rounded-xl p-4">

                    <p className="text-sm text-green-700">
                      Expected Amount
                    </p>

                    <p className="font-bold text-xl text-green-700 mt-1">
                      {formatMoney(
                        slip.expectedAmount
                      )}
                    </p>

                  </div>

                </div>

                {/* IMPORTANT INFO */}

                <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-5">

                  <div className="flex gap-3">

                    <span className="text-2xl">
                      ℹ️
                    </span>

                    <div>

                      <p className="font-semibold text-blue-800">
                        Digital Parchi
                      </p>

                      <p className="text-sm text-blue-700 mt-1">
                        Keep this slip available
                        on your phone when you
                        go to the sugar mill.
                      </p>

                    </div>

                  </div>

                </div>

              </div>

            </div>

          ))}

        </div>

      </main>

    </div>
  );
}
