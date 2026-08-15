import { Request, Response } from "express";
import {
  getNearbyMills,
  getNearbyKolhus,
} from "../services/buyer.service.js";

export const getMills = async (
  req: Request,
  res: Response
) => {
  try {
    const mills = await getNearbyMills();

    res.status(200).json({
      success: true,
      data: mills,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch sugar mills",
    });
  }
};

export const getKolhus = async (
  req: Request,
  res: Response
) => {
  try {
    const kolhus = await getNearbyKolhus();

    res.status(200).json({
      success: true,
      data: kolhus,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch kolhus",
    });
  }
};