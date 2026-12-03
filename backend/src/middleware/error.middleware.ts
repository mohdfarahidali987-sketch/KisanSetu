import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

export const notFoundHandler = (_req: Request, res: Response) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
};

export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      message: "Invalid input",
      errors: error.issues,
    });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.details ? { errors: error.details } : {}),
    });
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  ) {
    return res.status(409).json({
      success: false,
      message: "A record with this unique value already exists",
    });
  }

  console.error("Unhandled error:", error);

  const message =
    env.NODE_ENV === "production"
      ? "Internal server error"
      : error instanceof Error
        ? error.message
        : "Internal server error";

  return res.status(500).json({
    success: false,
    message,
  });
};
