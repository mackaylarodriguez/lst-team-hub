-- Connect Program data. Separate from international projects:
-- no foreign keys to trips, recruiting, sites, or workers on a team.

create schema if not exists private;

create or replace function private.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(trim(p.role))
  from public.profiles as p
  where p.id = auth.uid()
     or lower(trim(p.email)) = lower(trim(coalesce(auth.jwt()->>'email', '')))
  order by case when p.id = auth.uid() then 0 else 1 end
  limit 1;
$$;

revoke all on function private.current_profile_role() from public;
grant execute on function private.current_profile_role() to authenticated;

create table if not exists public.connect_applicants (
  id uuid primary key default gen_random_uuid(),
  applicant_type text not null check (applicant_type in ('worker', 'reader')),
  full_name text not null,
  email text not null,
  country text not null default '',
  city text not null default '',
  time_zone text not null,
  preferred_language text not null default '',
  meeting_frequency text not null default '',
  duration_minutes integer,
  scheduling_notes text not null default '',
  staff_notes text not null default '',
  status text not null default 'awaiting_match' check (status in ('new', 'awaiting_match', 'matched', 'inactive')),
  source text not null default 'manual' check (source in ('manual', 'email', 'neon', 'sample')),
  neon_survey_id text not null default '',
  neon_response_id text not null default '',
  first_name text not null default '',
  last_name text not null default '',
  gender text not null default '',
  alternate_contact text not null default '',
  nationality text not null default '',
  lst_experience text not null default '',
  english_sample text not null default '',
  available_days smallint[] not null default '{}',
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists connect_applicants_neon_response_uidx
  on public.connect_applicants (neon_survey_id, neon_response_id)
  where neon_response_id <> '';

create index if not exists connect_applicants_type_status_idx
  on public.connect_applicants (applicant_type, status);

create table if not exists public.connect_availability (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.connect_applicants (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_local time not null,
  end_local time not null
);

create index if not exists connect_availability_applicant_idx
  on public.connect_availability (applicant_id);

create table if not exists public.connect_suggestions (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.connect_applicants (id) on delete cascade,
  reader_id uuid not null references public.connect_applicants (id) on delete cascade,
  status text not null default 'suggested' check (status in ('suggested', 'saved', 'rejected', 'confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (worker_id, reader_id)
);

create table if not exists public.connect_matches (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.connect_applicants (id) on delete restrict,
  reader_id uuid not null references public.connect_applicants (id) on delete restrict,
  status text not null default 'active' check (status in ('pending_confirmation', 'active', 'on_hold', 'completed', 'discontinued')),
  worker_local_label text not null,
  reader_local_label text not null,
  meeting_frequency text not null default '',
  duration_minutes integer,
  approved_by text not null default '',
  approved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create unique index if not exists connect_matches_open_worker_uidx
  on public.connect_matches (worker_id)
  where status in ('pending_confirmation', 'active', 'on_hold');

create unique index if not exists connect_matches_open_reader_uidx
  on public.connect_matches (reader_id)
  where status in ('pending_confirmation', 'active', 'on_hold');

create table if not exists public.connect_match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.connect_matches (id) on delete cascade,
  action text not null,
  note text not null default '',
  actor_name text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists connect_match_events_match_idx
  on public.connect_match_events (match_id, created_at desc);

alter table public.connect_applicants enable row level security;
alter table public.connect_availability enable row level security;
alter table public.connect_suggestions enable row level security;
alter table public.connect_matches enable row level security;
alter table public.connect_match_events enable row level security;

do $$
declare
  target text;
begin
  foreach target in array array[
    'connect_applicants',
    'connect_availability',
    'connect_suggestions',
    'connect_matches',
    'connect_match_events'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', target || '_staff_all', target);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select private.current_profile_role()) = ''admin'') with check ((select private.current_profile_role()) = ''admin'')',
      target || '_staff_all',
      target
    );
  end loop;
end $$;

comment on table public.connect_applicants is
  'Connect Program workers and readers. Not used by international project trips.';
