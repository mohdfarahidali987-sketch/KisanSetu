import { Response, NextFunction } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth.middleware.js";
import * as marketplaceService from "../services/marketplace.service.js";
import {
  trimmedString,
  validDateStringSchema,
} from "../utils/validation.js";

const cropTypeEnum = z.enum([
  "SUGARCANE",
  "TOMATO",
  "POTATO",
  "ONION",
  "OTHER",
]);

const listingStatusEnum = z.enum([
  "OPEN",
  "PARTIALLY_FILLED",
  "FILLED",
  "CLOSED",
  "EXPIRED",
]);

const offerStatusEnum = z.enum([
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
  "EXPIRED",
]);

const createListingSchema = z.object({
  farmId: trimmedString(1, 100),
  cropId: trimmedString(1, 100).optional(),
  cropType: cropTypeEnum.optional(),
  quantity: z.number().finite().positive().max(1000000),
  expectedPricePerQuintal: z.number().finite().positive().max(100000),
  harvestReadyDate: validDateStringSchema,
  description: z.string().trim().max(1000).optional(),
});

const updateListingSchema = z
  .object({
    quantity: z.number().finite().positive().max(1000000).optional(),
    expectedPricePerQuintal: z.number().finite().positive().max(100000).optional(),
    harvestReadyDate: validDateStringSchema.optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const browseListingsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  location: z.string().trim().max(100).optional(),
  cropType: cropTypeEnum.optional(),
  status: listingStatusEnum.optional(),
  minQuantity: z.coerce.number().finite().nonnegative().optional(),
  maxQuantity: z.coerce.number().finite().positive().optional(),
  minPrice: z.coerce.number().finite().nonnegative().optional(),
  maxPrice: z.coerce.number().finite().positive().optional(),
  sortBy: z
    .enum(["newest", "price_asc", "price_desc", "quantity_desc", "harvest_asc"])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const myListingsQuerySchema = z.object({
  status: listingStatusEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const submitOfferSchema = z.object({
  offeredPricePerQuintal: z.number().finite().positive().max(100000),
  requestedQuantity: z.number().finite().positive().max(1000000),
  transportCost: z.number().finite().nonnegative().max(10000000),
  farmerTransportCost: z.number().finite().nonnegative().max(10000000).optional(),
  transportResponsibility: z.enum(["FARMER", "BUYER", "SHARED"]),
  notes: z.string().trim().max(500).optional(),
  expiresAt: validDateStringSchema.optional(),
});

const listOffersQuerySchema = z.object({
  sortBy: z
    .enum(["net_desc", "price_desc", "quantity_desc", "newest"])
    .default("net_desc"),
});

const myOffersQuerySchema = z.object({
  status: offerStatusEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const ordersQuerySchema = z.object({
  deliveryStatus: z
    .enum([
      "PENDING_CONFIRMATION",
      "CONFIRMED",
      "TRANSPORT_ASSIGNED",
      "IN_TRANSIT",
      "DELIVERED",
      "WEIGHED",
      "COMPLETED",
      "CANCELLED",
      "DISPUTED",
    ])
    .optional(),
  paymentStatus: z.enum(["PENDING", "PARTIAL", "PAID", "FAILED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const updateOrderStatusSchema = z
  .object({
    deliveryStatus: z
      .enum([
        "PENDING_CONFIRMATION",
        "CONFIRMED",
        "TRANSPORT_ASSIGNED",
        "IN_TRANSIT",
        "DELIVERED",
        "WEIGHED",
        "COMPLETED",
        "CANCELLED",
        "DISPUTED",
      ])
      .optional(),
    paymentStatus: z.enum(["PENDING", "PARTIAL", "PAID", "FAILED"]).optional(),
    scheduledDeliveryAt: validDateStringSchema.nullable().optional(),
    weighedQuantity: z.number().finite().positive().max(1000000).optional(),
    weighmentNotes: z.string().trim().max(500).nullable().optional(),
    vehicleNote: z.string().trim().max(200).nullable().optional(),
  })
  .refine(
    (data) =>
      Boolean(data.deliveryStatus) ||
      Boolean(data.paymentStatus) ||
      data.scheduledDeliveryAt !== undefined ||
      data.weighedQuantity !== undefined ||
      data.weighmentNotes !== undefined ||
      data.vehicleNote !== undefined,
    {
      message: "Provide a status change or delivery detail to update",
    }
  );

export const createListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createListingSchema.parse(req.body);
    const listing = await marketplaceService.createListing(req.user!.userId, {
      ...data,
      harvestReadyDate: new Date(data.harvestReadyDate),
    });

    return res.status(201).json({
      success: true,
      message: "Marketplace listing published successfully",
      data: listing,
    });
  } catch (error) {
    return next(error);
  }
};

export const browseListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = browseListingsQuerySchema.parse(req.query);
    const result = await marketplaceService.browseListings(req.user!, query);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = myListingsQuerySchema.parse(req.query);
    const result = await marketplaceService.getMyListings(
      req.user!.userId,
      query
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getListingById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = trimmedString(1, 100).parse(req.params.id);
    const listing = await marketplaceService.getListingById(req.user!, id);

    return res.status(200).json({
      success: true,
      data: listing,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = trimmedString(1, 100).parse(req.params.id);
    const data = updateListingSchema.parse(req.body);

    const listing = await marketplaceService.updateListing(
      req.user!.userId,
      id,
      {
        quantity: data.quantity,
        expectedPricePerQuintal: data.expectedPricePerQuintal,
        harvestReadyDate: data.harvestReadyDate
          ? new Date(data.harvestReadyDate)
          : undefined,
        description: data.description,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Marketplace listing updated successfully",
      data: listing,
    });
  } catch (error) {
    return next(error);
  }
};

export const closeListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = trimmedString(1, 100).parse(req.params.id);
    const listing = await marketplaceService.closeListing(req.user!.userId, id);

    return res.status(200).json({
      success: true,
      message: "Marketplace listing closed successfully",
      data: listing,
    });
  } catch (error) {
    return next(error);
  }
};

export const submitOffer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const listingId = trimmedString(1, 100).parse(req.params.id);
    const data = submitOfferSchema.parse(req.body);

    const offer = await marketplaceService.submitOffer(
      req.user!.userId,
      req.user!.role,
      listingId,
      {
        ...data,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      }
    );

    return res.status(201).json({
      success: true,
      message: "Purchase offer submitted successfully",
      data: offer,
    });
  } catch (error) {
    return next(error);
  }
};

export const getOffersForListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const listingId = trimmedString(1, 100).parse(req.params.id);
    const query = listOffersQuerySchema.parse(req.query);

    const result = await marketplaceService.getOffersForListing(
      req.user!.userId,
      req.user!.role,
      listingId,
      query.sortBy
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOffers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = myOffersQuerySchema.parse(req.query);
    const result = await marketplaceService.getMyOffers(
      req.user!.userId,
      query
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const withdrawOffer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const offerId = trimmedString(1, 100).parse(req.params.id);
    const offer = await marketplaceService.withdrawOffer(
      req.user!.userId,
      offerId
    );

    return res.status(200).json({
      success: true,
      message: "Purchase offer withdrawn successfully",
      data: offer,
    });
  } catch (error) {
    return next(error);
  }
};

export const rejectOffer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const offerId = trimmedString(1, 100).parse(req.params.id);
    const offer = await marketplaceService.rejectOffer(
      req.user!.userId,
      offerId
    );

    return res.status(200).json({
      success: true,
      message: "Purchase offer rejected successfully",
      data: offer,
    });
  } catch (error) {
    return next(error);
  }
};

export const acceptOffer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const offerId = trimmedString(1, 100).parse(req.params.id);
    const order = await marketplaceService.acceptOffer(
      req.user!.userId,
      offerId
    );

    return res.status(201).json({
      success: true,
      message: "Purchase offer accepted and order created successfully",
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

export const getOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = ordersQuerySchema.parse(req.query);
    const result = await marketplaceService.getOrders(req.user!, query);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getOrderById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const orderId = trimmedString(1, 100).parse(req.params.id);
    const order = await marketplaceService.getOrderById(req.user!, orderId);

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const orderId = trimmedString(1, 100).parse(req.params.id);
    const data = updateOrderStatusSchema.parse(req.body);
    const order = await marketplaceService.updateOrderStatus(
      req.user!,
      orderId,
      {
        ...data,
        scheduledDeliveryAt:
          data.scheduledDeliveryAt === undefined
            ? undefined
            : data.scheduledDeliveryAt === null
              ? null
              : new Date(data.scheduledDeliveryAt),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};
