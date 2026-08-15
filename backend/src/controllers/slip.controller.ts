import { Response } from "express";
import { z } from "zod";

import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";

import {
  getFarmerSlips,
  createSugarcaneSlip,
} from "../services/slip.servise.js";

const createSlipSchema = z.object({
  farmerId: z.string().min(1),

  millId: z.string().min(1),

  quantity: z
    .number()
    .positive(),

  pricePerQuintal: z
    .number()
    .positive(),

  slipDate: z
    .string()
    .min(1),

  status: z
    .enum([
      "GENERATED",
      "SCHEDULED",
      "DELIVERED",
      "COMPLETED",
      "CANCELLED",
    ])
    .optional(),
});

// =====================================
// GET FARMER SLIPS
// =====================================

export const getMySlips = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId =
      req.user!.userId;

    const farmer =
      await prisma.farmer.findUnique({
        where: {
          userId,
        },
      });

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message:
          "Farmer profile not found",
      });
    }

    const slips =
      await getFarmerSlips(
        farmer.id
      );

    return res.status(200).json({
      success: true,
      message:
        "Slips fetched successfully",
      data: slips,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message:
        "Failed to fetch slips",
    });
  }
};

// =====================================
// CREATE SLIP
// =====================================

export const createSlip = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data =
      createSlipSchema.parse(
        req.body
      );

    // Verify farmer exists
    const farmer =
      await prisma.farmer.findUnique({
        where: {
          id: data.farmerId,
        },
      });

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message:
          "Farmer not found",
      });
    }

    // Verify mill exists
    const mill =
      await prisma.mill.findUnique({
        where: {
          id: data.millId,
        },
      });

    if (!mill) {
      return res.status(404).json({
        success: false,
        message:
          "Mill not found",
      });
    }

    const slip =
      await createSugarcaneSlip({
        farmerId:
          data.farmerId,

        millId:
          data.millId,

        quantity:
          data.quantity,

        pricePerQuintal:
          data.pricePerQuintal,

        slipDate:
          new Date(data.slipDate),

        status:
          data.status,
      });

    return res.status(201).json({
      success: true,
      message:
        "Sugarcane slip created successfully",
      data: slip,
    });
  } catch (error) {
    console.error(error);

    if (
      error instanceof z.ZodError
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid slip data",
        errors: error.issues,
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Failed to create slip",
    });
  }
};