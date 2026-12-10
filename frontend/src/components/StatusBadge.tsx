interface StatusBadgeProps {
  status: string;
}

const STATUS_STYLES: Record<string, string> = {
  OPEN: "bg-green-100 text-green-800 border-green-200",
  PARTIALLY_FILLED: "bg-amber-100 text-amber-800 border-amber-200",
  FILLED: "bg-blue-100 text-blue-800 border-blue-200",
  CLOSED: "bg-gray-200 text-gray-700 border-gray-300",
  EXPIRED: "bg-red-100 text-red-700 border-red-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  ACCEPTED: "bg-green-100 text-green-800 border-green-200",
  REJECTED: "bg-red-100 text-red-700 border-red-200",
  WITHDRAWN: "bg-gray-200 text-gray-700 border-gray-300",
  PENDING_CONFIRMATION: "bg-amber-100 text-amber-800 border-amber-200",
  CONFIRMED: "bg-blue-100 text-blue-800 border-blue-200",
  TRANSPORT_ASSIGNED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  IN_TRANSIT: "bg-purple-100 text-purple-800 border-purple-200",
  DELIVERED: "bg-teal-100 text-teal-800 border-teal-200",
  WEIGHED: "bg-cyan-100 text-cyan-800 border-cyan-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-red-100 text-red-700 border-red-200",
  DISPUTED: "bg-rose-100 text-rose-800 border-rose-200",
  PARTIAL: "bg-amber-100 text-amber-800 border-amber-200",
  PAID: "bg-green-100 text-green-800 border-green-200",
  FAILED: "bg-red-100 text-red-700 border-red-200",
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style =
    STATUS_STYLES[status] ?? "bg-gray-100 text-gray-700 border-gray-200";
  const label = status.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${style}`}
    >
      {label}
    </span>
  );
}
