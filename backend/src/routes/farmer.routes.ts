import { Router } from "express";
import {
  getProfile,
  createFarm,
  updateFarm,
  createCrop,
} from "../controllers/farmer.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { UserRole } from "../generated/prisma/client.js";

const router = Router();

router.use(authenticate, requireRole(UserRole.FARMER));

router.get("/profile", getProfile);

router.post("/farms", createFarm);
router.patch("/farms/:id", updateFarm);

router.post("/crops", createCrop);

export default router;
