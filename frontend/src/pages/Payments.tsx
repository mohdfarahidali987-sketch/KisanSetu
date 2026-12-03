import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getApiErrorMessage } from "../utils/error";

interface Mill {
  id: string;
  name: string;
}

interface Slip {
  id: string;
  slipNumber: string;
  quantity: number;
  pricePerQuintal: number;
  expectedAmount: number;
  mill: Mill;
}

interface Payment {
  id: string;
  amount: number;
  dueDate: string;
  paidDate: string | null;
  status: "PENDING" | "PAID" | "FAILED";
  transactionId: string | null;
  slip: Slip;
}

export default function Payments() {
  const navigate = useNavigate();

  const [payments, setPayments] =
    useState<Payment[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const token =
    localStorage.getItem("token");

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        if (!token) {
          navigate("/login");
          return;
        }

        setLoading(true);
        setError("");

        const response = await api.get(
          "/payments",
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

        setPayments(
          response.data.data || []
        );
      } catch (err: unknown) {
        console.error(err);

        setError(
          getApiErrorMessage(err, "Failed to load payments")
        );
      } finally {
        setLoading(false);
      }
    };

    fetchPayments();
  }, [token, navigate]);

  const formatMoney = (
    amount: number
  ) => {
    return `₹${Number(
      amount || 0
    ).toLocaleString("en-IN")}`;
  };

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

  const getStatusStyle = (
    status: Payment["status"]
  ) => {
    if (status === "PAID") {
      return "bg-green-100 text-green-700";
    }

    if (status === "FAILED") {
      return "bg-red-100 text-red-700";
    }

    return "bg-yellow-100 text-yellow-700";
  };

  const getStatusText = (
    status: Payment["status"]
  ) => {
    if (status === "PAID") {
      return "Paid";
    }

    if (status === "FAILED") {
      return "Failed";
    }

    return "Payment Pending";
  };

  const totalAmount =
    payments.reduce(
      (sum, payment) =>
        sum + payment.amount,
      0
    );

  const pendingAmount =
    payments
      .filter(
        (payment) =>
          payment.status ===
          "PENDING"
      )
      .reduce(
        (sum, payment) =>
          sum + payment.amount,
        0
      );

  const paidAmount =
    payments
      .filter(
        (payment) =>
          payment.status ===
          "PAID"
      )
      .reduce(
        (sum, payment) =>
          sum + payment.amount,
        0
      );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">

        <div className="text-center">

          <div className="text-6xl mb-4">
            💰
          </div>

          <p className="text-xl font-semibold text-gray-700">
            Loading payments...
          </p>

        </div>

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">

      {/* ================= NAVBAR ================= */}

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
                navigate("/slips")
              }
              className="bg-green-800 hover:bg-green-900 px-4 py-2 rounded-lg"
            >
              My Slips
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

      <main className="max-w-6xl mx-auto px-6 py-8">

        <div className="mb-8">

          <h1 className="text-4xl font-bold text-gray-900">
            💰 My Payments
          </h1>

          <p className="text-gray-600 mt-2">
            Track your sugarcane payments,
            due dates and payment history.
          </p>

        </div>

        {/* ================= ERROR ================= */}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6">
            ⚠️ {error}
          </div>
        )}

        {/* ================= SUMMARY ================= */}

        {payments.length > 0 && (

          <div className="grid md:grid-cols-3 gap-5 mb-8">

            <div className="bg-white border rounded-2xl p-6 shadow-sm">

              <p className="text-gray-500">
                Total Payment
              </p>

              <p className="text-3xl font-bold mt-2">
                {formatMoney(
                  totalAmount
                )}
              </p>

            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6">

              <p className="text-yellow-700">
                Pending
              </p>

              <p className="text-3xl font-bold text-yellow-700 mt-2">
                {formatMoney(
                  pendingAmount
                )}
              </p>

            </div>

            <div className="bg-green-50 border border-green-200 rounded-2xl p-6">

              <p className="text-green-700">
                Paid
              </p>

              <p className="text-3xl font-bold text-green-700 mt-2">
                {formatMoney(
                  paidAmount
                )}
              </p>

            </div>

          </div>

        )}

        {/* ================= EMPTY ================= */}

        {!error &&
          payments.length === 0 && (

            <div className="bg-white border rounded-2xl shadow-sm p-12 text-center">

              <div className="text-7xl">
                💰
              </div>

              <h2 className="text-2xl font-bold mt-5">
                No Payments Yet
              </h2>

              <p className="text-gray-500 mt-2">
                Your payment information will
                appear here after a sugarcane
                slip is generated.
              </p>

            </div>

          )}

        {/* ================= PAYMENT LIST ================= */}

        <div className="space-y-6">

          {payments.map(
            (payment) => (

              <div
                key={payment.id}
                className="bg-white border rounded-2xl shadow-sm overflow-hidden"
              >

                {/* HEADER */}

                <div className="px-6 py-5 border-b bg-gray-50">

                  <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">

                    <div>

                      <p className="text-sm text-gray-500">
                        Sugar Mill
                      </p>

                      <h2 className="text-2xl font-bold">
                        {payment.slip.mill.name}
                      </h2>

                    </div>

                    <span
                      className={`w-fit px-4 py-2 rounded-full font-semibold ${getStatusStyle(
                        payment.status
                      )}`}
                    >
                      {getStatusText(
                        payment.status
                      )}
                    </span>

                  </div>

                </div>

                {/* BODY */}

                <div className="p-6">

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

                    <div className="bg-gray-50 rounded-xl p-4">

                      <p className="text-sm text-gray-500">
                        Parchi Number
                      </p>

                      <p className="font-bold mt-1">
                        {payment.slip.slipNumber}
                      </p>

                    </div>

                    <div className="bg-gray-50 rounded-xl p-4">

                      <p className="text-sm text-gray-500">
                        Quantity
                      </p>

                      <p className="font-bold mt-1">
                        {payment.slip.quantity}{" "}
                        Quintal
                      </p>

                    </div>

                    <div className="bg-gray-50 rounded-xl p-4">

                      <p className="text-sm text-gray-500">
                        Due Date
                      </p>

                      <p className="font-bold mt-1">
                        {formatDate(
                          payment.dueDate
                        )}
                      </p>

                    </div>

                    <div className="bg-green-50 rounded-xl p-4">

                      <p className="text-sm text-green-700">
                        Amount
                      </p>

                      <p className="font-bold text-xl text-green-700 mt-1">
                        {formatMoney(
                          payment.amount
                        )}
                      </p>

                    </div>

                  </div>

                  {/* PAID INFORMATION */}

                  {payment.status ===
                    "PAID" && (

                    <div className="mt-6 bg-green-50 border border-green-200 rounded-xl p-5">

                      <p className="font-semibold text-green-800">
                        ✓ Payment Completed
                      </p>

                      {payment.paidDate && (
                        <p className="text-sm text-green-700 mt-1">
                          Paid on{" "}
                          {formatDate(
                            payment.paidDate
                          )}
                        </p>
                      )}

                      {payment.transactionId && (
                        <p className="text-sm text-green-700 mt-1">
                          Transaction ID:{" "}
                          {payment.transactionId}
                        </p>
                      )}

                    </div>

                  )}

                  {/* PENDING INFORMATION */}

                  {payment.status ===
                    "PENDING" && (

                    <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-xl p-5">

                      <p className="font-semibold text-yellow-800">
                        ⏳ Payment Pending
                      </p>

                      <p className="text-sm text-yellow-700 mt-1">
                        Expected payment date:{" "}
                        {formatDate(
                          payment.dueDate
                        )}
                      </p>

                    </div>

                  )}

                </div>

              </div>

            )
          )}

        </div>

        {/* ================= FOOTER BUTTONS ================= */}

        <div className="flex flex-wrap gap-4 mt-10">

          <button
            onClick={() =>
              navigate("/slips")
            }
            className="bg-white border border-gray-300 hover:bg-gray-50 px-5 py-3 rounded-lg font-semibold"
          >
            ← My Slips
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