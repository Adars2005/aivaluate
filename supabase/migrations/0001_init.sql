-- aivaluate initial schema. Run in the Supabase SQL editor or with `supabase db push`.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  school text,
  consent_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled marksheet',
  student_name text,
  subject text,
  tags text[] not null default '{}',
  source_type text not null check (source_type in ('marksheet', 'scan', 'both')) default 'marksheet',
  status text not null check (status in ('pending', 'processing', 'ready', 'failed')) default 'pending',
  document_path text,
  question_document_path text,
  page_count integer not null default 0,
  sheet_map jsonb,
  result jsonb,
  llm_model text,
  llm_attempts integer not null default 0,
  consent_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create index if not exists evaluations_user_created_idx
  on public.evaluations (user_id, created_at desc);

create table if not exists public.evaluation_pages (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  page_index integer not null,
  kind text not null check (kind in ('marksheet', 'question')),
  storage_path text not null,
  llm_storage_path text,
  width integer,
  height integer,
  unique (evaluation_id, kind, page_index)
);

create table if not exists public.llm_usage (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  model text not null,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  cost_usd numeric not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists llm_usage_user_created_idx
  on public.llm_usage (user_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists evaluations_touch_updated_at on public.evaluations;
create trigger evaluations_touch_updated_at
  before update on public.evaluations
  for each row execute function public.touch_updated_at();

-- Row Level Security: every row belongs to exactly one auth user.
alter table public.profiles enable row level security;
alter table public.evaluations enable row level security;
alter table public.evaluation_pages enable row level security;
alter table public.llm_usage enable row level security;

drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "evaluations owner" on public.evaluations;
create policy "evaluations owner" on public.evaluations
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "pages owner" on public.evaluation_pages;
create policy "pages owner" on public.evaluation_pages
  for all to authenticated
  using (exists (select 1 from public.evaluations e where e.id = evaluation_id and e.user_id = auth.uid()))
  with check (exists (select 1 from public.evaluations e where e.id = evaluation_id and e.user_id = auth.uid()));

drop policy if exists "usage owner" on public.llm_usage;
create policy "usage owner" on public.llm_usage
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private Storage bucket. Every object path starts with users/<uid>/.
insert into storage.buckets (id, name, public)
values ('marksheets', 'marksheets', false)
on conflict (id) do nothing;

drop policy if exists "marksheets select own" on storage.objects;
create policy "marksheets select own" on storage.objects for select to authenticated
  using (bucket_id = 'marksheets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "marksheets insert own" on storage.objects;
create policy "marksheets insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'marksheets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "marksheets update own" on storage.objects;
create policy "marksheets update own" on storage.objects for update to authenticated
  using (bucket_id = 'marksheets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'marksheets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "marksheets delete own" on storage.objects;
create policy "marksheets delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'marksheets' and (storage.foldername(name))[1] = auth.uid()::text);

-- Auto-create a profile row on signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
