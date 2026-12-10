import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { getSugarcanePriceInsight } from "../services/insight.service.js";

const insightQuerySchema = z.object({
  quantity: z.coerce.number().finite().positive().max(100000).default(100),
});

export const sugarcanePriceInsight = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { quantity } = insightQuerySchema.parse(req.query);
    const data = await getSugarcanePriceInsight(quantity);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
};
