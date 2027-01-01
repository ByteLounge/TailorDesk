import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import CustomersClient from "./customers-client";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("customers")
    .select("*, orders(id, order_date, total_amount, status, payments(amount))")
    .eq("shop_id", shop.id)
    .order("full_name", { ascending: true });

  return (
    <CustomersClient
      initialCustomers={data ?? []}
      shopId={shop.id}
      currency={shop.currency}
    />
  );
}
