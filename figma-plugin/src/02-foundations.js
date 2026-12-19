// ---------- Variables, styles ----------
async function makeVariables() {
  const L = figma.variables.createVariableCollection('Color · Light');
  L.renameMode(L.modes[0].modeId, 'Light');
  let D = null;
  // Starter plan allows 1 mode per collection, so Dark lives in a parallel collection with identical names.
  D = figma.variables.createVariableCollection('Color · Dark');
  D.renameMode(D.modes[0].modeId, 'Dark');
  for (const name of Object.keys(COLORS)) {
    const [l, d] = COLORS[name];
    const scopes = name.indexOf('foreground') >= 0 ? ['TEXT_FILL', 'SHAPE_FILL', 'STROKE_COLOR'] : ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL', 'EFFECT_COLOR'];
    const vl = figma.variables.createVariable('color/' + name, L, 'COLOR');
    vl.setValueForMode(L.modes[0].modeId, Object.assign(hex(l), { a: 1 }));
    vl.scopes = scopes;
    vl.description = DERIVED.indexOf(name) >= 0 ? 'Derived by design (not in spec table) for interaction states.' : 'Spec §5.2 proposed value (not yet confirmed as official OUST brand).';
    V.light[name] = vl;
    const vd = figma.variables.createVariable('color/' + name, D, 'COLOR');
    vd.setValueForMode(D.modes[0].modeId, Object.assign(hex(d), { a: 1 }));
    vd.scopes = scopes;
    vd.description = vl.description;
    V.dark[name] = vd;
  }
  const S = figma.variables.createVariableCollection('Spacing (4 px base)');
  for (const n of SPACE) { const v = figma.variables.createVariable('space/' + n, S, 'FLOAT'); v.setValueForMode(S.modes[0].modeId, n * 4); v.scopes = ['GAP', 'WIDTH_HEIGHT']; V.sp[n] = v; }
  const R = figma.variables.createVariableCollection('Radius');
  for (const k of Object.keys(RADII)) { const v = figma.variables.createVariable('radius/' + k, R, 'FLOAT'); v.setValueForMode(R.modes[0].modeId, RADII[k]); v.scopes = ['CORNER_RADIUS']; V.rad[k] = v; }
  const M = figma.variables.createVariableCollection('Motion');
  for (const [n, val, desc] of MOTION) { const v = figma.variables.createVariable(n, M, 'FLOAT'); v.setValueForMode(M.modes[0].modeId, val); try { v.scopes = []; } catch (e) { } v.description = desc; V.mo[n] = v; }
}

const STY = {};
const TYPE_RAMP = [
  ['Display', 30, 'b', 120], ['Title 1', 24, 'b', 130], ['Title 2', 20, 'sb', 140], ['Title 3', 18, 'sb', 145],
  ['Body', 16, 'r', 150], ['Body strong', 16, 'sb', 150], ['Small', 14, 'r', 150], ['Label', 14, 'm', 140], ['Caption', 12, 'm', 140],
];
async function makeStyles() {
  for (const lang of ['EN', 'AR']) {
    for (const [nm, size, w, lh] of TYPE_RAMP) {
      const s = figma.createTextStyle();
      s.name = lang + '/' + nm;
      s.fontName = F[(lang === 'AR' ? 'ar' : 'en') + w];
      s.fontSize = size;
      s.lineHeight = { unit: 'PERCENT', value: lang === 'AR' ? Math.max(lh, Math.round(lh * 1.13)) : lh };
      s.description = (lang === 'AR' ? F.arFamily : F.enFamily) + ' ' + size + ' px. Spec: body line height ~1.5 EN / ~1.7 AR.';
      STY[lang + '/' + nm] = s;
    }
  }
  const eff = [['Elevation/1 · Card', SHADOW_SM], ['Elevation/2 · Popover', SHADOW_MD], ['Elevation/3 · Sheet & dialog', SHADOW_LG], ['Focus/Ring', focusRing()]];
  for (const [n, e] of eff) { const s = figma.createEffectStyle(); s.name = n; s.effects = e; STY[n] = s; }
}
// After everything is drawn, attach the closest text style to each text node.
async function applyTextStyles(page) {
  const texts = page.findAllWithCriteria({ types: ['TEXT'] });
  let n = 0;
  for (const t of texts) {
    if (typeof t.fontSize !== 'number' || typeof t.fontName === 'symbol') continue;
    const ar = t.fontName.family === F.arFamily && F.arFamily !== F.enFamily;
    let best = null, bd = 1e9;
    for (const [nm, size, w] of TYPE_RAMP) {
      const f = F[(ar ? 'ar' : 'en') + w];
      const d = Math.abs(size - t.fontSize) * 10 + (f.style === t.fontName.style ? 0 : 5);
      if (d < bd) { bd = d; best = nm; }
    }
    if (bd <= 10) {
      try { const fills = t.fills; const align = t.textAlignHorizontal; await t.setTextStyleIdAsync(STY[(ar ? 'AR' : 'EN') + '/' + best].id); t.fills = fills; t.textAlignHorizontal = align; n++; } catch (e) { }
    }
  }
  return n;
}

// ---------- Page helpers ----------
function sectionWith(page, name, content, x, y) {
  const s = figma.createSection();
  page.appendChild(s);
  s.name = name; s.x = x; s.y = y;
  s.appendChild(content);
  content.x = 80; content.y = 80;
  s.resizeWithoutConstraints(content.width + 160, content.height + 160);
  return s;
}
function h1(t, o) { return T(t, Object.assign({ size: 40, w: 'b', color: 'primary', lh: 'auto' }, o || {})); }
function h2(t, o) { return T(t, Object.assign({ size: 24, w: 'b', lh: 'auto' }, o || {})); }
function para(t, w, o) { return T(t, Object.assign({ size: 16, color: 'muted-foreground', width: w || 900 }, o || {})); }
function noteCard(title, body, w, tone) {
  const fill = tone === 'gold' ? 'gold-surface' : tone === 'teal' ? 'secondary' : 'card';
  const stroke = tone === 'gold' ? 'gold' : tone === 'teal' ? 'primary' : 'border';
  return col({ pad: 24, gap: 8, r: 16, fill: fill, stroke: stroke, w: w || 420, name: 'Note · ' + title }, [
    T(title, { size: 18, w: 'sb', lh: 'auto', fill: true }),
    T(body, { size: 14, color: 'muted-foreground', fill: true }),
  ]);
}
function table(cols, rows, widths, o) {
  o = o || {};
  const t = col({ name: o.name || 'Table', stroke: 'border', r: 12, clip: true, fill: 'card' }, []);
  const mk = (vals, head, i) => {
    const r = row({ name: head ? 'Header' : 'Row', fill: head ? 'primary' : (i % 2 ? 'card' : 'background'), noFlip: true }, vals.map((v, c) => {
      const cell = box('v', { pad: [12, 16], w: widths[c], name: 'Cell' });
      add(cell, [fx(T(v, { size: 14, w: head || c === 0 ? 'sb' : 'r', color: head ? 'primary-foreground' : (o.colorFor ? o.colorFor(v, c) : 'foreground'), width: widths[c] - 32 }))]);
      return cell;
    }));
    return r;
  };
  add(t, [mk(cols, true, 0)].concat(rows.map((r, i) => mk(r, false, i))));
  return t;
}

// ---------- Foundations page ----------
async function buildFoundations(page) {
  let y = 0;
  // Cover
  await step('Cover', () => {
    const cover = box('v', { w: 1440, h: 900, fill: 'primary', pad: 96, gap: 24, name: 'Cover', clip: true });
    const r = roof(520, 'primary-hover', 'gold'); abs(cover, r, 860, 600);
    add(cover, [
      T('OUST · Obour University', { size: 16, w: 'sb', color: 'gold', lh: 'auto' }),
      T('Oustians V2', { size: 96, w: 'b', color: 'primary-foreground', lh: 'auto' }),
      T('Complete product design — foundations, motion, components and key screens', { size: 28, w: 'm', color: 'primary-foreground', width: 900 }),
      spacer(24),
      T('Pages\n01 — Foundations & Motion (this page): tokens, type, spacing, elevation, motion system, RTL and accessibility rules\n02 — Components: interactive library with every press, hover, focus and state variant\n03 — Screens & Prototype: key P0 screens in English, Arabic (RTL) and dark mode, linked as clickable prototypes', { size: 18, color: 'primary-foreground', width: 900 }),
      spacer(12),
      T('Architecture, sitemap and flows live in the FigJam board “OUSTIANS V2 — PRODUCT ARCHITECTURE (v2)”. Colour values are proposals from the V2 spec, not confirmed official brand values.', { size: 16, color: 'secondary', width: 900 }),
      T('Built 18 Dec 2026 · Starter plan: 3 pages, 1 variable mode (Dark is a parallel collection)', { size: 14, color: 'secondary', lh: 'auto' }),
    ]);
    const s = sectionWith(page, '00 — Cover and index', cover, 0, y); y += s.height + 200;
  });
  // Colors
  await step('Colour tokens', () => {
    const wrap = col({ gap: 40, name: 'Colour' }, [h1('Colour tokens'), para('Semantic tokens only — components never use raw hex. Light and Dark are separate variable collections with identical token names (Starter plan allows one mode). Derived tokens (marked •) add hover/pressed and surface states the spec table does not list.', 1200)]);
    for (const th of ['light', 'dark']) {
      TH = th;
      const grid = box('h', { gap: 16, name: th + ' swatches', w: 1200 }); grid.layoutWrap = 'WRAP'; grid.counterAxisSpacing = 16;
      for (const name of Object.keys(COLORS)) {
        const hx = COLORS[name][th === 'light' ? 0 : 1];
        const sw = col({ w: 180, r: 12, fill: 'card', stroke: 'border', clip: true, name: name }, [
          fx(rect(180, 72, { fill: name })),
          col({ pad: 12, gap: 2, name: 'Meta' }, [T((DERIVED.indexOf(name) >= 0 ? '• ' : '') + name, { size: 13, w: 'sb', lh: 'auto' }), T(hx, { size: 12, color: 'muted-foreground', lh: 'auto' })]),
        ]);
        add(grid, [sw]);
      }
      const panel = col({ pad: 32, gap: 20, r: 20, fill: 'background', stroke: 'border', name: th === 'light' ? 'Light' : 'Dark' }, [T(th === 'light' ? 'Light' : 'Dark', { size: 24, w: 'b', lh: 'auto' }), grid]);
      add(wrap, [panel]);
    }
    TH = 'light';
    const pairs = [['foreground', 'background'], ['muted-foreground', 'background'], ['muted-foreground', 'card'], ['primary', 'background'], ['primary-foreground', 'primary'], ['gold', 'card'], ['gold-foreground', 'gold-surface'], ['destructive', 'card'], ['success', 'card'], ['primary', 'secondary']];
    const rows = pairs.map(([a, b]) => {
      const rl = ratio(COLORS[a][0], COLORS[b][0]), rd = ratio(COLORS[a][1], COLORS[b][1]);
      const v = r => r.toFixed(1) + ':1 ' + (r >= 4.5 ? 'AA text ✓' : r >= 3 ? 'Large/UI only' : 'Fails — decorative only');
      return [a + ' on ' + b, v(rl), v(rd)];
    });
    add(wrap, [h2('Contrast checks (WCAG 2.2 AA target 4.5:1 for text)'), table(['Pair', 'Light', 'Dark'], rows, [360, 320, 320], { colorFor: v => v.indexOf('Fails') >= 0 ? 'destructive' : v.indexOf('Large') >= 0 ? 'gold-foreground' : 'foreground' }),
      noteCard('Gold rule (D-03)', 'Gold #BFA02F is 2.6:1 on white. Use it only for badge fills, icons and borders. Text on gold surfaces uses gold-foreground.', 600, 'gold')]);
    const s = sectionWith(page, '01 — Foundations · Colour', wrap, 0, y); y += s.height + 200;
  });
  // Type
  await step('Typography', () => {
    const wrap = col({ gap: 32, name: 'Typography' }, [h1('Typography'), para('Latin: ' + F.enFamily + ' 400/500/600/700. Arabic: ' + F.arFamily + (F.arFamily === 'Tajawal' ? ' (spec fallback — IBM Plex Sans Arabic is primary in code, D-02)' : '') + '. Scale 12 · 14 · 16 · 18 · 20 · 24 · 30. Text styles: EN/* and AR/*.', 1200)]);
    const grid = row({ gap: 48, align: 'MIN', noFlip: true }, [
      col({ gap: 20, w: 640, name: 'EN' }, TYPE_RAMP.map(([nm, size, w]) => col({ gap: 4 }, [T('EN/' + nm + ' · ' + size, { size: 12, color: 'muted-foreground', lh: 'auto' }), T('Find your people at OUST', { size: size, w: w, ar: false, lh: 'auto' })]))),
      col({ gap: 20, w: 640, name: 'AR', align: 'MAX' }, TYPE_RAMP.map(([nm, size, w]) => col({ gap: 4, align: 'MAX' }, [T('AR/' + nm + ' · ' + size, { size: 12, color: 'muted-foreground', lh: 'auto', align: 'RIGHT' }), T('اعثر على زملائك في الجامعة', { size: size, w: w, ar: true, lh: 'auto', align: 'RIGHT' })]))),
    ]);
    add(wrap, [grid, noteCard('Mixed direction', 'Wrap @handles, numbers, dates and Latin names inside Arabic text in a direction-isolated span (<bdi>). Use ar-EG digits and Africa/Cairo time for Arabic dates.', 700, 'teal')]);
    const s = sectionWith(page, '01 — Foundations · Typography', wrap, 0, y); y += s.height + 200;
  });
  // Space, radius, elevation
  await step('Spacing, radius, elevation', () => {
    const sp = col({ gap: 10, name: 'Spacing' }, SPACE.filter(n => n > 0).map(n => row({ gap: 16, align: 'CENTER' }, [T('space/' + n, { size: 14, w: 'm', lh: 'auto' }), rect(n * 4, 16, { fill: 'primary', r: 4 }), T(n * 4 + ' px', { size: 13, color: 'muted-foreground', lh: 'auto' })])));
    const rad = row({ gap: 24 }, Object.keys(RADII).map(k => { const r = rect(96, 96, { fill: 'secondary', r: Math.min(RADII[k], 48) }); r.strokes = [paint('primary')]; r.strokeWeight = 2; return col({ gap: 8, align: 'CENTER' }, [r, T('radius/' + k + ' · ' + RADII[k], { size: 13, lh: 'auto' })]); }));
    const el = row({ gap: 32 }, [['Elevation 1 · cards', SHADOW_SM], ['Elevation 2 · popovers', SHADOW_MD], ['Elevation 3 · sheets', SHADOW_LG]].map(([n, e]) => col({ w: 220, h: 120, r: 16, fill: 'card', pad: 16, effects: e, name: n }, [T(n, { size: 14, w: 'sb', lh: 'auto' })])));
    const wrap = col({ gap: 40, name: 'Space' }, [h1('Spacing, radius and elevation'), para('4 px base. Radii 8 (controls), 12 (buttons, inputs, bubbles), 16 (cards, sheets). Shadows stay soft; borders carry most separation.', 1000), row({ gap: 96, align: 'MIN', noFlip: true }, [sp, col({ gap: 40 }, [rad, el])]),
      noteCard('Grid', 'Mobile 390: 16 px margins, 4-col. Tablet 768: 24 px margins, 8-col. Desktop 1440: sidebar 264 + content 640 + right rail 320, 24 px gutters. Touch targets ≥ 44 px.', 900, 'teal')]);
    const s = sectionWith(page, '01 — Foundations · Space and geometry', wrap, 0, y); y += s.height + 200;
  });
  // Motion
  await step('Motion system', () => {
    const lv = row({ gap: 24, align: 'MIN', noFlip: true }, [
      noteCard('Level 1 · Tactile — every control', 'Press: scale 0.97 + darker fill in 100 ms; release springs back in 160 ms. Hover (desktop): fill shifts in 150 ms. Focus: 3 px ring fades in 150 ms. In Figma, every Button, IconButton, chip and nav item has Hover → Pressed variants wired with While hovering / While pressing.', 440, 'teal'),
      noteCard('Level 2 · Signature moments', 'Reaction pop + burst, message tick morph (clock → ✓ → ✓✓ → teal), Connect morph (Connect → Requested → Connected), RSVP fill sweep, nav pill slide + icon bounce, story progress, toast with Undo countdown.', 440, 'teal'),
      noteCard('Level 3 · Magnetic — desktop only', 'Only 6 CTAs: Join / Register, Create post, Connect (profile hero), RSVP Going, Create group, Publish. Follow pointer within 80 px, max 6 px offset, spring back. Off on touch, in dense lists, admin, and with reduced motion.', 440, 'gold'),
    ]);
    const specRows = [
      ['Button / IconButton / chip', 'press · hover · focus', 'scale 0.97 + fill → pressed; ring fade', '100 ms in, 160 ms spring out; 150 ms hover', 'Colour change only, no scale'],
      ['Bottom nav / sidebar item', 'tap', 'active pill slides; icon bounces −2 px; Android haptic 10 ms', '200 ms spring', 'Pill jumps, no bounce'],
      ['Reaction (Fire, Insight, Same, Talk)', 'tap · long-press', 'icon 1 → 1.25 → 1; 6-particle burst themed per reaction; count rolls; picker fans out (40 ms stagger)', 'spring 420 / 28', 'Colour + count only'],
      ['Message ticks', 'server events', 'clock fades to ✓; 2nd tick slides in; grey → teal when seen', '150 ms each, colour 250 ms', 'Instant swap'],
      ['Message send', 'send', 'bubble rises from composer; composer clears', '200 ms ease-out', 'Fade 150 ms'],
      ['Connect button', 'tap', 'width morph + label crossfade; check draws on Connected', '200–250 ms', 'Crossfade only'],
      ['RSVP control', 'tap', 'segment fill sweeps; count ticker', '200 ms', 'Instant fill'],
      ['Story viewer', 'auto · tap · hold', 'progress bar linear 7 s per image (D-11); next person slides', '250 ms slide', 'Crossfade; bars still advance'],
      ['Sheet / dialog', 'open · close', 'sheet slides up, overlay fades; dialog 0.96 → 1 + fade', '250 / 200 ms', 'Fade 150 ms'],
      ['Shared element', 'navigate', 'avatar → profile header, image → lightbox, event card → detail', '250–300 ms', 'Crossfade'],
      ['Header', 'scroll', 'hides after 8 px down, returns on scroll up', '200 ms', 'Stays visible'],
      ['Toast with Undo', 'optimistic action', 'slides up; 5 s countdown bar; swipe to dismiss', '200 ms', 'Fade; countdown still shown'],
      ['Skeleton', 'loading', 'shimmer sweep', '1.2 s loop', 'Static grey'],
      ['Magnetic CTA (desktop)', 'pointer near', 'translate toward pointer ≤ 6 px', 'spring', 'Disabled'],
      ['List and card entrance', 'screen load · new items', 'items fade + rise 8 px, 30 ms stagger (max 6 items)', '200 ms', 'Fade only'],
      ['Pull to refresh (mobile)', 'pull down', 'roof motif draws and spins; content springs back', 'spring', 'Spinner only'],
      ['Page transitions', 'tab · push · back', 'tabs crossfade + 8 px slide; pushed screens slide in from the reading edge (mirrored in RTL)', '250 ms', 'Crossfade 150 ms'],
      ['Counters (likes, RSVPs, unread)', 'value change', 'digits roll up or down', '200 ms', 'Instant'],
      ['Success moments', 'onboarding done · group full · post published', 'checkmark draws + small gold burst (onboarding finish only)', '300–400 ms', 'Checkmark only'],
    ];
    const wrap = col({ gap: 40, name: 'Motion' }, [h1('Motion and interaction system'), para('Decided with the product owner on 18 Dec 2026: three levels, plus shared-element transitions, Android haptics, hide-on-scroll header and optimistic taps with Undo. Implementation: Motion for React only; every animation checks prefers-reduced-motion.', 1300), lv,
      h2('Motion tokens'), table(['Token', 'Value', 'Use'], MOTION.map(m => [m[0], String(m[1]), m[2]]), [300, 160, 520]),
      h2('Component motion spec'), table(['Component', 'Trigger', 'What moves', 'Timing', 'Reduced motion'], specRows, [300, 200, 520, 260, 260]),
      noteCard('Never animate', 'Layout while typing, text people are reading, admin tables, or anything longer than 300 ms on a direct tap. No parallax, no confetti beyond the onboarding finish, no autoplaying loops.', 900, 'gold')]);
    const s = sectionWith(page, '01 — Foundations · Motion', wrap, 0, y); y += s.height + 200;
  });
  // RTL + a11y
  await step('RTL and accessibility', () => {
    const wrap = col({ gap: 32, name: 'RTL & A11y' }, [h1('Arabic, RTL and accessibility'),
      row({ gap: 24, align: 'MIN', noFlip: true }, [
        noteCard('RTL rules', '• Root sets dir from locale; CSS logical properties only (ms/me, ps/pe).\n• Mirror: back/forward chevrons, reply arrow, progress direction, swipe directions, nav order.\n• Never mirror: media, clocks, check ticks, brand mark, numbers.\n• Language switch shows “ع” in English and “e” in Arabic.', 520, 'teal'),
        noteCard('Accessibility', '• Text contrast ≥ 4.5:1 (see colour section).\n• Touch targets ≥ 44 × 44 px; icon buttons get aria-label in both languages.\n• Visible focus ring on every interactive element.\n• Reactions announce “Fire, 12 reactions, selected”.\n• Message status has text equivalents: Sending, Sent, Delivered, Seen.\n• Reduced motion respected everywhere.', 520, 'teal'),
        noteCard('Product decisions · 19 Dec 2026', '• No invite codes: sign up with email + password → verify email → profile → manual admin approval.\n• Starter plan kept; Tajawal in Figma, IBM Plex Sans Arabic in code.\n• Gold never as text on white.\n• Rejected accounts may resubmit up to 3 times.\n• Account deletion = request + grace period with Cancel.\n• Official-event permission granted separately from the organizer badge.\n• Floating Create (+) on Home and Profile.\n• Android-only haptics. Undo toasts last 5 s.\n• Stories show 7 s per image.\n• Declined connection requests: sender waits 7 days to re-request.\n• Pending screen says “usually within 2 days”.\n• Login: 5 wrong passwords → 15 min pause.\n• Motion: go rich, always with a reduced-motion fallback.', 520, 'gold'),
      noteCard('Four states or it doesn’t ship', 'Every P0 feature has loading (skeleton), empty (calm copy + one action), error (what happened + Retry, input kept) and offline (banner + cached content + disabled actions). See page 03, section States.', 520, 'gold'),
      ])]);
    const s = sectionWith(page, '01 — Foundations · RTL and accessibility', wrap, 0, y); y += s.height + 200;
  });
}
