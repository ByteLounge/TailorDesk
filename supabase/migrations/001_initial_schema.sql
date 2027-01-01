-- TailorDesk Initial Database Schema
-- Multi-shop ready, single-shop friendly.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. SHOPS & MEMBERS
-- =============================================================================

CREATE TABLE public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  phone TEXT,
  address TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.shop_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'staff')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, user_id)
);

-- =============================================================================
-- 2. CUSTOMERS
-- =============================================================================

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, customer_code)
);

-- =============================================================================
-- 3. ORDERS
-- =============================================================================

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  order_number TEXT NOT NULL,
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  delivery_date DATE,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'In Progress', 'Ready for Delivery', 'Delivered', 'Cancelled')
  ),
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, order_number)
);

-- =============================================================================
-- 4. ORDER ITEMS (GARMENTS)
-- =============================================================================

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  garment_type TEXT NOT NULL,
  description TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  fabric_details TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 5. MEASUREMENTS (CUSTOMER HISTORY)
-- =============================================================================

CREATE TABLE public.measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  garment_type TEXT NOT NULL,
  measurement_unit TEXT NOT NULL DEFAULT 'in' CHECK (measurement_unit IN ('in', 'cm')),
  measurements JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 6. ORDER MEASUREMENTS (IMMUTABLE SNAPSHOT PER ORDER ITEM)
-- =============================================================================

CREATE TABLE public.order_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  measurement_id UUID REFERENCES public.measurements(id) ON DELETE SET NULL,
  measurement_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  measurement_unit TEXT NOT NULL DEFAULT 'in' CHECK (measurement_unit IN ('in', 'cm')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 7. PAYMENTS
-- =============================================================================

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (
    payment_method IN ('Cash', 'UPI', 'Bank Transfer', 'Other')
  ),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 8. ORDER PHOTOS (METADATA ONLY; FILES IN PRIVATE SUPABASE STORAGE)
-- =============================================================================

CREATE TABLE public.order_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  caption TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 9. ACTIVITY LOGS
-- =============================================================================

CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 10. INDEXES
-- =============================================================================

CREATE INDEX idx_shop_members_user ON public.shop_members(user_id);
CREATE INDEX idx_customers_shop ON public.customers(shop_id);
CREATE INDEX idx_customers_name ON public.customers(shop_id, full_name);
CREATE INDEX idx_customers_phone ON public.customers(shop_id, phone);
CREATE INDEX idx_orders_shop ON public.orders(shop_id);
CREATE INDEX idx_orders_customer ON public.orders(customer_id);
CREATE INDEX idx_orders_status ON public.orders(shop_id, status);
CREATE INDEX idx_orders_delivery_date ON public.orders(shop_id, delivery_date);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);
CREATE INDEX idx_measurements_customer ON public.measurements(customer_id, garment_type);
CREATE INDEX idx_order_measurements_item ON public.order_measurements(order_item_id);
CREATE INDEX idx_payments_order ON public.payments(order_id);
CREATE INDEX idx_order_photos_order ON public.order_photos(order_id);
CREATE INDEX idx_order_photos_customer ON public.order_photos(customer_id);
CREATE INDEX idx_activity_logs_shop_created ON public.activity_logs(shop_id, created_at DESC);

-- =============================================================================
-- 11. UPDATED_AT TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_shops_updated_at
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- 12. HELPER FUNCTIONS FOR CODES & ORDER NUMBERS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.generate_customer_code(p_shop_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*) + 1 INTO v_count
  FROM public.customers
  WHERE shop_id = p_shop_id;
  RETURN 'CUST-' || LPAD(v_count::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.generate_order_number(p_shop_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_count INTEGER;
  v_year TEXT;
BEGIN
  v_year := TO_CHAR(CURRENT_DATE, 'YYYY');
  SELECT COUNT(*) + 1 INTO v_count
  FROM public.orders
  WHERE shop_id = p_shop_id;
  RETURN 'ORD-' || v_year || '-' || LPAD(v_count::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- 13. TRANSACTIONAL ORDER CREATION RPC
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_shop_id UUID,
  p_customer_id UUID,
  p_order_number TEXT,
  p_order_date DATE,
  p_delivery_date DATE,
  p_status TEXT,
  p_notes TEXT,
  p_special_instructions TEXT,
  p_items JSONB,
  p_advance_amount NUMERIC DEFAULT 0,
  p_advance_method TEXT DEFAULT 'Cash',
  p_advance_notes TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_order_id UUID;
  v_item JSONB;
  v_order_item_id UUID;
  v_total NUMERIC(12, 2) := 0;
  v_subtotal NUMERIC(12, 2);
  v_qty INTEGER;
  v_price NUMERIC(12, 2);
  v_measurement_id UUID;
BEGIN
  -- Calculate total from items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 1);
    v_price := COALESCE((v_item->>'unit_price')::NUMERIC, 0);
    v_total := v_total + (v_qty * v_price);
  END LOOP;

  -- Insert order
  INSERT INTO public.orders (
    shop_id, customer_id, order_number, order_date, delivery_date,
    status, total_amount, notes, special_instructions
  ) VALUES (
    p_shop_id, p_customer_id, p_order_number, p_order_date, p_delivery_date,
    p_status, v_total, p_notes, p_special_instructions
  ) RETURNING id INTO v_order_id;

  -- Insert items and optional measurement snapshots
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 1);
    v_price := COALESCE((v_item->>'unit_price')::NUMERIC, 0);
    v_subtotal := v_qty * v_price;

    INSERT INTO public.order_items (
      order_id, garment_type, description, quantity, unit_price, subtotal,
      fabric_details, notes
    ) VALUES (
      v_order_id,
      v_item->>'garment_type',
      v_item->>'description',
      v_qty,
      v_price,
      v_subtotal,
      v_item->>'fabric_details',
      v_item->>'notes'
    ) RETURNING id INTO v_order_item_id;

    -- Optional measurement snapshot
    IF v_item ? 'measurement_snapshot' AND v_item->'measurement_snapshot' IS NOT NULL
       AND jsonb_typeof(v_item->'measurement_snapshot') = 'object'
       AND (v_item->'measurement_snapshot') <> '{}'::jsonb THEN
      v_measurement_id := NULLIF(v_item->>'measurement_id', '')::UUID;

      -- Save as a new measurement record only if explicitly requested
      IF COALESCE((v_item->>'save_new_measurement')::BOOLEAN, false) THEN
        INSERT INTO public.measurements (
          shop_id, customer_id, garment_type, measurement_unit, measurements, notes
        ) VALUES (
          p_shop_id,
          p_customer_id,
          v_item->>'garment_type',
          COALESCE(v_item->>'measurement_unit', 'in'),
          v_item->'measurement_snapshot',
          v_item->>'notes'
        ) RETURNING id INTO v_measurement_id;
      END IF;

      INSERT INTO public.order_measurements (
        order_item_id, measurement_id, measurement_snapshot, measurement_unit
      ) VALUES (
        v_order_item_id,
        v_measurement_id,
        v_item->'measurement_snapshot',
        COALESCE(v_item->>'measurement_unit', 'in')
      );
    END IF;
  END LOOP;

  -- Optional advance payment
  IF p_advance_amount IS NOT NULL AND p_advance_amount > 0 THEN
    IF p_advance_amount > v_total THEN
      RAISE EXCEPTION 'Advance payment cannot exceed total order amount';
    END IF;
    INSERT INTO public.payments (
      order_id, amount, payment_method, payment_date, notes
    ) VALUES (
      v_order_id, p_advance_amount, COALESCE(p_advance_method, 'Cash'),
      p_order_date, COALESCE(p_advance_notes, 'Advance payment')
    );
  END IF;

  -- Activity log
  INSERT INTO public.activity_logs (
    shop_id, user_id, action, entity_type, entity_id, description
  ) VALUES (
    p_shop_id, p_user_id, 'created', 'order', v_order_id,
    'Created order ' || p_order_number || ' totaling ' || v_total::TEXT
  );

  RETURN v_order_id;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER;
