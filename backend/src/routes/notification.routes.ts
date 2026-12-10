import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import {
  listNotifications,
  readAllNotifications,
  readNotification,
} from "../controllers/notification.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", listNotifications);
router.patch("/read-all", readAllNotifications);
router.patch("/:id/read", readNotification);

export default router;
