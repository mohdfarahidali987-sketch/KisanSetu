import { Router } from "express";
import { UserRole } from "../generated/prisma/client.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { sugarcanePriceInsight } from "../controllers/insight.controller.js";

const router = Router();

router.get(
  "/price",
  authenticate,
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  sugarcanePriceInsight
);

export default router;
