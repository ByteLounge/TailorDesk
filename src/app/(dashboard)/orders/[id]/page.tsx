import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import type { Order, OrderPhoto } from "@/lib/types";
import OrderDetailClient from "./order-detail-client";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { shop } = await getActiveShop();
  if (!shop) return null;

  const supabase = await createClient();
  const [orderRes, photosRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "*, customer:customers(id, full_name, phone, customer_code), order_items(*, order_measurements(*)), payments(*)"
      )
      .eq("id", id)
      .eq("shop_id", shop.id)
      .single(),
    supabase
      .from("order_photos")
      .select("*")
      .eq("order_id", id)
      .eq("shop_id", shop.id)
      .order("uploaded_at", { ascending: false }),
  ]);

  if (orderRes.error || !orderRes.data) {
    notFound();
  }

  const rawPhotos = (photosRes.data ?? []) as OrderPhoto[];
  const photosWithUrls = await Promise.all(
    rawPhotos.map(async (p) => {
      const { data } = await supabase.storage
        .from("order-photos")
        .createSignedUrl(p.storage_path, 3600);
      return { ...p, signedUrl: data?.signedUrl };
    })
  );

  return (
    <OrderDetailClient
      order={orderRes.data as Order}
      photos={photosWithUrls}
      shopId={shop.id}
      currency={shop.currency}
    />
  );
}
