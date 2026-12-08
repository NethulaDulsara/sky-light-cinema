-- =============================================================================
-- Sky Light Cinema — Supabase (PostgreSQL) Schema
-- Run this entire file once in the Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. USERS
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  username text not null unique,
  email text not null unique,
  password text,
  role text not null default 'guest'
    check (role in ('guest', 'cashier', 'admin', 'superadmin')),
  facebook text,
  google text,
  phone text,
  imageurl text,
  tokens jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists users_phone_unique_idx
  on public.users (phone) where phone is not null and phone <> '';
create index if not exists users_facebook_idx on public.users (facebook) where facebook is not null;
create index if not exists users_google_idx on public.users (google) where google is not null;

-- -----------------------------------------------------------------------------
-- 2. MOVIES
-- -----------------------------------------------------------------------------
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image text,
  language text not null,
  genre text not null,
  director text not null,
  "cast" text not null,
  description text not null,
  duration numeric not null,
  trailer_url text,
  certification text,
  imdb_rating numeric check (imdb_rating is null or (imdb_rating >= 0 and imdb_rating <= 10)),
  country text,
  backdrop_image text,
  gallery jsonb not null default '[]'::jsonb,
  release_date timestamptz not null,
  end_date timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists movies_title_idx on public.movies (title);
create index if not exists movies_release_end_idx on public.movies (release_date, end_date);

-- -----------------------------------------------------------------------------
-- 3. CINEMAS
-- -----------------------------------------------------------------------------
create table if not exists public.cinemas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ticket_price numeric not null,
  city text not null,
  seats jsonb not null default '[]'::jsonb,
  frozen_seats jsonb not null default '[]'::jsonb,
  seats_available integer not null default 0,
  image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cinemas_city_idx on public.cinemas (city);

-- -----------------------------------------------------------------------------
-- 4. SHOWTIMES
-- -----------------------------------------------------------------------------
create table if not exists public.showtimes (
  id uuid primary key default gen_random_uuid(),
  start_at text not null,
  start_date timestamptz not null,
  end_date timestamptz not null,
  format text not null default '2D',
  frozen_seats jsonb not null default '[]'::jsonb,
  movie_id uuid not null references public.movies(id) on delete cascade,
  cinema_id uuid not null references public.cinemas(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists showtimes_movie_idx on public.showtimes (movie_id);
create index if not exists showtimes_cinema_idx on public.showtimes (cinema_id);

-- -----------------------------------------------------------------------------
-- 5. RESERVATIONS
-- -----------------------------------------------------------------------------
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null,
  start_at text not null,
  seats jsonb not null default '[]'::jsonb,
  ticket_price numeric not null,
  total numeric not null,
  subtotal numeric,
  convenience_fee numeric,
  vat numeric,
  format text not null default '2D',
  movie_id uuid not null references public.movies(id) on delete restrict,
  cinema_id uuid not null references public.cinemas(id) on delete restrict,
  showtime_id uuid references public.showtimes(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  username text not null,
  email text,
  phone text not null,
  checkin boolean not null default false,
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded', 'cancelled', 'expired')),
  payment_id text,
  hold_expires_at timestamptz,
  channel text not null default 'online'
    check (channel in ('online', 'counter')),
  payment_method text not null default 'online'
    check (payment_method in ('online', 'cash', 'card')),
  cashier_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reservations_showtime_status_idx
  on public.reservations (showtime_id, payment_status);
create index if not exists reservations_user_created_idx
  on public.reservations (user_id, created_at desc);
create index if not exists reservations_username_idx
  on public.reservations (username);
create index if not exists reservations_channel_status_idx
  on public.reservations (channel, payment_status, created_at desc);
create index if not exists reservations_payment_status_idx
  on public.reservations (payment_status, created_at desc);

-- -----------------------------------------------------------------------------
-- 6. SEAT LOCKS (Hard double-booking guard via UNIQUE (showtime_id, seat))
-- -----------------------------------------------------------------------------
create table if not exists public.seat_locks (
  id uuid primary key default gen_random_uuid(),
  showtime_id uuid not null references public.showtimes(id) on delete cascade,
  seat text not null,
  session_id text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (showtime_id, seat)
);

create index if not exists seat_locks_showtime_expires_idx
  on public.seat_locks (showtime_id, expires_at);
create index if not exists seat_locks_session_idx
  on public.seat_locks (session_id);
create index if not exists seat_locks_expires_idx
  on public.seat_locks (expires_at);

-- -----------------------------------------------------------------------------
-- 7. NOTIFY REQUESTS (Upcoming movie watchlist)
-- -----------------------------------------------------------------------------
create table if not exists public.notify_requests (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  email text not null,
  user_id uuid references public.users(id) on delete set null,
  notified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (movie_id, email)
);

create index if not exists notify_requests_user_idx on public.notify_requests (user_id);
create index if not exists notify_requests_email_idx on public.notify_requests (email);

-- -----------------------------------------------------------------------------
-- 8. SETTINGS (Singleton row)
-- -----------------------------------------------------------------------------
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  formats jsonb not null default '[
    {"name":"2D","priceMultiplier":1,"enabled":true},
    {"name":"3D","priceMultiplier":1.25,"enabled":true},
    {"name":"IMAX","priceMultiplier":1.6,"enabled":true},
    {"name":"4DX","priceMultiplier":1.8,"enabled":true}
  ]'::jsonb,
  convenience_fee_rate numeric not null default 0.02,
  vat_rate numeric not null default 0.18,
  weekend_surcharge numeric not null default 0.15,
  peak_surcharge numeric not null default 0.1,
  peak_start_hour integer not null default 18,
  peak_end_hour integer not null default 23,
  refund_window_hours integer not null default 3,
  hero_movie_ids jsonb not null default '[]'::jsonb,
  offers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. AUTO-UPDATE updated_at TRIGGER
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['users','movies','cinemas','showtimes','reservations','notify_requests','settings']
  loop
    execute format('drop trigger if exists set_updated_at_%I on public.%I', t, t);
    execute format(
      'create trigger set_updated_at_%I before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY & PERMISSIONS (Express backend uses service_role key)
-- -----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.movies enable row level security;
alter table public.cinemas enable row level security;
alter table public.showtimes enable row level security;
alter table public.reservations enable row level security;
alter table public.seat_locks enable row level security;
alter table public.notify_requests enable row level security;
alter table public.settings enable row level security;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- -----------------------------------------------------------------------------
-- 11. SUPABASE STORAGE BUCKET FOR UPLOADS (movies / cinemas / users)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', true)
on conflict (id) do nothing;

-- Allow public read access to uploaded images; writes happen via service_role.
drop policy if exists "Public read uploads" on storage.objects;
create policy "Public read uploads"
  on storage.objects for select
  using (bucket_id = 'uploads');
