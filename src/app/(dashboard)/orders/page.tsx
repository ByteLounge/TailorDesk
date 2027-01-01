import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import type { Order } from "@/lib/types";
import OrdersClient from "./orders-client";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "*, customer:customers(id, full_name, phone, customer_code), order_items(garment_type), payments(amount)"
    )
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false });

  return <OrdersClient orders={(data ?? []) as Order[]} currency={shop.currency} />;
}
