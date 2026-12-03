import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { generateToken } from "../utils/jwt.js";
import { AppError } from "../utils/errors.js";
import {
  UserRole,
} from "../generated/prisma/client.js";

// =====================================
// REGISTER USER
// =====================================

export const registerUser = async (
  name: string,
  phone: string,
  password: string,
  role: UserRole
) => {
  // -----------------------------------
  // CHECK EXISTING USER
  // -----------------------------------

  const existingUser =
    await prisma.user.findUnique({
      where: {
        phone,
      },
    });

  if (existingUser) {
    throw new AppError(
      "User with this phone already exists",
      409
    );
  }

  // -----------------------------------
  // HASH PASSWORD
  // -----------------------------------

  const hashedPassword =
    await bcrypt.hash(
      password,
      10
    );

  // -----------------------------------
  // CREATE USER + FARMER PROFILE
  // -----------------------------------

  const result =
    await prisma.$transaction(
      async (tx) => {

        const user =
          await tx.user.create({
            data: {
              name,
              phone,
              password: hashedPassword,
              role,
            },
          });

        // Farmer profile is created
        // automatically.

        if (
          role === UserRole.FARMER
        ) {

          await tx.farmer.create({
            data: {
              userId: user.id,
            },
          });

        }

        return user;
      }
    );

  // -----------------------------------
  // GENERATE JWT
  // -----------------------------------

  const token =
    generateToken(
      result.id,
      result.role
    );

  // -----------------------------------
  // RESPONSE
  // -----------------------------------

  return {
    user: {
      id: result.id,
      name: result.name,
      phone: result.phone,
      role: result.role,
    },

    token,
  };
};


// =====================================
// LOGIN USER
// =====================================

export const loginUser = async (
  phone: string,
  password: string
) => {

  // -----------------------------------
  // FIND USER
  // -----------------------------------

  const user =
    await prisma.user.findUnique({
      where: {
        phone,
      },
    });

  if (!user) {
    throw new AppError(
      "Invalid phone number or password",
      401
    );
  }

  // -----------------------------------
  // VERIFY PASSWORD
  // -----------------------------------

  const passwordMatch =
    await bcrypt.compare(
      password,
      user.password
    );

  if (!passwordMatch) {
    throw new AppError(
      "Invalid phone number or password",
      401
    );
  }

  // -----------------------------------
  // GENERATE JWT
  // -----------------------------------

  const token =
    generateToken(
      user.id,
      user.role
    );

  // -----------------------------------
  // RESPONSE
  // -----------------------------------

  return {
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
    },

    token,
  };
};