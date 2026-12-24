-- SONORA: estrutura de dados

-- ───────────── Catálogo (dados públicos, escritos apenas pelo servidor) ─────────────
create table public.genres (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null
);

create table public.subgenres (
  id bigint generated always as identity primary key,
  genre_id bigint references public.genres(id) on delete set null,
  slug text not null unique,
  name text not null
);

create table public.artists (
  mbid uuid primary key,
  name text not null,
  sort_name text,
  disambiguation text,
  type text,
  country text,
  area text,
  begin_date text,
  end_date text,
  ended boolean not null default false,
  active_from int,
  active_to int,
  bio text,
  bio_url text,
  bio_lang text,
  image_url text,
  image_credit text,
  image_license text,
  image_source_url text,
  instruments text[] not null default '{}',
  influences jsonb not null default '[]',
  links jsonb not null default '[]',
  tags jsonb not null default '[]',
  release_total int not null default 0,
  wikidata_id text,
  hydrated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.artist_genres (
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  genre_id bigint not null references public.genres(id) on delete cascade,
  votes int not null default 0,
  primary key (artist_mbid, genre_id)
);

create table public.artist_subgenres (
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  subgenre_id bigint not null references public.subgenres(id) on delete cascade,
  votes int not null default 0,
  primary key (artist_mbid, subgenre_id)
);

create table public.albums (
  mbid uuid not null,
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  title text not null,
  primary_type text,
  secondary_types text[] not null default '{}',
  release_date text,
  primary key (artist_mbid, mbid)      -- discos em parceria pertencem a mais de um artista
);
create index albums_artist_idx on public.albums (artist_mbid, release_date);

create table public.tracks (
  mbid uuid not null,
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  title text not null,
  release_name text,
  length_ms int,
  listen_count bigint not null default 0,
  position int not null,
  primary key (artist_mbid, mbid)
);

create table public.artist_relations (
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  related_mbid uuid not null,
  related_name text not null,
  relation text not null,
  primary key (artist_mbid, related_mbid, relation)
);

create table public.artist_dna (
  artist_mbid uuid primary key references public.artists(mbid) on delete cascade,
  source text not null check (source in ('generos', 'ia')),
  dna jsonb not null,
  search_text text not null default '',
  updated_at timestamptz not null default now()
);
create index artist_dna_search_idx on public.artist_dna using gin (to_tsvector('portuguese', search_text));

-- ───────────── Pessoas ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 400),
  created_at timestamptz not null default now()
);

create table public.favorite_artists (
  user_id uuid not null references public.profiles(id) on delete cascade,
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_mbid)
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_idx on public.follows (followed_id);

-- ───────────── Combinações e projetos ─────────────
create table public.combinations (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,          -- MBIDs ordenados, unidos por "+"
  label text not null,
  uses int not null default 0,
  created_at timestamptz not null default now()
);

create table public.combination_artists (
  combination_id uuid not null references public.combinations(id) on delete cascade,
  artist_mbid uuid not null references public.artists(mbid) on delete cascade,
  primary key (combination_id, artist_mbid)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  combination_id uuid references public.combinations(id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  artists jsonb not null,            -- [{mbid,name,weight,vector}]
  options jsonb not null,            -- tema, clima, ritmo, idioma…
  proposal jsonb not null,           -- identidade, BPM, instrumentação, atmosfera…
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id, updated_at desc);

create table public.lyrics (
  project_id uuid primary key references public.projects(id) on delete cascade,
  blocks jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  number int not null,
  label text not null,
  title text not null,
  blocks jsonb not null,
  proposal jsonb not null,
  created_at timestamptz not null default now(),
  unique (project_id, number)
);

create table public.audio_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  status text not null default 'processando' check (status in ('processando', 'pronto', 'erro')),
  storage_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audio_jobs_project_idx on public.audio_jobs (project_id, created_at desc);

-- ───────────── Comunidade ─────────────
create table public.publications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete set null,
  combination_id uuid references public.combinations(id) on delete set null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  visibility text not null default 'publica' check (visibility in ('publica', 'link')),
  title text not null check (char_length(title) between 1 and 160),
  identity text not null,
  artists jsonb not null,
  blocks jsonb not null,
  bpm int,
  cover jsonb not null,
  like_count int not null default 0,
  comment_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id)
);
create index publications_recent_idx on public.publications (visibility, created_at desc);
create index publications_author_idx on public.publications (author_id, created_at desc);

create table public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, publication_id)
);

create table public.saved_publications (
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, publication_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_publication_idx on public.comments (publication_id, created_at);

-- ───────────── Infraestrutura (somente servidor) ─────────────
create table public.api_cache (
  key text primary key,
  value jsonb not null,
  expires_at timestamptz not null
);

create table public.api_slots (
  provider text primary key,
  next_at timestamptz not null default now()
);

create table public.usage_counters (
  subject text not null,
  action text not null,
  window_start timestamptz not null,
  used int not null default 0,
  primary key (subject, action, window_start)
);
