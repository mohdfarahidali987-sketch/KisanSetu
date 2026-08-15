import { Response } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";
import { compareBuyers } from "../services/comparison.service.js";

const comparisonSchema = z.object({
  quantity: z.number().positive(),
});

export const compare = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { quantity } =
      comparisonSchema.parse(req.body);

    const farmer = await prisma.farmer.findUnique({
      where: {
        userId: req.user!.userId,
      },
    });

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: "Farmer profile not found",
      });
    }

    const results = await compareBuyers(
      farmer.id,
      quantity
    );

    res.status(200).json({
      success: true,
      message: "Buyer comparison completed",
      data: results,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid quantity",
        errors: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Comparison failed",
    });
  }
};