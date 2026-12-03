import {
  useState,
  type SyntheticEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getApiErrorMessage } from "../utils/error";

type Role =
  | "FARMER"
  | "MILL"
  | "KOLHU";

export default function Signup() {
  const navigate = useNavigate();

  const [role, setRole] =
    useState<Role>("FARMER");

  const [name, setName] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const accountTypes = [
    {
      role: "FARMER" as Role,
      icon: "🌾",
      title: "Farmer",
      description:
        "Sell your crops and find the best buyers.",
    },
    {
      role: "MILL" as Role,
      icon: "🏭",
      title: "Sugar Mill",
      description:
        "Buy sugarcane and manage farmer Parchis.",
    },
    {
      role: "KOLHU" as Role,
      icon: "🪵",
      title: "Kolhu",
      description:
        "Buy sugarcane from nearby farmers.",
    },
  ];

  const handleSignup = async (
    e: SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setError("");

    // =========================
    // VALIDATION
    // =========================

    if (password !== confirmPassword) {
      setError(
        "Passwords do not match."
      );
      return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
      setError(
        "Please enter a valid 10-digit mobile number."
      );
      return;
    }

    if (password.length < 6) {
      setError(
        "Password must contain at least 6 characters."
      );
      return;
    }

    try {
      setLoading(true);

      // =========================
      // REGISTER USER
      // =========================

      const response =
        await api.post(
          "/auth/register",
          {
            name,
            phone,
            password,
            role,
          }
        );

      const { token, user } =
        response.data.data;

      // =========================
      // SAVE AUTH DATA
      // =========================

      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      // =========================
      // ROLE BASED REDIRECT
      // =========================

      if (user.role === "FARMER") {

        navigate("/dashboard");

      } else if (user.role === "MILL") {

        navigate("/mill-setup");

      } else if (user.role === "KOLHU") {

        navigate("/kolhu-setup");

      } else {

        navigate("/login");

      }

    } catch (err: unknown) {

      console.error(err);

      setError(
        getApiErrorMessage(err, "Unable to create account.")
      );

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

      <main className="max-w-4xl mx-auto px-6 py-10">

        {/* HEADER */}

        <div className="text-center mb-10">

          <div className="text-6xl mb-4">
            🌾
          </div>

          <h1 className="text-4xl font-bold text-gray-900">
            Create your KisanSetu Account
          </h1>

          <p className="text-gray-600 mt-3">
            Choose your account type to get started.
          </p>

        </div>

        {/* ================= ACCOUNT TYPES ================= */}

        <div className="grid md:grid-cols-3 gap-5 mb-8">

          {accountTypes.map(
            (account) => {

              const selected =
                role === account.role;

              return (
                <button
                  key={account.role}
                  type="button"
                  onClick={() =>
                    setRole(
                      account.role
                    )
                  }
                  className={`text-left bg-white rounded-2xl border-2 p-6 transition ${
                    selected
                      ? "border-green-600 bg-green-50 shadow-md"
                      : "border-gray-200 hover:border-green-300"
                  }`}
                >

                  <div className="text-5xl mb-4">
                    {account.icon}
                  </div>

                  <h2 className="text-xl font-bold text-gray-900">
                    {account.title}
                  </h2>

                  <p className="text-gray-500 mt-2 text-sm leading-relaxed">
                    {account.description}
                  </p>

                  {selected && (
                    <div className="mt-4 text-green-700 font-semibold">
                      ✓ Selected
                    </div>
                  )}

                </button>
              );
            }
          )}

        </div>

        {/* ================= FORM ================= */}

        <div className="bg-white rounded-2xl shadow-sm border p-7 md:p-9">

          <div className="mb-7">

            <h2 className="text-2xl font-bold text-gray-900">

              {role === "FARMER" &&
                "🌾 Farmer Registration"}

              {role === "MILL" &&
                "🏭 Sugar Mill Registration"}

              {role === "KOLHU" &&
                "🪵 Kolhu Registration"}

            </h2>

            <p className="text-gray-500 mt-2">
              Enter your basic account information.
            </p>

          </div>

          {/* ERROR */}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
              ⚠️ {error}
            </div>
          )}

          <form
            onSubmit={handleSignup}
            className="space-y-6"
          >

            {/* NAME */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                {role === "FARMER"
                  ? "Full Name"
                  : "Owner / Contact Name"}
              </label>

              <input
                type="text"
                value={name}
                onChange={(e) =>
                  setName(e.target.value)
                }
                placeholder={
                  role === "FARMER"
                    ? "Enter your full name"
                    : "Enter owner/contact name"
                }
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
                minLength={2}
              />

            </div>

            {/* PHONE */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Mobile Number
              </label>

              <input
                type="tel"
                value={phone}
                onChange={(e) =>
                  setPhone(
                    e.target.value.replace(
                      /\D/g,
                      ""
                    )
                  )
                }
                placeholder="Enter 10-digit mobile number"
                maxLength={10}
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* PASSWORD */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) =>
                  setPassword(
                    e.target.value
                  )
                }
                placeholder="Minimum 6 characters"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
                minLength={6}
              />

            </div>

            {/* CONFIRM PASSWORD */}

            <div>

              <label className="block font-semibold text-gray-700 mb-2">
                Confirm Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(
                    e.target.value
                  )
                }
                placeholder="Re-enter your password"
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />

            </div>

            {/* ACCOUNT TYPE */}

            <div className="bg-gray-50 rounded-xl p-4">

              <p className="text-sm text-gray-600">

                Creating account as:

                <span className="font-bold text-gray-900 ml-1">
                  {role}
                </span>

              </p>

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-3 rounded-xl font-semibold text-lg transition"
            >
              {loading
                ? "Creating Account..."
                : `Create ${
                    role === "FARMER"
                      ? "Farmer"
                      : role === "MILL"
                      ? "Mill"
                      : "Kolhu"
                  } Account`}
            </button>

          </form>

          {/* LOGIN */}

          <div className="text-center mt-7 pt-6 border-t">

            <p className="text-gray-500">
              Already have an account?
            </p>

            <button
              type="button"
              onClick={() =>
                navigate("/login")
              }
              className="text-green-700 font-semibold mt-1 hover:underline"
            >
              Login here →
            </button>

          </div>

        </div>

      </main>

    </div>
  );
}