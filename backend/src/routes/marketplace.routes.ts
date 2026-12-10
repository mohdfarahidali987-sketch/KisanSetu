import { Router } from "express";
import { UserRole } from "../generated/prisma/client.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import {
  acceptOffer,
  browseListings,
  closeListing,
  createListing,
  getListingById,
  getMyListings,
  getMyOffers,
  getOffersForListing,
  getOrderById,
  getOrders,
  rejectOffer,
  submitOffer,
  updateListing,
  updateOrderStatus,
  withdrawOffer,
} from "../controllers/marketplace.controller.js";
import {
  createReview,
  listOrderReviews,
} from "../controllers/review.controller.js";

const router = Router();

router.use(authenticate);

// Listings
router.post("/listings", requireRole(UserRole.FARMER), createListing);
router.get(
  "/listings",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  browseListings
);
router.get(
  "/listings/my-listings",
  requireRole(UserRole.FARMER),
  getMyListings
);
router.get(
  "/listings/:id",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  getListingById
);
router.patch("/listings/:id", requireRole(UserRole.FARMER), updateListing);
router.patch(
  "/listings/:id/close",
  requireRole(UserRole.FARMER),
  closeListing
);

// Offers
router.post(
  "/listings/:id/offers",
  requireRole(UserRole.MILL, UserRole.KOLHU),
  submitOffer
);
router.get(
  "/listings/:id/offers",
  requireRole(UserRole.FARMER, UserRole.ADMIN),
  getOffersForListing
);
router.get(
  "/offers/my-offers",
  requireRole(UserRole.MILL, UserRole.KOLHU),
  getMyOffers
);
router.patch(
  "/offers/:id/withdraw",
  requireRole(UserRole.MILL, UserRole.KOLHU),
  withdrawOffer
);
router.patch(
  "/offers/:id/accept",
  requireRole(UserRole.FARMER),
  acceptOffer
);
router.patch(
  "/offers/:id/reject",
  requireRole(UserRole.FARMER),
  rejectOffer
);

// Orders
router.get(
  "/orders",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  getOrders
);
router.get(
  "/orders/:id",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  getOrderById
);
router.patch(
  "/orders/:id/status",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  updateOrderStatus
);
router.get(
  "/orders/:id/reviews",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU, UserRole.ADMIN),
  listOrderReviews
);
router.post(
  "/orders/:id/reviews",
  requireRole(UserRole.FARMER, UserRole.MILL, UserRole.KOLHU),
  createReview
);

export default router;
