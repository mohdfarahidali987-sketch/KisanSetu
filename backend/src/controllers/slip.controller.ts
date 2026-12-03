import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";
import { UserRole } from "../generated/prisma/client.js";
import {
  getFarmerSlips,
  createSugarcaneSlip,
} from "../services/slip.servise.js";
import { AppError } from "../utils/errors.js";
import {
  trimmedString,
  validDateStringSchema,
} from "../utils/validation.js";

const createSlipSchema = z.object({
  farmerId: trimmedString(1, 100),
  millId: trimmedString(1, 100).optional(),
  quantity: z.number().finite().positive().max(100000),
  pricePerQuintal: z.number().finite().positive().max(100000).optional(),
  slipDate: validDateStringSchema,
  status: z.enum(["GENERATED", "SCHEDULED"]).optional(),
});

export const getMySlips = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.userId;

    const farmer = await prisma.farmer.findUnique({
      where: {
        userId,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }

    const slips = await getFarmerSlips(farmer.id);

    return res.status(200).json({
      success: true,
      message: "Slips fetched successfully",
      data: slips,
    });
  } catch (error) {
    return next(error);
  }
};

export const createSlip = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createSlipSchema.parse(req.body);
    const requester = req.user!;

    let targetMillId: string;
    let officialPricePerQuintal: number;

    if (requester.role === UserRole.MILL) {
      const ownMill = await prisma.mill.findUnique({
        where: { userId: requester.userId },
        include: {
          rates: {
            where: { crop: "SUGARCANE" },
            orderBy: { updatedAt: "desc" },
            take: 1,
          },
        },
      });

      if (!ownMill) {
        throw new AppError("Mill profile not found", 404);
      }

      if (data.millId && data.millId !== ownMill.id) {
        throw new AppError(
          "You can only create slips for your own mill",
          403
        );
      }

      const activeRate = ownMill.rates[0];
      if (!activeRate) {
        throw new AppError(
          "Please configure your sugarcane rate before generating a slip",
          400
        );
      }

      if (
        data.pricePerQuintal !== undefined &&
        Math.abs(data.pricePerQuintal - activeRate.pricePerQuintal) > 0.001
      ) {
        throw new AppError(
          "Price per quintal does not match your mill's active sugarcane rate",
          400
        );
      }

      targetMillId = ownMill.id;
      officialPricePerQuintal = activeRate.pricePerQuintal;
    } else {
      if (!data.millId) {
        throw new AppError("millId is required", 400);
      }

      const targetMill = await prisma.mill.findUnique({
        where: { id: data.millId },
        include: {
          rates: {
            where: { crop: "SUGARCANE" },
            orderBy: { updatedAt: "desc" },
            take: 1,
          },
        },
      });

      if (!targetMill) {
        throw new AppError("Mill not found", 404);
      }

      const activeRate = targetMill.rates[0];
      const resolvedPrice =
        data.pricePerQuintal ?? activeRate?.pricePerQuintal;

      if (!resolvedPrice) {
        throw new AppError(
          "Mill does not have an active sugarcane rate and no pricePerQuintal was provided",
          400
        );
      }

      targetMillId = targetMill.id;
      officialPricePerQuintal = resolvedPrice;
    }

    const farmer = await prisma.farmer.findUnique({
      where: {
        id: data.farmerId,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer not found", 404);
    }

    const slip = await createSugarcaneSlip({
      farmerId: data.farmerId,
      millId: targetMillId,
      quantity: data.quantity,
      pricePerQuintal: officialPricePerQuintal,
      slipDate: new Date(data.slipDate),
      status: data.status,
    });

    return res.status(201).json({
      success: true,
      message: "Sugarcane slip created successfully",
      data: slip,
    });
  } catch (error) {
    return next(error);
  }
};
