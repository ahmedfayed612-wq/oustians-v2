with viewer as (
  select user_id, campus_id, faculty, graduation_year
  from profiles where user_id = $1
),
actions as (                         -- only things the VIEWER did
  select p.author_id as who, 1.0 as pts, r.created_at as at
  from reactions r
  join posts p on p.id = r.target_id
  where r.user_id = $1 and r.target_type = 'post'
    and r.created_at > $2::timestamptz - interval '180 days'
  union all
  select p.author_id, 3.0, c.created_at
  from comments c
  join posts p on p.id = c.post_id
  where c.author_id = $1 and c.deleted_at is null
    and c.created_at > $2::timestamptz - interval '180 days'
  union all                          -- one row per day chatted
  select case when v.user_low = $1 then v.user_high else v.user_low end,
         5.0, max(m.created_at)
  from messages m
  join conversations v on v.id = m.conversation_id
  where m.sender_id = $1 and $1 in (v.user_low, v.user_high)
    and m.created_at > $2::timestamptz - interval '180 days'
  group by 1, (m.created_at at time zone 'Africa/Cairo')::date
),
points as (
  select who, sum(pts * power(0.5,
           extract(epoch from $2::timestamptz - at)::float8 / (30 * 86400))) as pts
  from actions where who <> $1
  group by who
),
candidates as materialized (
  select p.id, p.author_id, p.created_at
  from posts p, viewer
  where p.campus_id = viewer.campus_id
    and p.created_at >  $2::timestamptz - interval '7 days'
    and p.created_at <= $2::timestamptz
    and p.deleted_at is null and p.hidden_at is null
    and p.author_id <> $1
    and can_see_author($1, p.author_id)
    and not exists (select 1 from mutes m
                    where m.muter_id = $1 and m.muted_id = p.author_id)
    and not exists (select 1 from post_views pv
                    where pv.viewer_id = $1 and pv.post_id = p.id)
),
engaged as (                         -- each person counts once per post
  select post_id, count(*) as n from (
    select c.id as post_id, r.user_id from candidates c
    join reactions r on r.target_type = 'post' and r.target_id = c.id
    where r.user_id <> c.author_id
    union
    select c.id, m.author_id from candidates c
    join comments m on m.post_id = c.id
    where m.author_id <> c.author_id
      and m.deleted_at is null and m.hidden_at is null
  ) e group by post_id
),
viewed as (
  select c.id as post_id, count(*) as n from candidates c
  join post_views v on v.post_id = c.id
  where v.viewer_id <> c.author_id group by c.id
),
signals as (
  select c.*,
    coalesce(pt.pts, 0) / (coalesce(pt.pts, 0) + 10)            as closeness,
    0.5 * coalesce(not a.hide_faculty and a.faculty = viewer.faculty, false)::int
  + 0.5 * coalesce(not a.hide_year
           and a.graduation_year = viewer.graduation_year, false)::int as relevance,
    least(1, greatest(0, ((coalesce(e.n, 0) + 1.0)
      / (greatest(coalesce(v.n, 0), coalesce(e.n, 0)) + 20) - 0.05) / 0.30
    ))                                                          as engagement,
    extract(epoch from $2::timestamptz - c.created_at)::float8 / 3600 as age_h
  from candidates c
  cross join viewer
  join profiles a on a.user_id = c.author_id
  left join points pt on pt.who = c.author_id
  left join engaged e on e.post_id = c.id
  left join viewed v on v.post_id = c.id
)
select id, author_id, closeness, relevance, engagement, age_h,
       (1 + $3::float8 * closeness + 1.0 * relevance + 1.5 * engagement)
         - 0.5 * floor(age_h / 24)                              as score
from signals
order by score desc, created_at desc, id desc
limit 1000
