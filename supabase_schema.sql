-- Enable UUID extension if not already enabled
create extension if not exists "uuid-ossp";

-- 1. USERS
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz default now()
);

alter table public.users enable row level security;

-- Trigger logic needs to be careful not to double create
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing; -- Handle conflict
  return new;
end;
$$ language plpgsql security definer;

-- Triggers are harder to do IF NOT EXISTS in pure SQL without a block
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created') then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute procedure public.handle_new_user();
  end if;
end $$;


-- 2. MODELS
create table if not exists public.models (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.users(id) on delete cascade not null,
  name text not null,
  storage_key text not null,
  file_type text not null,
  width int,
  height int,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_models_owner on public.models(owner_id);
alter table public.models enable row level security;


-- 3. SNAPSHOTS
create table if not exists public.snapshots (
  id uuid primary key default uuid_generate_v4(),
  model_id uuid references public.models(id) on delete cascade not null,
  camera_params jsonb,
  file_key text,
  width int,
  height int,
  created_at timestamptz default now()
);

create index if not exists idx_snapshots_model on public.snapshots(model_id);
alter table public.snapshots enable row level security;


-- 4. ANNOTATIONS
create table if not exists public.annotations (
  id uuid primary key default uuid_generate_v4(),
  model_id uuid references public.models(id) on delete cascade not null,
  author_id uuid references public.users(id) on delete set null,
  snapshot_id uuid references public.snapshots(id) on delete set null,
  type text check (type in ('point', 'area', 'comment')) default 'point',
  position jsonb not null,
  text text,
  status text default 'open',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_annotations_model on public.annotations(model_id);
create index if not exists idx_annotations_author on public.annotations(author_id);
alter table public.annotations enable row level security;


-- 5. SNAPSHOT_ANNOTATIONS
create table if not exists public.snapshot_annotations (
  id uuid primary key default uuid_generate_v4(),
  snapshot_id uuid references public.snapshots(id) on delete cascade not null,
  annotation_id uuid references public.annotations(id) on delete set null,
  u float not null,
  v float not null,
  created_at timestamptz default now()
);

create index if not exists idx_snapshot_annotations_snapshot on public.snapshot_annotations(snapshot_id);
alter table public.snapshot_annotations enable row level security;


-- 6. COMMENTS
create table if not exists public.comments (
  id uuid primary key default uuid_generate_v4(),
  annotation_id uuid references public.annotations(id) on delete cascade not null,
  author_id uuid references public.users(id) on delete set null,
  text text not null,
  created_at timestamptz default now()
);

create index if not exists idx_comments_annotation on public.comments(annotation_id);
alter table public.comments enable row level security;


-- 7. SHARE_TOKENS
create table if not exists public.share_tokens (
  id uuid primary key default uuid_generate_v4(),
  model_id uuid references public.models(id) on delete cascade not null,
  token_hash text not null unique,
  role text default 'viewer',
  expires_at timestamptz,
  created_at timestamptz default now()
);

create index if not exists idx_share_tokens_model on public.share_tokens(model_id);
create index if not exists idx_share_tokens_hash on public.share_tokens(token_hash);
alter table public.share_tokens enable row level security;


-- 8. PDF OVERLAYS
create table if not exists public.pdf_overlays (
  id uuid primary key default uuid_generate_v4(),
  pdf_key text not null,
  overlay_json jsonb not null,
  created_at timestamptz default now()
);

create index if not exists idx_pdf_overlays_key on public.pdf_overlays(pdf_key);
alter table public.pdf_overlays enable row level security;

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- USERS POLICIES
-- Users can read their own profile
create policy "Users can read own profile" on public.users
  for select using (auth.uid() = id);

-- Users can update their own profile
create policy "Users can update own profile" on public.users
  for update using (auth.uid() = id);

-- MODELS POLICIES
-- Users can read their own models
create policy "Users can read own models" on public.models
  for select using (auth.uid() = owner_id);

-- Users can create models
create policy "Users can create models" on public.models
  for insert with check (auth.uid() = owner_id);

-- Users can update their own models
create policy "Users can update own models" on public.models
  for update using (auth.uid() = owner_id);

-- Users can delete their own models
create policy "Users can delete own models" on public.models
  for delete using (auth.uid() = owner_id);

-- SNAPSHOTS POLICIES
-- Users can read snapshots of their own models
create policy "Users can read own model snapshots" on public.snapshots
  for select using (
    exists (
      select 1 from public.models
      where models.id = snapshots.model_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can create snapshots for their own models
create policy "Users can create snapshots for own models" on public.snapshots
  for insert with check (
    exists (
      select 1 from public.models
      where models.id = snapshots.model_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can delete snapshots of their own models
create policy "Users can delete own model snapshots" on public.snapshots
  for delete using (
    exists (
      select 1 from public.models
      where models.id = snapshots.model_id
      and models.owner_id = auth.uid()
    )
  );

-- ANNOTATIONS POLICIES
-- Users can read annotations on their own models
create policy "Users can read annotations on own models" on public.annotations
  for select using (
    exists (
      select 1 from public.models
      where models.id = annotations.model_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can create annotations on any model (for collaboration)
create policy "Authenticated users can create annotations" on public.annotations
  for insert with check (auth.uid() is not null);

-- Users can update their own annotations
create policy "Users can update own annotations" on public.annotations
  for update using (auth.uid() = author_id);

-- Users can delete their own annotations or annotations on their models
create policy "Users can delete own annotations or on own models" on public.annotations
  for delete using (
    auth.uid() = author_id
    or exists (
      select 1 from public.models
      where models.id = annotations.model_id
      and models.owner_id = auth.uid()
    )
  );

-- SNAPSHOT_ANNOTATIONS POLICIES
-- Users can read snapshot annotations for their own models
create policy "Users can read snapshot annotations for own models" on public.snapshot_annotations
  for select using (
    exists (
      select 1 from public.snapshots
      join public.models on models.id = snapshots.model_id
      where snapshots.id = snapshot_annotations.snapshot_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can create snapshot annotations for their own models
create policy "Users can create snapshot annotations for own models" on public.snapshot_annotations
  for insert with check (
    exists (
      select 1 from public.snapshots
      join public.models on models.id = snapshots.model_id
      where snapshots.id = snapshot_annotations.snapshot_id
      and models.owner_id = auth.uid()
    )
  );

-- COMMENTS POLICIES
-- Users can read comments on annotations they have access to
create policy "Users can read comments on accessible annotations" on public.comments
  for select using (
    exists (
      select 1 from public.annotations
      join public.models on models.id = annotations.model_id
      where annotations.id = comments.annotation_id
      and (
        models.owner_id = auth.uid()
        or annotations.author_id = auth.uid()
      )
    )
  );

-- Authenticated users can create comments
create policy "Authenticated users can create comments" on public.comments
  for insert with check (auth.uid() = author_id);

-- Users can update their own comments
create policy "Users can update own comments" on public.comments
  for update using (auth.uid() = author_id);

-- Users can delete their own comments
create policy "Users can delete own comments" on public.comments
  for delete using (auth.uid() = author_id);

-- SHARE_TOKENS POLICIES
-- Users can read share tokens for their own models
create policy "Users can read share tokens for own models" on public.share_tokens
  for select using (
    exists (
      select 1 from public.models
      where models.id = share_tokens.model_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can create share tokens for their own models
create policy "Users can create share tokens for own models" on public.share_tokens
  for insert with check (
    exists (
      select 1 from public.models
      where models.id = share_tokens.model_id
      and models.owner_id = auth.uid()
    )
  );

-- Users can delete share tokens for their own models
create policy "Users can delete share tokens for own models" on public.share_tokens
  for delete using (
    exists (
      select 1 from public.models
      where models.id = share_tokens.model_id
      and models.owner_id = auth.uid()
    )
  );

-- PDF_OVERLAYS POLICIES
-- Authenticated users can read PDF overlays (can be made more restrictive based on pdf_key ownership)
create policy "Authenticated users can read PDF overlays" on public.pdf_overlays
  for select using (auth.uid() is not null);

-- Authenticated users can create PDF overlays
create policy "Authenticated users can create PDF overlays" on public.pdf_overlays
  for insert with check (auth.uid() is not null);

-- Users can update their own PDF overlays (if we add owner_id later)
-- For now, allow updates for authenticated users
create policy "Authenticated users can update PDF overlays" on public.pdf_overlays
  for update using (auth.uid() is not null);
