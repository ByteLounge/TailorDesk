"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  IndianRupee,
  Printer,
  Repeat,
  Ruler,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  computePaidAmount,
  computePaymentStatus,
  formatCurrency,
  formatDate,
  getOrderStatusClasses,
  getPaymentStatusClasses,
} from "@/lib/utils";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type Order,
  type OrderPhoto,
  type OrderStatus,
  type Payment,
  type PaymentMethod,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function OrderDetailClient({
  order: initialOrder,
  photos: initialPhotos,
  shopId,
  currency,
}: {
  order: Order;
  photos: OrderPhoto[];
  shopId: string;
  currency: string;
}) {
  const [order, setOrder] = React.useState<Order>(initialOrder);
  const [payments, setPayments] = React.useState<Payment[]>(initialOrder.payments ?? []);
  const [photos, setPhotos] = React.useState<OrderPhoto[]>(initialPhotos);

  const [payAmount, setPayAmount] = React.useState("");
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>("Cash");
  const [payDate, setPayDate] = React.useState(new Date().toISOString().split("T")[0]);
  const [payNotes, setPayNotes] = React.useState("");
  const [savingPay, setSavingPay] = React.useState(false);

  const [uploading, setUploading] = React.useState(false);
  const [photoCaption, setPhotoCaption] = React.useState("");
  const [deletingPhoto, setDeletingPhoto] = React.useState<OrderPhoto | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);

  const totalAmount = Number(order.total_amount || 0);
  const paidAmount = computePaidAmount(payments);
  const remainingBalance = Math.max(0, totalAmount - paidAmount);
  const payStatus = computePaymentStatus(totalAmount, paidAmount);

  async function handleStatusChange(newStatus: OrderStatus) {
    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", order.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await supabase.from("activity_logs").insert({
      shop_id: shopId,
      action: "updated",
      entity_type: "order",
      entity_id: order.id,
      description: `Marked ${order.order_number} as ${newStatus}`,
    });

    setOrder((prev) => ({ ...prev, status: newStatus }));
    toast.success(`Order status updated to ${newStatus}.`);
  }

  async function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }
    if (amt > remainingBalance) {
      toast.error(`Payment cannot exceed remaining balance (${formatCurrency(remainingBalance, currency)}).`);
      return;
    }

    setSavingPay(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("payments")
      .insert({
        order_id: order.id,
        amount: amt,
        payment_method: payMethod,
        payment_date: payDate,
        notes: payNotes.trim() || null,
      })
      .select()
      .single();

    if (error) {
      setSavingPay(false);
      toast.error(error.message);
      return;
    }

    await supabase.from("activity_logs").insert({
      shop_id: shopId,
      action: "payment",
      entity_type: "order",
      entity_id: order.id,
      description: `Recorded payment of ${formatCurrency(amt, currency)} for ${order.order_number}`,
    });

    setPayments((prev) => [...prev, data as Payment]);
    setPayAmount("");
    setPayNotes("");
    setSavingPay(false);
    toast.success("Payment recorded.");
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    setUploading(true);
    const supabase = createClient();

    for (const file of Array.from(files)) {
      if (!allowed.includes(file.type)) {
        toast.error(`${file.name}: Only JPG, PNG, and WEBP images are allowed.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name}: File must be smaller than 10 MB.`);
        continue;
      }

      const ext = file.name.split(".").pop() || "jpg";
      const path = `${shopId}/${order.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("order-photos")
        .upload(path, file);

      if (uploadErr) {
        toast.error(`Upload failed: ${uploadErr.message}`);
        continue;
      }

      const { data: meta, error: metaErr } = await supabase
        .from("order_photos")
        .insert({
          shop_id: shopId,
          order_id: order.id,
          customer_id: order.customer_id,
          storage_path: path,
          caption: photoCaption.trim() || null,
        })
        .select()
        .single();

      if (metaErr) {
        toast.error(metaErr.message);
        continue;
      }

      const { data: signed } = await supabase.storage
        .from("order-photos")
        .createSignedUrl(path, 3600);

      setPhotos((prev) => [
        { ...(meta as OrderPhoto), signedUrl: signed?.signedUrl },
        ...prev,
      ]);

      await supabase.from("activity_logs").insert({
        shop_id: shopId,
        action: "photo_uploaded",
        entity_type: "order",
        entity_id: order.id,
        description: `Uploaded completed work photo for ${order.order_number}`,
      });
    }

    setPhotoCaption("");
    setUploading(false);
    e.target.value = "";
    toast.success("Upload complete.");
  }

  async function handleDeletePhoto() {
    if (!deletingPhoto) return;
    const supabase = createClient();
    await supabase.storage.from("order-photos").remove([deletingPhoto.storage_path]);
    const { error } = await supabase
      .from("order_photos")
      .delete()
      .eq("id", deletingPhoto.id);

    if (error) {
      toast.error(error.message);
    } else {
      setPhotos((prev) => prev.filter((p) => p.id !== deletingPhoto.id));
      toast.success("Photo deleted.");
    }
    setDeletingPhoto(null);
  }

  return (
    <div className="print-container space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/orders" className="no-print">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{order.order_number}</h1>
              <Badge className={getOrderStatusClasses(order.status)}>{order.status}</Badge>
              <Badge className={getPaymentStatusClasses(payStatus)}>{payStatus}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Customer:{" "}
              <Link
                href={`/customers/${order.customer_id}`}
                className="font-medium text-primary hover:underline"
              >
                {order.customer?.full_name}
              </Link>{" "}
              ({order.customer?.phone})
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <Select
            className="w-44"
            value={order.status}
            onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Link href={`/orders/new?repeatFrom=${order.id}`}>
            <Button variant="outline">
              <Repeat className="h-4 w-4" />
              Repeat Order
            </Button>
          </Link>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Order Info */}
      <Card>
        <CardHeader>
          <CardTitle>Order Information</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Order Date</p>
            <p className="font-medium">{formatDate(order.order_date)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Expected Delivery</p>
            <p className="font-medium">{formatDate(order.delivery_date)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Total Amount</p>
            <p className="font-semibold">{formatCurrency(totalAmount, currency)}</p>
          </div>
          {order.special_instructions && (
            <div className="sm:col-span-3">
              <p className="text-muted-foreground">Special Instructions</p>
              <p className="font-medium">{order.special_instructions}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Garments & Measurements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-primary" />
            Garments & Measurements
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(order.order_items ?? []).map((item) => {
            const snap = item.order_measurements?.[0];
            return (
              <div key={item.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {item.garment_type}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        × {item.quantity}
                      </span>
                    </p>
                    {item.fabric_details && (
                      <p className="text-xs text-muted-foreground">
                        Fabric: {item.fabric_details}
                      </p>
                    )}
                  </div>
                  <p className="font-semibold">
                    {formatCurrency(Number(item.subtotal), currency)}
                  </p>
                </div>

                {snap && Object.keys(snap.measurement_snapshot || {}).length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">
                      Measurements ({snap.measurement_unit}) — snapshot preserved for this order
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 md:grid-cols-5">
                      {Object.entries(snap.measurement_snapshot).map(([k, v]) => (
                        <div key={k} className="rounded bg-muted/50 px-2 py-1.5">
                          <span className="text-muted-foreground">{k}: </span>
                          <span className="font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Payments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-primary" />
            Payment Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Total Amount</p>
              <p className="text-lg font-bold">{formatCurrency(totalAmount, currency)}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Total Received</p>
              <p className="text-lg font-bold text-emerald-700">
                {formatCurrency(paidAmount, currency)}
              </p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Remaining Balance</p>
              <p className="text-lg font-bold text-rose-700">
                {formatCurrency(remainingBalance, currency)}
              </p>
            </div>
          </div>

          {payments.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Method</th>
                    <th className="pb-2">Notes</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2">{formatDate(p.payment_date)}</td>
                      <td className="py-2">{p.payment_method}</td>
                      <td className="py-2 text-muted-foreground">{p.notes || "—"}</td>
                      <td className="py-2 text-right font-medium text-emerald-700">
                        {formatCurrency(Number(p.amount), currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {remainingBalance > 0 && (
            <form
              onSubmit={handleAddPayment}
              className="no-print grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-5"
            >
              <div className="space-y-1">
                <Label className="text-xs">Amount ({currency})</Label>
                <Input
                  type="number"
                  min={1}
                  max={remainingBalance}
                  step="0.01"
                  placeholder="0"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Method</Label>
                <Select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Input
                  placeholder="Optional"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={savingPay}>
                  {savingPay ? "Saving..." : "Record Payment"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Completed Work Photographs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            Completed Work Photographs ({photos.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="no-print flex flex-col gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-xs">Caption (optional)</Label>
              <Input
                placeholder="e.g. Front view after finishing"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
              />
            </div>
            <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90">
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading..." : "Upload Photos"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={handlePhotoUpload}
                disabled={uploading}
              />
            </label>
          </div>

          {photos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No completed work photos uploaded yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-lg border bg-card"
                >
                  {photo.signedUrl ? (
                    <img
                      src={photo.signedUrl}
                      alt={photo.caption || "Completed work"}
                      className="h-40 w-full cursor-pointer object-cover"
                      onClick={() => setPreviewUrl(photo.signedUrl || null)}
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center bg-muted text-xs text-muted-foreground">
                      Image unavailable
                    </div>
                  )}
                  <div className="flex items-center justify-between p-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">
                        {photo.caption || "Completed work"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(photo.uploaded_at)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="no-print h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeletingPhoto(photo)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <img
            src={previewUrl}
            alt="Preview"
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingPhoto)}
        title="Delete photograph?"
        description="This will permanently remove this photograph from storage and the order record."
        onConfirm={handleDeletePhoto}
        onCancel={() => setDeletingPhoto(null)}
      />
    </div>
  );
}
