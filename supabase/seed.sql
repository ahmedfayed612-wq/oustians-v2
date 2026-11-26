-- Oustians V2 — Phase 1 Seed Data
-- Obour University (OUST), Egypt

-- Campus
insert into campuses (id, name, code, country, city) values
  ('00000000-0000-0000-0000-000000000001', 'Obour University', 'OUST', 'Egypt', 'Obour City')
on conflict (code) do nothing;

-- Faculties
insert into campus_faculties (id, campus_id, name, code) values
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', 'Faculty of Computer Science', 'CS'),
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001', 'Faculty of Engineering', 'ENG'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000001', 'Faculty of Business Administration', 'BA'),
  ('00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000001', 'Faculty of Pharmacy', 'PHARM'),
  ('00000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000001', 'Faculty of Mass Communication', 'MC')
on conflict (campus_id, code) do nothing;

-- Role badges
insert into role_badges (id, name, slug, description, category) values
  ('00000000-0000-0000-0000-000000000100', 'Teaching Staff', 'teaching-staff', 'Full-time teaching faculty', 'teaching_staff'),
  ('00000000-0000-0000-0000-000000000101', 'Working Staff', 'working-staff', 'University administrative staff', 'working_staff'),
  ('00000000-0000-0000-0000-000000000102', 'Dean', 'dean', 'Faculty dean', 'dean'),
  ('00000000-0000-0000-0000-000000000103', 'Verified Organizer', 'verified-organizer', 'Verified event organizer', 'verified_organizer'),
  ('00000000-0000-0000-0000-000000000104', 'Verified Student', 'verified-student', 'Verified student identity', 'other')
on conflict (slug) do nothing;
