-- Permissões explícitas: nada é exposto por padrão.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Catálogo e ranking: leitura pública
do $$
declare t text;
begin
  foreach t in array array['genres','subgenres','artists','artist_genres','artist_subgenres','albums','tracks',
                           'artist_relations','artist_dna','combinations','combination_artists'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy leitura_publica on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
grant select on public.publication_cards, public.comment_cards, public.combination_ranking to anon, authenticated;
grant execute on function public.search_artists_by_traits(text, int) to anon, authenticated;
grant execute on function public.get_publication(uuid) to anon, authenticated;
grant execute on function public.create_version(uuid, text) to authenticated;
grant execute on function public.create_project(text, jsonb, jsonb, jsonb, jsonb, uuid, text) to authenticated;

-- Perfis
grant select on public.profiles to anon, authenticated;
grant update (username, display_name, bio) on public.profiles to authenticated;
create policy ler on public.profiles for select to anon, authenticated using (true);
create policy editar_proprio on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Favoritos e salvos: privados
grant select, insert, delete on public.favorite_artists, public.saved_publications to authenticated;
create policy proprio on public.favorite_artists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ler_proprio on public.saved_publications for select to authenticated using (user_id = (select auth.uid()));
create policy remover_proprio on public.saved_publications for delete to authenticated using (user_id = (select auth.uid()));
create policy salvar on public.saved_publications for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.publications p where p.id = publication_id));

-- Seguidores
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
create policy ler on public.follows for select to anon, authenticated using (true);
create policy seguir on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy deixar on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

-- Projetos, letras, versões: só o dono
grant select, insert, delete on public.projects to authenticated;
grant update (title, options, proposal) on public.projects to authenticated;
create policy proprio on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.lyrics to authenticated;
create policy do_dono on public.lyrics for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));

grant select, insert, delete on public.versions to authenticated;
create policy do_dono on public.versions for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));

grant select on public.audio_jobs to authenticated;
create policy ler_proprio on public.audio_jobs for select to authenticated using (user_id = (select auth.uid()));

-- Publicações: criadas pelo servidor depois da moderação; o autor pode apagar
grant select on public.publications to anon, authenticated;
grant delete on public.publications to authenticated;
create policy ler on public.publications for select to anon, authenticated
  using (visibility = 'publica' or author_id = (select auth.uid()));
create policy apagar_propria on public.publications for delete to authenticated using (author_id = (select auth.uid()));

grant select on public.likes to anon, authenticated;
grant insert, delete on public.likes to authenticated;
create policy ler on public.likes for select to anon, authenticated using (true);
create policy curtir on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.publications p where p.id = publication_id));
create policy descurtir on public.likes for delete to authenticated using (user_id = (select auth.uid()));

-- Comentários: escritos pelo servidor depois da moderação
grant select on public.comments to anon, authenticated;
grant delete on public.comments to authenticated;
create policy ler on public.comments for select to anon, authenticated
  using (exists (select 1 from public.publications p where p.id = publication_id));
create policy apagar on public.comments for delete to authenticated
  using (author_id = (select auth.uid())
         or exists (select 1 from public.publications p where p.id = publication_id and p.author_id = (select auth.uid())));

-- Áudio gerado: bucket privado, acesso apenas por URL assinada pelo servidor
insert into storage.buckets (id, name, public) values ('audio', 'audio', false) on conflict (id) do nothing;
