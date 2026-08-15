import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware.js";
import { UserRole } from "../generated/prisma/client.js";

export const requireRole =
  (...allowedRoles: UserRole[]) =>
  (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) => {
    const userRole = req.user?.role as UserRole;

    if (!userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message:
          "You do not have permission to perform this action",
      });
    }

    next();
  };