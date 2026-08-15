import { Request, Response } from "express";
import { z } from "zod";

import {
  registerUser,
  loginUser,
} from "../services/auth.service.js";

const registerSchema = z.object({
  name: z.string().min(2),

  phone: z
    .string()
    .regex(/^[0-9]{10}$/),

  password: z
    .string()
    .min(6),

  role: z.enum([
    "FARMER",
    "MILL",
    "KOLHU",
  ]),
});

export const register = async (
  req: Request,
  res: Response
) => {
  try {
    const result =
      registerSchema.parse(req.body);

    const user = await registerUser(
      result.name,
      result.phone,
      result.password,
      result.role
    );

    return res.status(201).json({
      success: true,
      message:
        `${result.role} registered successfully`,
      data: user,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid input",
        errors: error.issues,
      });
    }

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Registration failed",
    });
  }
};

const loginSchema = z.object({
  phone: z
    .string()
    .regex(/^[0-9]{10}$/),

  password: z
    .string()
    .min(6),
});

export const login = async (
  req: Request,
  res: Response
) => {
  try {
    const result =
      loginSchema.parse(req.body);

    const user = await loginUser(
      result.phone,
      result.password
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: user,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid input",
        errors: error.issues,
      });
    }

    return res.status(401).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Login failed",
    });
  }
};