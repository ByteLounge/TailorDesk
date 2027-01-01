import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import type { Order } from "@/lib/types";
import ReportsClient from "./reports-client";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();
  const [customersRes, ordersRes] = await Promise.all([
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shop.id),
    supabase
      .from("orders")
      .select("*, payments(amount)")
      .eq("shop_id", shop.id),
  ]);

  return (
    <ReportsClient
      orders={(ordersRes.data ?? []) as Order[]}
      totalCustomers={customersRes.count ?? 0}
      currency={shop.currency}
    />
  );
}
