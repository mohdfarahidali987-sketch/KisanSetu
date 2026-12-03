import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getMyMill,
  updateSugarcaneRate,
  createMillProfile,
} from "../services/mill.service.js";
import { AppError } from "../utils/errors.js";
import {
  optionalCoordinatesShape,
  trimmedString,
  withPairedCoordinates,
} from "../utils/validation.js";

const millSchema = withPairedCoordinates(
  z.object({
    name: trimmedString(2, 100),
    village: trimmedString(2, 100),
    district: trimmedString(2, 100),
    state: trimmedString(2, 100),
    ...optionalCoordinatesShape,
  })
);

const rateSchema = z.object({
  pricePerQuintal: z.number().finite().positive().max(100000),
  transportRateKm: z.number().finite().nonnegative().max(10000),
});

export const createMill = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = millSchema.parse(req.body);

    const existingMill = await getMyMill(req.user!.userId);

    if (existingMill) {
      throw new AppError("Mill profile already exists", 400);
    }

    const mill = await createMillProfile(req.user!.userId, data);

    return res.status(201).json({
      success: true,
      message: "Mill profile created successfully",
      data: mill,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMillProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const mill = await getMyMill(req.user!.userId);

    if (!mill) {
      throw new AppError("Mill profile not found", 404);
    }

    return res.status(200).json({
      success: true,
      data: mill,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateRate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = rateSchema.parse(req.body);

    const rate = await updateSugarcaneRate(
      req.user!.userId,
      data.pricePerQuintal,
      data.transportRateKm
    );

    return res.status(200).json({
      success: true,
      message: "Sugarcane rate updated successfully",
      data: rate,
    });
  } catch (error) {
    return next(error);
  }
};
