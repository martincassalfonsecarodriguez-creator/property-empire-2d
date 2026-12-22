-- Seed exact 60x60 grid (3,600 houses) centered at (30, 30)
INSERT INTO public.houses (id, x, y, ring, base_price, level, current_value, is_for_rent, rent_per_min)
SELECT
  (gy * 60 + gx + 1) AS id,
  gx::smallint AS x,
  gy::smallint AS y,
  GREATEST(ABS(gx - 30), ABS(gy - 30))::smallint AS ring,
  public.calc_house_base_price(gx, gy) AS base_price,
  1::smallint AS level,
  public.calc_house_base_price(gx, gy) AS current_value,
  false AS is_for_rent,
  0.00 AS rent_per_min
FROM generate_series(0, 59) AS gx
CROSS JOIN generate_series(0, 59) AS gy
ON CONFLICT (id) DO NOTHING;
