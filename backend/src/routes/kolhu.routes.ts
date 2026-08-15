import { Router } from "express";

import {
  createKolhu,
  getKolhuProfile,
  updateRate,
} from "../controllers/kolhu.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import { UserRole } from "../generated/prisma/client.js";

const router = Router();

// =====================================
// CREATE KOLHU PROFILE
// POST /api/kolhus/profile
// =====================================

router.post(
  "/profile",
  authenticate,
  requireRole(UserRole.KOLHU),
  createKolhu
);

// =====================================
// GET KOLHU PROFILE
// GET /api/kolhus/profile
// =====================================

router.get(
  "/profile",
  authenticate,
  requireRole(UserRole.KOLHU),
  getKolhuProfile
);

// =====================================
// UPDATE SUGARCANE RATE
// PUT /api/kolhus/rate
// =====================================

router.put(
  "/rate",
  authenticate,
  requireRole(UserRole.KOLHU),
  updateRate
);

export default router;