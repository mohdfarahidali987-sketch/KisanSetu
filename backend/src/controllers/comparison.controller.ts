import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";
import { compareBuyers } from "../services/comparison.service.js";
import { AppError } from "../utils/errors.js";
import { trimmedString } from "../utils/validation.js";

const comparisonSchema = z.object({
  quantity: z.number().finite().positive().max(100000),
  farmId: trimmedString(1, 100).optional(),
  maxDistanceKm: z.number().finite().positive().max(5000).optional(),
  minPricePerQuintal: z.number().finite().nonnegative().max(100000).optional(),
  buyerType: z.enum(["MILL", "KOLHU"]).optional(),
});

export const compare = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const filters = comparisonSchema.parse(req.body);

    const farmer = await prisma.farmer.findUnique({
      where: {
        userId: req.user!.userId,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }

    const results = await compareBuyers(farmer.id, filters);

    return res.status(200).json({
      success: true,
      message: "Buyer comparison completed",
      data: results,
    });
  } catch (error) {
    return next(error);
  }
};
