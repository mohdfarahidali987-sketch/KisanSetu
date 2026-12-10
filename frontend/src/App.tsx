import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import CompareBuyers from "./pages/CompareBuyers";
import Farm from "./pages/Farm";
import Slips from "./pages/Slips";
import Payments from "./pages/Payments";
import MillDashboard from "./pages/MillDashboard";
import KolhuDashboard from "./pages/KolhuDashboard";
import Signup from "./pages/Signup";
import MillSetup from "./pages/MillSetup";
import KolhuSetup from "./pages/KolhuSetup";
import FarmerMarketplace from "./pages/FarmerMarketplace";
import BuyerMarketplace from "./pages/BuyerMarketplace";
import ListingOffers from "./pages/ListingOffers";
import MarketplaceOrders from "./pages/MarketplaceOrders";
import Analytics from "./pages/Analytics";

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
    </BrowserRouter>
  );
}

export default App;
