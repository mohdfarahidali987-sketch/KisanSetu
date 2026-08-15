import { Response } from "express";
import { z } from "zod";

import { AuthRequest } from "../middleware/auth.middleware.js";

import {
  getMyMill,
  updateSugarcaneRate,
  createMillProfile,
} from "../services/mill.service.js";

const millSchema = z.object({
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
// CREATE MILL PROFILE
// =====================================

export const createMill = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data =
      millSchema.parse(req.body);

    const existingMill =
      await getMyMill(
        req.user!.userId
      );

    if (existingMill) {
      return res.status(400).json({
        success: false,
        message:
          "Mill profile already exists",
      });
    }

    const mill =
      await createMillProfile(
        req.user!.userId,
        data
      );

    return res.status(201).json({
      success: true,
      message:
        "Mill profile created successfully",
      data: mill,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid mill data",
        errors: error.issues,
      });
    }

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to create mill profile",
    });
  }
};

// =====================================
// GET MILL PROFILE + RATE
// =====================================

export const getMillProfile = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const mill = await getMyMill(
      req.user!.userId
    );

    if (!mill) {
      return res.status(404).json({
        success: false,
        message:
          "Mill profile not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: mill,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message:
        "Failed to fetch mill",
    });
  }
};

// =====================================
// UPDATE SUGARCANE RATE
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

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid rate data",
        errors: error.issues,
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Failed to update rate",
    });
  }
};


 