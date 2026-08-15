import { Router } from "express";

import {
  createMill,
  getMillProfile,
  updateRate,
} from "../controllers/mill.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import { UserRole } from "../generated/prisma/client.js";

const router = Router();

router.post(
  "/profile",
  authenticate,
  requireRole(
    UserRole.MILL,
    UserRole.ADMIN
  ),
  createMill
);

router.get(
  "/profile",
  authenticate,
  requireRole(
    UserRole.MILL,
    UserRole.ADMIN
  ),
  getMillProfile
);

router.put(
  "/rate",
  authenticate,
  requireRole(
    UserRole.MILL,
    UserRole.ADMIN
  ),
  updateRate
);

export default router;