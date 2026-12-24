-- KARACHI CLEAN HUB - Initial Supabase Schema
-- Run this migration in your Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- ============================================================
-- 1. KARACHI AREAS REFERENCE
-- ============================================================
create table if not exists public.karachi_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  district text not null,
  town text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. CITIZEN COMPLAINTS
-- ============================================================
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique,
  citizen_name text not null default 'Anonymous Citizen',
  citizen_contact text,
  area text not null,
  district text not null default 'Karachi',
  landmark text not null,
  description text not null,
  image_url text,
  user_selected_category text check (
    user_selected_category in ('Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Household', 'Mixed Waste')
  ),
  -- Official human-controlled fields (AI NEVER modifies these directly)
  official_category text check (
    official_category in ('Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Household', 'Mixed Waste')
  ),
  official_urgency text check (official_urgency in ('Low', 'Medium', 'High')),
  official_department text,
  status text not null default 'pending_review' check (
    status in ('pending_review', 'under_review', 'scheduled', 'in_progress', 'resolved', 'rejected')
  ),
  reviewed_by text,
  reviewed_at timestamptz,
  admin_notes text,
  -- AI analysis status tracking
  ai_status text not null default 'pending' check (
    ai_status in ('pending', 'completed', 'unavailable', 'error')
  ),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_complaints_area on public.complaints(area);
create index if not exists idx_complaints_status on public.complaints(status);
create index if not exists idx_complaints_created_at on public.complaints(created_at desc);
create index if not exists idx_complaints_tracking_id on public.complaints(tracking_id);

-- ============================================================
-- 3. AI COMPLAINT ANALYSES (Advisory only - reviewed by admin)
-- ============================================================
create table if not exists public.ai_complaint_analyses (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  suggested_category text not null check (
    suggested_category in ('Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Household', 'Mixed Waste')
  ),
  urgency_level text not null check (urgency_level in ('Low', 'Medium', 'High')),
  responsible_department text not null,
  summary text not null,
  recommended_action text not null,
  reasoning text,
  confidence_score numeric(4,3) check (confidence_score >= 0 and confidence_score <= 1),
  confidence_supported boolean not null default false,
  model_name text not null,
  human_review_status text not null default 'awaiting_review' check (
    human_review_status in ('awaiting_review', 'accepted', 'modified', 'dismissed')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_complaint_analyses_complaint on public.ai_complaint_analyses(complaint_id);

-- ============================================================
-- 4. AI WASTE IMAGE DETECTIONS
-- ============================================================
create table if not exists public.ai_waste_detections (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid references public.complaints(id) on delete set null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes integer not null,
  primary_waste_type text not null check (
    primary_waste_type in ('Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Household', 'Mixed Waste')
  ),
  detected_types jsonb not null default '[]'::jsonb,
  disposal_method text not null,
  recycling_method text not null,
  environmental_note text,
  hazard_warning text,
  confidence_score numeric(4,3) check (confidence_score >= 0 and confidence_score <= 1),
  confidence_supported boolean not null default false,
  confidence_note text,
  model_name text not null,
  raw_summary text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_waste_detections_created_at on public.ai_waste_detections(created_at desc);

-- ============================================================
-- 5. CLEANBOT CHAT MESSAGES
-- ============================================================
create table if not exists public.ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  language text not null default 'en' check (language in ('en', 'ur', 'roman-ur', 'auto')),
  related_tracking_id text,
  model_name text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_chat_messages_session on public.ai_chat_messages(session_id, created_at asc);

-- ============================================================
-- 6. AI RECYCLING ADVISOR QUERIES
-- ============================================================
create table if not exists public.recycling_queries (
  id uuid primary key default gen_random_uuid(),
  user_query text not null,
  language text not null default 'en',
  has_image boolean not null default false,
  image_file_name text,
  detected_material text,
  recycling_steps jsonb not null default '[]'::jsonb,
  separation_instructions jsonb not null default '[]'::jsonb,
  reuse_ideas jsonb not null default '[]'::jsonb,
  environmental_tips jsonb not null default '[]'::jsonb,
  karachi_guidance text,
  recyclable boolean,
  model_name text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 7. AI ENVIRONMENTAL REPORTS & INSIGHTS
-- ============================================================
create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('daily', 'weekly', 'collection_recommendations', 'hotspot_analysis')),
  title text not null,
  period_start timestamptz not null,
  period_end timestamptz not null,
  source_record_count integer not null default 0,
  includes_sample_data boolean not null default false,
  deterministic_metrics jsonb not null default '{}'::jsonb,
  ai_summary text,
  structured_insights jsonb not null default '{}'::jsonb,
  model_name text,
  disclaimer text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_reports_type on public.ai_reports(report_type, created_at desc);

-- ============================================================
-- 8. UPDATED_AT TRIGGER
-- ============================================================
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_complaints_updated_at on public.complaints;
create trigger set_complaints_updated_at
  before update on public.complaints
  for each row execute function public.handle_updated_at();

-- ============================================================
-- 9. ROW LEVEL SECURITY (RLS)
-- Note: Server API routes use SUPABASE_SERVICE_ROLE_KEY which
-- bypasses RLS safely on the backend only.
-- ============================================================
alter table public.karachi_areas enable row level security;
alter table public.complaints enable row level security;
alter table public.ai_complaint_analyses enable row level security;
alter table public.ai_waste_detections enable row level security;
alter table public.ai_chat_messages enable row level security;
alter table public.recycling_queries enable row level security;
alter table public.ai_reports enable row level security;

-- Public read access for Karachi reference areas
create policy "Public read karachi_areas" on public.karachi_areas
  for select using (true);

-- Authenticated admins can read/update complaints and AI tables
-- Customize this role check to match your Supabase Auth admin claims/profiles
create policy "Service or authenticated read complaints" on public.complaints
  for select using (auth.role() = 'authenticated');

create policy "Authenticated insert complaints" on public.complaints
  for insert with check (true);

create policy "Authenticated admin update complaints" on public.complaints
  for update using (auth.role() = 'authenticated');

create policy "Authenticated read ai_complaint_analyses" on public.ai_complaint_analyses
  for select using (auth.role() = 'authenticated');

create policy "Authenticated read ai_waste_detections" on public.ai_waste_detections
  for select using (auth.role() = 'authenticated');

create policy "Authenticated read ai_reports" on public.ai_reports
  for select using (auth.role() = 'authenticated');

create policy "Authenticated read recycling_queries" on public.recycling_queries
  for select using (auth.role() = 'authenticated');

create policy "Authenticated read ai_chat_messages" on public.ai_chat_messages
  for select using (auth.role() = 'authenticated');
