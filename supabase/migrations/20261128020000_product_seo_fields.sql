-- ====================================================================
-- SUPABASE MIGRATION: Support Custom SEO & Google Indexing Fields
-- ====================================================================

-- Add custom SEO title and description columns for product search indexing
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text;
