import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  IndianRupee,
  PackageCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import {
  computeBalance,
  computePaidAmount,
  computePaymentStatus,
  formatCurrency,
  formatDate,
  getOrderStatusClasses,
  getPaymentStatusClasses,
} from "@/lib/utils";
import type { ActivityLog, Order } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();

  const [customersRes, ordersRes, activityRes] = await Promise.all([
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shop.id),
    supabase
      .from("orders")
      .select(
        "*, customer:customers(id, full_name, phone, customer_code), order_items(garment_type), payments(amount)"
      )
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const totalCustomers = customersRes.count ?? 0;
  const orders = (ordersRes.data ?? []) as Order[];
  const activities = (activityRes.data ?? []) as ActivityLog[];

  const totalOrders = orders.length;
  const inProgressCount = orders.filter((o) => o.status === "In Progress").length;
  const readyCount = orders.filter((o) => o.status === "Ready for Delivery").length;
  const completedCount = orders.filter((o) => o.status === "Delivered").length;
  const totalOutstanding = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + computeBalance(Number(o.total_amount), o.payments), 0);

  const recentOrders = orders.slice(0, 6);

  const today = new Date().toISOString().split("T")[0];
  const upcomingDeliveries = orders
    .filter(
      (o) =>
        o.delivery_date &&
        o.delivery_date >= today &&
        o.status !== "Delivered" &&
        o.status !== "Cancelled"
    )
    .sort((a, b) => (a.delivery_date ?? "").localeCompare(b.delivery_date ?? ""))
    .slice(0, 5);

  const stats = [
    {
      label: "Total Customers",
      value: totalCustomers,
      icon: Users,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Total Orders",
      value: totalOrders,
      icon: ShoppingBag,
      color: "text-slate-700 bg-slate-100",
    },
    {
      label: "In Progress",
      value: inProgressCount,
      icon: Clock,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Ready for Delivery",
      value: readyCount,
      icon: PackageCheck,
      color: "text-violet-600 bg-violet-50",
    },
    {
      label: "Completed",
      value: completedCount,
      icon: CheckCircle2,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Outstanding Payments",
      value: formatCurrency(totalOutstanding, shop.currency),
      icon: IndianRupee,
      color: "text-rose-600 bg-rose-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of {shop.name} orders, deliveries, and payments.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/customers">
            <Button variant="outline">View Customers</Button>
          </Link>
          <Link href="/orders/new">
            <Button>New Order</Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight">{s.value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${s.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Orders */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle>Recent Orders</CardTitle>
            <Link href="/orders" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders yet. Create your first order to get started.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                      <th className="pb-2 pr-3">Order</th>
                      <th className="pb-2 pr-3">Customer</th>
                      <th className="pb-2 pr-3 hidden sm:table-cell">Garment</th>
                      <th className="pb-2 pr-3 hidden md:table-cell">Delivery</th>
                      <th className="pb-2 pr-3 text-right">Amount</th>
                      <th className="pb-2 pr-3">Payment</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recentOrders.map((order) => {
                      const paid = computePaidAmount(order.payments);
                      const payStatus = computePaymentStatus(Number(order.total_amount), paid);
                      const garments =
                        order.order_items?.map((i) => i.garment_type).join(", ") || "—";
                      return (
                        <tr key={order.id} className="hover:bg-muted/40">
                          <td className="py-3 pr-3 font-medium">
                            <Link
                              href={`/orders/${order.id}`}
                              className="text-primary hover:underline"
                            >
                              {order.order_number}
                            </Link>
                          </td>
                          <td className="py-3 pr-3">{order.customer?.full_name ?? "—"}</td>
                          <td className="py-3 pr-3 hidden max-w-[140px] truncate text-muted-foreground sm:table-cell">
                            {garments}
                          </td>
                          <td className="py-3 pr-3 hidden text-muted-foreground md:table-cell">
                            {formatDate(order.delivery_date)}
                          </td>
                          <td className="py-3 pr-3 text-right font-medium">
                            {formatCurrency(Number(order.total_amount), shop.currency)}
                          </td>
                          <td className="py-3 pr-3">
                            <Badge className={getPaymentStatusClasses(payStatus)}>
                              {payStatus}
                            </Badge>
                          </td>
                          <td className="py-3">
                            <Badge className={getOrderStatusClasses(order.status)}>
                              {order.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Deliveries & Recent Activity */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-primary" />
                Upcoming Deliveries
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingDeliveries.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No upcoming deliveries scheduled.
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingDeliveries.map((o) => (
                    <Link
                      key={o.id}
                      href={`/orders/${o.id}`}
                      className="flex items-center justify-between rounded-md border p-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{o.customer?.full_name}</p>
                        <p className="text-xs text-muted-foreground">{o.order_number}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-foreground">
                          {formatDate(o.delivery_date)}
                        </p>
                        <Badge className={`mt-1 ${getOrderStatusClasses(o.status)}`}>
                          {o.status}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Activity will appear here as you work.
                </p>
              ) : (
                <ul className="space-y-3">
                  {activities.map((a) => (
                    <li key={a.id} className="border-b pb-2 last:border-0 last:pb-0">
                      <p className="text-sm text-foreground">{a.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(a.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
