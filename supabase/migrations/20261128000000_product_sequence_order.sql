-- Migration: Add sequence_order to products table
-- Allows admin to manually order products on the storefront (e.g., 1 appears first, 2 second, etc.)

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sequence_order integer;

COMMENT ON COLUMN public.products.sequence_order IS 'Custom display sequence order for storefront (1 = first, 2 = second). Products with NULL appear after sequenced products ordered by created_at DESC.';

CREATE INDEX IF NOT EXISTS idx_products_sequence_order
  ON public.products (sequence_order ASC NULLS LAST, created_at DESC);
