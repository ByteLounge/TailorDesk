"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Eye, Plus, Search, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import {
  computeBalance,
  computePaidAmount,
  computePaymentStatus,
  exportToCsv,
  formatCurrency,
  formatDate,
  getOrderStatusClasses,
  getPaymentStatusClasses,
} from "@/lib/utils";
import { ORDER_STATUSES, type Order, type OrderStatus, type PaymentStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function OrdersClient({
  orders,
  currency,
}: {
  orders: Order[];
  currency: string;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<OrderStatus | "All">("All");
  const [paymentFilter, setPaymentFilter] = React.useState<PaymentStatus | "All">("All");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const paid = computePaidAmount(o.payments);
      const payStatus = computePaymentStatus(Number(o.total_amount), paid);
      const garments = o.order_items?.map((i) => i.garment_type).join(" ") ?? "";

      const matchQuery =
        !q ||
        o.order_number.toLowerCase().includes(q) ||
        (o.customer?.full_name ?? "").toLowerCase().includes(q) ||
        (o.customer?.phone ?? "").toLowerCase().includes(q) ||
        garments.toLowerCase().includes(q);

      const matchStatus = statusFilter === "All" || o.status === statusFilter;
      const matchPayment = paymentFilter === "All" || payStatus === paymentFilter;

      return matchQuery && matchStatus && matchPayment;
    });
  }, [orders, search, statusFilter, paymentFilter]);

  function handleExport() {
    const rows = filtered.map((o) => {
      const paid = computePaidAmount(o.payments);
      const balance = computeBalance(Number(o.total_amount), o.payments);
      return {
        OrderNumber: o.order_number,
        Customer: o.customer?.full_name ?? "",
        Phone: o.customer?.phone ?? "",
        Garments: o.order_items?.map((i) => i.garment_type).join(", ") ?? "",
        OrderDate: o.order_date,
        DeliveryDate: o.delivery_date ?? "",
        Status: o.status,
        TotalAmount: o.total_amount,
        PaidAmount: paid,
        RemainingBalance: balance,
        PaymentStatus: computePaymentStatus(Number(o.total_amount), paid),
      };
    });
    exportToCsv("tailordesk-orders.csv", rows);
    toast.success("Orders exported to CSV.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
          <p className="text-sm text-muted-foreground">
            Track stitching orders, delivery dates, and payment balances.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Link href="/orders/new">
            <Button>
              <Plus className="h-4 w-4" />
              New Order
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search order #, customer, phone, garment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | "All")}
        >
          <option value="All">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as PaymentStatus | "All")}
        >
          <option value="All">All Payments</option>
          <option value="Unpaid">Unpaid</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Fully Paid">Fully Paid</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ShoppingBag className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No orders found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try adjusting your filters or create a new order.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                    <th className="p-4">Order #</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Garment(s)</th>
                    <th className="p-4">Order Date</th>
                    <th className="p-4">Delivery</th>
                    <th className="p-4 text-right">Total</th>
                    <th className="p-4 text-right">Paid</th>
                    <th className="p-4 text-right">Balance</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((order) => {
                    const paid = computePaidAmount(order.payments);
                    const balance = computeBalance(Number(order.total_amount), order.payments);
                    const garments =
                      order.order_items?.map((i) => i.garment_type).join(", ") || "—";
                    return (
                      <tr key={order.id} className="hover:bg-muted/40">
                        <td className="p-4 font-medium">
                          <Link
                            href={`/orders/${order.id}`}
                            className="text-primary hover:underline"
                          >
                            {order.order_number}
                          </Link>
                        </td>
                        <td className="p-4">
                          <p className="font-medium">{order.customer?.full_name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            {order.customer?.phone}
                          </p>
                        </td>
                        <td className="max-w-[160px] truncate p-4 text-muted-foreground">
                          {garments}
                        </td>
                        <td className="p-4 text-muted-foreground">
                          {formatDate(order.order_date)}
                        </td>
                        <td className="p-4 text-muted-foreground">
                          {formatDate(order.delivery_date)}
                        </td>
                        <td className="p-4 text-right font-medium">
                          {formatCurrency(Number(order.total_amount), currency)}
                        </td>
                        <td className="p-4 text-right text-emerald-700">
                          {formatCurrency(paid, currency)}
                        </td>
                        <td className="p-4 text-right font-medium text-rose-700">
                          {formatCurrency(balance, currency)}
                        </td>
                        <td className="p-4">
                          <Badge className={getOrderStatusClasses(order.status)}>
                            {order.status}
                          </Badge>
                        </td>
                        <td className="p-4 text-right">
                          <Link href={`/orders/${order.id}`}>
                            <Button variant="ghost" size="icon" title="View order">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((order) => {
              const paid = computePaidAmount(order.payments);
              const balance = computeBalance(Number(order.total_amount), order.payments);
              const payStatus = computePaymentStatus(Number(order.total_amount), paid);
              return (
                <Link key={order.id} href={`/orders/${order.id}`}>
                  <Card className="transition-colors hover:bg-muted/40">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-primary">{order.order_number}</p>
                          <p className="text-sm font-medium">{order.customer?.full_name}</p>
                        </div>
                        <Badge className={getOrderStatusClasses(order.status)}>
                          {order.status}
                        </Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                        <span>Delivery: {formatDate(order.delivery_date)}</span>
                        <Badge className={getPaymentStatusClasses(payStatus)}>
                          {payStatus}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span>
                          Total: <strong>{formatCurrency(Number(order.total_amount), currency)}</strong>
                        </span>
                        <span className="text-rose-700">
                          Bal: <strong>{formatCurrency(balance, currency)}</strong>
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
