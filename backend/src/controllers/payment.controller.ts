import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../config/prisma.js";
import { UserRole } from "../generated/prisma/client.js";
import {
  getFarmerPayments,
  createPayment,
} from "../services/payment.service.js";
import { AppError } from "../utils/errors.js";
import {
  trimmedString,
  validDateStringSchema,
} from "../utils/validation.js";

const createPaymentSchema = z.object({
  slipId: trimmedString(1, 100),
  amount: z.number().finite().positive().max(100000000),
  dueDate: validDateStringSchema,
});

export const getMyPayments = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const farmer = await prisma.farmer.findUnique({
      where: {
        userId: req.user!.userId,
      },
    });

    if (!farmer) {
      throw new AppError("Farmer profile not found", 404);
    }

    const payments = await getFarmerPayments(farmer.id);

    return res.status(200).json({
      success: true,
      message: "Payments fetched successfully",
      data: payments,
    });
  } catch (error) {
    return next(error);
  }
};

export const createPaymentRecord = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createPaymentSchema.parse(req.body);
    const requester = req.user!;

    const slip = await prisma.sugarcaneSlip.findUnique({
      where: {
        id: data.slipId,
      },
      include: {
        mill: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    });

    if (!slip) {
      throw new AppError("Sugarcane slip not found", 404);
    }

    if (
      requester.role === UserRole.MILL &&
      slip.mill.userId !== requester.userId
    ) {
      throw new AppError(
        "You can only create payment records for your own mill's slips",
        403
      );
    }

    if (slip.status === "CANCELLED") {
      throw new AppError(
        "Cannot create payment for a cancelled slip",
        400
      );
    }

    const existingPayment = await prisma.payment.findUnique({
      where: {
        slipId: data.slipId,
      },
    });

    if (existingPayment) {
      throw new AppError("Payment already exists for this slip", 409);
    }

    if (data.amount > slip.expectedAmount) {
      throw new AppError(
        "Payment amount cannot exceed expected amount",
        400
      );
    }

    const payment = await createPayment(
      data.slipId,
      data.amount,
      new Date(data.dueDate)
    );

    return res.status(201).json({
      success: true,
      message: "Payment record created successfully",
      data: payment,
    });
  } catch (error) {
    return next(error);
  }
};
