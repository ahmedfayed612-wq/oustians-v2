// ---------- Builders (used for components AND for raw AR / dark screens) ----------
const L = (en, ar) => (CTX.ar ? ar : en);
const COMP = {};
function useInst(setName) { return CTX.inst && TH === 'light' && !CTX.rtl && COMP[setName]; }
function inst(setName, props) {
  const set = COMP[setName]; if (!set) return null;
  const v = vfind(set, props) || set.defaultVariant || set.children[0];
  return v.createInstance();
}

function spinner(color, size) {
  const e = figma.createEllipse(); e.resize(size || 16, size || 16);
  e.arcData = { startingAngle: 0, endingAngle: 4.4, innerRadius: 0.78 };
  e.fills = [paint(color)]; e.name = 'Spinner'; return e;
}

const BTN = {
  Primary: { Default: ['primary', null, 'primary-foreground'], Hover: ['primary-hover', null, 'primary-foreground'], Pressed: ['primary-pressed', null, 'primary-foreground'] },
  Secondary: { Default: ['secondary', null, 'primary'], Hover: ['secondary-hover', null, 'primary'], Pressed: ['border', null, 'primary'] },
  Outline: { Default: ['card', 'input', 'foreground'], Hover: ['secondary', 'input', 'foreground'], Pressed: ['secondary-hover', 'primary', 'foreground'] },
  Ghost: { Default: [null, null, 'primary'], Hover: ['secondary', null, 'primary'], Pressed: ['secondary-hover', null, 'primary'] },
  Destructive: { Default: ['destructive', null, 'primary-foreground'], Hover: ['destructive', null, 'primary-foreground'], Pressed: ['destructive', null, 'primary-foreground'] },
};
function btnNode(variant, state, label, iconName, o) {
  o = o || {};
  const base = BTN[variant][state] || BTN[variant].Default;
  const [bg, stroke, fg] = base;
  const kids = [];
  if (state === 'Loading') kids.push(spinner(fg, 16));
  else if (iconName) kids.push(icon(iconName, fg, 18));
  kids.push(T(state === 'Loading' ? L('Please wait…', 'لحظة…') : label, { size: 15, w: 'sb', color: fg, lh: 'auto', name: 'label', align: 'CENTER' }));
  const b = row({ h: o.h || 44, pad: [0, o.px || 20], gap: 8, r: 12, fill: bg, stroke: stroke, align: 'CENTER', justify: 'CENTER', name: 'Button' }, kids);
  if (variant === 'Destructive' && state === 'Hover') b.opacity = 0.92;
  if (state === 'Pressed') b.effects = [{ type: 'INNER_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.16 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, visible: true, blendMode: 'NORMAL' }];
  if (state === 'Focus') b.effects = focusRing();
  if (state === 'Disabled' || state === 'Loading') b.opacity = state === 'Disabled' ? 0.42 : 0.85;
  if (o.full) FX.add(b);
  return b;
}
function button(variant, label, o) {
  o = o || {};
  if (useInst('Button')) {
    const i = inst('Button', { Variant: variant, State: 'Default' });
    try { const key = Object.keys(i.componentProperties).find(k => k.indexOf('Label') === 0); if (key) i.setProperties({ [key]: label }); } catch (e) { }
    if (o.full) FX.add(i);
    return i;
  }
  return btnNode(variant, 'Default', label, o.icon, o);
}
function iconBtnNode(style, state, name, o) {
  o = o || {};
  const fill = state === 'Default' ? (style === 'Soft' ? 'secondary' : null) : state === 'Hover' ? 'secondary' : state === 'Pressed' ? 'secondary-hover' : (style === 'Soft' ? 'secondary' : null);
  const b = row({ w: o.size || 40, h: o.size || 40, r: 999, fill: fill, align: 'CENTER', justify: 'CENTER', name: 'IconButton' }, [icon(name || 'bell', o.color || 'foreground', o.icon || 22)]);
  if (state === 'Focus') b.effects = focusRing();
  if (o.badge) { const d = dot(10, 'destructive'); d.strokes = [paint('background')]; d.strokeWeight = 2; abs(b, d, (o.size || 40) - 14, 6); }
  return b;
}
const REACT = { Fire: ['flame', 'نار'], Insight: ['bulb', 'فكرة'], Same: ['same', 'مثلي'], Talk: ['talk', 'نقاش'] };
function reactionNode(kind, state, count) {
  const active = state === 'Active';
  const fg = active ? 'primary-foreground' : 'muted-foreground';
  const n = (count != null ? count : 12) + (active ? 1 : 0);
  return row({ h: 34, pad: [0, 12], gap: 6, r: 999, fill: active ? 'primary' : state === 'Hover' ? 'secondary-hover' : 'muted', align: 'CENTER', name: 'Reaction' }, [
    icon(REACT[kind][0], active ? 'primary-foreground' : 'primary', 18),
    T(CTX.ar ? REACT[kind][1] : kind, { size: 13, w: 'sb', color: active ? 'primary-foreground' : 'foreground', lh: 'auto', name: 'label' }),
    T(String(n), { size: 13, w: 'm', color: fg, lh: 'auto', name: 'count' }),
  ]);
}
function reaction(kind, active, count) {
  if (useInst('Reaction')) return inst('Reaction', { Reaction: kind, State: active ? 'Active' : 'Idle' });
  return reactionNode(kind, active ? 'Active' : 'Idle', count);
}
const STATUS = { Sending: ['clock', 'muted-foreground'], Sent: ['check', 'muted-foreground'], Delivered: ['checks', 'muted-foreground'], Seen: ['checks', 'primary'], Failed: ['alert', 'destructive'] };
function statusNode(st, time, onDark) {
  const [ic, c] = STATUS[st];
  const color = onDark && st !== 'Failed' ? (st === 'Seen' ? 'gold' : 'primary-foreground') : c;
  const kids = [T(time || '10:42', { size: 11, w: 'm', color: onDark ? 'primary-foreground' : 'muted-foreground', lh: 'auto' }), icon(ic, color, 15)];
  if (st === 'Failed') kids.push(T(L('Not sent · Retry', 'لم تُرسل · إعادة'), { size: 11, w: 'sb', color: 'destructive', lh: 'auto' }));
  const r = row({ gap: 4, align: 'CENTER', name: 'Message status' }, kids);
  if (onDark) r.opacity = st === 'Seen' ? 1 : 0.85;
  return r;
}
function connectNode(state) {
  if (state === 'Connect' || state === 'Hover') return btnNode('Primary', state === 'Hover' ? 'Hover' : 'Default', L('Connect', 'تواصل'), 'userPlus');
  if (state === 'Requested') return btnNode('Secondary', 'Default', L('Requested', 'تم الإرسال'), 'clock');
  return btnNode('Outline', 'Default', L('Connected', 'متصلان'), 'userCheck');
}
function rsvpNode(state, going, interested) {
  const seg = (key, labelEn, labelAr, n, ic) => {
    const on = state === key;
    const f = row({ h: 44, pad: [0, 16], gap: 8, r: 10, fill: on ? 'primary' : null, align: 'CENTER', justify: 'CENTER', name: key }, [
      icon(ic, on ? 'primary-foreground' : 'primary', 18),
      T(L(labelEn, labelAr), { size: 14, w: 'sb', color: on ? 'primary-foreground' : 'foreground', lh: 'auto' }),
      T(String(n + (on ? 1 : 0)), { size: 13, w: 'm', color: on ? 'primary-foreground' : 'muted-foreground', lh: 'auto' }),
    ]);
    return fx(f);
  };
  return row({ w: 358, pad: 4, gap: 4, r: 14, fill: 'secondary', name: 'RSVP' }, [seg('Going', 'Going', 'سأحضر', going || 48, 'check'), seg('Interested', 'Interested', 'مهتم', interested || 120, 'star')]);
}
const NAV = [['Home', 'home', 'الرئيسية'], ['Events', 'calendar', 'الفعاليات'], ['Messages', 'message', 'الرسائل'], ['Groups', 'presentation', 'المجموعات'], ['Profile', 'user', 'حسابي']];
function navNode(active) {
  const items = NAV.map(([k, ic, ar]) => {
    const on = k === active;
    const pill = row({ h: 32, pad: [0, 18], r: 999, fill: on ? 'secondary' : null, align: 'CENTER', justify: 'CENTER', name: 'Pill' }, [icon(ic, on ? 'primary' : 'muted-foreground', 22, on ? 2.4 : 2)]);
    if (k === 'Messages') { const b = row({ h: 16, pad: [0, 5], r: 999, fill: 'destructive', align: 'CENTER', name: 'Unread' }, [T('3', { size: 10, w: 'b', color: 'primary-foreground', lh: 'auto', align: 'CENTER' })]); abs(pill, b, 36, 0); }
    return fx(col({ gap: 4, align: 'CENTER', pad: [8, 0], name: k }, [pill, T(L(k, ar), { size: 11, w: on ? 'sb' : 'm', color: on ? 'primary' : 'muted-foreground', lh: 'auto', align: 'CENTER' })]));
  });
  const bar = row({ w: 390, h: 76, pad: [0, 8, 10, 8], fill: 'card', align: 'MIN', name: 'Bottom nav' }, items);
  bar.strokes = [paint('border')]; bar.strokeTopWeight = 1; bar.strokeBottomWeight = 0; bar.strokeLeftWeight = 0; bar.strokeRightWeight = 0;
  return bar;
}
const TONES = [['secondary', 'primary'], ['gold-surface', 'gold-foreground'], ['success-surface', 'success'], ['muted', 'foreground'], ['destructive-surface', 'destructive']];
function avatarNode(size, ring, initials, tone) {
  const t = TONES[(tone || 0) % TONES.length];
  const a = row({ w: size, h: size, r: 999, fill: t[0], align: 'CENTER', justify: 'CENTER', name: 'Avatar', clip: true }, [T(initials || 'MA', { size: Math.round(size * 0.36), w: 'sb', color: t[1], lh: 'auto', align: 'CENTER', ar: false })]);
  if (!ring || ring === 'None') return a;
  const o = row({ w: size + 8, h: size + 8, r: 999, align: 'CENTER', justify: 'CENTER', name: 'Story ring · ' + ring }, [a]);
  o.strokes = [paint(ring === 'Unseen' ? 'primary' : 'border')]; o.strokeWeight = ring === 'Unseen' ? 2.5 : 1.5; o.strokeAlign = 'INSIDE';
  return o;
}
function inputNode(state, label, value, helper) {
  const err = state === 'Error', foc = state === 'Focus';
  const field = row({ h: 48, pad: [0, 14], gap: 8, r: 12, fill: state === 'Disabled' ? 'muted' : 'card', stroke: err ? 'destructive' : foc ? 'ring' : 'input', sw: foc || err ? 2 : 1, align: 'CENTER', name: 'Field' }, [
    fx(T(value || L('you@example.com', 'name@example.com'), { size: 15, color: state === 'Default' || state === 'Disabled' ? 'muted-foreground' : 'foreground', lh: 'auto', name: 'value' })),
    err ? icon('alert', 'destructive', 18) : null,
  ]);
  if (foc) field.effects = focusRing();
  fx(field);
  const c = col({ w: 358, gap: 6, name: 'Input', opacity: state === 'Disabled' ? 0.6 : 1 }, [
    T(label || L('Email', 'البريد الإلكتروني'), { size: 14, w: 'm', lh: 'auto', name: 'label' }),
    field,
    helper || err ? T(helper || L('This email already has an account. Log in or reset your password.', 'هذا البريد مسجّل بالفعل. سجّل الدخول أو أعد تعيين كلمة المرور.'), { size: 12, w: 'm', color: err ? 'destructive' : 'muted-foreground', fill: true, name: 'helper' }) : null,
  ]);
  return c;
}
const BADGE = { Student: ['secondary', 'primary', null, 'طالب'], Faculty: ['secondary', 'primary', null, 'هيئة تدريس'], Staff: ['secondary', 'primary', null, 'موظف'], Organizer: ['gold-surface', 'gold-foreground', 'verified', 'منظم موثّق'], Official: ['gold-surface', 'gold-foreground', 'verified', 'رسمي'], Verified: [null, 'primary', 'verified', ''] };
function badgeNode(type) {
  const [bg, fg, ic, ar] = BADGE[type];
  if (type === 'Verified') return icon('verified', 'primary', 18);
  return row({ h: 22, pad: [0, 8], gap: 4, r: 999, fill: bg, align: 'CENTER', name: 'Badge · ' + type }, [ic ? icon(ic, type === 'Official' || type === 'Organizer' ? 'gold' : fg, 14) : null, T(CTX.ar ? ar : type, { size: 11, w: 'sb', color: fg, lh: 'auto' })]);
}
function switchNode(on) {
  const s = row({ w: 48, h: 28, pad: 3, r: 999, fill: on ? 'primary' : 'input', align: 'CENTER', justify: on ? 'MAX' : 'MIN', name: 'Switch' }, [(() => { const k = dot(22, 'card'); k.effects = SHADOW_SM; return k; })()]);
  return s;
}
function checkboxNode(on) { return row({ w: 22, h: 22, r: 6, fill: on ? 'primary' : 'card', stroke: on ? 'primary' : 'input', sw: 1.5, align: 'CENTER', justify: 'CENTER', name: 'Checkbox' }, [on ? icon('check', 'primary-foreground', 16, 3) : null]); }
function tabsNode(labels, active) {
  return row({ pad: 4, gap: 4, r: 12, fill: 'muted', name: 'Tabs', w: 358 }, labels.map((l, i) => fx(row({ h: 36, r: 9, fill: i === active ? 'card' : null, align: 'CENTER', justify: 'CENTER', name: 'Tab ' + (i + 1), effects: i === active ? SHADOW_SM : [] }, [T(l, { size: 14, w: i === active ? 'sb' : 'm', color: i === active ? 'foreground' : 'muted-foreground', lh: 'auto', align: 'CENTER' })]))));
}
function toastNode(type) {
  const msg = type === 'Undo' ? L('Connection removed', 'تمت إزالة الاتصال') : type === 'Error' ? L('Couldn’t save RSVP', 'تعذّر حفظ الحضور') : L('Post published', 'تم النشر');
  const action = type === 'Undo' ? L('Undo', 'تراجع') : type === 'Error' ? L('Retry', 'إعادة') : null;
  const t = col({ w: 358, r: 14, fill: 'inverse', name: 'Toast', clip: true, effects: SHADOW_MD }, [
    row({ pad: [14, 16], gap: 12, align: 'CENTER', justify: 'SPACE_BETWEEN', fill_: true, name: 'Body' }, [
      row({ gap: 10, align: 'CENTER' }, [icon(type === 'Error' ? 'alert' : 'check', type === 'Error' ? 'destructive' : 'gold', 18), T(msg, { size: 14, w: 'm', color: 'inverse-foreground', lh: 'auto' })]),
      action ? T(action, { size: 14, w: 'b', color: 'gold', lh: 'auto' }) : null,
    ]),
    type === 'Undo' ? fx(rect(238, 3, { fill: 'gold', name: 'Countdown 5 s' })) : null,
  ]);
  return t;
}
function bubbleNode(o) {
  const mine = !!o.mine;
  const align = (mine !== CTX.rtl) ? 'MAX' : 'MIN';
  const inner = [];
  if (o.reply) inner.push(row({ pad: [6, 10], r: 8, fill: mine ? 'primary-hover' : 'muted', name: 'Quoted reply' }, [T(o.reply, { size: 12, color: mine ? 'primary-foreground' : 'muted-foreground', width: 200 })]));
  if (o.tomb) inner.push(row({ gap: 6, align: 'CENTER' }, [icon('trash', 'muted-foreground', 14), T(L('Message deleted', 'تم حذف الرسالة'), { size: 14, color: 'muted-foreground', lh: 'auto' })]));
  else inner.push(T(o.text, { size: 15, color: mine ? 'primary-foreground' : 'foreground', width: Math.min(250, Math.max(60, o.text.length * 8)) }));
  const meta = [];
  if (o.edited) meta.push(T(L('edited', 'معدّلة'), { size: 11, color: mine ? 'primary-foreground' : 'muted-foreground', lh: 'auto' }));
  if (mine && o.status) meta.push(useInst('Message status') && !o.noInst ? inst('Message status', { Status: o.status, Surface: 'On primary' }) : statusNode(o.status, o.time, true));
  else meta.push(T(o.time || '10:40', { size: 11, color: 'muted-foreground', lh: 'auto' }));
  inner.push(row({ gap: 6, align: 'CENTER', name: 'Meta' }, meta));
  const b = col({ pad: [10, 14], gap: 6, r: 16, fill: o.tomb ? 'muted' : (mine ? 'primary' : 'card'), stroke: mine || o.tomb ? null : 'border', name: mine ? 'Bubble · mine' : 'Bubble · theirs', align: 'MIN' }, inner);
  if (mine) b.bottomRightRadius = CTX.rtl ? 16 : 4; else b.bottomLeftRadius = CTX.rtl ? 16 : 4;
  const wrapKids = [b];
  if (o.react) wrapKids.push(row({ pad: [2, 6], r: 999, fill: 'card', stroke: 'border', gap: 2, name: 'Emoji reaction' }, [T(o.react, { size: 12, lh: 'auto', ar: false })]));
  return fx(col({ gap: -6, align: align, name: 'Message' }, wrapKids));
}
function headerNode(o) {
  o = o || {};
  const logo = row({ gap: 8, align: 'CENTER', name: 'Oustians mark' }, [roof(30, 'primary', 'gold'), T('Oustians', { size: 20, w: 'b', color: 'primary', lh: 'auto', ar: false })]);
  const lang = row({ w: 36, h: 36, r: 999, stroke: 'border', align: 'CENTER', justify: 'CENTER', name: 'Language switch' }, [T(CTX.ar ? 'e' : 'ع', { size: 16, w: 'b', color: 'primary', lh: 'auto', align: 'CENTER', ar: !CTX.ar })]);
  const right = row({ gap: 2, align: 'CENTER', name: 'Actions' }, [iconBtnNode('Ghost', 'Default', 'search'), lang, iconBtnNode('Ghost', 'Default', 'moon'), iconBtnNode('Ghost', 'Default', 'bell', { badge: true })]);
  const h = row({ w: o.w || 390, h: 60, pad: [0, 12, 0, 16], fill: 'background', align: 'CENTER', justify: 'SPACE_BETWEEN', name: 'Header' }, [o.title ? T(o.title, { size: 20, w: 'b', lh: 'auto' }) : logo, right]);
  return h;
}
function topBar(title, o) {
  o = o || {};
  return row({ w: 390, h: 56, pad: [0, 8], fill: o.fill || 'background', align: 'CENTER', justify: 'SPACE_BETWEEN', name: 'Top bar' }, [
    iconBtnNode('Ghost', 'Default', o.close ? 'close' : 'left'), T(title, { size: 17, w: 'sb', lh: 'auto', align: 'CENTER' }), o.right || row({ w: 40, h: 40 }, []),
  ]);
}
function postNode(o) {
  const head = row({ gap: 10, align: 'CENTER', fill_: true, name: 'Author' }, [
    avatarNode(40, 'None', o.initials, o.tone),
    fx(col({ gap: 2, name: 'Who' }, [
      row({ gap: 6, align: 'CENTER' }, [T(o.name, { size: 15, w: 'sb', lh: 'auto' }), o.verified ? badgeNode('Verified') : null, o.badge ? badgeNode(o.badge) : null]),
      T(o.meta, { size: 12, color: 'muted-foreground', lh: 'auto' }),
    ])),
    icon('more', 'muted-foreground', 20),
  ]);
  const kids = [head, T(o.text, { size: 15, fill: true, name: 'Body' })];
  if (o.images) {
    const g = row({ gap: 4, r: 12, clip: true, fill_: true, name: 'Media grid · 2' }, [fx(rect(10, 190, { fill: 'secondary' })), fx(rect(10, 190, { fill: 'gold-surface' }))]);
    const m1 = roof(90, 'primary', 'gold'); abs(g, m1, 40, 120); const m2 = roof(70, 'gold', 'primary'); abs(g, m2, 230, 140);
    kids.push(g);
  }
  const reacts = ['Fire', 'Insight', 'Same', 'Talk'].map((k, i) => reaction(k, o.active === k, [24, 9, 15, 4][i]));
  kids.push(row({ gap: 6, align: 'CENTER', fill_: true, name: 'Reaction bar' }, reacts));
  kids.push(row({ gap: 16, align: 'CENTER', name: 'Footer' }, [row({ gap: 6, align: 'CENTER' }, [icon('message', 'muted-foreground', 16), T(L(o.comments + ' comments', o.comments + ' تعليقات'), { size: 13, color: 'muted-foreground', lh: 'auto' })]), row({ gap: 6, align: 'CENTER' }, [icon('flag', 'muted-foreground', 16), T(L('Report', 'إبلاغ'), { size: 13, color: 'muted-foreground', lh: 'auto' })])]));
  return col({ w: o.w || 358, pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', name: 'Post card', effects: SHADOW_SM }, kids);
}
function eventNode(o) {
  const cover = row({ h: 132, r: 0, fill: 'primary', clip: true, fill_: true, name: 'Cover', pad: 12, align: 'MIN' }, [o.official ? badgeNode('Official') : null]);
  const r1 = roof(220, 'primary-hover', 'gold'); abs(cover, r1, 150, 50);
  const info = col({ pad: 16, gap: 8, fill_: true, name: 'Info' }, [
    T(o.cat || L('Workshop', 'ورشة عمل'), { size: 12, w: 'sb', color: 'primary', lh: 'auto' }),
    T(o.title, { size: 17, w: 'b', fill: true }),
    row({ gap: 6, align: 'CENTER' }, [icon('calendar', 'muted-foreground', 16), T(o.date, { size: 13, color: 'muted-foreground', lh: 'auto' })]),
    row({ gap: 6, align: 'CENTER' }, [icon('pin', 'muted-foreground', 16), T(o.place, { size: 13, color: 'muted-foreground', lh: 'auto' })]),
    row({ gap: 8, align: 'CENTER', name: 'Attendees' }, [row({ gap: -8, noFlip: true }, [avatarNode(24, 'None', 'NH', 0), avatarNode(24, 'None', 'OK', 1), avatarNode(24, 'None', 'SR', 2)]), T(L(o.going + ' going · ' + o.interested + ' interested', o.going + ' سيحضرون · ' + o.interested + ' مهتم'), { size: 12, w: 'm', color: 'muted-foreground', lh: 'auto' })]),
  ]);
  return col({ w: o.w || 358, r: 16, fill: 'card', stroke: 'border', clip: true, name: 'Event card', effects: SHADOW_SM }, [cover, info]);
}
function convNode(o) {
  return row({ w: o.w || 390, h: 76, pad: [0, 16], gap: 12, align: 'CENTER', name: 'Conversation row', fill: o.unread ? 'card' : null }, [
    avatarNode(48, 'None', o.initials, o.tone),
    fx(col({ gap: 2 }, [row({ gap: 6, align: 'CENTER' }, [T(o.name, { size: 15, w: o.unread ? 'b' : 'sb', lh: 'auto' }), o.muted ? T(L('Muted', 'مكتوم'), { size: 11, color: 'muted-foreground', lh: 'auto' }) : null]), T(o.preview, { size: 13, color: o.unread ? 'foreground' : 'muted-foreground', w: o.unread ? 'm' : 'r', lh: 'auto' })])),
    col({ gap: 6, align: 'MAX' }, [T(o.time, { size: 12, color: o.unread ? 'primary' : 'muted-foreground', w: 'm', lh: 'auto' }), o.unread ? row({ h: 20, pad: [0, 7], r: 999, fill: 'primary', align: 'CENTER' }, [T(String(o.unread), { size: 11, w: 'b', color: 'primary-foreground', lh: 'auto' })]) : (o.status ? statusNode(o.status, '', false) : null)]),
  ]);
}
function notifNode(o) {
  return row({ w: o.w || 390, pad: [14, 16], gap: 12, align: 'MIN', fill: o.read ? null : 'secondary', name: 'Notification row' }, [
    row({ w: 8, h: 40, align: 'CENTER' }, [o.read ? null : dot(8, 'primary')]),
    avatarNode(40, 'None', o.initials, o.tone),
    fx(col({ gap: 4 }, [T(o.text, { size: 14, w: o.read ? 'r' : 'm', fill: true }), T(o.time, { size: 12, color: 'muted-foreground', lh: 'auto' })])),
    o.icon ? icon(o.icon, 'primary', 18) : null,
  ]);
}
function emptyNode(title, body, cta) {
  return col({ w: 358, pad: [40, 24], gap: 12, r: 16, fill: 'card', stroke: 'border', align: 'CENTER', name: 'Empty state' }, [roof(120, 'secondary-hover', 'gold'), T(title, { size: 18, w: 'b', align: 'CENTER', lh: 'auto' }), T(body, { size: 14, color: 'muted-foreground', align: 'CENTER', width: 290 }), cta ? btnNode('Primary', 'Default', cta, 'plus') : null]);
}
function offlineNode(w) { return row({ w: w || 390, pad: [10, 16], gap: 10, fill: 'gold-surface', align: 'CENTER', name: 'Offline banner' }, [icon('wifiOff', 'gold-foreground', 18), fx(T(L('You’re offline. Showing saved posts — actions will send when you’re back.', 'أنت غير متصل. نعرض المحتوى المحفوظ وسيتم الإرسال عند عودة الاتصال.'), { size: 13, w: 'm', color: 'gold-foreground', fill: true }))]); }
function skeletonNode() {
  const bar = (w, h) => rect(w, h, { fill: 'muted', r: 6 });
  return col({ w: 358, pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', name: 'Skeleton · post' }, [row({ gap: 10, align: 'CENTER' }, [(() => { const e = dot(40, 'muted'); return e; })(), col({ gap: 6 }, [bar(140, 12), bar(90, 10)])]), bar(326, 12), bar(280, 12), bar(326, 160), row({ gap: 6 }, [bar(70, 30), bar(70, 30), bar(70, 30), bar(70, 30)])]);
}
function fabNode(state) { const f = row({ w: 56, h: 56, r: 18, fill: state === 'Pressed' ? 'primary-pressed' : 'primary', align: 'CENTER', justify: 'CENTER', name: 'Create button', effects: SHADOW_MD }, [icon('plus', 'primary-foreground', 26, 2.4)]); return f; }

// ---------- Component library page ----------
function makeSet(name, axes, build, parent, x, y, desc) {
  const keys = Object.keys(axes);
  let combos = [[]];
  for (const k of keys) { const nx = []; for (const c of combos) for (const v of axes[k]) nx.push(c.concat([[k, v]])); combos = nx; }
  const comps = [];
  for (const c of combos) {
    const props = {}; for (const [k, v] of c) props[k] = v;
    const n = build(props);
    figma.currentPage.appendChild(n);
    const comp = figma.createComponentFromNode(n);
    comp.name = c.map(([k, v]) => k + '=' + v).join(', ');
    comps.push({ comp, props });
  }
  const set = figma.combineAsVariants(comps.map(c => c.comp), parent);
  set.name = name; if (desc) set.description = desc;
  const lastK = keys[keys.length - 1], colVals = axes[lastK], rowKeys = keys.slice(0, -1);
  const rowIndex = p => { let i = 0; for (const k of rowKeys) i = i * axes[k].length + axes[k].indexOf(p[k]); return i; };
  const colW = Math.max.apply(null, comps.map(c => c.comp.width)) + 32;
  const rowH = {}; for (const c of comps) { const r = rowIndex(c.props); rowH[r] = Math.max(rowH[r] || 0, c.comp.height); }
  const nRows = Math.max.apply(null, Object.keys(rowH).map(Number)) + 1;
  const rowY = {}; let yy = 32; for (let r = 0; r < nRows; r++) { rowY[r] = yy; yy += (rowH[r] || 0) + 32; }
  for (const c of comps) { c.comp.x = 32 + colVals.indexOf(c.props[lastK]) * colW; c.comp.y = rowY[rowIndex(c.props)]; }
  set.resizeWithoutConstraints(32 + colVals.length * colW, yy);
  set.x = x; set.y = y;
  set.fills = [paint('background')]; set.strokes = [rawPaint('#9747FF')]; set.dashPattern = [6, 4]; set.cornerRadius = 16;
  COMP[name] = set;
  return set;
}
function textProp(set, prop, def, nodeName) {
  try {
    const key = set.addComponentProperty(prop, 'TEXT', def);
    for (const c of set.children) { const t = c.findOne(n => n.type === 'TEXT' && n.name === nodeName); if (t) t.componentPropertyReferences = { characters: key }; }
  } catch (e) { ERR.push('Text property ' + prop + ' on ' + set.name + ': ' + e.message); }
}
let CY = 0;
async function compSection(page, title, desc, motion, fn) {
  return step('Component · ' + title, async () => {
    const s = figma.createSection(); page.appendChild(s); s.name = '02 — ' + title; s.x = 0; s.y = CY;
    const head = col({ gap: 8, name: 'Doc' }, [h1(title, { size: 32 }), para(desc, 1100), motion ? T('Motion · ' + motion, { size: 15, w: 'm', color: 'primary', width: 1100 }) : null]);
    s.appendChild(head); head.x = 80; head.y = 80;
    await fn(s, 80, 80 + head.height + 40);
    let w = 0, h = 0; for (const c of s.children) { w = Math.max(w, c.x + c.width); h = Math.max(h, c.y + c.height); }
    s.resizeWithoutConstraints(w + 80, h + 80);
    CY += s.height + 160;
  });
}

async function buildComponents(page) {
  CY = 0; TH = 'light'; CTX.rtl = false; CTX.ar = false; CTX.inst = true;
  await compSection(page, 'Button', 'Primary for the one main action per view; Secondary for supporting actions; Outline on busy surfaces; Ghost for low-emphasis; Destructive only after confirmation copy. Height 44 (touch-safe), radius 12, label 15/600. Text property “Label”.', 'Default → Hover (while hovering, 150 ms) → Pressed (while pressing, 100 ms; build adds scale 0.97 in code). Focus shows a 3 px ring. Loading keeps width and swaps in a spinner.', async (s, x, y) => {
    const set = makeSet('Button', { Variant: ['Primary', 'Secondary', 'Outline', 'Ghost', 'Destructive'], State: ['Default', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Loading'] }, p => btnNode(p.Variant, p.State, 'Button'), s, x, y, 'shadcn Button + Motion whileTap {scale:0.97}. Magnetic wrapper only on the 6 desktop hero CTAs.');
    textProp(set, 'Label', 'Button', 'label');
    for (const v of ['Primary', 'Secondary', 'Outline', 'Ghost', 'Destructive']) {
      const d = vfind(set, { Variant: v, State: 'Default' }), h = vfind(set, { Variant: v, State: 'Hover' }), pr = vfind(set, { Variant: v, State: 'Pressed' });
      await react(d, [changeTo(h.id, 'ON_HOVER', 0.15), changeTo(pr.id, 'ON_PRESS', 0.1)]);
      await react(h, [changeTo(pr.id, 'ON_PRESS', 0.1)]);
    }
  });
  await compSection(page, 'Icon button', '40 px visual, 44 px hit area. Always has an aria-label in both languages. Header uses Ghost; floating contexts use Soft.', 'Same tactile rules as Button.', async (s, x, y) => {
    const set = makeSet('Icon button', { Style: ['Ghost', 'Soft'], State: ['Default', 'Hover', 'Pressed', 'Focus'] }, p => iconBtnNode(p.Style, p.State, 'bell'), s, x, y);
    for (const st of ['Ghost', 'Soft']) { const d = vfind(set, { Style: st, State: 'Default' }), h = vfind(set, { Style: st, State: 'Hover' }), pr = vfind(set, { Style: st, State: 'Pressed' }); await react(d, [changeTo(h.id, 'ON_HOVER', 0.15), changeTo(pr.id, 'ON_PRESS', 0.1)]); await react(h, [changeTo(pr.id, 'ON_PRESS', 0.1)]); }
    const fab = makeSet('Create button', { State: ['Default', 'Pressed'] }, p => fabNode(p.State), s, x + set.width + 48, y, 'Floating Create (+) above the bottom nav on Home and Profile (D-08). Opens post · story · event · group. Magnetic on desktop.');
    await react(vfind(fab, { State: 'Default' }), [changeTo(vfind(fab, { State: 'Pressed' }).id, 'ON_PRESS', 0.1)]);
  });
  await compSection(page, 'Reactions', 'Exactly four: Fire, Insight, Same, Talk. One per person per post or comment. Tapping another replaces it; tapping the active one removes it. Long-press opens the picker.', 'Tap → icon pops 1 → 1.25 → 1 with a spring and a small themed burst; count rolls. Prototype: click toggles Idle ↔ Active.', async (s, x, y) => {
    const set = makeSet('Reaction', { Reaction: ['Fire', 'Insight', 'Same', 'Talk'], State: ['Idle', 'Hover', 'Active'] }, p => reactionNode(p.Reaction, p.State, 12), s, x, y);
    for (const r of ['Fire', 'Insight', 'Same', 'Talk']) {
      const i = vfind(set, { Reaction: r, State: 'Idle' }), h = vfind(set, { Reaction: r, State: 'Hover' }), a = vfind(set, { Reaction: r, State: 'Active' });
      await react(i, [changeTo(h.id, 'ON_HOVER', 0.12), changeTo(a.id, 'ON_CLICK', 0.3, { type: 'BOUNCY' })]);
      await react(h, [changeTo(a.id, 'ON_CLICK', 0.3, { type: 'BOUNCY' })]);
      await react(a, [changeTo(i.id, 'ON_CLICK', 0.15)]);
    }
  });
  await compSection(page, 'Message status', 'Clock = sending · ✓ = sent · grey ✓✓ = delivered · teal ✓✓ = seen (only when the message is actually on the recipient’s screen) · Failed = Not sent · Retry. Exact times live in the message-info panel.', 'Prototype plays the real sequence automatically: Sending → Sent → Delivered → Seen (after-delay triggers). Failed → click → Sending.', async (s, x, y) => {
    const set = makeSet('Message status', { Surface: ['On card', 'On primary'], Status: ['Sending', 'Sent', 'Delivered', 'Seen', 'Failed'] }, p => { const r = statusNode(p.Status, '10:42', p.Surface === 'On primary'); if (p.Surface === 'On primary') { const w = row({ pad: [6, 10], r: 10, fill: 'primary' }, [r]); return w; } return r; }, s, x, y);
    for (const sf of ['On card', 'On primary']) {
      const g = st => vfind(set, { Surface: sf, Status: st });
      await react(g('Sending'), [changeTo(g('Sent').id, 'AFTER_TIMEOUT', 0.15, null, { timeout: 800 })]);
      await react(g('Sent'), [changeTo(g('Delivered').id, 'AFTER_TIMEOUT', 0.15, null, { timeout: 900 })]);
      await react(g('Delivered'), [changeTo(g('Seen').id, 'AFTER_TIMEOUT', 0.25, null, { timeout: 1400 })]);
      await react(g('Failed'), [changeTo(g('Sending').id, 'ON_CLICK', 0.15)]);
    }
  });
  await compSection(page, 'Connect and RSVP', 'Connect morphs through its states in place, so the button never jumps. RSVP is a two-option control: tap the active option again to remove the RSVP.', 'Connect: click → Requested; Requested waits 2.5 s then shows Connected (simulated acceptance) or click to withdraw. RSVP: each segment switches variant; counts update optimistically.', async (s, x, y) => {
    const c = makeSet('Connect button', { State: ['Connect', 'Hover', 'Requested', 'Connected'] }, p => connectNode(p.State), s, x, y, 'Magnetic on desktop profile hero.');
    const g = st => vfind(c, { State: st });
    await react(g('Connect'), [changeTo(g('Hover').id, 'ON_HOVER', 0.15), changeTo(g('Requested').id, 'ON_CLICK', 0.22)]);
    await react(g('Hover'), [changeTo(g('Requested').id, 'ON_CLICK', 0.22)]);
    await react(g('Requested'), [changeTo(g('Connect').id, 'ON_CLICK', 0.2), changeTo(g('Connected').id, 'AFTER_TIMEOUT', 0.25, null, { timeout: 2500 })]);
    const r = makeSet('RSVP', { State: ['None', 'Going', 'Interested'] }, p => rsvpNode(p.State, 48, 120), s, x, y + c.height + 48);
    for (const st of ['None', 'Going', 'Interested']) {
      const v = vfind(r, { State: st });
      const gs = v.findOne(n => n.name === 'Going'), is = v.findOne(n => n.name === 'Interested');
      await react(gs, [changeTo(vfind(r, { State: st === 'Going' ? 'None' : 'Going' }).id, 'ON_CLICK', 0.2)]);
      await react(is, [changeTo(vfind(r, { State: st === 'Interested' ? 'None' : 'Interested' }).id, 'ON_CLICK', 0.2)]);
    }
  });
  await compSection(page, 'Navigation', 'Mobile bottom nav: Home, Events, Messages, Groups, Profile. Notifications are never a tab — the bell sits in the header. Header shows Oustians mark, search, ‘ع / e’, theme and bell.', 'Tab tap: pill slides to the new tab and the icon bounces 2 px (200 ms spring). Header hides on scroll down and returns on scroll up.', async (s, x, y) => {
    const n = makeSet('Bottom nav', { Active: NAV.map(a => a[0]) }, p => navNode(p.Active), s, x, y);
    for (const [k] of NAV) { const v = vfind(n, { Active: k }); for (const [k2] of NAV) { const item = v.findOne(m => m.name === k2 && m.type === 'FRAME'); if (item && k2 !== k) await react(item, [changeTo(vfind(n, { Active: k2 }).id, 'ON_CLICK', 0.2, { type: 'GENTLE' })]); } }
    const hdr = headerNode(); s.appendChild(hdr); const hc = figma.createComponentFromNode(hdr); hc.name = 'Header · mobile'; hc.x = x; hc.y = y + n.height + 48; COMP['Header'] = hc;
  });
  await compSection(page, 'Identity', 'Avatars with story rings (teal = new story, grey = seen). Badges show verified identity only — a badge never grants permission. Organizer and Official use gold surfaces with dark gold text.', 'Avatar → profile header uses a shared-element transition (250 ms).', async (s, x, y) => {
    const a = makeSet('Avatar', { Ring: ['None', 'Unseen', 'Seen'], Size: ['32', '40', '56', '96'] }, p => avatarNode(Number(p.Size), p.Ring, 'MA', 0), s, x, y);
    makeSet('Badge', { Type: ['Student', 'Faculty', 'Staff', 'Organizer', 'Official', 'Verified'] }, p => { const b = badgeNode(p.Type); if (b.type === 'FRAME') return b; const w = row({}, [b]); return w; }, s, x, y + a.height + 48);
  });
  await compSection(page, 'Form controls', 'Inputs keep what people typed when there is an error. Error text says what happened and what to do. Labels are always visible (no placeholder-only fields).', 'Focus ring fades in (150 ms). Switch thumb slides (150 ms). Checkbox tick draws (120 ms).', async (s, x, y) => {
    const i = makeSet('Input', { State: ['Default', 'Focus', 'Filled', 'Error', 'Disabled'] }, p => inputNode(p.State, 'Email', p.State === 'Filled' || p.State === 'Focus' ? 'mariam.adel@example.com' : p.State === 'Error' ? 'mariam.adel@example.com' : null, p.State === 'Error' ? null : (p.State === 'Default' ? 'Use the email you’ll check for verification.' : null)), s, x, y);
    textProp(i, 'Label', 'Email', 'label');
    const sw = makeSet('Switch', { State: ['Off', 'On'] }, p => switchNode(p.State === 'On'), s, x, y + i.height + 48);
    await react(vfind(sw, { State: 'Off' }), [changeTo(vfind(sw, { State: 'On' }).id, 'ON_CLICK', 0.15)]);
    await react(vfind(sw, { State: 'On' }), [changeTo(vfind(sw, { State: 'Off' }).id, 'ON_CLICK', 0.15)]);
    const cb = makeSet('Checkbox', { State: ['Off', 'On'] }, p => checkboxNode(p.State === 'On'), s, x + sw.width + 48, y + i.height + 48);
    await react(vfind(cb, { State: 'Off' }), [changeTo(vfind(cb, { State: 'On' }).id, 'ON_CLICK', 0.12)]);
    await react(vfind(cb, { State: 'On' }), [changeTo(vfind(cb, { State: 'Off' }).id, 'ON_CLICK', 0.12)]);
    const tb = makeSet('Tabs', { Active: ['1', '2', '3'] }, p => tabsNode(['Upcoming', 'Official', 'Past'], Number(p.Active) - 1), s, x + sw.width + cb.width + 96, y + i.height + 48);
    for (const a of ['1', '2', '3']) { const v = vfind(tb, { Active: a }); for (const b of ['1', '2', '3']) { if (a === b) continue; const t = v.findOne(n => n.name === 'Tab ' + b); if (t) await react(t, [changeTo(vfind(tb, { Active: b }).id, 'ON_CLICK', 0.2)]); } }
  });
  await compSection(page, 'Feedback', 'Toasts confirm optimistic actions and offer Undo for 5 s (remove connection, leave group, withdraw request). Errors offer Retry and keep input. Offline banner appears under the header.', 'Toast slides up 200 ms; countdown bar runs 5 s. Skeleton shimmer 1.2 s (static with reduced motion).', async (s, x, y) => {
    const t = makeSet('Toast', { Type: ['Undo', 'Error', 'Success'] }, p => toastNode(p.Type), s, x, y);
    const o = offlineNode(390); s.appendChild(o); const oc = figma.createComponentFromNode(o); oc.name = 'Offline banner'; oc.x = x; oc.y = y + t.height + 48; COMP['Offline banner'] = oc;
    const sk = skeletonNode(); s.appendChild(sk); const sc = figma.createComponentFromNode(sk); sc.name = 'Skeleton · post'; sc.x = x + 440; sc.y = y + t.height + 48; COMP['Skeleton'] = sc;
    const em = emptyNode('No posts yet', 'Connect with classmates to fill your feed. Start with people from your faculty.', 'Find people'); s.appendChild(em); const ec = figma.createComponentFromNode(em); ec.name = 'Empty state'; ec.x = x + 840; ec.y = y + t.height + 48; COMP['Empty'] = ec;
  });
  await compSection(page, 'Content cards', 'Post card (reactions are nested Reaction instances, so they work in prototypes), event card, conversation row and notification row.', 'Event card → detail and image → lightbox use shared-element transitions. Rows press like buttons.', async (s, x, y) => {
    const p = postNode({ name: 'Mariam Adel', initials: 'MA', meta: '@mariam · Engineering ’27 · 2h', text: 'Our robotics team just qualified for the national finals! Huge thanks to everyone who stayed late in the lab this week.', images: true, verified: true, badge: 'Student', comments: 8, active: 'Fire' });
    s.appendChild(p); const pc = figma.createComponentFromNode(p); pc.name = 'Post card'; pc.x = x; pc.y = y; COMP['Post card'] = pc;
    const e = makeSet('Event card', { Official: ['Yes', 'No'] }, q => eventNode({ title: q.Official === 'Yes' ? 'Career fair: meet 30 employers' : 'Study jam: Data Structures', date: 'Thu 24 Dec · 2:00 PM', place: 'Venue (sample)', official: q.Official === 'Yes', going: 48, interested: 120 }), s, x + 420, y);
    const cr = makeSet('Conversation row', { Unread: ['Yes', 'No'] }, q => convNode(q.Unread === 'Yes' ? { name: 'Omar Khaled', initials: 'OK', tone: 1, preview: 'Are we presenting first on Sunday?', time: '10:42', unread: 2 } : { name: 'Salma Reda', initials: 'SR', tone: 2, preview: 'You: Sent the slides 👍', time: 'Yesterday', status: 'Seen' }), s, x + 420 + e.width + 48, y);
    makeSet('Notification row', { Read: ['No', 'Yes'] }, q => notifNode({ text: 'Nour Hassan reacted Fire to your post', initials: 'NH', time: '5 min ago', read: q.Read === 'Yes', icon: 'flame' }), s, x + 420 + e.width + 48, y + cr.height + 48);
  });
}
