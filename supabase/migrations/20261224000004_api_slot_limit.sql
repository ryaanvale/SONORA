-- Quem encontra a fila cheia (mais de 12 s, o mesmo MAX_WAIT de src/lib/catalog/http.ts)
-- desiste, então não pode ocupar um lugar: antes, cada desistência aumentava a espera
-- dos próximos. A assinatura não muda, e as permissões da função continuam valendo.
create or replace function public.claim_api_slot(p_provider text, p_interval_ms int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_step interval := make_interval(secs => p_interval_ms / 1000.0);
  v_max constant int := 12000;
  v_slot timestamptz;
begin
  insert into public.api_slots as s (provider, next_at)
  values (p_provider, clock_timestamp() + v_step)
  on conflict (provider) do update
    set next_at = greatest(s.next_at, clock_timestamp()) + v_step
    where s.next_at <= clock_timestamp() + make_interval(secs => v_max / 1000.0)
  returning next_at - v_step into v_slot;
  -- Fila cheia: devolve uma espera acima do limite, sem reservar nada.
  if v_slot is null then return v_max + 1; end if;
  return least(v_max, greatest(0, ceil(extract(epoch from (v_slot - clock_timestamp())) * 1000)))::int;
end $$;
