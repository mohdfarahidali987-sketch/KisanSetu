import { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

export const healthCheck = async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "KisanSetu API is running 🌾",
      database: "PostgreSQL connected",
    });
  } catch (error) {
    console.error("Database error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
};