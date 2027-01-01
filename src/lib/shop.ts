import { createClient } from "@/lib/supabase/server";
import type { Shop } from "@/lib/types";

export async function getActiveShop(): Promise<{
  shop: Shop | null;
  userId: string | null;
  userEmail: string | null;
}> {
  const supabase = await createClient();

  const { data: shops } = await supabase
    .from("shops")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1);

  if (shops && shops.length > 0) {
    const shop = shops[0] as Shop;
    return {
      shop,
      userId: shop.owner_id ?? null,
      userEmail: "Shop Owner",
    };
  }

  return { shop: null, userId: null, userEmail: "Shop Owner" };
}
