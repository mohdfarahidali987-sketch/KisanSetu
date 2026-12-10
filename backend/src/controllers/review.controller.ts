import { Response, NextFunction } from "express";
import { z } from "zod";
import { UserRole } from "../generated/prisma/client.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  createOrderReview,
  getOrderReviews,
} from "../services/review.service.js";

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(500).optional(),
});

export const createReview = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createReviewSchema.parse(req.body);
    const review = await createOrderReview(
      req.user!.userId,
      req.params.id as string,
      data
    );

    return res.status(201).json({
      success: true,
      message: "Review submitted",
      data: review,
    });
  } catch (error) {
    return next(error);
  }
};

export const listOrderReviews = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const reviews = await getOrderReviews(
      req.user!.userId,
      req.user!.role === UserRole.ADMIN,
      req.params.id as string
    );

    return res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    return next(error);
  }
};
