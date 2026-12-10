import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from "../services/marketplace";
import { getCachedApi, invalidateApiCache } from "../services/requestCache";
import { preloadRoute } from "../services/routePrefetch";
import type { NotificationItem } from "../types/marketplace";

interface StoredUser {
  id?: string;
  name?: string;
  role?: string;
}

export function MarketplaceNavbar() {
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [openBell, setOpenBell] = useState(false);

  let user: StoredUser = {};
  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    localStorage.removeItem("user");
  }
  const role = user.role || "FARMER";

  const dashboardPath =
    role === "MILL"
      ? "/mill-dashboard"
      : role === "KOLHU"
        ? "/kolhu-dashboard"
        : role === "ADMIN"
          ? "/admin-dashboard"
          : "/dashboard";

  const marketplacePath =
    role === "MILL" || role === "KOLHU"
      ? "/marketplace/buyer"
      : role === "ADMIN"
        ? "/marketplace/orders"
        : "/marketplace/farmer";

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    let cancelled = false;
    const loadNotifications = async () => {
      try {
        const res = await getCachedApi<{ data: { items: NotificationItem[]; pagination: unknown; unreadCount: number } }>(
          "/notifications",
          { params: { limit: 8 } },
          20_000
        );
        const data = res.data.data;
        if (!cancelled) {
          setNotifications(data.items);
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Non-blocking notification fetch
      }
    };

    void loadNotifications();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationReadApi(id);
      invalidateApiCache("/notifications");
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient errors
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsReadApi();
      invalidateApiCache("/notifications");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient errors
    }
  };

  const handleLogout = () => {
    invalidateApiCache();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <nav className="bg-green-700 text-white relative z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap justify-between items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(dashboardPath)}
          className="text-2xl font-bold flex items-center gap-2"
        >
          🌾 KisanSetu
        </button>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onMouseEnter={() => preloadRoute(dashboardPath)}
            onFocus={() => preloadRoute(dashboardPath)}
            onClick={() => navigate(dashboardPath)}
            className="bg-green-800 hover:bg-green-900 px-3.5 py-2 rounded-lg text-sm font-semibold"
          >
            Dashboard
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute(marketplacePath)}
            onFocus={() => preloadRoute(marketplacePath)}
            onClick={() => navigate(marketplacePath)}
            className="bg-green-800 hover:bg-green-900 px-3.5 py-2 rounded-lg text-sm font-semibold"
          >
            Marketplace
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute("/marketplace/orders")}
            onFocus={() => preloadRoute("/marketplace/orders")}
            onClick={() => navigate("/marketplace/orders")}
            className="bg-green-800 hover:bg-green-900 px-3.5 py-2 rounded-lg text-sm font-semibold"
          >
            Orders
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute("/analytics")}
            onFocus={() => preloadRoute("/analytics")}
            onClick={() => navigate("/analytics")}
            className="bg-green-800 hover:bg-green-900 px-3.5 py-2 rounded-lg text-sm font-semibold"
          >
            Analytics
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenBell((prev) => !prev)}
              aria-label="Notifications"
              className="bg-green-800 hover:bg-green-900 px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              <span>🔔</span>
              {unreadCount > 0 && (
                <span className="bg-amber-400 text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            {openBell && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-gray-800 rounded-2xl shadow-xl border p-4 z-40">
                <div className="flex justify-between items-center pb-3 border-b">
                  <span className="font-bold text-sm">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs text-green-700 font-semibold hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <p className="text-sm text-gray-500 py-6 text-center">
                    No notifications yet.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.isRead) {
                            void handleMarkRead(notif.id);
                          }
                        }}
                        className={`py-3 px-2 cursor-pointer rounded-lg ${
                          notif.isRead ? "opacity-75" : "bg-green-50/70"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-semibold text-xs text-gray-900">
                            {notif.title}
                          </p>
                          {!notif.isRead && (
                            <span className="w-2 h-2 rounded-full bg-green-600 mt-1 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-gray-600 mt-1">
                          {notif.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="bg-green-900 hover:bg-red-700 px-3.5 py-2 rounded-lg text-sm font-semibold transition"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
