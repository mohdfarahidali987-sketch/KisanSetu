import { Router } from "express";
import { compare } from "../controllers/comparison.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { UserRole } from "../generated/prisma/client.js";

const router = Router();

router.post(
  "/",
  authenticate,
  requireRole(UserRole.FARMER),
  compare
);

export default router;