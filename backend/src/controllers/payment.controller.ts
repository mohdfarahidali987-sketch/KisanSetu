import { Response } from "express";
import { z } from "zod";

import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";

import {
  getFarmerPayments,
  createPayment,
} from "../services/payment.service.js";

const createPaymentSchema = z.object({
  slipId: z.string().min(1),

  amount: z
    .number()
    .positive(),

  dueDate: z.string().min(1),
});

// =====================================
// GET FARMER PAYMENTS
// =====================================

export const getMyPayments = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const farmer =
      await prisma.farmer.findUnique({
        where: {
          userId: req.user!.userId,
        },
      });

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message:
          "Farmer profile not found",
      });
    }

    const payments =
      await getFarmerPayments(
        farmer.id
      );

    return res.status(200).json({
      success: true,
      message:
        "Payments fetched successfully",
      data: payments,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message:
        "Failed to fetch payments",
    });
  }
};

// =====================================
// CREATE PAYMENT
// =====================================

export const createPaymentRecord =
  async (
    req: AuthRequest,
    res: Response
  ) => {
    try {
      const data =
        createPaymentSchema.parse(
          req.body
        );

      // Check slip
      const slip =
        await prisma.sugarcaneSlip.findUnique(
          {
            where: {
              id: data.slipId,
            },
          }
        );

      if (!slip) {
        return res.status(404).json({
          success: false,
          message:
            "Sugarcane slip not found",
        });
      }

      // Prevent duplicate payment
      const existingPayment =
        await prisma.payment.findUnique({
          where: {
            slipId: data.slipId,
          },
        });

      if (existingPayment) {
        return res.status(400).json({
          success: false,
          message:
            "Payment already exists for this slip",
        });
      }

      // Amount should not exceed slip amount
      if (
        data.amount >
        slip.expectedAmount
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Payment amount cannot exceed expected amount",
        });
      }

      const payment =
        await createPayment(
          data.slipId,
          data.amount,
          new Date(data.dueDate)
        );

      return res.status(201).json({
        success: true,
        message:
          "Payment record created successfully",
        data: payment,
      });
    } catch (error) {
      console.error(error);

      if (
        error instanceof z.ZodError
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid payment data",
          errors: error.issues,
        });
      }

      return res.status(500).json({
        success: false,
        message:
          "Failed to create payment",
      });
    }
  };