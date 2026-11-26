-- Oustians V2 — Phase 1 RLS Policies
-- Default-deny: enable RLS on all tables, then grant selective access.

alter table campuses enable row level security;
alter table campus_faculties enable row level security;
alter table profiles enable row level security;
alter table invite_codes enable row level security;
alter table invite_redemptions enable row level security;
alter table approval_events enable row level security;
alter table role_badges enable row level security;
alter table profile_badges enable row level security;
alter table admin_memberships enable row level security;
alter table audit_log enable row level security;

-- Helper: is the current user an active admin?
create or replace function is_admin()
returns boolean
language plpgsql
stable
as $$
begin
  if auth.uid() is null then return false; end if;
  return exists (
    select 1 from admin_memberships am
    join profiles p on p.id = am.profile_id
    where am.profile_id = (
      select id from profiles where auth_user_id = auth.uid() limit 1
    )
    and am.is_active = true
    and p.status = 'approved'
  );
end;
$$;

-- Helper: is the current user a super admin?
create or replace function is_super_admin()
returns boolean
language plpgsql
stable
as $$
begin
  if auth.uid() is null then return false; end if;
  return exists (
    select 1 from admin_memberships am
    join profiles p on p.id = am.profile_id
    where am.profile_id = (
      select id from profiles where auth_user_id = auth.uid() limit 1
    )
    and am.role = 'super_admin'
    and am.is_active = true
  );
end;
$$;

-- Helper: get current profile id
create or replace function my_profile_id()
returns uuid
language plpgsql
stable
as $$
declare
  pid uuid;
begin
  select id into pid from profiles where auth_user_id = auth.uid() limit 1;
  return pid;
end;
$$;

-- Campuses: public read
create policy "Campuses are publicly readable"
on campuses for select
to authenticated
using (true);

-- Campus faculties: public read
create policy "Campus faculties are publicly readable"
on campus_faculties for select
to authenticated
using (true);

-- Profiles:
--  - Public (authenticated) read of public profiles
--  - Own full access
--  - Admins full access
create policy "Public profiles are readable by authenticated users"
on profiles for select
to authenticated
using (profile_public = true or status = 'approved');

create policy "Users manage own profile"
on profiles for all
to authenticated
using (auth_user_id = auth.uid())
with check (auth_user_id = auth.uid());

create policy "Admins manage all profiles"
on profiles for all
to authenticated
using (is_admin())
with check (is_admin());

-- Invite codes:
--  - Public read of active codes
--  - Admins full management
create policy "Active invite codes are readable"
on invite_codes for select
to authenticated
using (is_active = true);

create policy "Admins manage invite codes"
on invite_codes for all
to authenticated
using (is_admin())
with check (is_admin());

-- Invite redemptions:
--  - Own redemptions readable
--  - Admins read all
create policy "Users read own invite redemptions"
on invite_redemptions for select
to authenticated
using (auth_user_id = auth.uid());

create policy "Admins read all invite redemptions"
on invite_redemptions for select
to authenticated
using (is_admin());

-- Approval events:
--  - Admins read all
--  - Users read events for their own profile
create policy "Users read own approval events"
on approval_events for select
to authenticated
using (profile_id = my_profile_id());

create policy "Admins read all approval events"
on approval_events for select
to authenticated
using (is_admin());

-- Role badges: public read
create policy "Role badges are publicly readable"
on role_badges for select
to authenticated
using (true);

-- Profile badges:
--  - Public read
--  - Admins manage
create policy "Profile badges are publicly readable"
on profile_badges for select
to authenticated
using (true);

create policy "Admins manage profile badges"
on profile_badges for all
to authenticated
using (is_admin())
with check (is_admin());

-- Admin memberships:
--  - Public read (for badge/admin display)
--  - Super admins manage
create policy "Admin memberships are publicly readable"
on admin_memberships for select
to authenticated
using (true);

create policy "Super admins manage admin memberships"
on admin_memberships for all
to authenticated
using (is_super_admin())
with check (is_super_admin());

-- Audit log:
--  - Admins read all
--  - Insert allowed (server-side/service role for system events)
create policy "Admins read audit log"
on audit_log for select
to authenticated
using (is_admin());

create policy "Service role inserts audit log"
on audit_log for insert
to authenticated
with check (true);
