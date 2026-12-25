create or replace function public.enforce_house_ownership_period()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.owner_id is distinct from old.owner_id and new.owner_id is not null then
    if old.owner_id is not null and
       (old.purchased_at is null or clock_timestamp() < old.purchased_at + interval '24 hours') then
      raise exception 'Debes ser propietario de la casa durante 24 horas antes de transferirla';
    end if;
    new.purchased_at := clock_timestamp();
  end if;
  return new;
end;
$$;

create trigger house_ownership_period
before update of owner_id on public.houses
for each row execute function public.enforce_house_ownership_period();
