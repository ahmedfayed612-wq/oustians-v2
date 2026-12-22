// Builds feed-algorithm.html. Charts and example scores are computed from the same formula as feed-ranking.sql.
import { readFileSync, writeFileSync } from "node:fs";
const here = new URL(".", import.meta.url);
const sql = readFileSync(new URL("feed-ranking.sql", here), "utf8");
const C = { a: "#00889c", b: "#b08000", c: "#a03c50", d: "#5566b8" };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const code = (s) => `<pre><code>${esc(s.trim()).replace(/(--[^\n]*|\/\/[^\n]*)/g, '<i>$1</i>')}</code></pre>`;
const roof = (cls = "") => `<svg class="${cls}" viewBox="0 0 48 40" fill="none" aria-hidden="true"><path d="M4 34 L24 8 L44 34" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 34 L24 22 L33 34" stroke="currentColor" stroke-opacity=".45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="8" r="4.5" fill="#d2b54a"/></svg>`;
const base = (c, r, e, w = 3) => 1 + w * c + r + 1.5 * e;
const DAILY = 0.5, lost = (h) => DAILY * Math.floor(h / 24);
const score = (c, r, e, h, w = 3) => base(c, r, e, w) - lost(h);
const ex = [["A", "Close friend", .9, .5, .2, 10, "10 h", C.a], ["B", "Popular stranger", 0, .5, .8, 3, "3 h", C.b], ["C", "Acquaintance", .2, 0, 0, .2, "12 min", C.c], ["D", "Close friend, popular post", .9, .5, .9, 36, "36 h", C.d]];
const f2 = (n) => n.toFixed(2);

function chart({ w = 640, h = 230, x: [x0, x1], y: [y0, y1], xt, yt, xl, yl, lines, extra = () => "", right = 130, fx = String, n = 120 }) {
  const L = 44, R = right, T = 12, B = 40, X = (v) => L + ((v - x0) / (x1 - x0)) * (w - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (h - T - B);
  const grid = yt.map((v) => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("") + xt.map((v) => `<text x="${X(v)}" y="${h - B + 17}" text-anchor="middle">${fx(v)}</text>`).join("");
  const ls = lines.map((l) => { let d = ""; for (let i = 0; i <= n; i++) { const v = x0 + (i / n) * (x1 - x0); d += (i ? "L" : "M") + X(v).toFixed(1) + " " + Y(l.f(v)).toFixed(1); } return `<path d="${d}" fill="none" stroke="${l.c}" stroke-width="2.2"/>` + (l.t ? `<circle cx="${X(x1)}" cy="${Y(l.f(x1))}" r="3.5" fill="${l.c}"/><text class="lab" x="${X(x1) + 9}" y="${Y(l.f(x1)) + 4 + (l.dy || 0)}">${l.t}</text>` : ""); }).join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${grid}${ls}${extra(X, Y)}<text x="${(L + w - R) / 2}" y="${h - 4}" text-anchor="middle">${xl}</text><text x="12" y="${T + (h - T - B) / 2}" text-anchor="middle" transform="rotate(-90 12 ${T + (h - T - B) / 2})">${yl}</text></svg>`;
}
const dot = (X, Y, x, y, t, c = "#10191c", dx = 9, dy = -7, an = "start") => `<circle cx="${X(x)}" cy="${Y(y)}" r="4.5" fill="${c}" stroke="#fff" stroke-width="2"/><text class="lab" x="${X(x) + dx}" y="${Y(y) + dy}" text-anchor="${an}">${t}</text>`;
const cClose = chart({ x: [0, 100], y: [0, 1], xt: [0, 10, 30, 50, 70, 90], yt: [0, .5, 1], xl: "Decayed interaction points", yl: "Closeness", right: 30, lines: [{ f: (p) => p / (p + 10), c: C.a }], extra: (X, Y) => dot(X, Y, 10, .5, "10 points: 0.50", undefined, 11, 5) + dot(X, Y, 30, .75, "30 points: 0.75", undefined, 6, 19) + dot(X, Y, 90, .9, "90 points: 0.90", undefined, 0, 20, "middle") });
const cDecay = chart({ h: 215, n: 1400, x: [0, 7], y: [0, 7], xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [0, 1, 2, 4, 6], xl: "Post age in days", yl: "Score", right: 30, lines: [["#07373a", 6.5], ["#00838f", 4.5], ["#6fb3b9", 2.7]].map(([c, b]) => ({ c, f: (d) => b - DAILY * Math.floor(Math.min(d, 6.999)) })), extra: (X, Y) => `<line x1="${X(0)}" x2="${X(7)}" y1="${Y(1)}" y2="${Y(1)}" stroke="#5b6a6e" stroke-width="1.4" stroke-dasharray="5 4"/><text x="${X(0.08)}" y="${Y(1) + 15}">Brand-new post with no signals: 1.0</text>` + [["Base 6.5, the maximum", 6.5], ["Base 4.5", 4.5], ["Base 2.7", 2.7]].map(([l, b]) => `<text class="lab" x="${X(1.08)}" y="${Y(b) + 4}">${l}</text>`).join("") });
const cross = (score(0, .5, .8, 3) - 1.8) / .9;
const cWeight = chart({ x: [0, 5], y: [0, 7], xt: [0, 1, 2, 3, 4, 5], yt: [0, 1, 2, 3, 4, 5, 6, 7], xl: "Closeness weight", yl: "Score", right: 165, lines: ex.map(([k, n, c, r, e, h, , col]) => ({ c: col, t: `${k}: ${n.replace(", popular post", ", 36 h")}`, f: (w) => score(c, r, e, h, w) })), extra: (X, Y) => dot(X, Y, cross, score(0, .5, .8, 3), `A overtakes B at ${f2(cross)}`, undefined, 8, 18) });

const steps = [["Collect", "Posts from the last 7 days that this student may see"], ["Measure", "Closeness, relevance, engagement, each from 0 to 1"], ["Score", "Weighted sum, minus a little for each day of age"], ["Arrange", "Spacing, pinned posts, places for new voices"], ["Serve", "A saved order, 20 posts at a time"]];
const pipe = `<div class="pipe">${steps.map(([a, b], i) => `<div><b>${i + 1}. ${a}</b><span>${b}</span></div>`).join("")}</div>`;
const M = (s) => `<div class="math"><math display="block">${s}</math></div>`;
const t = (s) => `<mtext>${s}</mtext>`, o = (s) => `<mo>${s}</mo>`, n = (s) => `<mn>${s}</mn>`, v = (s) => `<mi>${s}</mi>`;
const row = (s) => `<mrow>${s}</mrow>`, frac = (a, b) => `<mfrac>${row(a)}${row(b)}</mfrac>`, sup = (a, b) => `<msup>${row(a)}${row(b)}</msup>`, sub = (a, b) => `<msub>${row(a)}${row(b)}</msub>`;
const table = (head, rows, cls = "") => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const cut = (a, b) => sql.slice(sql.indexOf(a), b ? sql.indexOf(b) : undefined);

const pages = [
["Overview", `<h1>The feed in five steps</h1>
<p class="lead">Every time a student opens Oustians, the feed answers one question: of everything this person is allowed to see, what matters most to them right now?</p>
${pipe}
${M(sub(t("score"), row(v("u") + o(",") + v("p"))) + o("=") + n(1) + o("+") + n(3) + v("C") + o("+") + n(1) + v("R") + o("+") + n("1.5") + v("E") + o("−") + n("0.5") + v("D"))}
<p><b>C</b> is closeness between student <i>u</i> and the author of post <i>p</i>. <b>R</b> is relevance, <b>E</b> is engagement, and <b>D</b> is the post's age in full days. The multipliers 3, 1, 1.5 and 0.5 are the weights. They are product choices, so they live in configuration and can change without a rewrite.</p>
<h2>What changed in the app</h2>
${table(["", "Before", "With this algorithm"], [["Order", "Newest first", "Highest score first, with Latest kept as a second tab"], ["Who is included", "Everyone on campus the student may see", "The same rule, applied before scoring"], ["Seen posts", "Not recorded", "Recorded, and left out of For you"], ["Paging", "Cursor on date and id", "Saved order, so pages never overlap"], ["Personal data used", "None", "The student's own reactions, comments and chat days"]])}
<div class="note"><b>Status.</b> Built into the app and tested on a separate copy of the database. It is not on the live site yet. The weights are starting choices, to be reviewed once real students use it.</div>`],
["Collect", `<h1>Collect: decide who may be seen first</h1>
<p class="lead">Privacy is a filter, never a score. A post the student may not see is removed before any number is calculated, so no weight can bring it back.</p>
<h2>The filters</h2>
${table(["Filter", "Rule", "Source"], [["Campus", "Same campus as the student", "<code>posts.campus_id</code>"], ["Window", "Created in the last 7 days", "<code>posts.created_at</code>"], ["Removed", "Not deleted and not hidden by a moderator", "<code>deleted_at, hidden_at</code>"], ["Active author", "Approved, and not leaving the platform", "<code>profiles.status</code>"], ["Private account", "Only accepted connections", "<code>connections.status</code>"], ["Block", "Neither person has blocked the other", "<code>blocks</code>"], ["Mute", "The student has not muted the author", "<code>mutes</code>"], ["Seen", "The student has not already seen it", "<code>post_views</code> (new)"], ["Own posts", "Not ranked. Shown on top for their first hour", "<code>posts.author_id</code>"]])}
<p>The privacy, block and active-author rules already exist in one function, <code>canSeeAuthor</code>. The ranked feed calls that same function. Writing a second copy would let the two drift apart, and a privacy bug would follow.</p>
<h2>Why seven days is enough</h2>
<p>A post loses 0.5 for each full day, so the most it can lose inside the window is 3 points. That is a gentle slope, and a strong post could still score well after a week. The window is therefore the hard stop: at seven days a post leaves For you, whatever its score.</p>
<h2>What counts as seen</h2>
<p>At least half of the post is on screen for one second. The app sends views in small batches, and the pair of post and viewer is the primary key, so repeats cost nothing. Views are private. They are never shown to authors or other students.</p>`],
["Closeness", `<h1>Closeness: whose posts matter to you</h1>
<p class="lead">Closeness counts what the student did, never what was done to them. Nobody can push into your feed by messaging you a hundred times.</p>
${table(["Action by the student", "Points", "Why"], [["Reacts to a post", "1", "One tap, a light signal"], ["Comments on a post", "3", "Takes effort"], ["A day they sent a chat message", "5", "The strongest signal of a real relationship"]])}
<p>Each action fades with a 30-day half-life. The total is then squeezed into the range from 0 to 1:</p>
${M(v("P") + o("=") + `<munder>${o("∑")}${v("i")}</munder>` + sub(v("w"), v("i")) + o("·") + sup(n(2), row(o("−") + sub(v("d"), v("i")) + o("/") + n(30))) + `<mspace width="3em"/>` + v("C") + o("=") + frac(v("P"), v("P") + o("+") + n(10)))}
<p>Here <i>w</i> is the points for an action and <i>d</i> is its age in days.</p>
<figure>${cClose}<figcaption>Early interactions move closeness a lot. Later ones barely move it, and it never reaches 1.</figcaption></figure>
<h2>Three details that matter</h2>
<p><b>Chat is counted by day.</b> A hundred messages in one evening count once. The day follows Cairo time. Message text is never read, only the sender and the time.</p>
<p><b>It works in one direction.</b> Your closeness to someone can differ from theirs to you, which is how friendship often works.</p>
<p><b>Nothing extra is stored.</b> The value is worked out from existing rows. If a student removes a reaction or deletes a comment, its effect disappears on the next load.</p>`],
["Relevance and engagement", `<h1>Relevance and engagement</h1>
<h2>Relevance: do you share a context?</h2>
${M(v("R") + o("=") + n("0.5") + o("·") + t("same faculty") + o("+") + n("0.5") + o("·") + t("same graduation year"))}
<p>Students can hide their faculty or year. A hidden field adds zero. Otherwise the order of the feed could reveal what the profile keeps private.</p>
<h2>Engagement: a fair rate</h2>
<p>Counting reactions rewards whoever already has the biggest audience, so the design uses a rate. A plain rate has its own trap: two reactions from two views looks like 100%. The fix is to start every post with an assumption and let evidence change it.</p>
${M(v("r") + o("=") + frac(v("e") + o("+") + n(1), v("v") + o("+") + n(20)) + `<mspace width="3em"/>` + v("E") + o("=") + t("clamp") + `<mrow>${o("(")}${frac(v("r") + o("−") + n("0.05"), n("0.30"))}${o(",")}${n(0)}${o(",")}${n(1)}${o(")")}</mrow>`)}
<p><i>e</i> is the number of different people who reacted or commented. <i>v</i> is the number who saw the post. The author is excluded from both. Someone who both reacts and comments counts once.</p>
<p>In statistical terms this is the average of a Beta(1, 19) prior updated with the data. It behaves as if 20 people had already seen the post and one had engaged, which is a 5% rate. Subtracting 0.05 makes an unseen post start at zero. A rate of 35% or more scores the full 1.</p>
${table(["Post", "Plain rate", "Adjusted rate r", "Engagement E"], [[0, 0], [2, 2], [10, 20], [40, 100], [100, 1000]].map(([e, vv]) => { const r = (e + 1) / (vv + 20); return [`${e} engaged of ${vv} views`, vv ? Math.round(e / vv * 100) + "%" : "Unknown", r.toFixed(3), Math.max(0, Math.min(1, (r - .05) / .3)).toFixed(2)]; }), "num")}
<div class="note"><b>Known bias.</b> Posts near the top get more views and more reactions because of their position. A rate reduces this effect but does not remove it. The reserved places in the Arrange step give other posts a chance to collect evidence.</div>`],
["Age", `<h1>Age: a small cost each day</h1>
<p class="lead">What a post is about and who wrote it decide most of its place. Age takes a little away, once a day.</p>
${M(t("age cost") + o("=") + n("0.5") + o("·") + v("D") + `<mspace width="3em"/>` + v("D") + o("=") + `<mrow>${o("⌊")}${frac(t("hours since posting"), n(24))}${o("⌋")}</mrow>`)}
<p>The brackets mean round down. A post loses nothing for its first 24 hours, 0.5 at 24 hours, 1.0 at 48 hours, and so on. Each post has its own clock, so something posted at 11 pm is not marked down at midnight.</p>
<figure>${cDecay}<figcaption>Every post loses the same amount each day, whatever it started with. The lines step down together and stay the same distance apart.</figcaption></figure>
<h2>Why subtract instead of halving</h2>
<p>Version 1 halved the score every 12 hours. That made the newest posts win almost regardless of anything else. The difference for a close friend's post with a base of 4.5:</p>
${table(["Age", "Version 1, halving", "Version 2, subtracting"], [[0, "New"], [24, "1 day"], [72, "3 days"], [144, "6 days"]].map(([h, l]) => [l, f2(4.5 * 2 ** (-h / 12)), f2(4.5 - lost(h))]), "num")}
<h2>What one day is worth</h2>
<p>A lead of 0.5 in the base score equals one day of age. That is the same as sharing a faculty. A lead of 1.8, the gap between base 4.5 and base 2.7, survives three full days.</p>
<h2>What stops old posts from staying on top</h2>
<p>The daily cost alone does not. The best possible post still scores 3.5 on its last day. Two other rules do that work: a post leaves For you once the student has seen it, and every post leaves after seven days. Newer posts also win every tie.</p>
<h2>Choosing the daily cost</h2>
<p>At 0.5, signals lead and age adjusts. At 1.0, a week costs up to 6 points, which is more than the 5.5 that all signals together can add. Raise it if students say the feed feels old.</p>`],
["Worked example", `<h1>Four posts, scored by hand</h1>
<p class="lead">The same four posts, first with the starting weights, then with closeness turned down from 3 to 1.</p>
${table(["Post", "C", "R", "E", "Age", "Base", "Age cost", "Score"], ex.map(([k, nm, c, r, e, h, a, col]) => [`<span class="key" style="background:${col}"></span><b>${k}</b> ${nm}`, c, r, e, a, f2(base(c, r, e)), lost(h) ? "−" + f2(lost(h)) : "0", `<b>${f2(score(c, r, e, h))}</b>`]), "num")}
<p>For post A, the base is 1 + 3 × 0.9 + 0.5 + 1.5 × 0.2 = 4.50. It is ten hours old, less than a full day, so nothing is subtracted.</p>
${table(["Order", "1st", "2nd", "3rd", "4th"], [["Newest first, as today", "C", "B", "A", "D"], ["Closeness weight 3", "D", "A", "B", "C"], ["Closeness weight 1", "D", "B", "A", "C"]])}
<figure>${cWeight}<figcaption>Only posts from people you interact with rise as the closeness weight rises. Post B stays flat because its author is a stranger.</figcaption></figure>
<h2>What the weight really decides</h2>
<p>A and B tie at a weight of ${f2(cross)}, where the newer post, B, goes first. Above it, a close friend's ordinary post from this morning beats a popular post by a stranger. Below it, the popular post wins.</p>
<p><b>At 3, Oustians is a place for your friends.</b> At 1, it is closer to a campus noticeboard where the most engaging post leads. <b>Oustians uses 3.</b></p>
<p>Post D shows the effect of the gentler age rule. It is 36 hours old and loses only 0.5, so a popular post by a close friend comes first at both weights. Under version 1 it came last.</p>`],
["The query, part one", `<h1>The query: history and candidates</h1>
<p class="lead">The whole score is one Postgres query. It takes the student, a fixed time and the closeness weight.</p>
${code(cut("with viewer", "engaged as (").trimEnd())}
<p>The time is passed in rather than read from the clock, so the same inputs always give the same order. That makes results repeatable in tests. In the app, <code>can_see_author</code> is the SQL produced by the existing <code>canSeeAuthor</code> function.</p>`],
["The query, part two", `<h1>The query: signals and score</h1>
${code(cut("engaged as ("))}
<h2>Reading it</h2>
<p><b>Missing history is safe.</b> The left join keeps authors the student has never interacted with, and <code>coalesce</code> gives them zero points.</p>
<p><b>Views can never be fewer than engaged people.</b> If a view was lost on a weak connection but the reaction arrived, <code>greatest</code> uses the larger number.</p>
<p><b>Ties are settled.</b> Date and then id decide equal scores, so the order never flickers between loads.</p>
<p><b>The saved order holds 200 posts.</b> That is ten pages. The query returns up to 1,000 so that rarely seen posts can still be chosen for the reserved places.</p>`],
["Arrange and serve", `<h1>Arrange and serve</h1>
<p class="lead">Scores judge posts one at a time. A good feed also depends on how posts sit next to each other.</p>
<h2>No more than two in a row</h2>
<p>This pass walks down the ranked list. When the last two posts share an author, it takes the best post by someone else.</p>
${code(`function spaceOut(ranked: Post[], max = 2): Post[] {
  const queue = [...ranked], out: Post[] = [];
  while (queue.length) {
    const tail = out.slice(-max);
    const run = tail.length === max && tail.every(p => p.authorId === tail[0].authorId);
    let i = run ? queue.findIndex(p => p.authorId !== tail[0].authorId) : 0;
    if (i < 0) i = 0;                 // only one author left
    out.push(queue.splice(i, 1)[0]);
  }
  return out;
}`)}
<p>An input of A A A A B B C becomes A A B A A B C. The rule limits runs, but one author can still appear often. If that becomes a problem, each extra post by the same author can lose 30% of its score.</p>
<h2>Places for new voices</h2>
<p>New students have no history, so their posts start low, get few views and stay low. This is the cold start problem, and it matters more now that being new no longer lifts a post much. Positions 6 and 16 on each page are reserved for posts with fewer than 20 views, choosing the least-seen first. If none qualify, the normal order fills the place.</p>
<h2>Official posts</h2>
<p>At most one pinned post sits above the ranking. Only admins can pin, for three days at a time, and every pin is written to the audit log. The account badge alone does not grant it.</p>
<h2>When everything has been seen</h2>
<p>For you then says so and continues with the latest posts, so the page is never empty.</p>
<h2>Stable pages</h2>
<p>Scores change whenever people react, or a post gets a day older. If page two were calculated again, posts could repeat or vanish. So the first load saves the ordered ids, and later pages read from that list. Each page still repeats the privacy check, because someone may block you, delete a post or go private between pages.</p>`],
["Database and performance", `<h1>Database changes and performance</h1>
<h2>New tables and columns</h2>
${code(`create table post_views (
  post_id       uuid not null references posts(id) on delete cascade,
  viewer_id     uuid not null,
  first_seen_at timestamptz not null default now(),
  primary key (post_id, viewer_id)
);
create index post_views_viewer_idx on post_views (viewer_id, post_id);

create table feed_sessions (
  id         uuid primary key default gen_random_uuid(),
  viewer_id  uuid not null,
  post_ids   uuid[] not null,
  created_at timestamptz not null default now()
);
create index feed_sessions_viewer_idx on feed_sessions (viewer_id, created_at);

alter table posts add column pinned_until timestamptz;
create index comments_author_idx on comments (author_id, created_at);
create index messages_sender_idx on messages (sender_id, created_at);`)}
<p>In the app, both person columns also get the same user reference and deletion rule as the other tables. A student’s views older than 30 days, and saved orders older than 30 minutes, are removed the next time they use the feed.</p>
<h2>Where the work goes</h2>
${table(["Part", "Grows with", "Kept small by"], [["History", "The student's own actions in 180 days", "Two new indexes and the existing reaction key"], ["Candidates", "Campus posts in 7 days", "Existing index on campus and date"], ["Engagement", "Reactions, comments and views per candidate", "Primary keys and post indexes"], ["Sorting", "Number of candidates", "Limit of 1,000"]])}
<h2>When to change the design</h2>
<p>The target is under 150 ms in the database. In a test with 2,000 invented students, 2,000 posts in the week, about 30,000 reactions and 150,000 views, one run of the ranking query took 79 ms.</p>
<p>If counting becomes the slow part, store view and engaged totals on each post. If history does, store points per pair of people. Exponential decay makes that cheap, because one saved number and its time are enough:</p>
${M(sub(v("P"), t("now")) + o("=") + sub(v("P"), t("saved")) + o("·") + sup(n(2), row(o("−") + t("Δdays") + o("/") + n(30))) + o("+") + v("w"))}`],
["Testing and safety", `<h1>Knowing whether it works</h1>
<p class="lead">A ranking can be correct code and still be a bad feed. It needs three kinds of test.</p>
<h2>1. Rules that must always hold</h2>
<p>Blocked, muted, hidden and private posts never appear. Scores match the written formula. These are in <code>scripts/feed-check.ts</code>, to be run after every change to the ranking.</p>
<h2>2. Judged examples</h2>
<p>Create fake students with clear habits, have people grade posts for each from 0 to 3, then compare the feed with those grades. The usual measure is NDCG, which gives most credit for getting the top places right:</p>
${M(t("DCG@10") + o("=") + `<munderover>${o("∑")}${row(v("i") + o("=") + n(1))}${n(10)}</munderover>` + frac(sup(n(2), sub(v("g"), v("i"))) + o("−") + n(1), sub(t("log"), n(2)) + o("(") + v("i") + o("+") + n(1) + o(")")) + `<mspace width="3em"/>` + t("NDCG") + o("=") + frac(t("DCG of our order"), t("DCG of the ideal order")))}
<p>A perfect order scores 1. The new feed should beat newest first before anyone sees it.</p>
<h2>3. Real students</h2>
<p>One campus is a small group, so an ordinary A/B test may take very long to give a clear answer. Interleaving suits it better. Two orders are mixed in one feed, and we count which one supplied the posts people responded to.</p>
${table(["Watch", "Healthy sign", "Warning sign"], [["Comments per active student", "Rising", "Flat while time spent rises"], ["Mutes, blocks and reports", "Flat or falling", "Rising after a weight change"], ["Share of authors who get views", "Stable or rising", "A few people take most views"], ["Switches to the Latest tab", "Occasional", "Most students leave For you"]])}
<h2>Ways people may try to cheat</h2>
${table(["Attempt", "Defence"], [["Message someone often to reach their feed", "Only the reader's own actions count"], ["Ask friends for quick reactions", "The 20-view starting assumption, and a cap on E"], ["React and undo repeatedly", "One row per person and post"], ["Post outrage", "Moderation first, engagement weight limited, reports watched"]])}`],
["Beyond the feed", `<h1>The same parts, used elsewhere</h1>
<p class="lead">Closeness, fair rates, decay and privacy filters also power the other three surfaces. All of them are built, except where noted.</p>
<h2>People you may know</h2>
<p>A shared friend with 5 connections says more than one with 500, so each is weighted by how selective they are. This is the Adamic–Adar index:</p>
${M(t("score") + o("=") + `<munder>${o("∑")}${t("mutual m")}</munder>` + frac(n(1), t("ln") + o("(") + sub(t("connections"), v("m")) + o("+") + n(1) + o(")")) + o("+") + n("0.8") + v("G") + o("+") + n("0.5") + v("V") + o("+") + n("0.5") + v("R"))}
<p><i>G</i> is shared presentation groups and <i>V</i> is events both attended, each capped at 2. Profile views are left out, because students may find them intrusive. The app does not store courses or sections, so those cannot be used yet.</p>
<div class="note"><b>Privacy fix.</b> Suggestions used to rank by faculty and year even when a person had hidden them, and treated two empty faculties as a match. Now neither adds anything, and private accounts reveal nothing.</div>
<h2>Search in Arabic</h2>
<p>Names are normalised before matching, on both the stored name and the typed text:</p>
${code(`translate(
  regexp_replace(lower(name), '[\\u064B-\\u065F\\u0670\\u0640]', '', 'g'),
  E'\\u0623\\u0625\\u0622\\u0649\\u0629',   -- letters to replace
  E'\\u0627\\u0627\\u0627\\u064A\\u0647')   -- their replacements`)}
${table(["Written as", "Matched as"], [['<span class="ar">أ</span> &nbsp; <span class="ar">إ</span> &nbsp; <span class="ar">آ</span>', '<span class="ar">ا</span>'], ['<span class="ar">ى</span>', '<span class="ar">ي</span>'], ['<span class="ar">ة</span>', '<span class="ar">ه</span>']])}
<p>This removes diacritics and stretched letters, then joins common spelling variants. <span class="ar" dir="rtl">أحمد</span> and <span class="ar" dir="rtl">احمد</span> become the same text. Results then follow match quality, closeness and mutual connections. Arabizi, such as “a7med”, is not supported yet.</p>
<h2>Stories</h2>
<p>Your own story comes first, then unseen ones. Among unseen stories, the people closest to you come before the most recent.</p>
<h2>Events</h2>
<p>Upcoming still shows the soonest first. A new For you list gives 0.5 for each friend going (up to four), 1.5 × closeness to the organiser and 0.5 for the same faculty, then subtracts 0.1 for each day until the event. Full and cancelled events are left out.</p>`],
["Evidence and decisions", `<h1>What is proven, and what was decided</h1>
<h2>Tested</h2>
<p>The app’s own code ran against a separate copy of the database with invented students. All 34 checks passed, including:</p>
<ul><li>Scores match the written formula, and age takes exactly 0.5 per full day.</li><li>Private, blocked, muted, hidden, seen and old posts are left out.</li><li>Hidden faculty and year add nothing, and incoming messages add no closeness.</li><li>Pages never repeat a post, and nobody can open another student’s saved order.</li><li>Reserved places, pinning, suggestions, Arabic search, stories and events follow their rules.</li></ul>
<p>The feed was also used in a browser: ranking, scrolling to the end, recording views, both tabs, pinning and the phone layout. Judged examples and tests with real students, described earlier, have not been done.</p>
<h2>Decisions</h2>
${table(["Decision", "Choice", "What it means"], [["Closeness weight", "3", "Friends first"], ["Age", "Subtract 0.5 per full day", "Signals lead and age adjusts"], ["Opening tab", "For you, with Latest one tap away", "Students can always see everything in time order"], ["Chat days as a signal", "Used. Message text is never read", "The privacy policy should say so before launch"], ["Accepted connection with no activity", "No bonus yet", "New friends rank like strangers until you interact"]])}
<h2>What is left</h2>
<ol><li>Try it, then update the live database and publish.</li><li>Add the use of views and chat days to the privacy policy.</li><li>Review the weights after a few weeks of real use.</li></ol>
<h2>Terms</h2>
${table(["Term", "Meaning"], [["Half-life", "Time for a value to fall by half"], ["Prior", "An assumption held until evidence replaces it"], ["Saturation", "Each extra unit adds less than the one before"], ["Cold start", "Having no history to rank with"], ["Interleaving", "Mixing two rankings in one list to compare them"]])}`],
];
const total = pages.length + 1;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>How the Oustians feed decides what comes first</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=block">
<style>@page{size:A4;margin:0}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font:400 9.5pt/1.5 "Plus Jakarta Sans","IBM Plex Sans Arabic",sans-serif;color:#10191c}
.page{width:210mm;height:297mm;padding:17mm 20mm 20mm;position:relative;overflow:hidden;break-after:page;background:#fff}.page:last-child{break-after:auto}
.foot{position:absolute;left:20mm;right:20mm;bottom:9mm;display:flex;align-items:center;gap:2mm;color:#5b6a6e;font-size:8pt}.foot svg{width:6mm;color:#0d5357}.foot span:last-child{margin-left:auto;font-variant-numeric:tabular-nums}
h1{font-size:22pt;line-height:1.15;letter-spacing:-.02em;margin:0 0 4mm;color:#0d5357;font-weight:700}h2{font-size:12pt;line-height:1.3;margin:5mm 0 1.5mm;font-weight:700}p{margin:0 0 2.4mm;max-width:165mm}.lead{font-size:11.5pt;line-height:1.45;margin-bottom:4mm}ul,ol{margin:0 0 2.5mm;padding-left:5mm}li{margin:.6mm 0}
table{width:100%;border-collapse:collapse;margin:2mm 0 4mm;font-size:8.8pt;line-height:1.4}th{text-align:left;font-weight:600;border-bottom:1.5pt solid #0d5357;padding:1.4mm 3mm 1.4mm 0}td{border-bottom:.5pt solid #e2dfd3;padding:1.4mm 3mm 1.4mm 0;vertical-align:top}.num td:not(:first-child),.num th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}
.math{background:#e8f0ef;padding:3.2mm 5mm;margin:2.5mm 0 3.5mm;font-size:12.5pt;break-inside:avoid}math{font-family:"STIX Two Math","STIXTwoMath","Cambria Math",math}mtext{font-family:"Plus Jakarta Sans";font-size:.8em}
pre{background:#07373a;color:#eaf0f1;margin:2mm 0 3.5mm;padding:4mm 5mm;font:7.3pt/1.42 "SF Mono",Menlo,monospace;white-space:pre-wrap}pre i{color:#d2b54a;font-style:normal}code{font-family:"SF Mono",Menlo,monospace;font-size:.88em}pre code{font-size:1em}
.note{background:#fbf6e2;color:#5c4a0e;padding:3.2mm 5mm;margin:3mm 0}.key{display:inline-block;width:2.6mm;height:2.6mm;border-radius:50%;margin-right:2mm}.ar{font-family:"IBM Plex Sans Arabic";font-weight:600}
.pipe{display:grid;grid-template-columns:repeat(5,1fr);margin:0 0 4mm;gap:1mm}.pipe div{background:#0d5357;color:#fff;padding:4mm 5mm 4mm 6mm;min-height:33mm;clip-path:polygon(0 0,calc(100% - 3mm) 0,100% 50%,calc(100% - 3mm) 100%,0 100%,3mm 50%)}.pipe div:first-child{clip-path:polygon(0 0,calc(100% - 3mm) 0,100% 50%,calc(100% - 3mm) 100%,0 100%);padding-left:4mm}.pipe b{display:block;margin-bottom:1.5mm;font-size:10pt}.pipe span{font-size:7.9pt;line-height:1.4;display:block}
figure{margin:2mm 0 4mm}figcaption{color:#5b6a6e;font-size:8.5pt}.chart{width:100%;display:block}.chart text{font:11px "Plus Jakarta Sans";fill:#5b6a6e}.chart .lab{fill:#10191c;font-weight:600}.grid{stroke:#e2dfd3}
.cover{background:#0d5357;color:#fff;padding:24mm 20mm}.cover .big{position:absolute;width:300mm;left:-22mm;bottom:-64mm;color:#fff}.brand{display:flex;align-items:center;gap:4mm;font-size:17pt;font-weight:700}.brand svg{width:14mm}.cover h1{font-size:40pt;line-height:1.06;letter-spacing:-.035em;color:#fff;margin:24mm 0 7mm;max-width:165mm}.cover p{font-size:13pt;max-width:125mm;line-height:1.45}</style></head><body>
<section class="page cover"><div class="brand">${roof()}<span>Oustians</span></div><h1>How the Oustians feed decides what comes first</h1><p>A technical guide to the ranking algorithm: the maths, the database query, the safeguards and the choices behind them.</p><p>Final version, 22 December 2026</p>${roof("big")}</section>
${pages.map(([name, b], i) => `<section class="page"><div class="body">${b}</div><div class="foot">${roof()}<span>${name}</span><span>${i + 2} of ${total}</span></div></section>`).join("\n")}
<script>document.fonts.ready.then(()=>{document.body.dataset.fit=[...document.querySelectorAll('.body')].map((b,i)=>(i+2)+':'+Math.round((b.getBoundingClientRect().height)/(96/25.4))).join(' ')+' fonts:'+[...document.fonts].filter(f=>f.status==='loaded').length})</script></body></html>`;
writeFileSync(new URL("feed-algorithm.html", here), html);
