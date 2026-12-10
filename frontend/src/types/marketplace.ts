export type BuyerType = "MILL" | "KOLHU";

export type CropType =
  | "SUGARCANE"
  | "TOMATO"
  | "POTATO"
  | "ONION"
  | "OTHER";

export type ListingStatus =
  | "OPEN"
  | "PARTIALLY_FILLED"
  | "FILLED"
  | "CLOSED"
  | "EXPIRED";

export type TransportResponsibility = "FARMER" | "BUYER" | "SHARED";

export type OfferStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type OrderDeliveryStatus =
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "TRANSPORT_ASSIGNED"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "WEIGHED"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";

export type OrderPaymentStatus = "PENDING" | "PARTIAL" | "PAID" | "FAILED";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MarketplaceListing {
  id: string;
  farmerId: string;
  farmId: string;
  cropId: string | null;
  cropType: CropType;
  quantity: number;
  remainingQuantity: number;
  expectedPricePerQuintal: number;
  harvestReadyDate: string;
  description: string | null;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
  farmer: {
    id: string;
    name: string;
    phone: string;
  };
  farm: {
    id: string;
    name: string;
    village: string;
    district: string;
    state: string;
    latitude: number | null;
    longitude: number | null;
  };
  crop: {
    id: string;
    type: CropType;
    quantity: number;
    unit: string;
  } | null;
  distanceKm: number | null;
  estimatedTransportCost: number | null;
  offerCount?: number;
  orderCount?: number;
  myOffers?: PurchaseOffer[];
}

export interface PurchaseOffer {
  id: string;
  listingId: string;
  buyerUserId: string;
  buyerType: BuyerType;
  buyerName: string;
  buyerLocation: {
    village: string;
    district: string;
    state: string;
  } | null;
  millId: string | null;
  kolhuId: string | null;
  offeredPricePerQuintal: number;
  requestedQuantity: number;
  transportCost: number;
  farmerTransportCost: number;
  transportResponsibility: TransportResponsibility;
  grossAmount: number;
  expectedNetEarnings: number;
  distanceKm: number | null;
  notes: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  status: OfferStatus;
  order: {
    id: string;
    orderNumber: string;
    deliveryStatus: OrderDeliveryStatus;
    paymentStatus: OrderPaymentStatus;
  } | null;
  listing: {
    id: string;
    cropType: CropType;
    quantity: number;
    remainingQuantity: number;
    expectedPricePerQuintal: number;
    harvestReadyDate: string;
    status: ListingStatus;
    farmerName: string;
    farm: {
      name: string;
      village: string;
      district: string;
      state: string;
    };
  };
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  listingId: string;
  offerId: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  buyerUserId: string;
  buyerType: BuyerType;
  buyerName: string;
  buyerPhone: string;
  buyerLocation: {
    village: string;
    district: string;
    state: string;
  } | null;
  farm: {
    id: string;
    name: string;
    village: string;
    district: string;
    state: string;
    latitude: number | null;
    longitude: number | null;
  };
  agreedQuantity: number;
  agreedPricePerQuintal: number;
  grossAmount: number;
  transportCost: number;
  farmerTransportCost: number;
  transportResponsibility: TransportResponsibility;
  netAmount: number;
  deliveryStatus: OrderDeliveryStatus;
  paymentStatus: OrderPaymentStatus;
  scheduledDeliveryAt: string | null;
  weighedQuantity: number | null;
  weighmentNotes: string | null;
  vehicleNote: string | null;
  reviews: Array<{
    id: string;
    authorUserId: string;
    subjectUserId: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    author: { id: string; name: string; role: string };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  type:
    | "NEW_OFFER"
    | "OFFER_ACCEPTED"
    | "OFFER_REJECTED"
    | "OFFER_WITHDRAWN"
    | "ORDER_STATUS_CHANGED"
    | "PAYMENT_RECORDED";
  title: string;
  message: string;
  entityType: "LISTING" | "OFFER" | "ORDER" | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}
