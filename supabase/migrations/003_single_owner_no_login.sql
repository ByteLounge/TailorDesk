-- TailorDesk: Single-Owner Direct Access (No Login Required)
-- Run this in the Supabase SQL Editor if you want the app to open directly
-- to the dashboard without signing in.

-- 1. Allow owner_id to be nullable on shops so a shop can exist without an auth user
ALTER TABLE public.shops ALTER COLUMN owner_id DROP NOT NULL;

-- 2. Replace user_has_shop_access so single-shop direct access works with the anon key
CREATE OR REPLACE FUNCTION public.user_has_shop_access(p_shop_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 3. Ensure at least one shop exists
INSERT INTO public.shops (name, currency)
SELECT 'My Tailoring Shop', 'INR'
WHERE NOT EXISTS (SELECT 1 FROM public.shops);
