import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO } from "date-fns";
import type { OrderStatus, Payment, PaymentStatus } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "INR"): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const parsed = parseISO(dateStr);
    return format(parsed, "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

export function computePaidAmount(payments?: Pick<Payment, "amount">[]): number {
  if (!payments || payments.length === 0) return 0;
  return payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

export function computeBalance(
  totalAmount: number,
  payments?: Pick<Payment, "amount">[]
): number {
  const paid = computePaidAmount(payments);
  return Math.max(0, Number(totalAmount || 0) - paid);
}

export function computePaymentStatus(
  totalAmount: number,
  paidAmount: number
): PaymentStatus {
  const total = Number(totalAmount || 0);
  const paid = Number(paidAmount || 0);
  if (paid <= 0) return "Unpaid";
  if (paid >= total) return "Fully Paid";
  return "Partially Paid";
}

export function getOrderStatusClasses(status: OrderStatus): string {
  switch (status) {
    case "Pending":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "In Progress":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Ready for Delivery":
      return "bg-violet-50 text-violet-700 border-violet-200";
    case "Delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

export function getPaymentStatusClasses(status: PaymentStatus): string {
  switch (status) {
    case "Fully Paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Partially Paid":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Unpaid":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
