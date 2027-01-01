# TailorDesk – Tailoring Business Management System

A clean, responsive, production-ready web application for tailoring shops to manually manage **customers, stitching orders, garment measurements, payments, delivery dates, and completed work photographs**.

Built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage, RLS)**, and **Recharts**.

---

## Features

- **Authentication**: Email/password login, logout, protected routes, and password recovery via Supabase Auth.
- **Dashboard**: Real-time summary cards (customers, orders, in progress, ready for delivery, completed, outstanding payments), recent orders, upcoming deliveries, and activity log.
- **Customer Management**: Unique customer codes, full profile pages, search/sort, delete confirmation, and CSV export.
- **Orders & Recurring Orders**: Multi-garment orders, atomic RPC creation (`create_order_atomic`), **Repeat Order** workflow that copies garments & measurements without copying payments or altering the original order.
- **Measurements**: Garment templates (Shirt, Pant, Blouse, Kurta, Suit, Dress, Skirt, Salwar, Other), inch/cm toggle, customer measurement history, and immutable order-item snapshots.
- **Payment Tracking**: Multiple payments per order, Cash/UPI/Bank Transfer/Other, calculated remaining balance (never stored independently), overpayment prevention.
- **Completed Work Photographs**: Private Supabase Storage bucket (`order-photos`), signed URL previews, multi-file JPG/PNG/WEBP upload (up to 10 MB), captions, and delete confirmation.
- **Reports & Search**: Orders & revenue collected per month charts, global search, and print-friendly order details.

---

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and fill in your project credentials:
   ```bash
   cp .env.example .env.local
   ```
3. In the **Supabase SQL Editor**, run the migration files in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`

### 3. Create the First Shop Owner Account

1. Go to **Supabase Dashboard → Authentication → Users → Add User** and create an account with email and password.
2. Copy the new user's UUID.
3. Run this SQL in the **SQL Editor** (replace `USER_UUID_HERE` and shop details):

```sql
INSERT INTO public.shops (name, owner_id, currency)
VALUES ('My Tailoring Shop', 'USER_UUID_HERE', 'INR');
```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with your owner email and password.

---

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, add your production domain to **Redirect URLs** (`https://your-domain.vercel.app/auth/callback`).

---

## Manual Verification Checklist

- [ ] **TEST 1**: Create a customer and add their first order.
- [ ] **TEST 2**: Add multiple garments to one order.
- [ ] **TEST 3**: Save garment-specific measurements.
- [ ] **TEST 4**: Record an advance payment and an additional payment.
- [ ] **TEST 5**: Upload photographs of completed stitching work.
- [ ] **TEST 6**: Create a second order for the same customer using **Repeat Order**.
- [ ] **TEST 7**: Verify previous measurements can be reused & edited without changing the original order.
- [ ] **TEST 8**: Verify historical payment records and completed order photos remain intact.
- [ ] **TEST 9**: Verify dashboard statistics update correctly.
- [ ] **TEST 10**: Verify responsive layout on mobile, tablet, and desktop.
