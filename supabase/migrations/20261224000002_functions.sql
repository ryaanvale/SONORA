-- Perfil criado junto com a conta
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := 'criador' || substr(replace(new.id::text, '-', ''), 1, 6); end if;
  candidate := left(base, 24);
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := left(base, 20) || n::text;
  end loop;
  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), candidate), 60));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Contadores das publicações
create function public.sync_like_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.publications set like_count = like_count + 1 where id = new.publication_id;
  else
    update public.publications set like_count = greatest(like_count - 1, 0) where id = old.publication_id;
  end if;
  return null;
end $$;
create trigger likes_count after insert or delete on public.likes
  for each row execute function public.sync_like_count();

create function public.sync_comment_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.publications set comment_count = comment_count + 1 where id = new.publication_id;
  else
    update public.publications set comment_count = greatest(comment_count - 1, 0) where id = old.publication_id;
  end if;
  return null;
end $$;
create trigger comments_count after insert or delete on public.comments
  for each row execute function public.sync_comment_count();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- Reserva o próximo horário livre de uma API externa. Vale para todas as
-- instâncias do servidor, então o limite de 1 req/s do MusicBrainz é global.
create function public.claim_api_slot(p_provider text, p_interval_ms int) returns int
language plpgsql security definer set search_path = '' as $$
declare v_slot timestamptz;
begin
  insert into public.api_slots as s (provider, next_at)
  values (p_provider, clock_timestamp() + make_interval(secs => p_interval_ms / 1000.0))
  on conflict (provider) do update
    set next_at = greatest(s.next_at, clock_timestamp()) + make_interval(secs => p_interval_ms / 1000.0)
  returning next_at - make_interval(secs => p_interval_ms / 1000.0) into v_slot;
  return greatest(0, ceil(extract(epoch from (v_slot - clock_timestamp())) * 1000))::int;
end $$;

-- Consome uma unidade de cota. Devolve false quando o limite da janela acabou.
create function public.consume_quota(p_subject text, p_action text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_window timestamptz; v_used int;
begin
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.usage_counters as u (subject, action, window_start, used)
  values (p_subject, p_action, v_window, 1)
  on conflict (subject, action, window_start) do update
    set used = u.used + 1 where u.used < p_limit
  returning used into v_used;
  return v_used is not null and v_used <= p_limit;
end $$;

create function public.refund_quota(p_subject text, p_action text, p_window_seconds int) returns void
language sql security definer set search_path = '' as $$
  update public.usage_counters set used = greatest(used - 1, 0)
  where subject = p_subject and action = p_action
    and window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
$$;

-- Limpeza periódica (agende com pg_cron, se quiser)
create function public.purge_expired() returns void
language sql security definer set search_path = '' as $$
  delete from public.api_cache where expires_at < now();
  delete from public.usage_counters where window_start < now() - interval '7 days';
$$;

-- Busca por características musicais entre artistas que já têm DNA
create function public.search_artists_by_traits(p_query text, p_limit int default 12)
returns table (mbid uuid, name text, disambiguation text, type text, country text, area text,
               begin_date text, end_date text, image_url text, rank real)
language sql stable security invoker set search_path = '' as $$
  select a.mbid, a.name, a.disambiguation, a.type, a.country, a.area, a.begin_date, a.end_date, a.image_url,
         ts_rank(to_tsvector('portuguese', d.search_text), q.query) as rank
  from public.artist_dna d
  join public.artists a on a.mbid = d.artist_mbid
  cross join (select websearch_to_tsquery('portuguese', p_query) as query) q
  where to_tsvector('portuguese', d.search_text) @@ q.query
  order by rank desc
  limit least(p_limit, 50);
$$;

-- Registra uma combinação e soma um uso
create function public.register_combination(p_key text, p_label text, p_mbids uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.combinations as c (key, label, uses) values (p_key, p_label, 1)
  on conflict (key) do update set uses = c.uses + 1
  returning id into v_id;
  insert into public.combination_artists (combination_id, artist_mbid)
  select v_id, a.mbid from public.artists a where a.mbid = any(p_mbids)
  on conflict do nothing;
  return v_id;
end $$;

-- Cria uma versão com numeração sequencial sem corrida. Roda com as permissões
-- de quem chama, portanto o RLS continua valendo.
create function public.create_version(p_project uuid, p_label text) returns int
language plpgsql security invoker set search_path = '' as $$
declare v_number int;
begin
  perform 1 from public.projects where id = p_project for update;
  if not found then raise exception 'projeto não encontrado' using errcode = 'P0002'; end if;
  select coalesce(max(number), 0) + 1 into v_number from public.versions where project_id = p_project;
  insert into public.versions (project_id, number, label, title, blocks, proposal)
  select p.id, v_number, left(p_label, 120), p.title, l.blocks, p.proposal
  from public.projects p join public.lyrics l on l.project_id = p.id where p.id = p_project;
  return v_number;
end $$;

-- Cria projeto + letra + versão 1 numa só transação
create function public.create_project(
  p_title text, p_artists jsonb, p_options jsonb, p_proposal jsonb, p_blocks jsonb,
  p_combination uuid, p_label text
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.projects (user_id, title, artists, options, proposal, combination_id)
  values ((select auth.uid()), p_title, p_artists, p_options, p_proposal, p_combination) returning id into v_id;
  insert into public.lyrics (project_id, blocks) values (v_id, p_blocks);
  perform public.create_version(v_id, p_label);
  return v_id;
end $$;

-- Abre uma publicação pelo id. É o único caminho para as que só existem por link,
-- que assim nunca aparecem em listagens.
create function public.get_publication(p_id uuid) returns setof public.publications
language sql stable security definer set search_path = '' as $$
  select * from public.publications where id = p_id;
$$;

-- Listagem da comunidade já com os dados do autor
create view public.publication_cards with (security_invoker = true) as
  select p.id, p.project_id, p.combination_id, p.author_id, p.visibility, p.title, p.identity, p.artists, p.bpm,
         p.cover, p.like_count, p.comment_count, p.created_at,
         pr.username as author_username, pr.display_name as author_name
  from public.publications p join public.profiles pr on pr.id = p.author_id;

create view public.comment_cards with (security_invoker = true) as
  select c.id, c.publication_id, c.author_id, c.body, c.created_at,
         pr.username as author_username, pr.display_name as author_name
  from public.comments c join public.profiles pr on pr.id = c.author_id;

-- Ranking: usos no Artist Mix + curtidas recebidas pelas publicações
create view public.combination_ranking with (security_invoker = true) as
  select c.id, c.label, c.uses,
         count(p.id)::int as publications,
         coalesce(sum(p.like_count), 0)::int as likes,
         (c.uses + 2 * count(p.id) + 3 * coalesce(sum(p.like_count), 0))::int as score,
         (select jsonb_agg(jsonb_build_object('mbid', a.mbid, 'name', a.name, 'image_url', a.image_url) order by a.name)
            from public.combination_artists ca join public.artists a on a.mbid = ca.artist_mbid
            where ca.combination_id = c.id) as artists
  from public.combinations c
  left join public.publications p on p.combination_id = c.id and p.visibility = 'publica'
  group by c.id;
