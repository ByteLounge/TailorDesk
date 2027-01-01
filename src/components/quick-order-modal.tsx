"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Customer } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

interface QuickOrderModalProps {
  open: boolean;
  onClose: () => void;
  shopId: string;
}

export function QuickOrderModal({ open, onClose, shopId }: QuickOrderModalProps) {
  const router = useRouter();
  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [isNewCustomer, setIsNewCustomer] = React.useState(true);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState("");

  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [garmentType, setGarmentType] = React.useState("");
  const [measurementsText, setMeasurementsText] = React.useState("");
  const [totalAmount, setTotalAmount] = React.useState("");
  const [advanceAmount, setAdvanceAmount] = React.useState("");
  const [deliveryDate, setDeliveryDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open || !shopId) return;
    const supabase = createClient();
    supabase
      .from("customers")
      .select("*")
      .eq("shop_id", shopId)
      .order("full_name", { ascending: true })
      .then(({ data }) => {
        const list = (data ?? []) as Customer[];
        setCustomers(list);
      });
  }, [open, shopId]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isNewCustomer && (!customerName.trim() || !customerPhone.trim())) {
      toast.error("Please enter customer name and mobile number.");
      return;
    }
    if (!isNewCustomer && !selectedCustomerId) {
      toast.error("Please select an existing customer.");
      return;
    }
    if (!garmentType.trim()) {
      toast.error("Please enter the type of clothing / order.");
      return;
    }
    const totalNum = Number(totalAmount || 0);
    const advNum = Number(advanceAmount || 0);
    if (totalNum < 0 || advNum < 0) {
      toast.error("Amounts cannot be negative.");
      return;
    }
    if (advNum > totalNum) {
      toast.error("Advance paid cannot exceed total amount.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    try {
      let customerId = selectedCustomerId;

      if (isNewCustomer) {
        const { data: codeData } = await supabase.rpc("generate_customer_code", {
          p_shop_id: shopId,
        });
        const customerCode =
          (codeData as string) || `CUST-${Date.now().toString().slice(-4)}`;

        const { data: cust, error: custErr } = await supabase
          .from("customers")
          .insert({
            shop_id: shopId,
            customer_code: customerCode,
            full_name: customerName.trim(),
            phone: customerPhone.trim(),
          })
          .select()
          .single();

        if (custErr) throw custErr;
        customerId = cust.id;
      }

      const { data: orderNumData } = await supabase.rpc("generate_order_number", {
        p_shop_id: shopId,
      });
      const orderNumber =
        (orderNumData as string) ||
        `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;

      const snapshot: Record<string, string> = {};
      if (measurementsText.trim()) {
        snapshot["Details"] = measurementsText.trim();
      }

      const today = new Date().toISOString().split("T")[0];
      const { data: orderId, error: ordErr } = await supabase.rpc(
        "create_order_atomic",
        {
          p_shop_id: shopId,
          p_customer_id: customerId,
          p_order_number: orderNumber,
          p_order_date: today,
          p_delivery_date: deliveryDate || null,
          p_status: "Pending",
          p_notes: notes.trim() || null,
          p_special_instructions: notes.trim() || null,
          p_items: [
            {
              garment_type: garmentType.trim(),
              description: null,
              quantity: 1,
              unit_price: totalNum,
              fabric_details: null,
              notes: notes.trim() || null,
              measurement_unit: "in",
              measurement_id: null,
              measurement_snapshot: snapshot,
              save_new_measurement: Boolean(measurementsText.trim()),
            },
          ],
          p_advance_amount: advNum,
          p_advance_method: "Cash",
          p_advance_notes: "Advance payment",
          p_user_id: null,
        }
      );

      if (ordErr) throw ordErr;

      toast.success(`Order ${orderNumber} saved!`);
      setCustomerName("");
      setCustomerPhone("");
      setGarmentType("");
      setMeasurementsText("");
      setTotalAmount("");
      setAdvanceAmount("");
      setDeliveryDate("");
      setNotes("");
      onClose();
      router.push(`/orders/${orderId}`);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save order.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">New Order</h2>
            <p className="text-xs text-muted-foreground">
              Add customer, clothing type, measurements, and amount.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer toggle */}
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={isNewCustomer ? "default" : "outline"}
              onClick={() => setIsNewCustomer(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              New Customer
            </Button>
            <Button
              type="button"
              size="sm"
              variant={!isNewCustomer ? "default" : "outline"}
              onClick={() => setIsNewCustomer(false)}
            >
              Existing Customer
            </Button>
          </div>

          {isNewCustomer ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Customer Name *</Label>
                <Input
                  placeholder="e.g. Lakshmi Devi"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Mobile Number *</Label>
                <Input
                  placeholder="e.g. 9876543210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Label>Select Customer *</Label>
              <Select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                required
              >
                <option value="">Choose a customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>
          )}

          {/* Clothing type (typed manually) */}
          <div className="space-y-1">
            <Label>Type of Clothing / Order *</Label>
            <Input
              placeholder="e.g. Blouse (normal), Blouse (designer), Kurti (top), Kurti (full set), Saree fall & beading"
              value={garmentType}
              onChange={(e) => setGarmentType(e.target.value)}
              required
            />
          </div>

          {/* Measurements */}
          <div className="space-y-1">
            <Label>Measurements</Label>
            <Textarea
              placeholder="e.g. Bust: 36, Waist: 30, Shoulder: 14, Sleeve: 10, Length: 15"
              value={measurementsText}
              onChange={(e) => setMeasurementsText(e.target.value)}
              rows={3}
            />
          </div>

          {/* Amounts & Delivery Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 800"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Advance Paid (₹)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="0"
                value={advanceAmount}
                onChange={(e) => setAdvanceAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Delivery Date</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Notes (optional)</Label>
            <Input
              placeholder="Any special design instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Order
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
