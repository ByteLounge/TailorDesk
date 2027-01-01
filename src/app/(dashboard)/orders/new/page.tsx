import { createClient } from "@/lib/supabase/server";
import { getActiveShop } from "@/lib/shop";
import type { Customer, MeasurementUnit } from "@/lib/types";
import NewOrderClient from "./new-order-client";

export const dynamic = "force-dynamic";

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; repeatFrom?: string }>;
}) {
  const { customerId, repeatFrom } = await searchParams;
  const { shop, userId } = await getActiveShop();
  if (!shop || !userId) return null;

  const supabase = await createClient();
  const { data: customers } = await supabase
    .from("customers")
    .select("*")
    .eq("shop_id", shop.id)
    .order("full_name", { ascending: true });

  let repeatData = null;
  if (repeatFrom) {
    const { data: prevOrder } = await supabase
      .from("orders")
      .select("*, order_items(*, order_measurements(*))")
      .eq("id", repeatFrom)
      .eq("shop_id", shop.id)
      .single();

    if (prevOrder) {
      repeatData = {
        customer_id: prevOrder.customer_id,
        notes: prevOrder.notes ?? "",
        special_instructions: prevOrder.special_instructions ?? "",
        items: (prevOrder.order_items ?? []).map(
          (item: {
            garment_type: string;
            description: string | null;
            quantity: number;
            unit_price: number;
            fabric_details: string | null;
            notes: string | null;
            order_measurements?: {
              measurement_id: string | null;
              measurement_unit: MeasurementUnit;
              measurement_snapshot: Record<string, string>;
            }[];
          }) => {
            const m = item.order_measurements?.[0];
            return {
              id: crypto.randomUUID(),
              garment_type: item.garment_type,
              custom_garment_type: "",
              description: item.description ?? "",
              quantity: item.quantity,
              unit_price: Number(item.unit_price),
              fabric_details: item.fabric_details ?? "",
              notes: item.notes ?? "",
              measurement_unit: (m?.measurement_unit ?? "in") as MeasurementUnit,
              measurement_snapshot: m?.measurement_snapshot ?? {},
              measurement_id: m?.measurement_id ?? null,
              save_new_measurement: false,
            };
          }
        ),
      };
    }
  }

  return (
    <NewOrderClient
      shopId={shop.id}
      userId={userId}
      currency={shop.currency}
      customers={(customers ?? []) as Customer[]}
      initialCustomerId={customerId}
      repeatData={repeatData}
    />
  );
}
