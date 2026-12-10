import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MarketplaceNavbar } from "../components/MarketplaceNavbar";
import { getDashboardSummaryApi } from "../services/marketplace";
import { getApiErrorMessage } from "../utils/error";

const title = (value: string) =>
  value.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());

const moneyKeys = /amount|sales|payment/i;

export default function Analytics() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    getDashboardSummaryApi()
      .then(setSummary)
      .catch((err: unknown) => setError(getApiErrorMessage(err, "Could not load dashboard analytics")))
      .finally(() => setLoading(false));
  }, [navigate]);

  const role = typeof summary?.role === "string" ? summary.role : "";
  const scalars = Object.entries(summary ?? {}).filter(
    ([key, value]) => key !== "role" && (typeof value === "number" || typeof value === "string")
  );
  const groups = Object.entries(summary ?? {}).filter(
    ([, value]) => Array.isArray(value)
  ) as Array<[string, Array<Record<string, unknown>>]>;

  return (
    <div className="min-h-screen bg-gray-100">
      <MarketplaceNavbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-gray-900">{role === "ADMIN" ? "Admin dashboard" : "Marketplace analytics"}</h1>
        <p className="mt-2 text-gray-600">A summary of activity for your {role.toLowerCase() || "account"} account.</p>
        {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>}
        {loading ? (
          <p className="py-16 text-center text-gray-600">Loading analytics…</p>
        ) : summary ? (
          <>
            <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {scalars.map(([key, value]) => (
                <article key={key} className="rounded-2xl border bg-white p-5 shadow-sm">
                  <p className="text-sm text-gray-500">{title(key)}</p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {moneyKeys.test(key) ? `₹${Number(value).toLocaleString("en-IN")}` : Number(value).toLocaleString("en-IN")}
                  </p>
                </article>
              ))}
            </section>
            <section className="mt-7 grid gap-5 lg:grid-cols-2">
              {groups.map(([key, rows]) => (
                <article key={key} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                  <h2 className="border-b px-5 py-4 text-lg font-bold text-gray-900">{title(key)}</h2>
                  {rows.length === 0 ? <p className="p-5 text-sm text-gray-500">No activity yet.</p> : (
                    <div className="divide-y">
                      {rows.map((row, index) => (
                        <div key={`${key}-${index}`} className="flex flex-wrap justify-between gap-3 px-5 py-3 text-sm">
                          <span className="font-medium text-gray-700">{String(row.status ?? row.role ?? "Activity").replaceAll("_", " ")}</span>
                          <span className="text-gray-600">
                            {row.count !== undefined ? `${String(row.count)} records` : ""}
                            {row.amount !== undefined ? ` · ₹${Number(row.amount).toLocaleString("en-IN")}` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </section>
          </>
        ) : !error ? <p className="mt-6 text-gray-600">No analytics are available yet.</p> : null}
      </main>
    </div>
  );
}
