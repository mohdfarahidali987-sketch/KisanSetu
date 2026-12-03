import { useState, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";

export default function MillSetup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (
    e: SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setError("");

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);

      await api.post(
        "/mills/profile",
        {
          name,
          village,
          district,
          state,

          latitude:
            latitude.trim() === ""
              ? undefined
              : Number(latitude),

          longitude:
            longitude.trim() === ""
              ? undefined
              : Number(longitude),
        },
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      // Profile successfully created
      navigate("/mill-dashboard");

    } catch (err: unknown) {
      console.error(err);

      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof err.response === "object" &&
        err.response !== null &&
        "data" in err.response &&
        typeof err.response.data === "object" &&
        err.response.data !== null &&
        "message" in err.response.data &&
        typeof err.response.data.message === "string"
          ? err.response.data.message
          : "Failed to create mill profile";

      setError(message);

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-6xl mx-auto px-6 py-4">

          <button
            onClick={() =>
              navigate("/login")
            }
            className="text-2xl font-bold"
          >
            🌾 KisanSetu
          </button>

        </div>

      </nav>

      {/* ================= MAIN ================= */}

      <main className="max-w-3xl mx-auto px-6 py-10">

        {/* HEADER */}

        <div className="text-center mb-8">

          <div className="text-6xl mb-4">
            🏭
          </div>

          <h1 className="text-4xl font-bold text-gray-900">
            Complete Your Mill Profile
          </h1>

          <p className="text-gray-600 mt-3">
            Add your mill information to start
            using KisanSetu.
          </p>

        </div>

        {/* FORM CARD */}

        <div className="bg-white rounded-2xl shadow-sm border p-7 md:p-9">

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
              ⚠️ {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-6"
          >

            {/* MILL NAME */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Mill Name
              </label>

              <input
                type="text"
                value={name}
                onChange={(e) =>
                  setName(e.target.value)
                }
                placeholder="e.g. Simbhaoli Sugar Mill"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
                minLength={2}
              />

            </div>

            {/* VILLAGE */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Village
              </label>

              <input
                type="text"
                value={village}
                onChange={(e) =>
                  setVillage(e.target.value)
                }
                placeholder="Enter village"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* DISTRICT */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                District
              </label>

              <input
                type="text"
                value={district}
                onChange={(e) =>
                  setDistrict(e.target.value)
                }
                placeholder="Enter district"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* STATE */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                State
              </label>

              <input
                type="text"
                value={state}
                onChange={(e) =>
                  setState(e.target.value)
                }
                placeholder="Enter state"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* LOCATION */}

            <div>

              <h2 className="font-bold text-gray-900 mb-3">
                📍 Location
              </h2>

              <p className="text-sm text-gray-500 mb-4">
                Latitude and longitude are optional.
                They will help farmers compare distance
                and transportation costs.
              </p>

              <div className="grid md:grid-cols-2 gap-4">

                {/* LATITUDE */}

                <div>

                  <label className="block font-semibold text-gray-700 mb-2">
                    Latitude
                  </label>

                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) =>
                      setLatitude(
                        e.target.value
                      )
                    }
                    placeholder="e.g. 28.532"
                    className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                  />

                </div>

                {/* LONGITUDE */}

                <div>

                  <label className="block font-semibold text-gray-700 mb-2">
                    Longitude
                  </label>

                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) =>
                      setLongitude(
                        e.target.value
                      )
                    }
                    placeholder="e.g. 77.123"
                    className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                  />

                </div>

              </div>

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-3 rounded-xl font-semibold text-lg transition"
            >
              {loading
                ? "Creating Profile..."
                : "Complete Mill Profile"}
            </button>

          </form>

        </div>

      </main>

    </div>
  );
}