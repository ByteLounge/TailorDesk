-- TailorDesk Row Level Security (RLS) & Private Storage Configuration

-- =============================================================================
-- 1. ACCESS HELPER
-- =============================================================================

CREATE OR REPLACE FUNCTION public.user_has_shop_access(p_shop_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.shops s
    WHERE s.id = p_shop_id AND s.owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.shop_members sm
    WHERE sm.shop_id = p_shop_id AND sm.user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================================================
-- 2. ENABLE RLS ON ALL TABLES
-- =============================================================================

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 3. SHOPS & SHOP_MEMBERS POLICIES
-- =============================================================================

CREATE POLICY "shops_select" ON public.shops
  FOR SELECT USING (public.user_has_shop_access(id));

CREATE POLICY "shops_insert" ON public.shops
  FOR INSERT WITH CHECK (owner_id = auth.uid());

CREATE POLICY "shops_update" ON public.shops
  FOR UPDATE USING (owner_id = auth.uid());

CREATE POLICY "shop_members_select" ON public.shop_members
  FOR SELECT USING (public.user_has_shop_access(shop_id));

CREATE POLICY "shop_members_insert" ON public.shop_members
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_id = auth.uid())
  );

CREATE POLICY "shop_members_delete" ON public.shop_members
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_id = auth.uid())
  );

-- =============================================================================
-- 4. CUSTOMERS POLICIES
-- =============================================================================

CREATE POLICY "customers_all" ON public.customers
  FOR ALL USING (public.user_has_shop_access(shop_id))
  WITH CHECK (public.user_has_shop_access(shop_id));

-- =============================================================================
-- 5. ORDERS POLICIES
-- =============================================================================

CREATE POLICY "orders_all" ON public.orders
  FOR ALL USING (public.user_has_shop_access(shop_id))
  WITH CHECK (public.user_has_shop_access(shop_id));

-- =============================================================================
-- 6. ORDER_ITEMS POLICIES
-- =============================================================================

CREATE POLICY "order_items_all" ON public.order_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.user_has_shop_access(o.shop_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.user_has_shop_access(o.shop_id)
    )
  );

-- =============================================================================
-- 7. MEASUREMENTS POLICIES
-- =============================================================================

CREATE POLICY "measurements_all" ON public.measurements
  FOR ALL USING (public.user_has_shop_access(shop_id))
  WITH CHECK (public.user_has_shop_access(shop_id));

-- =============================================================================
-- 8. ORDER_MEASUREMENTS POLICIES
-- =============================================================================

CREATE POLICY "order_measurements_all" ON public.order_measurements
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = order_item_id AND public.user_has_shop_access(o.shop_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = order_item_id AND public.user_has_shop_access(o.shop_id)
    )
  );

-- =============================================================================
-- 9. PAYMENTS POLICIES
-- =============================================================================

CREATE POLICY "payments_all" ON public.payments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.user_has_shop_access(o.shop_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.user_has_shop_access(o.shop_id)
    )
  );

-- =============================================================================
-- 10. ORDER_PHOTOS POLICIES
-- =============================================================================

CREATE POLICY "order_photos_all" ON public.order_photos
  FOR ALL USING (public.user_has_shop_access(shop_id))
  WITH CHECK (public.user_has_shop_access(shop_id));

-- =============================================================================
-- 11. ACTIVITY_LOGS POLICIES
-- =============================================================================

CREATE POLICY "activity_logs_select" ON public.activity_logs
  FOR SELECT USING (public.user_has_shop_access(shop_id));

CREATE POLICY "activity_logs_insert" ON public.activity_logs
  FOR INSERT WITH CHECK (public.user_has_shop_access(shop_id));

-- =============================================================================
-- 12. PRIVATE STORAGE BUCKET FOR COMPLETED WORK PHOTOGRAPHS
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'order-photos',
  'order-photos',
  false,
  10485760, -- 10 MB limit
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage paths must follow: {shop_id}/{order_id}/{filename}
CREATE POLICY "order_photos_storage_select" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'order-photos'
    AND public.user_has_shop_access((storage.foldername(name))[1]::UUID)
  );

CREATE POLICY "order_photos_storage_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'order-photos'
    AND public.user_has_shop_access((storage.foldername(name))[1]::UUID)
  );

CREATE POLICY "order_photos_storage_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'order-photos'
    AND public.user_has_shop_access((storage.foldername(name))[1]::UUID)
  );
