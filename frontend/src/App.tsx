import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { lazy, Suspense } from "react";
import { pageLoaders } from "./services/routePrefetch";

const Login = lazy(pageLoaders.login);
const Dashboard = lazy(pageLoaders.dashboard);
const CompareBuyers = lazy(pageLoaders.compare);
const Farm = lazy(pageLoaders.farm);
const Slips = lazy(pageLoaders.slips);
const Payments = lazy(pageLoaders.payments);
const MillDashboard = lazy(pageLoaders.millDashboard);
const KolhuDashboard = lazy(pageLoaders.kolhuDashboard);
const Signup = lazy(pageLoaders.signup);
const MillSetup = lazy(pageLoaders.millSetup);
const KolhuSetup = lazy(pageLoaders.kolhuSetup);
const FarmerMarketplace = lazy(pageLoaders.farmerMarketplace);
const BuyerMarketplace = lazy(pageLoaders.buyerMarketplace);
const ListingOffers = lazy(pageLoaders.listingOffers);
const MarketplaceOrders = lazy(pageLoaders.orders);
const Analytics = lazy(pageLoaders.analytics);

function MarketplaceAccess({ roles }: { roles: string[] }) {
  if (!localStorage.getItem("token")) return <Navigate to="/login" replace />;
  let role = "";
  try {
    role = JSON.parse(localStorage.getItem("user") || "{}").role || "";
  } catch {
    localStorage.removeItem("user");
  }
  if (!roles.includes(role)) {
    const dashboard = role === "MILL" ? "/mill-dashboard" : role === "KOLHU" ? "/kolhu-dashboard" : "/dashboard";
    return <Navigate to={dashboard} replace />;
  }
  return <Outlet />;
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-gray-100 text-sm font-medium text-gray-600">Loading page…</div>}>
       <Routes>

        <Route
          path="/"
          element={
            <Navigate
              to="/login"
              replace
            />
          }
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />
        <Route
  path="/kolhu-setup"
  element={<KolhuSetup />}
/>
        <Route
  path="/mill-setup"
  element={<MillSetup />}
/>

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/farm"
          element={<Farm />}
        />

        <Route
          path="/compare"
          element={<CompareBuyers />}
        />

        <Route
          path="/mill-dashboard"
          element={<MillDashboard />}
        />

        <Route
          path="/slips"
          element={<Slips />}
        />

        <Route
          path="/payments"
          element={<Payments />}
        />

        <Route
          path="/kolhu-dashboard"
          element={<KolhuDashboard />}
        />

        <Route element={<MarketplaceAccess roles={["FARMER"]} />}>
          <Route path="/marketplace/farmer" element={<FarmerMarketplace />} />
          <Route path="/marketplace/listings/:id/offers" element={<ListingOffers />} />
        </Route>
        <Route element={<MarketplaceAccess roles={["MILL", "KOLHU"]} />}>
          <Route path="/marketplace/buyer" element={<BuyerMarketplace />} />
        </Route>
        <Route element={<MarketplaceAccess roles={["FARMER", "MILL", "KOLHU", "ADMIN"]} />}>
          <Route path="/marketplace/orders" element={<MarketplaceOrders />} />
        </Route>
        <Route element={<MarketplaceAccess roles={["FARMER", "MILL", "KOLHU", "ADMIN"]} />}>
          <Route path="/analytics" element={<Analytics />} />
        </Route>
        <Route element={<MarketplaceAccess roles={["ADMIN"]} />}>
          <Route path="/admin-dashboard" element={<Analytics />} />
        </Route>

       </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
