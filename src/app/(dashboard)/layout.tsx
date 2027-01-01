import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getActiveShop } from "@/lib/shop";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { shop, userId, userEmail } = await getActiveShop();

  if (!userId) {
    redirect("/login");
  }

  return (
    <AppShell
      shopName={shop?.name ?? "My Tailor Shop"}
      userEmail={userEmail ?? ""}
    >
      {!shop ? (
        <div className="mx-auto max-w-lg rounded-lg border bg-card p-6 text-center shadow-sm">
          <h2 className="text-lg font-semibold">Shop setup required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account does not have a shop record yet. Please run the SQL setup
            snippet in the README to create your shop linked to user ID{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{userId}</code>.
          </p>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
