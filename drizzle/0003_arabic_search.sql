-- Arabic names are written several ways. Fold them to one spelling before matching:
-- drop diacritics and tatweel, then alef forms -> alef, alef maqsura -> ya, ta marbuta -> ha.
CREATE OR REPLACE FUNCTION fold_name(t text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT translate(
    regexp_replace(lower(coalesce(t, '')), '[\u064B-\u065F\u0670\u0640]', '', 'g'),
    E'\u0623\u0625\u0622\u0649\u0629',
    E'\u0627\u0627\u0627\u064A\u0647')
$$;
--> statement-breakpoint
CREATE INDEX profiles_name_folded_trgm ON profiles USING gin (fold_name(display_name) gin_trgm_ops);
