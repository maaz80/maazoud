-- ====================================================================
-- SUPABASE MIGRATION: Support Custom Product FAQs
-- ====================================================================

-- Add custom FAQs column for product FAQ accordion & Google FAQ Schema
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS faqs jsonb DEFAULT '[]'::jsonb;
