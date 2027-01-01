import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import { formatDate, getOrderStatusClasses } from "@/lib/utils";
import type { Customer, Order } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const query = q.trim();
  const { shop } = await getActiveShop();
  if (!shop) return null;

  let customers: Customer[] = [];
  let orders: Order[] = [];

  if (query) {
    const supabase = await createClient();
    const pattern = `%${query}%`;
    const [custRes, ordRes] = await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("shop_id", shop.id)
        .or(`full_name.ilike.${pattern},phone.ilike.${pattern},customer_code.ilike.${pattern}`)
        .limit(20),
      supabase
        .from("orders")
        .select("*, customer:customers(id, full_name, phone, customer_code), order_items(garment_type)")
        .eq("shop_id", shop.id)
        .ilike("order_number", pattern)
        .limit(20),
    ]);
    customers = (custRes.data ?? []) as Customer[];
    orders = (ordRes.data ?? []) as Order[];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Global Search</h1>
        <p className="text-sm text-muted-foreground">
          Find customers by name, mobile, or code, or orders by order number.
        </p>
      </div>

      <form action="/search" className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={query}
            placeholder="Search customers or order numbers..."
            className="pl-9"
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      {query && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Customers ({customers.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {customers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No matching customers.</p>
              ) : (
                <ul className="divide-y">
                  {customers.map((c) => (
                    <li key={c.id} className="py-2.5">
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {c.full_name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {c.customer_code} • {c.phone}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Orders ({orders.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <p className="text-sm text-muted-foreground">No matching orders.</p>
              ) : (
                <ul className="divide-y">
                  {orders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <Link
                          href={`/orders/${o.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {o.order_number}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {o.customer?.full_name} • {formatDate(o.order_date)}
                        </p>
                      </div>
                      <Badge className={getOrderStatusClasses(o.status)}>{o.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
