"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search, Trash2, Users, Eye, Download } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  computeBalance,
  exportToCsv,
  formatCurrency,
  formatDate,
} from "@/lib/utils";
import type { Customer, Order } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface CustomerWithStats extends Customer {
  orders?: (Pick<Order, "id" | "order_date" | "total_amount" | "status"> & {
    payments?: { amount: number }[];
  })[];
}

export default function CustomersClient({
  initialCustomers,
  shopId,
  currency,
}: {
  initialCustomers: CustomerWithStats[];
  shopId: string;
  currency: string;
}) {
  const [customers, setCustomers] = React.useState<CustomerWithStats[]>(initialCustomers);
  const [search, setSearch] = React.useState("");
  const [sortAsc, setSortAsc] = React.useState(true);
  const [showAdd, setShowAdd] = React.useState(false);
  const [deleting, setDeleting] = React.useState<CustomerWithStats | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    full_name: "",
    phone: "",
    alternate_phone: "",
    email: "",
    address: "",
    city: "",
    notes: "",
  });

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          !q ||
          c.full_name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.customer_code.toLowerCase().includes(q)
      )
      .sort((a, b) =>
        sortAsc
          ? a.full_name.localeCompare(b.full_name)
          : b.full_name.localeCompare(a.full_name)
      );
  }, [customers, search, sortAsc]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.phone.trim()) {
      toast.error("Name and mobile number are required.");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { data: codeData } = await supabase.rpc("generate_customer_code", {
      p_shop_id: shopId,
    });
    const customerCode = (codeData as string) || `CUST-${Date.now().toString().slice(-4)}`;

    const { data, error } = await supabase
      .from("customers")
      .insert({
        shop_id: shopId,
        customer_code: customerCode,
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        alternate_phone: form.alternate_phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        city: form.city.trim() || null,
        notes: form.notes.trim() || null,
      })
      .select()
      .single();

    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }

    await supabase.from("activity_logs").insert({
      shop_id: shopId,
      action: "created",
      entity_type: "customer",
      entity_id: data.id,
      description: `Added customer ${data.full_name} (${data.customer_code})`,
    });

    setSaving(false);
    setCustomers((prev) => [{ ...(data as Customer), orders: [] }, ...prev]);
    setForm({
      full_name: "",
      phone: "",
      alternate_phone: "",
      email: "",
      address: "",
      city: "",
      notes: "",
    });
    setShowAdd(false);
    toast.success("Customer added successfully.");
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("customers").delete().eq("id", deleting.id);
    setSaving(false);

    if (error) {
      toast.error(
        "Cannot delete customer with existing orders. Please remove or archive orders first."
      );
      setDeleting(null);
      return;
    }

    setCustomers((prev) => prev.filter((c) => c.id !== deleting.id));
    setDeleting(null);
    toast.success("Customer deleted.");
  }

  function handleExport() {
    const rows = filtered.map((c) => {
      const balance = (c.orders ?? [])
        .filter((o) => o.status !== "Cancelled")
        .reduce((sum, o) => sum + computeBalance(Number(o.total_amount), o.payments), 0);
      return {
        Code: c.customer_code,
        Name: c.full_name,
        Phone: c.phone,
        AlternatePhone: c.alternate_phone ?? "",
        Email: c.email ?? "",
        City: c.city ?? "",
        Address: c.address ?? "",
        TotalOrders: c.orders?.length ?? 0,
        OutstandingBalance: balance,
        AddedDate: c.created_at.split("T")[0],
      };
    });
    exportToCsv("tailordesk-customers.csv", rows);
    toast.success("Customers exported to CSV.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Manage customer profiles, order history, and measurements.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>
      </div>

      {/* Add Customer Form */}
      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-base font-semibold">New Customer</h2>
            <form onSubmit={handleAddCustomer} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="e.g. Rajesh Kumar"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mobile Number *</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="e.g. 9876543210"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Alternate Mobile</Label>
                <Input
                  value={form.alternate_phone}
                  onChange={(e) => setForm({ ...form, alternate_phone: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street address"
                />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Notes</Label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Preferences or extra notes..."
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Customer"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Sort */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by name, phone, or customer code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" onClick={() => setSortAsc((v) => !v)}>
          Sort: {sortAsc ? "A → Z" : "Z → A"}
        </Button>
      </div>

      {/* Customer List */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground">No customers found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add your first customer to start managing orders and measurements.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                    <th className="p-4">Customer</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Orders</th>
                    <th className="p-4">Last Order</th>
                    <th className="p-4 text-right">Balance</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((c) => {
                    const orderCount = c.orders?.length ?? 0;
                    const lastOrder = c.orders?.length
                      ? c.orders
                          .map((o) => o.order_date)
                          .sort()
                          .reverse()[0]
                      : null;
                    const balance = (c.orders ?? [])
                      .filter((o) => o.status !== "Cancelled")
                      .reduce(
                        (sum, o) => sum + computeBalance(Number(o.total_amount), o.payments),
                        0
                      );
                    return (
                      <tr key={c.id} className="hover:bg-muted/40">
                        <td className="p-4">
                          <Link
                            href={`/customers/${c.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {c.full_name}
                          </Link>
                          <p className="text-xs text-muted-foreground">{c.customer_code}</p>
                        </td>
                        <td className="p-4">{c.phone}</td>
                        <td className="p-4">{orderCount}</td>
                        <td className="p-4 text-muted-foreground">{formatDate(lastOrder)}</td>
                        <td className="p-4 text-right font-medium">
                          {formatCurrency(balance, currency)}
                        </td>
                        <td className="p-4 text-right">
                          <div className="inline-flex gap-1">
                            <Link href={`/customers/${c.id}`}>
                              <Button variant="ghost" size="icon" title="View profile">
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleting(c)}
                              title="Delete customer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((c) => {
              const orderCount = c.orders?.length ?? 0;
              const balance = (c.orders ?? [])
                .filter((o) => o.status !== "Cancelled")
                .reduce(
                  (sum, o) => sum + computeBalance(Number(o.total_amount), o.payments),
                  0
                );
              return (
                <Link key={c.id} href={`/customers/${c.id}`}>
                  <Card className="transition-colors hover:bg-muted/40">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{c.full_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {c.customer_code} • {c.phone}
                          </p>
                        </div>
                        <span className="text-sm font-semibold">
                          {formatCurrency(balance, currency)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {orderCount} order{orderCount === 1 ? "" : "s"}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete customer?"
        description={`Are you sure you want to delete ${deleting?.full_name}? Customers with existing orders cannot be deleted.`}
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
