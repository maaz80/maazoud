-- Migration: Support Perfume Product Type with Custom Sizes (10ml, 20ml, 50ml)
-- Adds product_type, available_sizes, and per-size pricing, base costs, and stock tracking.

-- 1. Add perfume variant columns to public.products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS product_type text DEFAULT 'regular',
  ADD COLUMN IF NOT EXISTS available_sizes text[],
  ADD COLUMN IF NOT EXISTS price10mlorig numeric,
  ADD COLUMN IF NOT EXISTS price10mloffer numeric,
  ADD COLUMN IF NOT EXISTS price20mlorig numeric,
  ADD COLUMN IF NOT EXISTS price20mloffer numeric,
  ADD COLUMN IF NOT EXISTS price50mlorig numeric,
  ADD COLUMN IF NOT EXISTS price50mloffer numeric,
  ADD COLUMN IF NOT EXISTS base_cost_10ml numeric,
  ADD COLUMN IF NOT EXISTS base_cost_20ml numeric,
  ADD COLUMN IF NOT EXISTS base_cost_50ml numeric,
  ADD COLUMN IF NOT EXISTS stock_10ml integer,
  ADD COLUMN IF NOT EXISTS is_out_of_stock_10ml boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock_10ml boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS stock_20ml integer,
  ADD COLUMN IF NOT EXISTS is_out_of_stock_20ml boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock_20ml boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS stock_50ml integer,
  ADD COLUMN IF NOT EXISTS is_out_of_stock_50ml boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock_50ml boolean DEFAULT true;

-- 2. Update order inventory decrement trigger to handle perfume sizes (10ml, 20ml, 50ml)
CREATE OR REPLACE FUNCTION public.decrement_product_inventory_for_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  order_item jsonb;
  product_row public.products%ROWTYPE;
  product_id_text text;
  variant_size text;
  requested_quantity integer;
  available_quantity integer;
  variant_is_out_of_stock boolean;
  variant_in_stock boolean;
BEGIN
  FOR order_item IN
    SELECT value FROM jsonb_array_elements(COALESCE(NEW.items, '[]'::jsonb))
  LOOP
    product_id_text := order_item #>> '{product,id}';
    variant_size := lower(COALESCE(order_item->>'selectedSize', '3ml'));
    requested_quantity := COALESCE(NULLIF(order_item->>'quantity', '')::integer, 1);

    IF product_id_text IS NULL OR product_id_text = '' THEN
      CONTINUE;
    END IF;

    IF requested_quantity < 1 THEN
      RAISE EXCEPTION 'Invalid quantity for product %', product_id_text
        USING ERRCODE = '22023';
    END IF;

    SELECT p.* INTO product_row
    FROM public.products AS p
    WHERE p.id::text = product_id_text
    FOR UPDATE;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF variant_size = '6ml' THEN
      available_quantity := product_row.stock_6ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_6ml, false);
      variant_in_stock := product_row.in_stock_6ml IS DISTINCT FROM false;
    ELSIF variant_size = '10ml' THEN
      available_quantity := product_row.stock_10ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_10ml, false);
      variant_in_stock := product_row.in_stock_10ml IS DISTINCT FROM false;
    ELSIF variant_size = '20ml' THEN
      available_quantity := product_row.stock_20ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_20ml, false);
      variant_in_stock := product_row.in_stock_20ml IS DISTINCT FROM false;
    ELSIF variant_size = '50ml' THEN
      available_quantity := product_row.stock_50ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_50ml, false);
      variant_in_stock := product_row.in_stock_50ml IS DISTINCT FROM false;
    ELSE
      available_quantity := product_row.stock_3ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_3ml, false);
      variant_in_stock := product_row.in_stock_3ml IS DISTINCT FROM false;
    END IF;

    IF COALESCE(product_row.is_out_of_stock, false)
      OR product_row.in_stock IS FALSE
      OR variant_is_out_of_stock
      OR NOT variant_in_stock THEN
      RAISE EXCEPTION 'Insufficient stock for product % (%). Available: %, requested: %',
        product_id_text, variant_size, available_quantity, requested_quantity
        USING ERRCODE = 'P0001';
    END IF;

    IF available_quantity IS NULL THEN
      CONTINUE;
    END IF;

    IF available_quantity < requested_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product % (%). Available: %, requested: %',
        product_id_text, variant_size, available_quantity, requested_quantity
        USING ERRCODE = 'P0001';
    END IF;

    IF variant_size = '6ml' THEN
      UPDATE public.products
      SET stock_6ml = available_quantity - requested_quantity,
          is_out_of_stock_6ml = (available_quantity - requested_quantity = 0),
          in_stock_6ml = (available_quantity - requested_quantity > 0)
      WHERE id::text = product_id_text;
    ELSIF variant_size = '10ml' THEN
      UPDATE public.products
      SET stock_10ml = available_quantity - requested_quantity,
          is_out_of_stock_10ml = (available_quantity - requested_quantity = 0),
          in_stock_10ml = (available_quantity - requested_quantity > 0)
      WHERE id::text = product_id_text;
    ELSIF variant_size = '20ml' THEN
      UPDATE public.products
      SET stock_20ml = available_quantity - requested_quantity,
          is_out_of_stock_20ml = (available_quantity - requested_quantity = 0),
          in_stock_20ml = (available_quantity - requested_quantity > 0)
      WHERE id::text = product_id_text;
    ELSIF variant_size = '50ml' THEN
      UPDATE public.products
      SET stock_50ml = available_quantity - requested_quantity,
          is_out_of_stock_50ml = (available_quantity - requested_quantity = 0),
          in_stock_50ml = (available_quantity - requested_quantity > 0)
      WHERE id::text = product_id_text;
    ELSE
      UPDATE public.products
      SET stock_3ml = available_quantity - requested_quantity,
          is_out_of_stock_3ml = (available_quantity - requested_quantity = 0),
          in_stock_3ml = (available_quantity - requested_quantity > 0)
      WHERE id::text = product_id_text;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

-- 3. Update admin order-update decrement trigger for perfume sizes
CREATE OR REPLACE FUNCTION public.decrement_product_inventory_for_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  changed_variant record;
  product_row public.products%ROWTYPE;
  available_quantity integer;
  variant_is_out_of_stock boolean;
  variant_in_stock boolean;
BEGIN
  FOR changed_variant IN
    WITH old_counts AS (
      SELECT
        old_item.value #>> '{product,id}' AS product_id,
        lower(COALESCE(old_item.value->>'selectedSize', '3ml')) AS variant_size,
        SUM(COALESCE(NULLIF(old_item.value->>'quantity', '')::integer, 1)) AS quantity
      FROM jsonb_array_elements(COALESCE(OLD.items, '[]'::jsonb)) AS old_item(value)
      GROUP BY 1, 2
    ),
    new_counts AS (
      SELECT
        new_item.value #>> '{product,id}' AS product_id,
        lower(COALESCE(new_item.value->>'selectedSize', '3ml')) AS variant_size,
        SUM(COALESCE(NULLIF(new_item.value->>'quantity', '')::integer, 1)) AS quantity
      FROM jsonb_array_elements(COALESCE(NEW.items, '[]'::jsonb)) AS new_item(value)
      GROUP BY 1, 2
    )
    SELECT n.product_id, n.variant_size, n.quantity - COALESCE(o.quantity, 0) AS quantity_delta
    FROM new_counts AS n
    LEFT JOIN old_counts AS o USING (product_id, variant_size)
    WHERE n.product_id IS NOT NULL
      AND n.product_id <> ''
      AND n.quantity > COALESCE(o.quantity, 0)
  LOOP
    SELECT p.* INTO product_row
    FROM public.products AS p
    WHERE p.id::text = changed_variant.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF changed_variant.variant_size = '6ml' THEN
      available_quantity := product_row.stock_6ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_6ml, false);
      variant_in_stock := product_row.in_stock_6ml IS DISTINCT FROM false;
    ELSIF changed_variant.variant_size = '10ml' THEN
      available_quantity := product_row.stock_10ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_10ml, false);
      variant_in_stock := product_row.in_stock_10ml IS DISTINCT FROM false;
    ELSIF changed_variant.variant_size = '20ml' THEN
      available_quantity := product_row.stock_20ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_20ml, false);
      variant_in_stock := product_row.in_stock_20ml IS DISTINCT FROM false;
    ELSIF changed_variant.variant_size = '50ml' THEN
      available_quantity := product_row.stock_50ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_50ml, false);
      variant_in_stock := product_row.in_stock_50ml IS DISTINCT FROM false;
    ELSE
      available_quantity := product_row.stock_3ml;
      variant_is_out_of_stock := COALESCE(product_row.is_out_of_stock_3ml, false);
      variant_in_stock := product_row.in_stock_3ml IS DISTINCT FROM false;
    END IF;

    IF COALESCE(product_row.is_out_of_stock, false)
      OR product_row.in_stock IS FALSE
      OR variant_is_out_of_stock
      OR NOT variant_in_stock THEN
      RAISE EXCEPTION 'Insufficient stock for product % (%). Available: %, requested: %',
        changed_variant.product_id, changed_variant.variant_size, available_quantity, changed_variant.quantity_delta
        USING ERRCODE = 'P0001';
    END IF;

    IF available_quantity IS NULL THEN
      CONTINUE;
    END IF;

    IF available_quantity < changed_variant.quantity_delta THEN
      RAISE EXCEPTION 'Insufficient stock for product % (%). Available: %, requested: %',
        changed_variant.product_id, changed_variant.variant_size, available_quantity, changed_variant.quantity_delta
        USING ERRCODE = 'P0001';
    END IF;

    IF changed_variant.variant_size = '6ml' THEN
      UPDATE public.products
      SET stock_6ml = available_quantity - changed_variant.quantity_delta,
          is_out_of_stock_6ml = (available_quantity - changed_variant.quantity_delta = 0),
          in_stock_6ml = (available_quantity - changed_variant.quantity_delta > 0)
      WHERE id::text = changed_variant.product_id;
    ELSIF changed_variant.variant_size = '10ml' THEN
      UPDATE public.products
      SET stock_10ml = available_quantity - changed_variant.quantity_delta,
          is_out_of_stock_10ml = (available_quantity - changed_variant.quantity_delta = 0),
          in_stock_10ml = (available_quantity - changed_variant.quantity_delta > 0)
      WHERE id::text = changed_variant.product_id;
    ELSIF changed_variant.variant_size = '20ml' THEN
      UPDATE public.products
      SET stock_20ml = available_quantity - changed_variant.quantity_delta,
          is_out_of_stock_20ml = (available_quantity - changed_variant.quantity_delta = 0),
          in_stock_20ml = (available_quantity - changed_variant.quantity_delta > 0)
      WHERE id::text = changed_variant.product_id;
    ELSIF changed_variant.variant_size = '50ml' THEN
      UPDATE public.products
      SET stock_50ml = available_quantity - changed_variant.quantity_delta,
          is_out_of_stock_50ml = (available_quantity - changed_variant.quantity_delta = 0),
          in_stock_50ml = (available_quantity - changed_variant.quantity_delta > 0)
      WHERE id::text = changed_variant.product_id;
    ELSE
      UPDATE public.products
      SET stock_3ml = available_quantity - changed_variant.quantity_delta,
          is_out_of_stock_3ml = (available_quantity - changed_variant.quantity_delta = 0),
          in_stock_3ml = (available_quantity - changed_variant.quantity_delta > 0)
      WHERE id::text = changed_variant.product_id;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;
