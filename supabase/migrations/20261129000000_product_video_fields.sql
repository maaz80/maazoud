-- ====================================================================
-- SUPABASE MIGRATION: Support Product Packaging & Making Video Fields
-- ====================================================================

-- Add video_url and video_thumbnail columns to products table
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_thumbnail text;
