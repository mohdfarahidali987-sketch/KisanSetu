import { Router } from "express";

import {
  getMyPayments,
  createPaymentRecord,
} from "../controllers/payment.controller.js";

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
  getMyPayments
);

router.post(
  "/",
  authenticate,
  requireRole(
    UserRole.MILL,
    UserRole.ADMIN
  ),
  createPaymentRecord
);

export default router;