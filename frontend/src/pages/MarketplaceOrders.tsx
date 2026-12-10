import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createOrderReviewApi,
  getOrdersApi,
  updateOrderStatusApi,
} from "../services/marketplace";
import { MarketplaceNavbar } from "../components/MarketplaceNavbar";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmModal } from "../components/ConfirmModal";
import { getApiErrorMessage, getApiErrorStatus } from "../utils/error";
import type {
  MarketplaceOrder,
  OrderDeliveryStatus,
  OrderPaymentStatus,
} from "../types/marketplace";

const NEXT_DELIVERY_ACTIONS: Record<
  OrderDeliveryStatus,
  Array<{
    status: OrderDeliveryStatus;
    label: string;
    roles: string[];
    confirm?: boolean;
  }>
> = {
  PENDING_CONFIRMATION: [
    {
      status: "CONFIRMED",
      label: "Confirm Order",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "CANCELLED",
      label: "Cancel",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  CONFIRMED: [
    {
      status: "TRANSPORT_ASSIGNED",
      label: "Assign Transport",
      roles: ["MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "IN_TRANSIT",
      label: "Mark In Transit",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "CANCELLED",
      label: "Cancel Order",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  TRANSPORT_ASSIGNED: [
    {
      status: "IN_TRANSIT",
      label: "Mark In Transit",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "CANCELLED",
      label: "Cancel Order",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  IN_TRANSIT: [
    {
      status: "DELIVERED",
      label: "Mark Delivered",
      roles: ["MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "DISPUTED",
      label: "Raise Dispute",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  DELIVERED: [
    {
      status: "WEIGHED",
      label: "Mark Weighed",
      roles: ["MILL", "KOLHU", "ADMIN"],
    },
    {
      status: "DISPUTED",
      label: "Raise Dispute",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  WEIGHED: [
    {
      status: "COMPLETED",
      label: "Complete Order",
      roles: ["MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
    {
      status: "DISPUTED",
      label: "Raise Dispute",
      roles: ["FARMER", "MILL", "KOLHU", "ADMIN"],
      confirm: true,
    },
  ],
  DISPUTED: [
    {
      status: "COMPLETED",
      label: "Resolve & Complete",
      roles: ["ADMIN"],
      confirm: true,
    },
    {
      status: "CANCELLED",
      label: "Cancel Order",
      roles: ["ADMIN"],
      confirm: true,
    },
  ],
  COMPLETED: [],
  CANCELLED: [],
};

export default function MarketplaceOrders() {
  const navigate = useNavigate();

  const storedUser = JSON.parse(localStorage.getItem("user") || "{}") as {
    id?: string;
    role?: string;
  };
  const role = storedUser.role || "FARMER";
  const isBuyer = role === "MILL" || role === "KOLHU" || role === "ADMIN";

  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [deliveryFilter, setDeliveryFilter] = useState<
    "ALL" | OrderDeliveryStatus
  >("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [logisticsInputs, setLogisticsInputs] = useState<Record<string, {
    scheduledDeliveryAt: string;
    weighedQuantity: string;
    weighmentNotes: string;
    vehicleNote: string;
  }>>({});
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, { rating: number; comment: string }>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    order: MarketplaceOrder;
    deliveryStatus?: OrderDeliveryStatus;
    paymentStatus?: OrderPaymentStatus;
    label: string;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setError("");
      const data = await getOrdersApi({
        deliveryStatus:
          deliveryFilter === "ALL" ? undefined : deliveryFilter,
        page,
        limit: 8,
      });
      setOrders(data.items);
      setTotalPages(data.pagination.totalPages);
    } catch (err: unknown) {
      if (getApiErrorStatus(err) === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
        return;
      }
      setError(getApiErrorMessage(err, "Failed to load marketplace orders"));
    } finally {
      setLoading(false);
    }
  }, [navigate, deliveryFilter, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const executeStatusUpdate = async (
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
    try {
      setUpdatingId(orderId);
      setError("");
      setSuccess("");
      const updated = await updateOrderStatusApi(orderId, payload);
      setSuccess(`Order ${updated.orderNumber} updated successfully.`);
      setConfirmState(null);
      await loadOrders();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to update order status"));
      setConfirmState(null);
    } finally {
      setUpdatingId(null);
    }
  };

  const submitReview = async (orderId: string) => {
    const draft = reviewDrafts[orderId] ?? { rating: 5, comment: "" };
    try {
      setReviewingId(orderId);
      setError("");
      await createOrderReviewApi(orderId, {
        rating: draft.rating,
        comment: draft.comment.trim() || undefined,
      });
      setSuccess("Your transaction review was submitted.");
      await loadOrders();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Failed to submit review"));
    } finally {
      setReviewingId(null);
    }
  };

  const money = (value: number) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

  return (
    <div className="min-h-screen bg-gray-100">
      <MarketplaceNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
              📦 Marketplace Orders
            </h1>
            <p className="text-gray-600 mt-2">
              Track confirmed sugarcane contracts, delivery stages, and payment
              status.
            </p>
          </div>

          <select
            value={deliveryFilter}
            onChange={(e) => {
              setDeliveryFilter(e.target.value as "ALL" | OrderDeliveryStatus);
              setPage(1);
            }}
            className="border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm bg-white"
          >
            <option value="ALL">All Delivery Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="TRANSPORT_ASSIGNED">Transport Assigned</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="DELIVERED">Delivered</option>
            <option value="WEIGHED">Weighed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="DISPUTED">Disputed</option>
          </select>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 mb-6">
            ✓ {success}
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 text-gray-600 font-semibold">
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-2xl border shadow-sm p-12 text-center">
            <p className="text-5xl mb-3">📦</p>
            <h2 className="text-xl font-bold text-gray-900">
              No Marketplace Orders Yet
            </h2>
            <p className="text-gray-500 mt-2 text-sm">
              Orders appear here automatically when a farmer accepts a purchase
              offer.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => {
              const logistics = logisticsInputs[order.id] ?? {
                scheduledDeliveryAt: order.scheduledDeliveryAt?.slice(0, 16) ?? "",
                weighedQuantity: order.weighedQuantity?.toString() ?? "",
                weighmentNotes: order.weighmentNotes ?? "",
                vehicleNote: order.vehicleNote ?? "",
              };
              const allowedActions = (
                NEXT_DELIVERY_ACTIONS[order.deliveryStatus] || []
              ).filter((a) => a.roles.includes(role));

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl shadow-sm border overflow-hidden"
                >
                  <div className="bg-gray-50 border-b px-6 py-4 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <p className="text-xs text-gray-500">Order Number</p>
                      <h2 className="text-xl font-bold text-gray-900">
                        {order.orderNumber}
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={order.deliveryStatus} />
                      <StatusBadge status={order.paymentStatus} />
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="grid md:grid-cols-2 gap-4 mb-5 text-sm">
                      <div className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs text-gray-500 font-semibold">
                          FARMER & PICKUP
                        </p>
                        <p className="font-bold text-gray-900 mt-1">
                          {order.farmerName} ({order.farmerPhone})
                        </p>
                        <p className="text-gray-600 mt-1">
                          📍 {order.farm.name}, {order.farm.village},{" "}
                          {order.farm.district}, {order.farm.state}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs text-gray-500 font-semibold">
                          BUYER ({order.buyerType})
                        </p>
                        <p className="font-bold text-gray-900 mt-1">
                          {order.buyerName} ({order.buyerPhone})
                        </p>
                        {order.buyerLocation && (
                          <p className="text-gray-600 mt-1">
                            📍 {order.buyerLocation.village},{" "}
                            {order.buyerLocation.district},{" "}
                            {order.buyerLocation.state}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      <div className="bg-gray-50 rounded-xl p-3.5">
                        <p className="text-xs text-gray-500">Agreed Quantity</p>
                        <p className="text-lg font-bold">
                          {order.agreedQuantity} qtl
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-3.5">
                        <p className="text-xs text-gray-500">Agreed Rate</p>
                        <p className="text-lg font-bold">
                          {money(order.agreedPricePerQuintal)}/qtl
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-3.5">
                        <p className="text-xs text-gray-500">Gross Amount</p>
                        <p className="text-lg font-bold">
                          {money(order.grossAmount)}
                        </p>
                      </div>

                      <div className="bg-blue-50 rounded-xl p-3.5">
                        <p className="text-xs text-blue-800">
                          Transport ({order.transportResponsibility})
                        </p>
                        <p className="text-lg font-bold text-blue-900">
                          {order.farmerTransportCost === 0
                            ? "₹0 (Buyer Pays)"
                            : `-${money(order.farmerTransportCost)}`}
                        </p>
                      </div>

                      <div className="bg-green-50 border border-green-200 rounded-xl p-3.5">
                        <p className="text-xs text-green-700 font-semibold">
                          Net Payable to Farmer
                        </p>
                        <p className="text-xl font-bold text-green-800">
                          {money(order.netAmount)}
                        </p>
                      </div>
                    </div>

                    <section className="mt-5 rounded-xl border bg-slate-50 p-4">
                      <h3 className="font-bold text-gray-900">Delivery details</h3>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {(isBuyer || role === "ADMIN") && <label className="text-xs font-semibold text-gray-600">Scheduled delivery
                          <input type="datetime-local" value={logistics.scheduledDeliveryAt} onChange={(event) => setLogisticsInputs((prev) => ({ ...prev, [order.id]: { ...logistics, scheduledDeliveryAt: event.target.value } }))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </label>}
                        <label className="text-xs font-semibold text-gray-600">Verified weight (quintals)
                          <input type="number" min="0.01" step="0.01" value={logistics.weighedQuantity} onChange={(event) => setLogisticsInputs((prev) => ({ ...prev, [order.id]: { ...logistics, weighedQuantity: event.target.value } }))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                        </label>
                        {(isBuyer || role === "ADMIN") && <label className="text-xs font-semibold text-gray-600">Vehicle / transporter
                          <input maxLength={200} value={logistics.vehicleNote} onChange={(event) => setLogisticsInputs((prev) => ({ ...prev, [order.id]: { ...logistics, vehicleNote: event.target.value } }))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" placeholder="Vehicle number or transporter" />
                        </label>}
                        <label className="text-xs font-semibold text-gray-600">Weighment notes
                          <input maxLength={500} value={logistics.weighmentNotes} onChange={(event) => setLogisticsInputs((prev) => ({ ...prev, [order.id]: { ...logistics, weighmentNotes: event.target.value } }))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" placeholder="Optional notes" />
                        </label>
                      </div>
                      <button type="button" disabled={updatingId === order.id} onClick={() => void executeStatusUpdate(order.id, {
                        weighedQuantity: logistics.weighedQuantity ? Number(logistics.weighedQuantity) : undefined,
                        weighmentNotes: logistics.weighmentNotes.trim() || null,
                        ...(isBuyer || role === "ADMIN" ? {
                          scheduledDeliveryAt: logistics.scheduledDeliveryAt ? new Date(logistics.scheduledDeliveryAt).toISOString() : null,
                          vehicleNote: logistics.vehicleNote.trim() || null,
                        } : {}),
                      })} className="mt-3 rounded-lg border bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50">
                        Save delivery details
                      </button>
                    </section>

                    {/* STATUS CONTROLS */}
                    <div className="flex flex-wrap justify-between items-center gap-3 mt-5 pt-4 border-t">
                      <span className="text-xs text-gray-500">
                        Confirmed{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-IN")}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {allowedActions.map((action) => (
                          <button
                            key={action.status}
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => {
                              if (action.confirm) {
                                setConfirmState({
                                  order,
                                  deliveryStatus: action.status,
                                  label: action.label,
                                });
                              } else {
                                if (action.status === "WEIGHED" && !logistics.weighedQuantity) {
                                  setError("Enter the verified weight before marking the order weighed.");
                                  return;
                                }
                                void executeStatusUpdate(order.id, {
                                  deliveryStatus: action.status,
                                  ...(action.status === "WEIGHED" ? {
                                    weighedQuantity: Number(logistics.weighedQuantity),
                                    weighmentNotes: logistics.weighmentNotes.trim() || null,
                                  } : {}),
                                });
                              }
                            }}
                            className={`px-4 py-2 rounded-lg text-xs font-bold disabled:opacity-50 ${
                              action.status === "CANCELLED" ||
                              action.status === "DISPUTED"
                                ? "bg-red-50 hover:bg-red-100 text-red-700 border border-red-200"
                                : "bg-green-600 hover:bg-green-700 text-white"
                            }`}
                          >
                            {action.label}
                          </button>
                        ))}

                        {isBuyer && order.paymentStatus !== "PAID" && (
                          <>
                            {order.paymentStatus === "PENDING" && (
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() =>
                                  void executeStatusUpdate(order.id, {
                                    paymentStatus: "PARTIAL",
                                  })
                                }
                                className="bg-amber-100 hover:bg-amber-200 text-amber-900 px-3.5 py-2 rounded-lg text-xs font-bold"
                              >
                                Mark Partial Payment
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() =>
                                setConfirmState({
                                  order,
                                  paymentStatus: "PAID",
                                  label: "Mark Payment Paid",
                                })
                              }
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold"
                            >
                              Mark Paid
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {order.deliveryStatus === "COMPLETED" && (
                      <section className="mt-5 border-t pt-4">
                        <h3 className="font-bold text-gray-900">Transaction review</h3>
                        {order.reviews?.some((review) => review.authorUserId === storedUser.id) ? (
                          <p className="mt-2 text-sm text-green-700">You reviewed this transaction. Thank you.</p>
                        ) : (
                          <div className="mt-3 flex flex-wrap items-end gap-3">
                            <label className="text-xs font-semibold text-gray-600">Rating
                              <select value={(reviewDrafts[order.id]?.rating ?? 5).toString()} onChange={(event) => setReviewDrafts((prev) => ({ ...prev, [order.id]: { rating: Number(event.target.value), comment: prev[order.id]?.comment ?? "" } }))} className="mt-1 block rounded-lg border bg-white px-3 py-2 text-sm">
                                {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
                              </select>
                            </label>
                            <label className="min-w-56 flex-1 text-xs font-semibold text-gray-600">Comment (optional)
                              <input maxLength={500} value={reviewDrafts[order.id]?.comment ?? ""} onChange={(event) => setReviewDrafts((prev) => ({ ...prev, [order.id]: { rating: prev[order.id]?.rating ?? 5, comment: event.target.value } }))} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" placeholder="Share a note about this transaction" />
                            </label>
                            <button type="button" disabled={reviewingId === order.id} onClick={() => void submitReview(order.id)} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">
                              {reviewingId === order.id ? "Submitting…" : "Submit review"}
                            </button>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3 mt-8">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
            >
              ← Previous
            </button>
            <span className="text-sm text-gray-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 bg-white border rounded-lg text-sm font-semibold disabled:opacity-50"
            >
              Next →
            </button>
          </div>
        )}
      </main>

      <ConfirmModal
        open={confirmState !== null}
        title={`${confirmState?.label ?? "Update Order"}?`}
        description={`Confirm updating order ${confirmState?.order.orderNumber ?? ""}${
          confirmState?.deliveryStatus
            ? ` to delivery status ${confirmState.deliveryStatus.replace(/_/g, " ")}`
            : ""
        }${
          confirmState?.paymentStatus
            ? ` to payment status ${confirmState.paymentStatus}`
            : ""
        }.`}
        confirmLabel={confirmState?.label ?? "Confirm"}
        confirmTone={
          confirmState?.deliveryStatus === "CANCELLED" ||
          confirmState?.deliveryStatus === "DISPUTED"
            ? "red"
            : "green"
        }
        loading={updatingId !== null}
        onConfirm={() => {
          if (!confirmState) return;
          void executeStatusUpdate(confirmState.order.id, {
            deliveryStatus: confirmState.deliveryStatus,
            paymentStatus: confirmState.paymentStatus,
          });
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
