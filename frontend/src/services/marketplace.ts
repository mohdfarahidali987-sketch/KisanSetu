import { api } from "./api";
import type {
  CropType,
  ListingStatus,
  MarketplaceListing,
  MarketplaceOrder,
  NotificationItem,
  OfferStatus,
  OrderDeliveryStatus,
  OrderPaymentStatus,
  PaginationMeta,
  PurchaseOffer,
  TransportResponsibility,
} from "../types/marketplace";

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export const createListingApi = async (payload: {
  farmId: string;
  cropId?: string;
  cropType?: CropType;
  quantity: number;
  expectedPricePerQuintal: number;
  harvestReadyDate: string;
  description?: string;
}) => {
  const res = await api.post<{ data: MarketplaceListing }>(
    "/marketplace/listings",
    payload
  );
  return res.data.data;
};

export const browseListingsApi = async (params: {
  search?: string;
  location?: string;
  cropType?: CropType;
  status?: ListingStatus;
  minQuantity?: number;
  maxQuantity?: number;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  page?: number;
  limit?: number;
}) => {
  const res = await api.get<{ data: PaginatedResponse<MarketplaceListing> }>(
    "/marketplace/listings",
    { params }
  );
  return res.data.data;
};

export const getMyListingsApi = async (params?: {
  status?: ListingStatus;
  page?: number;
  limit?: number;
}) => {
  const res = await api.get<{ data: PaginatedResponse<MarketplaceListing> }>(
    "/marketplace/listings/my-listings",
    { params }
  );
  return res.data.data;
};

export const getListingByIdApi = async (id: string) => {
  const res = await api.get<{ data: MarketplaceListing }>(
    `/marketplace/listings/${id}`
  );
  return res.data.data;
};

export const updateListingApi = async (
  id: string,
  payload: {
    quantity?: number;
    expectedPricePerQuintal?: number;
    harvestReadyDate?: string;
    description?: string | null;
  }
) => {
  const res = await api.patch<{ data: MarketplaceListing }>(
    `/marketplace/listings/${id}`,
    payload
  );
  return res.data.data;
};

export const closeListingApi = async (id: string) => {
  const res = await api.patch<{ data: MarketplaceListing }>(
    `/marketplace/listings/${id}/close`
  );
  return res.data.data;
};

export const submitOfferApi = async (
  listingId: string,
  payload: {
    offeredPricePerQuintal: number;
    requestedQuantity: number;
    transportCost: number;
    farmerTransportCost?: number;
    transportResponsibility: TransportResponsibility;
    notes?: string;
    expiresAt?: string;
  }
) => {
  const res = await api.post<{ data: PurchaseOffer }>(
    `/marketplace/listings/${listingId}/offers`,
    payload
  );
  return res.data.data;
};

export const getListingOffersApi = async (
  listingId: string,
  sortBy = "net_desc"
) => {
  const res = await api.get<{
    data: { listing: MarketplaceListing; offers: PurchaseOffer[] };
  }>(`/marketplace/listings/${listingId}/offers`, { params: { sortBy } });
  return res.data.data;
};

export const getMyOffersApi = async (params?: {
  status?: OfferStatus;
  page?: number;
  limit?: number;
}) => {
  const res = await api.get<{ data: PaginatedResponse<PurchaseOffer> }>(
    "/marketplace/offers/my-offers",
    { params }
  );
  return res.data.data;
};

export const withdrawOfferApi = async (offerId: string) => {
  const res = await api.patch<{ data: PurchaseOffer }>(
    `/marketplace/offers/${offerId}/withdraw`
  );
  return res.data.data;
};

export const acceptOfferApi = async (offerId: string) => {
  const res = await api.patch<{ data: MarketplaceOrder }>(
    `/marketplace/offers/${offerId}/accept`
  );
  return res.data.data;
};

export const rejectOfferApi = async (offerId: string) => {
  const res = await api.patch<{ data: PurchaseOffer }>(
    `/marketplace/offers/${offerId}/reject`
  );
  return res.data.data;
};

export const getOrdersApi = async (params?: {
  deliveryStatus?: OrderDeliveryStatus;
  paymentStatus?: OrderPaymentStatus;
  page?: number;
  limit?: number;
}) => {
  const res = await api.get<{ data: PaginatedResponse<MarketplaceOrder> }>(
    "/marketplace/orders",
    { params }
  );
  return res.data.data;
};

export const updateOrderStatusApi = async (
  orderId: string,
  payload: {
    deliveryStatus?: OrderDeliveryStatus;
    paymentStatus?: OrderPaymentStatus;
    scheduledDeliveryAt?: string | null;
    weighedQuantity?: number;
    weighmentNotes?: string | null;
    vehicleNote?: string | null;
  }
) => {
  const res = await api.patch<{ data: MarketplaceOrder }>(
    `/marketplace/orders/${orderId}/status`,
    payload
  );
  return res.data.data;
};

export const createOrderReviewApi = async (
  orderId: string,
  payload: { rating: number; comment?: string }
) => {
  const res = await api.post<{ data: MarketplaceOrder["reviews"][number] }>(
    `/marketplace/orders/${orderId}/reviews`,
    payload
  );
  return res.data.data;
};

export const getDashboardSummaryApi = async () => {
  const res = await api.get<{ data: Record<string, unknown> }>("/analytics/summary");
  return res.data.data;
};

export interface SugarcanePriceInsight {
  crop: string;
  quantity: number;
  sampleSize: { millRates: number; kolhuRates: number; acceptedOffers: number };
  publishedRateMedian: number | null;
  acceptedOfferMedian: number | null;
  recommendedPricePerQuintal: number | null;
  estimatedGrossAtGuidePrice: number | null;
  basis: "accepted_offers" | "published_rates" | "insufficient_data";
  explanation: string;
}

export const getSugarcanePriceInsightApi = async (quantity: number) => {
  const res = await api.get<{ data: SugarcanePriceInsight }>("/insights/price", {
    params: { quantity },
  });
  return res.data.data;
};

export const getNotificationsApi = async (params?: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}) => {
  const res = await api.get<{
    data: PaginatedResponse<NotificationItem> & { unreadCount: number };
  }>("/notifications", { params });
  return res.data.data;
};

export const markNotificationReadApi = async (id: string) => {
  const res = await api.patch<{ data: NotificationItem }>(
    `/notifications/${id}/read`
  );
  return res.data.data;
};

export const markAllNotificationsReadApi = async () => {
  await api.patch("/notifications/read-all");
};
