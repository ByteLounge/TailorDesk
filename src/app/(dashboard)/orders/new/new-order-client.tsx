"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  GARMENT_TYPES,
  MEASUREMENT_TEMPLATES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type Customer,
  type MeasurementRecord,
  type MeasurementUnit,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

interface DraftItem {
  id: string;
  garment_type: string;
  custom_garment_type: string;
  description: string;
  quantity: number;
  unit_price: number;
  fabric_details: string;
  notes: string;
  measurement_unit: MeasurementUnit;
  measurement_snapshot: Record<string, string>;
  measurement_id: string | null;
  save_new_measurement: boolean;
}

function makeEmptyItem(garmentType = "Shirt"): DraftItem {
  return {
    id: crypto.randomUUID(),
    garment_type: garmentType,
    custom_garment_type: "",
    description: "",
    quantity: 1,
    unit_price: 0,
    fabric_details: "",
    notes: "",
    measurement_unit: "in",
    measurement_snapshot: {},
    measurement_id: null,
    save_new_measurement: true,
  };
}

export default function NewOrderClient({
  shopId,
  userId,
  currency,
  customers: initialCustomers,
  initialCustomerId,
  repeatData,
}: {
  shopId: string;
  userId: string;
  currency: string;
  customers: Customer[];
  initialCustomerId?: string;
  repeatData?: {
    customer_id: string;
    notes: string;
    special_instructions: string;
    items: DraftItem[];
  } | null;
}) {
  const router = useRouter();
  const [customers, setCustomers] = React.useState<Customer[]>(initialCustomers);
  const [customerId, setCustomerId] = React.useState(
    repeatData?.customer_id || initialCustomerId || ""
  );
  const [customerSearch, setCustomerSearch] = React.useState("");
  const [showNewCustomer, setShowNewCustomer] = React.useState(false);
  const [newCustomer, setNewCustomer] = React.useState({ full_name: "", phone: "" });

  const today = new Date().toISOString().split("T")[0];
  const [orderDate, setOrderDate] = React.useState(today);
  const [deliveryDate, setDeliveryDate] = React.useState("");
  const [status, setStatus] = React.useState<OrderStatus>("Pending");
  const [specialInstructions, setSpecialInstructions] = React.useState(
    repeatData?.special_instructions || ""
  );
  const [notes, setNotes] = React.useState(repeatData?.notes || "");

  const [items, setItems] = React.useState<DraftItem[]>(
    repeatData?.items?.length ? repeatData.items : [makeEmptyItem("Shirt")]
  );

  const [savedMeasurements, setSavedMeasurements] = React.useState<MeasurementRecord[]>([]);
  const [advanceAmount, setAdvanceAmount] = React.useState("");
  const [advanceMethod, setAdvanceMethod] = React.useState<PaymentMethod>("Cash");
  const [advanceNotes, setAdvanceNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Load saved measurements when customer changes
  React.useEffect(() => {
    if (!customerId) {
      setSavedMeasurements([]);
      return;
    }
    const supabase = createClient();
    supabase
      .from("measurements")
      .select("*")
      .eq("customer_id", customerId)
      .order("recorded_at", { ascending: false })
      .then(({ data }) => {
        setSavedMeasurements((data ?? []) as MeasurementRecord[]);
      });
  }, [customerId]);

  const filteredCustomers = React.useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.customer_code.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const totalAmount = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );
  const advanceNum = Number(advanceAmount || 0);
  const balanceAmount = Math.max(0, totalAmount - advanceNum);

  async function handleQuickAddCustomer() {
    if (!newCustomer.full_name.trim() || !newCustomer.phone.trim()) {
      toast.error("Name and mobile number are required.");
      return;
    }
    const supabase = createClient();
    const { data: codeData } = await supabase.rpc("generate_customer_code", {
      p_shop_id: shopId,
    });
    const code = (codeData as string) || `CUST-${Date.now().toString().slice(-4)}`;

    const { data, error } = await supabase
      .from("customers")
      .insert({
        shop_id: shopId,
        customer_code: code,
        full_name: newCustomer.full_name.trim(),
        phone: newCustomer.phone.trim(),
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setCustomers((prev) => [data as Customer, ...prev]);
    setCustomerId(data.id);
    setShowNewCustomer(false);
    setNewCustomer({ full_name: "", phone: "" });
    toast.success("Customer added and selected.");
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function applySavedMeasurement(itemId: string, record: MeasurementRecord) {
    updateItem(itemId, {
      measurement_id: record.id,
      measurement_unit: record.measurement_unit,
      measurement_snapshot: { ...(record.measurements || {}) },
      save_new_measurement: false,
    });
    toast.success(`Copied ${record.garment_type} measurements.`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Please select a customer.");
      return;
    }
    if (items.length === 0) {
      toast.error("Please add at least one garment.");
      return;
    }
    if (advanceNum > totalAmount) {
      toast.error("Advance payment cannot exceed the total order amount.");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { data: orderNumData } = await supabase.rpc("generate_order_number", {
      p_shop_id: shopId,
    });
    const orderNumber =
      (orderNumData as string) ||
      `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;

    const payloadItems = items.map((item) => {
      const resolvedType =
        item.garment_type === "Other" && item.custom_garment_type.trim()
          ? item.custom_garment_type.trim()
          : item.garment_type;

      // Strip empty measurement fields
      const cleanedSnapshot: Record<string, string> = {};
      Object.entries(item.measurement_snapshot).forEach(([k, v]) => {
        if (v && String(v).trim() !== "") cleanedSnapshot[k] = String(v).trim();
      });

      return {
        garment_type: resolvedType,
        description: item.description.trim() || null,
        quantity: Number(item.quantity || 1),
        unit_price: Number(item.unit_price || 0),
        fabric_details: item.fabric_details.trim() || null,
        notes: item.notes.trim() || null,
        measurement_unit: item.measurement_unit,
        measurement_id: item.measurement_id || null,
        measurement_snapshot: cleanedSnapshot,
        save_new_measurement: item.save_new_measurement && Object.keys(cleanedSnapshot).length > 0,
      };
    });

    const { data: orderId, error } = await supabase.rpc("create_order_atomic", {
      p_shop_id: shopId,
      p_customer_id: customerId,
      p_order_number: orderNumber,
      p_order_date: orderDate,
      p_delivery_date: deliveryDate || null,
      p_status: status,
      p_notes: notes.trim() || null,
      p_special_instructions: specialInstructions.trim() || null,
      p_items: payloadItems,
      p_advance_amount: advanceNum,
      p_advance_method: advanceMethod,
      p_advance_notes: advanceNotes.trim() || "Advance payment",
      p_user_id: userId,
    });

    setSaving(false);

    if (error) {
      toast.error(error.message || "Could not create order.");
      return;
    }

    toast.success(`Order ${orderNumber} created!`);
    router.push(`/orders/${orderId}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/orders">
          <Button type="button" variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {repeatData ? "Repeat Order" : "Create New Order"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {repeatData
              ? "Previous garments and measurements copied. Previous payments are NOT copied."
              : "Select a customer, add garments with measurements, and record any advance payment."}
          </p>
        </div>
      </div>

      {/* Step 1: Customer */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>1. Customer</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowNewCustomer((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add New Customer
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showNewCustomer && (
            <div className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-3">
              <Input
                placeholder="Full name *"
                value={newCustomer.full_name}
                onChange={(e) =>
                  setNewCustomer({ ...newCustomer, full_name: e.target.value })
                }
              />
              <Input
                placeholder="Mobile number *"
                value={newCustomer.phone}
                onChange={(e) =>
                  setNewCustomer({ ...newCustomer, phone: e.target.value })
                }
              />
              <Button type="button" onClick={handleQuickAddCustomer}>
                Save & Select
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              placeholder="Filter customers by name or phone..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            <Select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
            >
              <option value="">Select customer *</option>
              {filteredCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.phone})
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Order Info */}
      <Card>
        <CardHeader>
          <CardTitle>2. Order Information</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Order Date</Label>
            <Input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Expected Delivery Date</Label>
            <Input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label>Special Instructions</Label>
            <Textarea
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Fitting preferences, collar style, urgency..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Step 3 & 4: Garments & Measurements */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>3. Garments & Measurements</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setItems((prev) => [...prev, makeEmptyItem("Shirt")])}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Garment
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {items.map((item, idx) => {
            const templateFields = MEASUREMENT_TEMPLATES[item.garment_type] ?? [];
            const matchingSaved = savedMeasurements.filter(
              (m) => m.garment_type.toLowerCase() === item.garment_type.toLowerCase()
            );

            return (
              <div key={item.id} className="space-y-4 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Garment #{idx + 1}</span>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label>Garment Type</Label>
                    <Select
                      value={item.garment_type}
                      onChange={(e) =>
                        updateItem(item.id, { garment_type: e.target.value })
                      }
                    >
                      {GARMENT_TYPES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {item.garment_type === "Other" && (
                    <div className="space-y-1.5">
                      <Label>Custom Type</Label>
                      <Input
                        value={item.custom_garment_type}
                        onChange={(e) =>
                          updateItem(item.id, { custom_garment_type: e.target.value })
                        }
                        placeholder="e.g. Sherwani"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>Quantity</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(item.id, { quantity: Number(e.target.value) || 1 })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Price per Garment ({currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unit_price}
                      onChange={(e) =>
                        updateItem(item.id, { unit_price: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Fabric Details</Label>
                    <Input
                      value={item.fabric_details}
                      onChange={(e) =>
                        updateItem(item.id, { fabric_details: e.target.value })
                      }
                      placeholder="Optional"
                    />
                  </div>
                </div>

                {/* Measurements */}
                <div className="rounded-md bg-muted/40 p-3">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Measurements (optional)
                    </span>
                    <div className="flex items-center gap-2">
                      {matchingSaved.length > 0 && (
                        <Select
                          className="h-8 text-xs"
                          defaultValue=""
                          onChange={(e) => {
                            const found = matchingSaved.find((m) => m.id === e.target.value);
                            if (found) applySavedMeasurement(item.id, found);
                          }}
                        >
                          <option value="">Copy previous...</option>
                          {matchingSaved.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.garment_type} ({new Date(m.recorded_at).toLocaleDateString()})
                            </option>
                          ))}
                        </Select>
                      )}
                      <Select
                        className="h-8 w-24 text-xs"
                        value={item.measurement_unit}
                        onChange={(e) =>
                          updateItem(item.id, {
                            measurement_unit: e.target.value as MeasurementUnit,
                          })
                        }
                      >
                        <option value="in">Inches</option>
                        <option value="cm">CM</option>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                    {(templateFields.length > 0
                      ? templateFields
                      : ["Chest", "Waist", "Hip", "Length"]
                    ).map((field) => (
                      <div key={field} className="space-y-1">
                        <label className="text-xs text-muted-foreground">{field}</label>
                        <Input
                          className="h-8 text-xs"
                          placeholder="—"
                          value={item.measurement_snapshot[field] ?? ""}
                          onChange={(e) =>
                            updateItem(item.id, {
                              measurement_snapshot: {
                                ...item.measurement_snapshot,
                                [field]: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={item.save_new_measurement}
                      onChange={(e) =>
                        updateItem(item.id, { save_new_measurement: e.target.checked })
                      }
                    />
                    Save these measurements to customer&apos;s measurement history
                  </label>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Step 5: Payment */}
      <Card>
        <CardHeader>
          <CardTitle>4. Payment Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Total Order Amount</p>
            <p className="text-xl font-bold">{formatCurrency(totalAmount, currency)}</p>
          </div>
          <div className="space-y-1.5">
            <Label>Advance Payment ({currency})</Label>
            <Input
              type="number"
              min={0}
              max={totalAmount}
              step="0.01"
              placeholder="0"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Payment Method</Label>
            <Select
              value={advanceMethod}
              onChange={(e) => setAdvanceMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Remaining Balance</p>
            <p className="text-xl font-bold text-rose-700">
              {formatCurrency(balanceAmount, currency)}
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Advance Notes</Label>
            <Input
              placeholder="Optional note"
              value={advanceNotes}
              onChange={(e) => setAdvanceNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Link href="/orders">
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </Link>
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Order
        </Button>
      </div>
    </form>
  );
}
