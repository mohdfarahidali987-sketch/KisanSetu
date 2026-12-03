import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getMyKolhu,
  updateSugarcaneRate,
  createKolhuProfile,
} from "../services/kolhu.service.js";
import {
  optionalCoordinatesShape,
  trimmedString,
  withPairedCoordinates,
} from "../utils/validation.js";

const kolhuProfileSchema = withPairedCoordinates(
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

export const createKolhu = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = kolhuProfileSchema.parse(req.body);

    const kolhu = await createKolhuProfile(req.user!.userId, data);

    return res.status(201).json({
      success: true,
      message: "Kolhu profile created successfully",
      data: kolhu,
    });
  } catch (error) {
    return next(error);
  }
};

export const getKolhuProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const kolhu = await getMyKolhu(req.user!.userId);

    return res.status(200).json({
      success: true,
      data: kolhu,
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
