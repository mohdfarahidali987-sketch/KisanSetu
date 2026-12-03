import { useState, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getApiErrorMessage } from "../utils/error";

export default function Login() {
  const navigate = useNavigate();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (
    e: SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const response = await api.post(
        "/auth/login",
        {
          phone,
          password,
        }
      );

      const { token, user } =
        response.data.data;

      // Save authentication data
      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      // Redirect according to role
      if (user.role === "FARMER") {
        navigate("/dashboard");
      } else if (user.role === "MILL") {
        navigate("/mill-dashboard");
      } else if (user.role === "KOLHU") {
        navigate("/kolhu-dashboard");
      } else if (user.role === "ADMIN") {
        navigate("/admin-dashboard");
      } else {
        navigate("/dashboard");
      }

    } catch (error: unknown) {
      setError(getApiErrorMessage(error, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">

      <div className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md">

        {/* HEADER */}

        <h1 className="text-3xl font-bold text-center mb-2">
          🌾 KisanSetu
        </h1>

        <p className="text-center text-gray-500 mb-6">
          Login to your account
        </p>

        {/* ERROR */}

        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        {/* LOGIN FORM */}

        <form
          onSubmit={handleLogin}
          className="space-y-4"
        >

          {/* PHONE */}

          <div>
            <label className="block mb-1 font-medium">
              Mobile Number
            </label>

            <input
              type="text"
              value={phone}
              onChange={(e) =>
                setPhone(
                  e.target.value.replace(
                    /\D/g,
                    ""
                  )
                )
              }
              placeholder="Enter mobile number"
              maxLength={10}
              className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
              required
            />
          </div>

          {/* PASSWORD */}

          <div>
            <label className="block mb-1 font-medium">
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
              placeholder="Enter password"
              className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
              required
            />
          </div>

          {/* LOGIN BUTTON */}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white p-3 rounded-lg font-semibold transition"
          >
            {loading
              ? "Logging in..."
              : "Login"}
          </button>

        </form>

        {/* SIGNUP */}

        <div className="text-center mt-6 pt-5 border-t">

          <p className="text-gray-500">
            Don't have an account?
          </p>

          <button
            type="button"
            onClick={() =>
              navigate("/signup")
            }
            className="text-green-700 font-semibold mt-1 hover:underline"
          >
            Create an Account →
          </button>

        </div>

      </div>

    </div>
  );
}
