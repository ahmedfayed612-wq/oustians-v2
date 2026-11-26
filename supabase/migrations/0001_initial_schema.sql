-- Oustians V2 — Phase 1 Initial Schema
-- Enables RLS by default; default-deny permissions.

-- 1. Campuses
create table campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  country text not null default 'Egypt',
  city text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Campus faculties
create table campus_faculties (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references campuses(id) on delete cascade,
  name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campus_id, code)
);

-- 3. Profiles (extends Supabase Auth users)
create table profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  account_type text not null default 'student' check (account_type in ('student','faculty','staff','admin')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  faculty_id uuid references campus_faculties(id) on delete set null,
  graduation_year integer,
  bio text,
  avatar_url text,
  cover_url text,
  is_verified boolean not null default false,
  verified_badge text,
  language text not null default 'en' check (language in ('en','ar')),
  profile_public boolean not null default true,
  show_email boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Invitation codes
create table invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_by uuid references profiles(id) on delete set null,
  max_uses integer,
  used_count integer not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Invitation redemptions (audit of code usage)
create table invite_redemptions (
  id uuid primary key default gen_random_uuid(),
  invite_code_id uuid not null references invite_codes(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (invite_code_id, auth_user_id)
);

-- 6. Approval events (append-only status change log)
create table approval_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  previous_status text not null,
  new_status text not null,
  reason text,
  created_at timestamptz not null default now()
);

-- 7. Role badges (configurable verified badges)
create table role_badges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  category text not null default 'other' check (category in ('teaching_staff','working_staff','dean','verified_organizer','other')),
  created_at timestamptz not null default now()
);

-- 8. Profile badges (many-to-many profiles <-> role_badges)
create table profile_badges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  badge_id uuid not null references role_badges(id) on delete cascade,
  assigned_by uuid references profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  unique (profile_id, badge_id)
);

-- 9. Admin memberships
create table admin_memberships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'admin' check (role in ('super_admin','admin')),
  granted_by uuid references profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  is_active boolean not null default true,
  unique (profile_id, role)
);

-- 10. Audit log (append-only administrative actions)
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_profiles_auth_user_id on profiles(auth_user_id);
create index idx_profiles_status on profiles(status);
create index idx_profiles_faculty_id on profiles(faculty_id);
create index idx_invite_codes_code on invite_codes(code);
create index idx_invite_codes_is_active on invite_codes(is_active);
create index idx_invite_redemptions_code on invite_redemptions(invite_code_id);
create index idx_approval_events_profile on approval_events(profile_id);
create index idx_profile_badges_profile on profile_badges(profile_id);
create index idx_admin_memberships_profile on admin_memberships(profile_id);
create index idx_audit_log_created_at on audit_log(created_at);
create index idx_audit_log_actor on audit_log(actor_id);
