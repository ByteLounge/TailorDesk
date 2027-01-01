"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { computePaidAmount, formatCurrency } from "@/lib/utils";
import type { Order } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReportsClient({
  orders,
  totalCustomers,
  currency,
}: {
  orders: Order[];
  totalCustomers: number;
  currency: string;
}) {
  const activeOrders = orders.filter((o) => o.status !== "Cancelled");
  const totalOrderValue = activeOrders.reduce(
    (sum, o) => sum + Number(o.total_amount || 0),
    0
  );
  const totalCollected = activeOrders.reduce(
    (sum, o) => sum + computePaidAmount(o.payments),
    0
  );
  const totalOutstanding = Math.max(0, totalOrderValue - totalCollected);
  const deliveredCount = orders.filter((o) => o.status === "Delivered").length;
  const pendingCount = orders.filter(
    (o) => o.status === "Pending" || o.status === "In Progress"
  ).length;

  const monthlyMap = React.useMemo(() => {
    const map = new Map<string, { month: string; orders: number; collected: number }>();
    for (const o of activeOrders) {
      const month = (o.order_date || o.created_at).slice(0, 7);
      const entry = map.get(month) ?? { month, orders: 0, collected: 0 };
      entry.orders += 1;
      entry.collected += computePaidAmount(o.payments);
      map.set(month, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [activeOrders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Financial overview distinguishing order value from money actually collected.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Customers</p>
            <p className="mt-1 text-2xl font-bold">{totalCustomers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Order Value</p>
            <p className="mt-1 text-2xl font-bold">
              {formatCurrency(totalOrderValue, currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Payments Collected</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {formatCurrency(totalCollected, currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Outstanding Balance</p>
            <p className="mt-1 text-2xl font-bold text-rose-700">
              {formatCurrency(totalOutstanding, currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Orders Delivered</p>
            <p className="mt-1 text-2xl font-bold">{deliveredCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Orders Pending / In Progress</p>
            <p className="mt-1 text-2xl font-bold">{pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Orders per Month</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {monthlyMap.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No order data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyMap}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="hsl(215 72% 38%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue Collected per Month</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {monthlyMap.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No payment data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyMap}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="collected" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
