import { Response } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getFarmerProfile,
  addFarm,
  addCrop,
} from "../services/farmer.service.js";

export const getProfile = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const farmer = await getFarmerProfile(req.user!.userId);

    res.status(200).json({
      success: true,
      data: farmer,
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Farmer not found",
    });
  }
};

const farmSchema = z.object({
  name: z.string().min(2),
  village: z.string().min(2),
  district: z.string().min(2),
  state: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const createFarm = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data = farmSchema.parse(req.body);

    const farm = await addFarm(
      req.user!.userId,
      data
    );

    res.status(201).json({
      success: true,
      message: "Farm added successfully",
      data: farm,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid farm data",
        errors: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to add farm",
    });
  }
};

const cropSchema = z.object({
  type: z.enum([
    "SUGARCANE",
    "TOMATO",
    "POTATO",
    "ONION",
    "OTHER",
  ]),
  quantity: z.number().positive(),
});

export const createCrop = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data = cropSchema.parse(req.body);

    const crop = await addCrop(
      req.user!.userId,
      data
    );

    res.status(201).json({
      success: true,
      message: "Crop added successfully",
      data: crop,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid crop data",
        errors: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to add crop",
    });
  }
};