import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  registerUser,
  loginUser,
} from "../services/auth.service.js";
import { phoneSchema, trimmedString } from "../utils/validation.js";

const registerSchema = z.object({
  name: trimmedString(2, 80),
  phone: phoneSchema,
  password: z.string().min(6).max(128),
  role: z.enum(["FARMER", "MILL", "KOLHU"]),
});

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = registerSchema.parse(req.body);

    const user = await registerUser(
      result.name,
      result.phone,
      result.password,
      result.role
    );

    return res.status(201).json({
      success: true,
      message: `${result.role} registered successfully`,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(6).max(128),
});

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = loginSchema.parse(req.body);

    const user = await loginUser(result.phone, result.password);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};
