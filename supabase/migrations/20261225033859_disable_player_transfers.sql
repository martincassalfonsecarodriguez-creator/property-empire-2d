create or replace function public.enforce_house_ownership_period()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    if old.owner_id is not null then
      raise exception 'Las propiedades no se pueden transferir entre jugadores';
    end if;
    if new.owner_id is not null then
      new.purchased_at := clock_timestamp();
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.make_offer(p_house_id integer, p_amount numeric, p_message text default null)
returns jsonb
language plpgsql
as $$
begin
  raise exception 'Las ofertas entre jugadores están desactivadas';
end;
$$;

create or replace function public.respond_to_offer(p_offer_id uuid, p_accept boolean)
returns jsonb
language plpgsql
as $$
begin
  raise exception 'Las transferencias entre jugadores están desactivadas';
end;
$$;

update public.offers
set status = 'cancelled', resolved_at = now()
where status = 'pending';
