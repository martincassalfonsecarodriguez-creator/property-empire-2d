-- Property Empire 2D - Core Schema, Economy Functions, RPCs, RLS & Realtime
-- Applied via Supabase MCP migrations: create_initial_schema + harden_rpc_grants

CREATE OR REPLACE FUNCTION public.calc_house_base_price(p_x integer, p_y integer)
RETURNS numeric(14,2) LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT round((500.0 * power(1.15, (30 - GREATEST(ABS(p_x - 30), ABS(p_y - 30)))))::numeric, 2);
$$;

CREATE OR REPLACE FUNCTION public.calc_house_value(p_base_price numeric, p_level integer)
RETURNS numeric(14,2) LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT round((p_base_price * CASE p_level
    WHEN 1 THEN 1.00 WHEN 2 THEN 1.75 WHEN 3 THEN 2.80 WHEN 4 THEN 4.20 WHEN 5 THEN 6.20 ELSE 1.00
  END)::numeric, 2);
$$;

CREATE OR REPLACE FUNCTION public.calc_upgrade_cost(p_base_price numeric, p_current_level integer)
RETURNS numeric(14,2) LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT CASE p_current_level
    WHEN 1 THEN round((p_base_price * 0.65)::numeric, 2)
    WHEN 2 THEN round((p_base_price * 1.15)::numeric, 2)
    WHEN 3 THEN round((p_base_price * 2.00)::numeric, 2)
    WHEN 4 THEN round((p_base_price * 3.40)::numeric, 2)
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.calc_rent_multiplier(p_level integer)
RETURNS numeric(8,2) LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT CASE p_level
    WHEN 1 THEN 1.00 WHEN 2 THEN 2.10 WHEN 3 THEN 3.80 WHEN 4 THEN 6.50 WHEN 5 THEN 10.50 ELSE 1.00
  END::numeric(8,2);
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 20 AND username ~ '^[a-zA-Z0-9_]+$'),
  avatar_color text NOT NULL DEFAULT '#38bdf8',
  balance numeric(14,2) NOT NULL DEFAULT 1000.00 CHECK (balance >= 0),
  last_x numeric(6,2) NOT NULL DEFAULT 30.00,
  last_y numeric(6,2) NOT NULL DEFAULT 30.00,
  last_rent_collected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.houses (
  id integer PRIMARY KEY,
  x smallint NOT NULL CHECK (x >= 0 AND x < 60),
  y smallint NOT NULL CHECK (y >= 0 AND y < 60),
  ring smallint NOT NULL CHECK (ring >= 0 AND ring <= 30),
  base_price numeric(14,2) NOT NULL CHECK (base_price > 0),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  level smallint NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
  current_value numeric(14,2) NOT NULL CHECK (current_value > 0),
  is_for_rent boolean NOT NULL DEFAULT false,
  rent_per_min numeric(14,2) NOT NULL DEFAULT 0.00 CHECK (rent_per_min >= 0),
  last_rent_at timestamptz,
  purchased_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (x, y)
);

CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id integer NOT NULL REFERENCES public.houses(id) ON DELETE CASCADE,
  name text NOT NULL,
  avatar_icon text NOT NULL DEFAULT '🧑',
  personality text NOT NULL DEFAULT 'Puntual',
  budget numeric(14,2) NOT NULL CHECK (budget > 0),
  satisfaction smallint NOT NULL CHECK (satisfaction BETWEEN 1 AND 100),
  monthly_offer numeric(14,2) NOT NULL CHECK (monthly_offer > 0),
  status text NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate', 'active', 'past')),
  hired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id integer NOT NULL REFERENCES public.houses(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  message text CHECK (message IS NULL OR char_length(message) <= 180),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK (buyer_id <> seller_id)
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
