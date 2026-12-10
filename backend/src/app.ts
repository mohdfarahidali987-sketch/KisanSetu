import express from "express";
import cors from "cors";

import { env } from "./config/env.js";
import { AppError } from "./utils/errors.js";
import { securityHeaders } from "./middleware/security.middleware.js";
import { createRateLimiter } from "./middleware/rateLimit.middleware.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";

import healthRoutes from "./routes/health.rout.js";
import authRoutes from "./routes/auth.routes.js";
import farmerRoutes from "./routes/farmer.routes.js";
import buyerRoutes from "./routes/buyer.routes.js";
import comparisonRoutes from "./routes/comparison.routes.js";
import slipRoutes from "./routes/slip.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import millRoutes from "./routes/mill.routes.js";
import kolhuRoutes from "./routes/kolhu.routes.js";
import marketplaceRoutes from "./routes/marketplace.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import insightRoutes from "./routes/insight.routes.js";

export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");
  app.use(securityHeaders);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError("Origin not allowed by CORS", 403));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  app.use(express.json({ limit: "100kb" }));

  const generalLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: "Too many requests from this IP, please try again later",
  });

  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many authentication attempts, please try again later",
  });

  app.use("/api", generalLimiter);
  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api/buyers", buyerRoutes);
  app.use("/api/health", healthRoutes);
  app.use("/api/farmer", farmerRoutes);
  app.use("/api/comparison", comparisonRoutes);
  app.use("/api/slips", slipRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/mills", millRoutes);
  app.use("/api/kolhus", kolhuRoutes);
  app.use("/api/marketplace", marketplaceRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/insights", insightRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
