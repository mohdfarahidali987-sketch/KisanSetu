import { Router } from "express";
import {
  getMills,
  getKolhus,
} from "../controllers/buyer.controller.js";

const router = Router();

router.get("/mills", getMills);

router.get("/kolhus", getKolhus);

export default router;