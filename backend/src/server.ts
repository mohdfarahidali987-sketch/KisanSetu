import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.rout.js";
import authRoutes from "./routes/auth.routes.js";
import farmerRoutes from "./routes/farmer.routes.js";
import buyerRoutes from "./routes/buyer.routes.js";
 import comparisonRoutes from "./routes/comparison.routes.js";
 import slipRoutes from "./routes/slip.routes.js";
 import paymentRoutes from "./routes/payment.routes.js";
 import millRoutes from "./routes/mill.routes.js";
 import kolhuRoutes from "./routes/kolhu.routes.js";
 


const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/buyers", buyerRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/farmer", farmerRoutes);
app.use(
  "/api/comparison",
  comparisonRoutes
);
app.use("/api/slips", slipRoutes);
app.use(
  "/api/payments",
  paymentRoutes
);
app.use(
  "/api/mills",
  millRoutes
);
app.use(
  "/api/kolhus",
  kolhuRoutes
);

const PORT = 5000;

app.listen(PORT, () => {
  console.log(
    `🌾 KisanSetu server running on http://localhost:${PORT}`
  );
});