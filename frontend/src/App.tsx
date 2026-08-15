import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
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

      </Routes>
    </BrowserRouter>
  );
}

export default App;