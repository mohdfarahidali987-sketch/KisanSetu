import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getFarmerProfile,
  addFarm,
  updateFarm as updateFarmerFarm,
  addCrop,
} from "../services/farmer.service.js";
import {
  optionalCoordinatesShape,
  trimmedString,
  withPairedCoordinates,
} from "../utils/validation.js";

export const getProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const farmer = await getFarmerProfile(req.user!.userId);

    return res.status(200).json({
      success: true,
      data: farmer,
    });
  } catch (error) {
    return next(error);
  }
};

const farmSchema = withPairedCoordinates(
  z.object({
    name: trimmedString(2, 100),
    village: trimmedString(2, 100),
    district: trimmedString(2, 100),
    state: trimmedString(2, 100),
    ...optionalCoordinatesShape,
  })
);

export const createFarm = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = farmSchema.parse(req.body);

    const farm = await addFarm(req.user!.userId, data);

    return res.status(201).json({
      success: true,
      message: "Farm added successfully",
      data: farm,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateFarm = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const farmId = trimmedString(1, 100).parse(req.params.id);
    const data = farmSchema.parse(req.body);
    const farm = await updateFarmerFarm(req.user!.userId, farmId, data);

    return res.status(200).json({
      success: true,
      message: "Farm updated successfully",
      data: farm,
    });
  } catch (error) {
    return next(error);
  }
};

const cropSchema = z.object({
  type: z.enum(["SUGARCANE", "TOMATO", "POTATO", "ONION", "OTHER"]),
  quantity: z.number().finite().positive().max(100000),
});

export const createCrop = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = cropSchema.parse(req.body);

    const crop = await addCrop(req.user!.userId, data);

    return res.status(201).json({
      success: true,
      message: "Crop added successfully",
      data: crop,
    });
  } catch (error) {
    return next(error);
  }
};
