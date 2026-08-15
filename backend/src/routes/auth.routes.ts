import { Router } from "express";
import {
  register,
  login,
} from "../controllers/auth.controller.js";
import {
  authenticate,
  AuthRequest,
} from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);

router.get("/me", authenticate, (req: AuthRequest, res) => {
  res.json({
    success: true,
    message: "You are authenticated",
    user: req.user,
  });
});

export default router;