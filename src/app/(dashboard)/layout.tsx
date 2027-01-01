import { AppShell } from "@/components/app-shell";
import { getActiveShop } from "@/lib/shop";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { shop } = await getActiveShop();

  return (
    <AppShell
      shopId={shop?.id ?? ""}
      shopName={shop?.name ?? "My Tailor Shop"}
      userEmail="Shop Owner"
    >
      {!shop ? (
        <div className="mx-auto max-w-lg rounded-lg border bg-card p-6 text-center shadow-sm">
          <h2 className="text-lg font-semibold">Shop setup required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Run <code>supabase/migrations/003_single_owner_no_login.sql</code> in the
            Supabase SQL Editor to create your shop record and enable direct access.
          </p>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
