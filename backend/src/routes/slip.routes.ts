import { Router } from "express";

import {
  getMySlips,
  createSlip,
} from "../controllers/slip.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { UserRole } from "../generated/prisma/client.js";

const router = Router();

router.get(
  "/",
  authenticate,
  requireRole(
    UserRole.FARMER,
    UserRole.ADMIN
  ),
  getMySlips
);

router.post(
  "/",
  authenticate,
  requireRole(
    UserRole.MILL,
    UserRole.ADMIN
  ),
  createSlip
);

export default router;