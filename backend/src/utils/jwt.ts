import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UserRole } from "../generated/prisma/client.js";

export interface JwtPayloadData {
  userId: string;
  role: UserRole;
}

const VALID_ROLES = new Set<string>(Object.values(UserRole));

export const generateToken = (userId: string, role: UserRole): string => {
  return jwt.sign(
    {
      userId,
      role,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
    }
  );
};

export const verifyToken = (token: string): JwtPayloadData => {
  const decoded = jwt.verify(token, env.JWT_SECRET);

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.userId !== "string" ||
    decoded.userId.length === 0 ||
    typeof decoded.role !== "string" ||
    !VALID_ROLES.has(decoded.role)
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    userId: decoded.userId,
    role: decoded.role as UserRole,
  };
};
