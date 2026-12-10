import { Router } from "express";
import { UserRole } from "../generated/prisma/client.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { dashboardSummary } from "../controllers/analytics.controller.js";

const router = Router();

router.get(
  "/summary",
  authenticate,
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  dashboardSummary
);

export default router;
