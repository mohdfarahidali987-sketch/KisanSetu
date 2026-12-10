const loaders = {
  login: () => import("../pages/Login"),
  dashboard: () => import("../pages/Dashboard"),
  compare: () => import("../pages/CompareBuyers"),
  farm: () => import("../pages/Farm"),
  slips: () => import("../pages/Slips"),
  payments: () => import("../pages/Payments"),
  millDashboard: () => import("../pages/MillDashboard"),
  kolhuDashboard: () => import("../pages/KolhuDashboard"),
  signup: () => import("../pages/Signup"),
  millSetup: () => import("../pages/MillSetup"),
  kolhuSetup: () => import("../pages/KolhuSetup"),
  farmerMarketplace: () => import("../pages/FarmerMarketplace"),
  buyerMarketplace: () => import("../pages/BuyerMarketplace"),
  listingOffers: () => import("../pages/ListingOffers"),
  orders: () => import("../pages/MarketplaceOrders"),
  analytics: () => import("../pages/Analytics"),
};

const resolveRoute = (path: string): keyof typeof loaders | undefined => {
  if (path.startsWith("/marketplace/listings/")) return "listingOffers";
  const routes: Record<string, keyof typeof loaders> = {
    "/login": "login",
    "/dashboard": "dashboard",
    "/compare": "compare",
    "/farm": "farm",
    "/slips": "slips",
    "/payments": "payments",
    "/mill-dashboard": "millDashboard",
    "/kolhu-dashboard": "kolhuDashboard",
    "/signup": "signup",
    "/mill-setup": "millSetup",
    "/kolhu-setup": "kolhuSetup",
    "/marketplace/farmer": "farmerMarketplace",
    "/marketplace/buyer": "buyerMarketplace",
    "/marketplace/orders": "orders",
    "/analytics": "analytics",
    "/admin-dashboard": "analytics",
  };
  return routes[path];
};

export const pageLoaders = {
  ...loaders,
};

export const preloadRoute = (path: string) => {
  if (!localStorage.getItem("token")) return;
  const route = resolveRoute(path);
  if (!route) return;

  void loaders[route]().catch(() => undefined);

  const reads = [
    ...(["/dashboard", "/farm", "/marketplace/farmer"].includes(path)
      ? ["/farmer/profile"]
      : []),
    ...(["/dashboard", "/slips"].includes(path) ? ["/slips"] : []),
    ...(["/analytics", "/admin-dashboard"].includes(path)
      ? ["/analytics/summary"]
      : []),
  ];
  if (reads.length > 0) {
    void import("./requestCache").then(({ getCachedApi }) => {
      for (const url of reads) {
        void getCachedApi<unknown>(url).catch(() => undefined);
      }
    }).catch(() => undefined);
  }
};
