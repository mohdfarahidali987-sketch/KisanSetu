import { Router } from "express";
import { compare } from "../controllers/comparison.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/",
  authenticate,
  compare
);

export default router;