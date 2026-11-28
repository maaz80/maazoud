-- ====================================================================
-- SUPABASE MIGRATION: Make Attar-Specific 6ml Prices Nullable
-- ====================================================================

-- Allow products of other types (perfumes, combos) to have NULL in 6ml price columns
ALTER TABLE public.products
  ALTER COLUMN price6mloffer DROP NOT NULL,
  ALTER COLUMN price6mlorig DROP NOT NULL;
