import { Router } from "express";
import {
  getProfile,
  createFarm,
  createCrop,
} from "../controllers/farmer.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticate);

router.get("/profile", getProfile);

router.post("/farms", createFarm);

router.post("/crops", createCrop);

export default router;