import {
  useEffect,
  useState,
  type SyntheticEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getCachedApi, invalidateApiCache } from "../services/requestCache";
import { getApiErrorMessage } from "../utils/error";

interface Farm {
  id: string;
  name: string;
  village: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
}

interface Crop {
  id: string;
  type: string;
  quantity: number;
}

interface FarmerProfile {
  farms?: Farm[];
  crops?: Crop[];
}

export default function Farm() {
  const navigate = useNavigate();

  // =========================
  // STATE
  // =========================

  const [farm, setFarm] = useState<Farm | null>(null);
  const [crops, setCrops] = useState<Crop[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingFarm, setSavingFarm] = useState(false);
  const [addingCrop, setAddingCrop] = useState(false);
  const [gettingLocation, setGettingLocation] =
    useState(false);

  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] =
    useState("Uttar Pradesh");

  const [latitude, setLatitude] =
    useState<number | null>(null);

  const [longitude, setLongitude] =
    useState<number | null>(null);

  const [cropType, setCropType] =
    useState("SUGARCANE");

  const [quantity, setQuantity] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const token =
    localStorage.getItem("token");

  // =========================
  // LOAD FARM DATA
  // =========================

  useEffect(() => {
    const loadFarmData = async () => {
      try {
        setLoading(true);
        setError("");

        if (!token) {
          navigate("/login");
          return;
        }

        const response = await getCachedApi<{ data: FarmerProfile }>(
          "/farmer/profile",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data: FarmerProfile =
          response.data.data;

        const farmerCrops =
          data.crops || [];

        const farmerFarms =
          data.farms || [];

        setCrops(farmerCrops);

        if (farmerFarms.length > 0) {
          const existingFarm =
            farmerFarms[0];

          setFarm(existingFarm);

          setFarmName(
            existingFarm.name || ""
          );

          setVillage(
            existingFarm.village || ""
          );

          setDistrict(
            existingFarm.district || ""
          );

          setState(
            existingFarm.state ||
              "Uttar Pradesh"
          );

          setLatitude(
            existingFarm.latitude
          );

          setLongitude(
            existingFarm.longitude
          );
        }
      } catch (err) {
        console.error(err);

        setError(
          "Unable to load your farm information."
        );
      } finally {
        setLoading(false);
      }
    };

    loadFarmData();
  }, [token, navigate]);

  // =========================
  // CURRENT LOCATION
  // =========================

  const getCurrentLocation = () => {
    if (!window.isSecureContext) {
      setError("Current location needs a secure connection (HTTPS or localhost). Enter the coordinates manually below, or open this app over HTTPS.");
      return;
    }

    if (!navigator.geolocation) {
      setError(
        "This browser does not provide location access. Enter the coordinates manually below."
      );

      return;
    }

    setGettingLocation(true);
    setError("");
    setMessage("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat =
          position.coords.latitude;

        const lng =
          position.coords.longitude;

        setLatitude(lat);
        setLongitude(lng);

        setMessage(
          "Current device coordinates added. Confirm they match your farm location. 📍"
        );

        setGettingLocation(false);
      },
      (locationError) => {
        console.error(
          locationError
        );

        const messages: Record<number, string> = {
          1: "Location permission was denied. Allow location access in your browser settings, or enter coordinates manually below.",
          2: "Your device could not determine its location. Try again outdoors or enter coordinates manually below.",
          3: "Location lookup timed out. Try again, or enter coordinates manually below.",
        };
        setError(messages[locationError.code] ?? "Could not get your current location. Enter coordinates manually below.");

        setGettingLocation(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 20000,
        maximumAge: 60000,
      }
    );
  };

  // =========================
  // SAVE FARM
  // =========================

  const handleFarmSubmit = async (
    e: SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!token) {
      navigate("/login");
      return;
    }

    if (!farmName.trim()) {
      setError(
        "Please enter your farm name."
      );
      return;
    }

    if (!village.trim()) {
      setError(
        "Please enter your village."
      );
      return;
    }

    if (!district.trim()) {
      setError(
        "Please enter your district."
      );
      return;
    }

    if ((latitude === null) !== (longitude === null)) {
      setError("Enter both latitude and longitude, or leave both blank to save the farm address without map coordinates.");
      return;
    }
    if (
      latitude !== null &&
      longitude !== null &&
      (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
      setError("Enter valid coordinates: latitude from -90 to 90 and longitude from -180 to 180.");
      return;
    }

    try {
      setSavingFarm(true);

      const farmPayload = {
          name: farmName.trim(),
          village: village.trim(),
          district: district.trim(),
          state: state.trim(),
          ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
      };
      const response = farm
        ? await api.patch(`/farmer/farms/${farm.id}`, farmPayload)
        : await api.post("/farmer/farms", farmPayload);
      invalidateApiCache("/farmer/profile");

      const savedFarm =
        response.data?.data;

      if (savedFarm) {
        setFarm(savedFarm);
      } else {
        setFarm({
          id: farm?.id || "",
          name: farmName,
          village,
          district,
          state,
          latitude,
          longitude,
        });
      }

      setMessage(
        latitude === null || longitude === null
          ? "Farm address saved. Add coordinates whenever you want distance-based buyer comparisons. 🌾"
          : "Farm saved successfully 🌾"
      );
    } catch (err: unknown) {
      console.error(err);

      setError(
        getApiErrorMessage(err, "Failed to save farm.")
      );
    } finally {
      setSavingFarm(false);
    }
  };

  // =========================
  // ADD CROP
  // =========================

  const handleCropSubmit = async (
    e: SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!token) {
      navigate("/login");
      return;
    }

    const numericQuantity =
      Number(quantity);

    if (
      !quantity ||
      !Number.isFinite(
        numericQuantity
      ) ||
      numericQuantity <= 0
    ) {
      setError(
        "Please enter a valid crop quantity."
      );

      return;
    }

    try {
      setAddingCrop(true);

      const response =
        await api.post(
          "/farmer/crops",
          {
            type: cropType,
            quantity:
              numericQuantity,
          },
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

      const savedCrop =
        response.data?.data;

      if (savedCrop) {
        setCrops((previous) => [
          ...previous,
          savedCrop,
        ]);
      } else {
        setCrops((previous) => [
          ...previous,
          {
            id:
              Date.now().toString(),
            type: cropType,
            quantity:
              numericQuantity,
          },
        ]);
      }

      setQuantity("");

      setMessage(
        "Crop added successfully 🌾"
      );
      invalidateApiCache("/farmer/profile");
    } catch (err: unknown) {
      console.error(err);

      setError(
        getApiErrorMessage(err, "Failed to add crop.")
      );
    } finally {
      setAddingCrop(false);
    }
  };

  // =========================
  // LOGOUT
  // =========================

  const handleLogout = () => {
    localStorage.removeItem(
      "token"
    );

    localStorage.removeItem(
      "user"
    );

    navigate("/login");
  };

  // =========================
  // CALCULATIONS
  // =========================

  const totalQuantity =
    crops.reduce(
      (total, crop) =>
        total +
        Number(crop.quantity || 0),
      0
    );

  const sugarcaneQuantity =
    crops
      .filter(
        (crop) =>
          crop.type ===
          "SUGARCANE"
      )
      .reduce(
        (total, crop) =>
          total +
          Number(
            crop.quantity || 0
          ),
        0
      );

  // =========================
  // LOADING
  // =========================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            🌾
          </div>

          <p className="text-xl font-semibold text-gray-700">
            Loading your farm...
          </p>

          <p className="text-gray-500 mt-2">
            Please wait
          </p>

        </div>

      </div>
    );
  }

  // =========================
  // UI
  // =========================

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

      <nav className="bg-green-700 text-white">

        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

          <button
            onClick={() =>
              navigate("/dashboard")
            }
            className="text-2xl font-bold flex items-center gap-2"
          >
            🌾 KisanSetu
          </button>

          <div className="flex items-center gap-3">

            <button
              onClick={() =>
                navigate("/dashboard")
              }
              className="bg-green-800 hover:bg-green-900 px-4 py-2 rounded-lg"
            >
              Dashboard
            </button>

            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
            >
              Logout
            </button>

          </div>

        </div>

      </nav>

      {/* ================= MAIN ================= */}

      <main className="max-w-7xl mx-auto px-6 py-8">

        {/* HEADER */}

        <div className="mb-8">

          <h1 className="text-4xl font-bold text-gray-900">
            My Farm 🌾
          </h1>

          <p className="text-gray-600 mt-2">
            Manage your farm, crops and
            location from one place.
          </p>

        </div>

        {/* ================= MESSAGE ================= */}

        {message && (
          <div className="mb-6 bg-green-100 border border-green-300 text-green-700 px-5 py-4 rounded-xl">
            ✓ {message}
          </div>
        )}

        {error && (
          <div className="mb-6 bg-red-100 border border-red-300 text-red-700 px-5 py-4 rounded-xl">
            ⚠ {error}
          </div>
        )}

        {/* ================= STATS ================= */}

        <div className="grid md:grid-cols-4 gap-5 mb-8">

          <div className="bg-white rounded-2xl shadow-sm p-6 border">

            <p className="text-gray-500">
              Farm Status
            </p>

            <p className="text-2xl font-bold text-green-600 mt-2">
              {farm
                ? "Registered"
                : "Not Registered"}
            </p>

          </div>

          <div className="bg-white rounded-2xl shadow-sm p-6 border">

            <p className="text-gray-500">
              Total Crops
            </p>

            <p className="text-3xl font-bold mt-2">
              {crops.length}
            </p>

          </div>

          <div className="bg-white rounded-2xl shadow-sm p-6 border">

            <p className="text-gray-500">
              Total Quantity
            </p>

            <p className="text-3xl font-bold mt-2">
              {totalQuantity}
              <span className="text-lg ml-1">
                qtl
              </span>
            </p>

          </div>

          <div className="bg-white rounded-2xl shadow-sm p-6 border">

            <p className="text-gray-500">
              Sugarcane
            </p>

            <p className="text-3xl font-bold text-green-700 mt-2">
              {sugarcaneQuantity}
              <span className="text-lg ml-1">
                qtl
              </span>
            </p>

          </div>

        </div>

        {/* ================= FARM + CROPS ================= */}

        <div className="grid lg:grid-cols-2 gap-8">

          {/* ================= FARM DETAILS ================= */}

          <section className="bg-white rounded-2xl shadow-sm border p-6">

            <div className="flex items-center gap-3 mb-6">

              <div className="text-4xl">
                📍
              </div>

              <div>

                <h2 className="text-2xl font-bold">
                  Farm Details
                </h2>

                <p className="text-gray-500">
                  Your farm information
                </p>

              </div>

            </div>

            <form
              onSubmit={
                handleFarmSubmit
              }
              className="space-y-5"
            >

              <div>

                <label className="block font-medium mb-2">
                  Farm Name
                </label>

                <input
                  value={farmName}
                  onChange={(e) =>
                    setFarmName(
                      e.target.value
                    )
                  }
                  placeholder="Example: My Farm"
                  className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

              </div>

              <div>

                <label className="block font-medium mb-2">
                  Village
                </label>

                <input
                  value={village}
                  onChange={(e) =>
                    setVillage(
                      e.target.value
                    )
                  }
                  placeholder="Enter village"
                  className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

              </div>

              <div>

                <label className="block font-medium mb-2">
                  District
                </label>

                <input
                  value={district}
                  onChange={(e) =>
                    setDistrict(
                      e.target.value
                    )
                  }
                  placeholder="Enter district"
                  className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

              </div>

              <div>

                <label className="block font-medium mb-2">
                  State
                </label>

                <input
                  value={state}
                  onChange={(e) =>
                    setState(
                      e.target.value
                    )
                  }
                  placeholder="Enter state"
                  className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

              </div>

              {/* LOCATION */}

              <div className="bg-green-50 border border-green-200 rounded-xl p-5">

                <div className="flex justify-between items-start gap-4">

                  <div>

                    <p className="font-bold text-green-800">
                      📍 Farm Coordinates
                    </p>

                    {latitude !== null &&
                    longitude !== null ? (

                      <div className="mt-2 text-sm text-gray-700">

                        <p>
                          Latitude:{" "}
                          <strong>
                            {latitude.toFixed(
                              6
                            )}
                          </strong>
                        </p>

                        <p>
                          Longitude:{" "}
                          <strong>
                            {longitude.toFixed(
                              6
                            )}
                          </strong>
                        </p>

                      </div>

                    ) : (

                      <p className="text-sm text-red-500 mt-2">
                        Location not selected
                      </p>

                    )}

                  </div>

                  <button
                    type="button"
                    onClick={
                      getCurrentLocation
                    }
                    disabled={
                      gettingLocation
                    }
                    className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap"
                  >
                    {gettingLocation
                      ? "Detecting..."
                      : "Use Device Location"}
                  </button>

                </div>

                <div className="mt-5 border-t border-green-200 pt-4">
                  <p className="text-sm font-semibold text-gray-800">Enter coordinates manually</p>
                  <p className="mt-1 text-xs text-gray-600">You can paste latitude and longitude from a pin in your map app. Both fields are required for distance-based buyer comparisons; your village, district, and state can still be saved without coordinates.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium text-gray-700">
                      Latitude
                      <input
                        aria-label="Farm latitude"
                        type="number"
                        min="-90"
                        max="90"
                        step="any"
                        value={latitude ?? ""}
                        onChange={(event) => setLatitude(event.target.value === "" ? null : Number(event.target.value))}
                        placeholder="e.g. 28.6139"
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-3 outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </label>
                    <label className="text-sm font-medium text-gray-700">
                      Longitude
                      <input
                        aria-label="Farm longitude"
                        type="number"
                        min="-180"
                        max="180"
                        step="any"
                        value={longitude ?? ""}
                        onChange={(event) => setLongitude(event.target.value === "" ? null : Number(event.target.value))}
                        placeholder="e.g. 77.2090"
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-3 outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </label>
                  </div>
                </div>

                <p className="text-xs text-gray-500 mt-4">
                  Current location is optional. You can enter coordinates above, or save only the village, district, and state and add coordinates later.
                </p>

              </div>

              <button
                type="submit"
                disabled={savingFarm}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-bold py-3 rounded-lg"
              >
                {savingFarm
                  ? "Saving Farm..."
                  : farm
                  ? "Update Farm"
                  : "Save Farm"}
              </button>

            </form>

          </section>

          {/* ================= CROPS ================= */}

          <section className="bg-white rounded-2xl shadow-sm border p-6">

            <div className="flex items-center gap-3 mb-6">

              <div className="text-4xl">
                🌾
              </div>

              <div>

                <h2 className="text-2xl font-bold">
                  My Crops
                </h2>

                <p className="text-gray-500">
                  Add and manage your crops
                </p>

              </div>

            </div>

            <form
              onSubmit={
                handleCropSubmit
              }
              className="space-y-5"
            >

              <div>

                <label className="block font-medium mb-2">
                  Select Crop
                </label>

                <select
                  value={cropType}
                  onChange={(e) =>
                    setCropType(
                      e.target.value
                    )
                  }
                  className="w-full border border-gray-300 rounded-lg p-3 bg-white"
                >

                  <option value="SUGARCANE">
                    🌾 Sugarcane
                  </option>

                  <option value="WHEAT">
                    🌾 Wheat
                  </option>

                  <option value="RICE">
                    🌾 Rice
                  </option>

                  <option value="POTATO">
                    🥔 Potato
                  </option>

                  <option value="TOMATO">
                    🍅 Tomato
                  </option>

                  <option value="ONION">
                    🧅 Onion
                  </option>

                  <option value="OTHER">
                    Other
                  </option>

                </select>

              </div>

              <div>

                <label className="block font-medium mb-2">
                  Quantity (Quintal)
                </label>

                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(
                      e.target.value
                    )
                  }
                  placeholder="Example: 500"
                  className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500"
                  required
                />

              </div>

              <button
                type="submit"
                disabled={addingCrop}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-bold py-3 rounded-lg"
              >
                {addingCrop
                  ? "Adding Crop..."
                  : "Add Crop"}
              </button>

            </form>

            {/* CROP LIST */}

            <div className="mt-8">

              <div className="flex justify-between items-center mb-4">

                <h3 className="text-lg font-bold">
                  Your Crops
                </h3>

                <span className="text-sm text-gray-500">
                  {crops.length} crop
                  {crops.length !== 1
                    ? "s"
                    : ""}
                </span>

              </div>

              {crops.length === 0 ? (

                <div className="bg-gray-50 border rounded-xl p-8 text-center">

                  <div className="text-5xl">
                    🌱
                  </div>

                  <p className="font-semibold mt-3">
                    No crops added
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Add your first crop
                    above.
                  </p>

                </div>

              ) : (

                <div className="space-y-3">

                  {crops.map(
                    (crop) => (
                      <div
                        key={crop.id}
                        className="flex justify-between items-center bg-green-50 border border-green-100 rounded-xl p-4"
                      >

                        <div>

                          <p className="font-bold">
                            🌾{" "}
                            {crop.type}
                          </p>

                          <p className="text-sm text-gray-500">
                            Available
                            quantity
                          </p>

                        </div>

                        <div className="text-right">

                          <p className="font-bold text-green-700">
                            {
                              crop.quantity
                            }{" "}
                            qtl
                          </p>

                        </div>

                      </div>
                    )
                  )}

                </div>

              )}

            </div>

          </section>

        </div>

        {/* ================= LOCATION ================= */}

        <section className="bg-white rounded-2xl shadow-sm border p-6 mt-8">

          <div className="flex items-start gap-4">

            <div className="text-4xl">
              🗺️
            </div>

            <div>

              <h2 className="text-2xl font-bold">
                Farm Location
              </h2>

              <p className="text-gray-500 mt-1">
                Your location will be used
                for transportation calculations.
              </p>

            </div>

          </div>

          <div className="mt-6 h-72 bg-gray-100 rounded-2xl border flex items-center justify-center">

            <div className="text-center">

              <div className="text-6xl">
                📍
              </div>

              {latitude !== null &&
              longitude !== null ? (

                <>
                  <h3 className="font-bold text-xl mt-3">
                    Location Selected
                  </h3>

                  <p className="text-gray-600 mt-2">
                    {latitude.toFixed(6)},
                    {" "}
                    {longitude.toFixed(6)}
                  </p>

                  <p className="text-green-600 font-semibold mt-3">
                    ✓ Ready for
                    transportation
                    calculation
                  </p>
                </>

              ) : (

                <>
                  <h3 className="font-bold text-xl mt-3">
                    No Location Selected
                  </h3>

                  <p className="text-gray-500 mt-2">
                    Use "My Location" above or enter the coordinates manually. You can also save your farm address first and add coordinates later.
                  </p>
                </>

              )}

            </div>

          </div>

        </section>

        {/* ================= NEXT FEATURES ================= */}

        <section className="grid md:grid-cols-2 gap-6 mt-8">

          {/* BUYER COMPARISON */}

          <div className="bg-green-700 text-white rounded-2xl p-7">

            <div className="text-5xl mb-4">
              🏭
            </div>

            <h2 className="text-2xl font-bold">
              Compare Buyers
            </h2>

            <p className="text-green-100 mt-2 leading-relaxed">
              Compare sugar mills and
              kolhus by rate, distance,
              transportation cost and
              estimated net earning.
            </p>

            <button
              onClick={() =>
                navigate("/compare")
              }
              className="mt-6 bg-white text-green-700 hover:bg-gray-100 px-6 py-3 rounded-lg font-bold"
            >
              Compare Buyers →
            </button>

          </div>

          {/* DASHBOARD */}

          <div className="bg-white border rounded-2xl shadow-sm p-7">

            <div className="text-5xl mb-4">
              🏠
            </div>

            <h2 className="text-2xl font-bold">
              Farmer Dashboard
            </h2>

            <p className="text-gray-500 mt-2 leading-relaxed">
              Return to your KisanSetu
              dashboard to access all
              farmer features.
            </p>

            <button
              onClick={() =>
                navigate("/dashboard")
              }
              className="mt-6 bg-gray-800 hover:bg-gray-900 text-white px-6 py-3 rounded-lg font-bold"
            >
              ← Dashboard
            </button>

          </div>

        </section>

      </main>

    </div>
  );
}
