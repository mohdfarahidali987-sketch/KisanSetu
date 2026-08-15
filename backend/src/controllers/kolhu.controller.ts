import { Response } from "express";
import { z } from "zod";

import { AuthRequest } from "../middleware/auth.middleware.js";

import {
  getMyKolhu,
  updateSugarcaneRate,
  createKolhuProfile,
} from "../services/kolhu.service.js";

// =====================================
// SCHEMAS
// =====================================

const kolhuProfileSchema = z.object({
  name: z.string().min(2),

  village: z.string().min(2),

  district: z.string().min(2),

  state: z.string().min(2),

  latitude: z.number().optional(),

  longitude: z.number().optional(),
});

const rateSchema = z.object({
  pricePerQuintal: z
    .number()
    .positive(),

  transportRateKm: z
    .number()
    .nonnegative(),
});

// =====================================
// CREATE KOLHU PROFILE
// POST /api/kolhus/profile
// =====================================

export const createKolhu = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data =
      kolhuProfileSchema.parse(req.body);

    const kolhu =
      await createKolhuProfile(
        req.user!.userId,
        data
      );

    return res.status(201).json({
      success: true,
      message:
        "Kolhu profile created successfully",
      data: kolhu,
    });

  } catch (error) {

    console.error(error);

    // Validation error
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid Kolhu profile data",
        errors: error.issues,
      });
    }

    // Other errors
    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to create Kolhu profile",
    });
  }
};

// =====================================
// GET KOLHU PROFILE
// GET /api/kolhus/profile
// =====================================

export const getKolhuProfile = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const kolhu =
      await getMyKolhu(
        req.user!.userId
      );

    return res.status(200).json({
      success: true,
      data: kolhu,
    });

  } catch (error) {

    console.error(error);

    return res.status(404).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Kolhu profile not found",
    });
  }
};

// =====================================
// UPDATE SUGARCANE RATE
// PUT /api/kolhus/rate
// =====================================

export const updateRate = async (
  req: AuthRequest,
  res: Response
) => {
  try {

    const data =
      rateSchema.parse(req.body);

    const rate =
      await updateSugarcaneRate(
        req.user!.userId,
        data.pricePerQuintal,
        data.transportRateKm
      );

    return res.status(200).json({
      success: true,
      message:
        "Sugarcane rate updated successfully",
      data: rate,
    });

  } catch (error) {

    console.error(error);

    // Validation error
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid rate data",
        errors: error.issues,
      });
    }

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update rate",
    });
  }
};