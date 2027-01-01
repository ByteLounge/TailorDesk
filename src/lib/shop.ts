import { createClient } from "@/lib/supabase/server";
import type { Shop } from "@/lib/types";

export async function getActiveShop(): Promise<{
  shop: Shop | null;
  userId: string | null;
  userEmail: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { shop: null, userId: null, userEmail: null };
  }

  // First try shop owned by user
  const { data: ownedShops } = await supabase
    .from("shops")
    .select("*")
    .eq("owner_id", user.id)
    .limit(1);

  if (ownedShops && ownedShops.length > 0) {
    return {
      shop: ownedShops[0] as Shop,
      userId: user.id,
      userEmail: user.email ?? null,
    };
  }

  // Otherwise check shop_members
  const { data: memberships } = await supabase
    .from("shop_members")
    .select("shop:shops(*)")
    .eq("user_id", user.id)
    .limit(1);

  const memberShop = (memberships?.[0] as unknown as { shop?: Shop })?.shop;
  if (memberShop) {
    return {
      shop: memberShop,
      userId: user.id,
      userEmail: user.email ?? null,
    };
  }

  return { shop: null, userId: user.id, userEmail: user.email ?? null };
}
