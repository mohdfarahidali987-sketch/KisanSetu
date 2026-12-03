import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";
import { compareBuyers } from "../services/comparison.service.js";
import { AppError } from "../utils/errors.js";

const comparisonSchema = z.object({
  quantity: z.number().finite().positive().max(100000),
});

export const compare = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { quantity } = comparisonSchema.parse(req.body);

    const farmer = await prisma.farmer.findUnique({
      where: {
        userId: req.user!.userId,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }

    const results = await compareBuyers(farmer.id, quantity);

    return res.status(200).json({
      success: true,
      message: "Buyer comparison completed",
      data: results,
    });
  } catch (error) {
    return next(error);
  }
};
