alter table public.profiles add column if not exists last_ad_reward_at timestamptz;

create or replace function public.claim_ad_reward()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_balance numeric(25,2);
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  update public.profiles
  set balance = balance + 10000,
      last_ad_reward_at = clock_timestamp()
  where id = v_uid
    and (last_ad_reward_at is null or last_ad_reward_at <= clock_timestamp() - interval '15 seconds')
  returning balance into v_balance;

  if not found then
    raise exception 'Espera unos segundos antes de reclamar otra recompensa';
  end if;

  return jsonb_build_object('new_balance', v_balance);
end;
$$;
