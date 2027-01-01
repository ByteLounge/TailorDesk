import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Repeat, Ruler, ShoppingBag, User } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import {
  computePaidAmount,
  computePaymentStatus,
  formatCurrency,
  formatDate,
  getOrderStatusClasses,
  getPaymentStatusClasses,
} from "@/lib/utils";
import type { Customer, MeasurementRecord, Order } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();
  const [customerRes, ordersRes, measurementsRes] = await Promise.all([
    supabase
      .from("customers")
      .select("*")
      .eq("id", id)
      .eq("shop_id", shop.id)
      .single(),
    supabase
      .from("orders")
      .select("*, order_items(garment_type), payments(amount)")
      .eq("customer_id", id)
      .eq("shop_id", shop.id)
      .order("order_date", { ascending: false }),
    supabase
      .from("measurements")
      .select("*")
      .eq("customer_id", id)
      .eq("shop_id", shop.id)
      .order("recorded_at", { ascending: false }),
  ]);

  if (customerRes.error || !customerRes.data) {
    notFound();
  }

  const customer = customerRes.data as Customer;
  const orders = (ordersRes.data ?? []) as Order[];
  const measurements = (measurementsRes.data ?? []) as MeasurementRecord[];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/customers">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{customer.full_name}</h1>
            <p className="text-sm text-muted-foreground">
              {customer.customer_code} • Added {formatDate(customer.created_at)}
            </p>
          </div>
        </div>
        <Link href={`/orders/new?customerId=${customer.id}`}>
          <Button>
            <Plus className="h-4 w-4" />
            New Order for Customer
          </Button>
        </Link>
      </div>

      {/* Customer Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            Contact & Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Mobile</p>
            <p className="font-medium">{customer.phone}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Alternate Mobile</p>
            <p className="font-medium">{customer.alternate_phone || "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Email</p>
            <p className="font-medium">{customer.email || "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground">City</p>
            <p className="font-medium">{customer.city || "—"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-muted-foreground">Address</p>
            <p className="font-medium">{customer.address || "—"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-muted-foreground">Notes</p>
            <p className="font-medium">{customer.notes || "—"}</p>
          </div>
        </CardContent>
      </Card>

      {/* Order History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-primary" />
            Order History ({orders.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No orders placed by this customer yet.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const paid = computePaidAmount(order.payments);
                const payStatus = computePaymentStatus(Number(order.total_amount), paid);
                const garments =
                  order.order_items?.map((i) => i.garment_type).join(", ") || "—";
                return (
                  <div
                    key={order.id}
                    className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/orders/${order.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <Badge className={getOrderStatusClasses(order.status)}>
                          {order.status}
                        </Badge>
                        <Badge className={getPaymentStatusClasses(payStatus)}>
                          {payStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {garments} • Ordered {formatDate(order.order_date)} • Delivery{" "}
                        {formatDate(order.delivery_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">
                        {formatCurrency(Number(order.total_amount), shop.currency)}
                      </span>
                      <Link href={`/orders/new?repeatFrom=${order.id}`}>
                        <Button variant="outline" size="sm">
                          <Repeat className="h-3.5 w-3.5" />
                          Repeat Order
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Measurement History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-primary" />
            Measurement History ({measurements.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {measurements.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No saved measurements yet. Measurements entered during order creation can be
              saved here for reuse.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {measurements.map((m) => (
                <div key={m.id} className="rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{m.garment_type}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(m.recorded_at)} • {m.measurement_unit}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                    {Object.entries(m.measurements || {}).map(([key, val]) =>
                      val ? (
                        <div key={key} className="rounded bg-muted/50 px-2 py-1.5">
                          <span className="text-muted-foreground">{key}: </span>
                          <span className="font-medium">{val}</span>
                        </div>
                      ) : null
                    )}
                  </div>
                  {m.notes && (
                    <p className="mt-2 text-xs text-muted-foreground">Note: {m.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
