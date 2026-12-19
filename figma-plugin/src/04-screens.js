// ---------- Screens ----------
function screen(id, title, o) { o = o || {}; return box('v', { w: o.w || 390, h: o.h || 844, fill: o.fill || 'background', clip: true, name: id + ' · ' + title + (TH === 'dark' ? ' · Dark' : '') + (CTX.ar ? ' · AR' : '') }); }
function bodyOf(f, kids, o) { o = o || {}; const b = col({ gap: o.gap == null ? 16 : o.gap, pad: o.pad || [8, 16, 110, 16], name: 'Body' }, kids); add(f, [fx(b)]); return b; }
function nav(f, active) { const n = useInst('Bottom nav') ? inst('Bottom nav', { Active: active }) : navNode(active); abs(f, n, 0, f.height - 76); return n; }
function sectionTitle(t, action) { return row({ gap: 8, align: 'CENTER', justify: 'SPACE_BETWEEN', fill_: true, name: 'Section title' }, [T(t, { size: 17, w: 'b', lh: 'auto' }), action ? T(action, { size: 14, w: 'sb', color: 'primary', lh: 'auto' }) : null]); }
function input(state, label, value, helper) { return fx(inputNode(state, label, value, helper)); }

function sLogin() {
  const f = screen('AUTH-01', 'Login');
  const hero = col({ gap: 12, pad: [56, 24, 8, 24], align: CTX.rtl ? 'MAX' : 'MIN', name: 'Hero' }, [roof(88, 'primary', 'gold'), T('Oustians', { size: 34, w: 'b', color: 'primary', lh: 'auto', ar: false }), T(L('The verified OUST community — classmates, events and study groups in one place.', 'مجتمع جامعة العبور الموثّق — زملاؤك والفعاليات ومجموعات الدراسة في مكان واحد.'), { size: 16, color: 'muted-foreground', width: 330 })]);
  add(f, [fx(hero)]);
  const login = button('Primary', L('Log in', 'تسجيل الدخول'), { full: true });
  const invite = button('Outline', L('Create an account', 'إنشاء حساب'), { full: true });
  bodyOf(f, [input('Filled', L('Email', 'البريد الإلكتروني'), 'mariam.adel@example.com'), input('Focus', L('Password', 'كلمة المرور'), '••••••••••'), T(L('Forgot password?', 'نسيت كلمة المرور؟'), { size: 14, w: 'sb', color: 'primary', lh: 'auto' }), login,
    row({ gap: 12, align: 'CENTER', fill_: true }, [fx(rect(10, 1, { fill: 'border' })), T(L('New to Oustians?', 'جديد على Oustians؟'), { size: 13, color: 'muted-foreground', lh: 'auto' }), fx(rect(10, 1, { fill: 'border' }))]), invite,
    row({ gap: 8, align: 'CENTER', justify: 'CENTER', fill_: true }, [T(CTX.ar ? 'e  English' : 'ع  العربية', { size: 14, w: 'sb', color: 'primary', lh: 'auto', ar: !CTX.ar })])], { pad: [24, 24, 24, 24] });
  return { f, login, invite };
}
function sPending() {
  const f = screen('AUTH-05', 'Pending approval');
  const step = (done, t) => row({ gap: 12, align: 'CENTER', fill_: true }, [row({ w: 28, h: 28, r: 999, fill: done ? 'success' : 'muted', align: 'CENTER', justify: 'CENTER' }, [done ? icon('check', 'primary-foreground', 16, 3) : icon('clock', 'muted-foreground', 16)]), fx(T(t, { size: 15, w: done ? 'm' : 'sb', fill: true }))]);
  bodyOf(f, [spacer(40), roof(140, 'primary', 'gold'), T(L('You’re in the review queue', 'طلبك قيد المراجعة'), { size: 26, w: 'b', fill: true }), T(L('An Oustians admin checks every new account so the community stays real. You can’t see campus content until you’re approved — we’ll email you and show it here.', 'يراجع مشرفو Oustians كل حساب جديد ليبقى المجتمع حقيقيًا. لن يظهر محتوى الجامعة قبل الموافقة، وسنبلغك بالبريد وهنا.'), { size: 15, color: 'muted-foreground', fill: true }),
    col({ gap: 14, pad: 20, r: 16, fill: 'card', stroke: 'border', fill_: true }, [step(true, L('Email verified', 'تم تأكيد البريد')), step(true, L('Profile submitted', 'تم إرسال الملف')), step(false, L('Admin review — usually within 2 days (D-13)', 'مراجعة المشرف — عادة خلال يومين'))]),
    button('Outline', L('Edit my details', 'تعديل بياناتي'), { full: true }), T(L('Log out', 'تسجيل الخروج'), { size: 14, w: 'sb', color: 'muted-foreground', lh: 'auto' })], { pad: [8, 24, 24, 24] });
  return { f };
}
function storyTray() {
  const people = [['MA', 0, 'Unseen', L('Mariam', 'مريم')], ['OK', 1, 'Unseen', L('Omar', 'عمر')], ['SR', 2, 'Seen', L('Salma', 'سلمى')], ['NH', 3, 'Unseen', L('Nour', 'نور')], ['YT', 4, 'Seen', L('Youssef', 'يوسف')]];
  const mine = col({ gap: 6, align: 'CENTER', name: 'Your story' }, [(() => { const a = avatarNode(60, 'None', 'AF', 3); const p = row({ w: 22, h: 22, r: 999, fill: 'primary', align: 'CENTER', justify: 'CENTER' }, [icon('plus', 'primary-foreground', 14, 3)]); p.strokes = [paint('background')]; p.strokeWeight = 2; abs(a, p, 40, 40); a.clipsContent = false; return a; })(), T(L('Your story', 'قصتك'), { size: 11, w: 'm', lh: 'auto' })]);
  const rings = people.map(([i, t, r, n]) => col({ gap: 6, align: 'CENTER', name: 'Story · ' + n }, [avatarNode(56, r, i, t), T(n, { size: 11, w: 'm', color: r === 'Seen' ? 'muted-foreground' : 'foreground', lh: 'auto' })]));
  const tray = row({ gap: 14, pad: [4, 0], name: 'Story tray' }, [mine].concat(rings));
  return { tray, first: rings[0] };
}
function suggestCard(name, ini, tone, fac) { const c = col({ w: 160, pad: 14, gap: 8, r: 16, fill: 'card', stroke: 'border', align: 'CENTER', name: 'Suggested person' }, [avatarNode(56, 'None', ini, tone), T(name, { size: 14, w: 'sb', lh: 'auto', align: 'CENTER' }), T(fac, { size: 12, color: 'muted-foreground', lh: 'auto', align: 'CENTER' }), useInst('Connect button') ? fx(inst('Connect button', { State: 'Connect' })) : fx(connectNode('Connect'))]); return c; }
function sHome() {
  const f = screen('FEED-01', 'Home feed');
  const hdr = headerNode(); add(f, [hdr]);
  const st = storyTray();
  const p1 = useInst('Post card') ? COMP['Post card'].createInstance() : postNode({ name: L('Mariam Adel', 'مريم عادل'), initials: 'MA', meta: L('@mariam · Engineering ’27 · 2h', '@mariam · هندسة ٢٧ · منذ ساعتين'), text: L('Our robotics team just qualified for the national finals! Huge thanks to everyone who stayed late in the lab this week.', 'فريق الروبوتات تأهل للنهائيات! شكرًا لكل من سهر في المعمل هذا الأسبوع.'), images: true, verified: true, badge: 'Student', comments: 8, active: 'Fire' });
  const s1 = suggestCard(L('Omar Khaled', 'عمر خالد'), 'OK', 1, L('Engineering ’27', 'هندسة ٢٧')), s2 = suggestCard(L('Salma Reda', 'سلمى رضا'), 'SR', 2, L('Pharmacy ’26', 'صيدلة ٢٦'));
  const sug = col({ gap: 10, fill_: true, name: 'People you may know' }, [sectionTitle(L('People you may know', 'أشخاص قد تعرفهم'), L('See all', 'عرض الكل')), row({ gap: 10 }, [s1, s2])]);
  const p2 = postNode({ name: L('Dr. Hany Fawzy', 'د. هاني فوزي'), initials: 'HF', tone: 4, meta: L('@hfawzy · Faculty · 5h', '@hfawzy · هيئة تدريس · منذ ٥ ساعات'), text: L('Office hours move to Wednesday this week. Bring your project drafts.', 'الساعات المكتبية يوم الأربعاء هذا الأسبوع. أحضروا مسودات المشاريع.'), verified: true, badge: 'Faculty', comments: 3 });
  bodyOf(f, [st.tray, p1, sug, p2], { gap: 18 });
  const fab = useInst('Create button') ? inst('Create button', { State: 'Default' }) : fabNode('Default');
  abs(f, fab, CTX.rtl ? 16 : 390 - 72, 844 - 76 - 72);
  const n = nav(f, 'Home');
  const bell = hdr.findOne(x => x.name === 'IconButton' && x.findOne(y => y.name === 'icon/bell'));
  return { f, fab, story: st.first, bell, sug: s1, nav: n, p2 };
}
function sComposer() {
  const f = screen('FEED-02', 'Post composer');
  const publish = useInst('Button') ? (() => { const i = inst('Button', { Variant: 'Primary', State: 'Default' }); try { const k = Object.keys(i.componentProperties).find(k => k.indexOf('Label') === 0); i.setProperties({ [k]: L('Publish', 'نشر') }); } catch (e) { } return i; })() : btnNode('Primary', 'Default', L('Publish', 'نشر'), null, { px: 16, h: 36 });
  const cancel = T(L('Cancel', 'إلغاء'), { size: 15, w: 'm', color: 'muted-foreground', lh: 'auto' });
  add(f, [row({ w: 390, h: 60, pad: [0, 16], align: 'CENTER', justify: 'SPACE_BETWEEN', name: 'Top bar' }, [cancel, T(L('New post', 'منشور جديد'), { size: 17, w: 'sb', lh: 'auto' }), publish])]);
  const tile = (kind) => {
    const t = row({ w: 106, h: 106, r: 12, fill: kind === 'add' ? 'card' : 'secondary', stroke: kind === 'add' || kind === 'fail' ? (kind === 'fail' ? 'destructive' : 'input') : null, align: 'CENTER', justify: 'CENTER', clip: true, name: 'Image · ' + kind });
    if (kind === 'add') { t.dashPattern = [6, 4]; add(t, [col({ gap: 4, align: 'CENTER' }, [icon('image', 'primary', 22), T('3/4', { size: 12, w: 'sb', color: 'primary', lh: 'auto' })])]); }
    if (kind === 'done') { add(t, [roof(70, 'primary', 'gold')]); }
    if (kind === 'up') { add(t, [roof(70, 'primary', 'gold')]); const ov = col({ w: 106, h: 106, fill: 'inverse', fillOpacity: 0.55, align: 'CENTER', justify: 'CENTER', gap: 8 }, [T('62%', { size: 14, w: 'b', color: 'inverse-foreground', lh: 'auto' }), rect(70, 4, { fill: 'gold', r: 2 })]); abs(t, ov, 0, 0); }
    if (kind === 'fail') { add(t, [col({ gap: 4, align: 'CENTER' }, [icon('refresh', 'destructive', 22), T(L('Retry', 'إعادة'), { size: 12, w: 'sb', color: 'destructive', lh: 'auto' })])]); t.fills = [paint('destructive-surface')]; }
    return t;
  };
  bodyOf(f, [row({ gap: 10, align: 'MIN', fill_: true }, [avatarNode(40, 'None', 'AF', 3), fx(T(L('Presentation day tomorrow — wish us luck! Slides are finally done 🎉', 'يوم العرض غدًا — تمنّوا لنا التوفيق! انتهينا من الشرائح أخيرًا 🎉'), { size: 17, fill: true }))]),
    row({ gap: 10, name: 'Images (up to 4)' }, [tile('done'), tile('up'), tile('fail')]), row({ gap: 10 }, [tile('add')]),
    row({ gap: 8, align: 'CENTER', justify: 'SPACE_BETWEEN', fill_: true, name: 'Footer' }, [T(L('Visible to: approved OUST members', 'يظهر لـ: أعضاء العبور المعتمدين'), { size: 13, color: 'muted-foreground', lh: 'auto' }), T('68 / 5,000', { size: 13, w: 'm', color: 'muted-foreground', lh: 'auto', ar: false })]),
    toastNode('Error')], { gap: 18 });
  return { f, publish, cancel };
}
function sStory() {
  const f = screen('STOR-02', 'Story viewer', { fill: 'inverse' });
  const bars = row({ w: 358, gap: 4, name: 'Progress' }, [fx(rect(10, 3, { fill: 'inverse-foreground', r: 2 })), fx(rect(10, 3, { fill: 'inverse-foreground', r: 2, opacity: 0.5 })), fx(rect(10, 3, { fill: 'inverse-foreground', r: 2, opacity: 0.3 }))]);
  const close = iconBtnNode('Ghost', 'Default', 'close', { color: 'inverse-foreground' });
  const head = row({ w: 358, gap: 10, align: 'CENTER', justify: 'SPACE_BETWEEN' }, [row({ gap: 10, align: 'CENTER' }, [avatarNode(36, 'None', 'MA', 0), T(L('Mariam Adel', 'مريم عادل'), { size: 14, w: 'sb', color: 'inverse-foreground', lh: 'auto' }), T(L('3h', '٣س'), { size: 13, color: 'inverse-foreground', lh: 'auto' })]), close]);
  const top = col({ gap: 12, pad: [52, 16, 12, 16], name: 'Top' }, [bars, head]);
  const img = row({ w: 390, h: 640, fill: 'primary', align: 'CENTER', justify: 'CENTER', name: 'Story image' }, [roof(300, 'primary-hover', 'gold')]);
  add(f, [top, img, row({ w: 390, pad: 16, justify: 'CENTER' }, [T(L('7 s per image · hold to pause · tap sides to move', 'اضغط مطولًا للإيقاف · المس الأطراف للتنقل'), { size: 12, color: 'inverse-foreground', lh: 'auto', align: 'CENTER' })])]);
  return { f, close };
}
function sChatList() {
  const f = screen('CHAT-01', 'Conversations');
  add(f, [headerNode()]);
  const rows = [convNode({ name: L('Omar Khaled', 'عمر خالد'), initials: 'OK', tone: 1, preview: L('Are we presenting first on Sunday?', 'هل سنعرض أولًا يوم الأحد؟'), time: '10:42', unread: 2 }), convNode({ name: L('Salma Reda', 'سلمى رضا'), initials: 'SR', tone: 2, preview: L('You: Sent the slides 👍', 'أنت: أرسلت الشرائح 👍'), time: L('Yesterday', 'أمس'), status: 'Seen' }), convNode({ name: L('Nour Hassan', 'نور حسن'), initials: 'NH', tone: 3, preview: L('See you at the career fair', 'أراك في معرض التوظيف'), time: L('Mon', 'الإثنين'), muted: true }), convNode({ name: L('Youssef Tarek', 'يوسف طارق'), initials: 'YT', tone: 4, preview: L('Message deleted', 'تم حذف الرسالة'), time: '12/14' })];
  const b = bodyOf(f, [T(L('Messages', 'الرسائل'), { size: 26, w: 'b', lh: 'auto' }), row({ h: 44, pad: [0, 14], gap: 8, r: 12, fill: 'muted', align: 'CENTER', fill_: true }, [icon('search', 'muted-foreground', 18), T(L('Search connections', 'ابحث في جهات الاتصال'), { size: 15, color: 'muted-foreground', lh: 'auto' })]), T(L('Only accepted connections can message each other.', 'المراسلة متاحة بين جهات الاتصال المقبولة فقط.'), { size: 12, color: 'muted-foreground', lh: 'auto' })], { pad: [8, 16, 0, 16] });
  const list = col({ name: 'Conversation list' }, rows); add(f, [fx(list)]);
  for (const r of rows) { r.layoutSizingHorizontal = 'FILL'; }
  const n = nav(f, 'Messages');
  return { f, first: rows[0], nav: n };
}
function sChat() {
  const f = screen('CHAT-02', 'Conversation');
  const backB = iconBtnNode('Ghost', 'Default', 'left');
  const infoB = iconBtnNode('Ghost', 'Default', 'info');
  add(f, [row({ w: 390, h: 64, pad: [0, 8], gap: 8, align: 'CENTER', fill: 'card', name: 'Chat header' }, [backB, avatarNode(40, 'None', 'OK', 1), fx(col({ gap: 0 }, [T(L('Omar Khaled', 'عمر خالد'), { size: 16, w: 'sb', lh: 'auto' }), T(L('Connection · Engineering ’27', 'جهة اتصال · هندسة ٢٧'), { size: 12, color: 'muted-foreground', lh: 'auto' })])), infoB])]);
  const mineSeen = bubbleNode({ mine: true, text: L('Yes! I’ll do the intro.', 'أيوه! سأقدّم المقدمة.'), status: 'Seen', time: '10:38' });
  const live = bubbleNode({ mine: true, text: L('Uploading the final deck now', 'أرفع العرض النهائي الآن'), status: 'Sending', time: '10:43' });
  bodyOf(f, [row({ fill_: true, justify: 'CENTER' }, [row({ pad: [4, 10], r: 999, fill: 'muted' }, [T(L('Today', 'اليوم'), { size: 12, w: 'm', color: 'muted-foreground', lh: 'auto' })])]),
    bubbleNode({ text: L('Are we presenting first on Sunday?', 'هل سنعرض أولًا يوم الأحد؟'), time: '10:36' }), mineSeen,
    bubbleNode({ text: L('Perfect. Can you send the outline?', 'تمام. ترسل المخطط؟'), reply: L('Yes! I’ll do the intro.', 'أيوه! سأقدّم المقدمة.'), time: '10:39', react: '🔥' }),
    bubbleNode({ mine: true, text: L('Sent it to the group', 'أرسلته للمجموعة'), status: 'Delivered', time: '10:41', edited: true }),
    bubbleNode({ tomb: true, time: '10:42' }), live], { gap: 10, pad: [12, 16, 90, 16] });
  const comp = row({ w: 390, pad: [10, 12, 22, 12], gap: 8, fill: 'card', align: 'CENTER', name: 'Composer' }, [iconBtnNode('Ghost', 'Default', 'smile', { color: 'muted-foreground' }), fx(row({ h: 44, pad: [0, 16], r: 999, fill: 'muted', align: 'CENTER' }, [T(L('Message', 'رسالة'), { size: 15, color: 'muted-foreground', lh: 'auto' })])), row({ w: 44, h: 44, r: 999, fill: 'primary', align: 'CENTER', justify: 'CENTER', name: 'Send' }, [icon('send', 'primary-foreground', 20)])]);
  abs(f, comp, 0, 844 - comp.height);
  return { f, back: backB, bubble: mineSeen };
}
function sMsgInfo() {
  const f = screen('CHAT-03', 'Message info');
  const ov = rect(390, 844, { fill: 'inverse', opacity: 0.45, name: 'Overlay' }); abs(f, ov, 0, 0);
  const rowI = (ic, a, b, col_) => row({ h: 48, gap: 12, align: 'CENTER', fill_: true }, [icon(ic, col_ || 'foreground', 20), fx(T(a, { size: 15, w: 'm', color: col_ || 'foreground', lh: 'auto' })), b ? T(b, { size: 13, color: 'muted-foreground', lh: 'auto' }) : null]);
  const sheet = col({ w: 390, pad: [10, 20, 34, 20], gap: 8, r: 24, fill: 'card', name: 'Sheet', effects: SHADOW_LG, align: 'MIN' }, [row({ fill_: true, justify: 'CENTER' }, [rect(40, 4, { fill: 'border', r: 2 })]),
    row({ gap: 8, fill_: true, justify: 'CENTER', name: 'Quick reactions' }, ['❤️', '😂', '👍', '🔥', '😮', '🙏'].map(e => row({ w: 44, h: 44, r: 999, fill: 'muted', align: 'CENTER', justify: 'CENTER' }, [T(e, { size: 20, lh: 'auto', ar: false })]))),
    rowI('reply', L('Reply', 'رد')), rowI('pencil', L('Edit', 'تعديل'), L('until 10:53', 'حتى ١٠:٥٣')), rowI('trash', L('Delete for everyone', 'حذف لدى الجميع'), L('until 11:38', 'حتى ١١:٣٨'), 'destructive'),
    fx(rect(10, 1, { fill: 'border' })), T(L('Message info', 'معلومات الرسالة'), { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }),
    rowI('check', L('Sent', 'أُرسلت'), L('Today 10:38:02', 'اليوم ١٠:٣٨')), rowI('checks', L('Delivered', 'وصلت'), L('Today 10:38:05', 'اليوم ١٠:٣٨')), rowI('checks', L('Seen', 'شوهدت'), L('Today 10:40:11', 'اليوم ١٠:٤٠'), 'primary')]);
  abs(f, sheet, 0, 844 - sheet.height);
  return { f, ov };
}
function sEvents() {
  const f = screen('EVT-01', 'Events');
  add(f, [headerNode()]);
  const create = button('Secondary', L('Create', 'إنشاء'));
  const tabs = useInst('Tabs') ? fx(inst('Tabs', { Active: '1' })) : fx(tabsNode([L('Upcoming', 'القادمة'), L('Official', 'الرسمية'), L('Past', 'السابقة')], 0));
  const chips = row({ gap: 8 }, [L('All', 'الكل'), L('Workshops', 'ورش'), L('Clubs', 'أندية'), L('Sports', 'رياضة')].map((c, i) => row({ h: 32, pad: [0, 14], r: 999, fill: i === 0 ? 'primary' : 'card', stroke: i === 0 ? null : 'border', align: 'CENTER' }, [T(c, { size: 13, w: 'sb', color: i === 0 ? 'primary-foreground' : 'foreground', lh: 'auto' })])));
  const e1 = useInst('Event card') ? inst('Event card', { Official: 'Yes' }) : eventNode({ title: L('Career fair: meet 30 employers', 'معرض التوظيف: ٣٠ جهة توظيف'), date: L('Thu 24 Dec · 2:00 PM', 'الخميس ٢٤ ديسمبر · ٢:٠٠ م'), place: L('Venue (sample)', 'المكان (مثال)'), official: true, going: 48, interested: 120 });
  const e2 = useInst('Event card') ? inst('Event card', { Official: 'No' }) : eventNode({ title: L('Study jam: Data Structures', 'جلسة مذاكرة: هياكل البيانات'), date: L('Sat 26 Dec · 6:00 PM', 'السبت ٢٦ ديسمبر · ٦:٠٠ م'), place: L('Venue (sample)', 'المكان (مثال)'), official: false, going: 12, interested: 30 });
  bodyOf(f, [row({ align: 'CENTER', justify: 'SPACE_BETWEEN', fill_: true }, [T(L('Events', 'الفعاليات'), { size: 26, w: 'b', lh: 'auto' }), create]), tabs, chips, e1, e2]);
  const n = nav(f, 'Events');
  return { f, card: e1, nav: n, create };
}
function sEventDetail() {
  const f = screen('EVT-02', 'Event detail');
  const cover = row({ w: 390, h: 220, fill: 'primary', pad: [48, 12, 12, 12], justify: 'SPACE_BETWEEN', align: 'MIN', clip: true, name: 'Cover' }, [iconBtnNode('Soft', 'Default', 'left'), badgeNode('Official')]);
  abs(cover, roof(300, 'primary-hover', 'gold'), 80, 90);
  add(f, [cover]);
  const backB = cover.children[CTX.rtl ? 1 : 0];
  const rsvp = useInst('RSVP') ? fx(inst('RSVP', { State: 'None' })) : fx(rsvpNode('None', 48, 120));
  const info = (ic, a, b) => row({ gap: 12, align: 'CENTER', fill_: true }, [row({ w: 40, h: 40, r: 12, fill: 'secondary', align: 'CENTER', justify: 'CENTER' }, [icon(ic, 'primary', 20)]), col({ gap: 2 }, [T(a, { size: 15, w: 'sb', lh: 'auto' }), T(b, { size: 13, color: 'muted-foreground', lh: 'auto' })])]);
  bodyOf(f, [T(L('Career fair: meet 30 employers', 'معرض التوظيف: ٣٠ جهة توظيف'), { size: 24, w: 'b', fill: true }),
    row({ gap: 10, align: 'CENTER' }, [avatarNode(32, 'None', 'CS', 1), T(L('Career Services', 'مركز التوظيف'), { size: 14, w: 'sb', lh: 'auto' }), badgeNode('Organizer')]),
    info('calendar', L('Thursday, 24 December', 'الخميس ٢٤ ديسمبر'), L('2:00 – 5:00 PM', '٢:٠٠ – ٥:٠٠ م')), info('pin', L('Venue (sample)', 'المكان (مثال)'), L('Directions shared by organizer', 'يشارك المنظم الاتجاهات')),
    rsvp, row({ gap: 8, align: 'CENTER' }, [row({ gap: -8, noFlip: true }, [avatarNode(28, 'None', 'NH', 0), avatarNode(28, 'None', 'OK', 1), avatarNode(28, 'None', 'SR', 2)]), T(L('Omar and 47 others are going', 'عمر و٤٧ آخرون سيحضرون'), { size: 13, w: 'm', color: 'muted-foreground', lh: 'auto' })]),
    T(L('About', 'عن الفعالية'), { size: 17, w: 'b', lh: 'auto' }), T(L('Bring printed CVs. Companies from engineering, pharmacy and business will be there.', 'أحضر سيرتك الذاتية مطبوعة. ستحضر شركات من الهندسة والصيدلة والأعمال.'), { size: 15, color: 'muted-foreground', fill: true })], { pad: [16, 16, 40, 16] });
  return { f, back: backB };
}
function sGroups() {
  const f = screen('GRP-01', 'Presentation groups');
  add(f, [headerNode()]);
  const create = button('Primary', L('Create group', 'إنشاء مجموعة'), { full: true });
  const inv = col({ pad: 16, gap: 12, r: 16, fill: 'gold-surface', stroke: 'gold', fill_: true, name: 'Invitation' }, [T(L('Omar invited you', 'دعاك عمر'), { size: 13, w: 'sb', color: 'gold-foreground', lh: 'auto' }), T(L('Software Engineering — Sprint demo', 'هندسة البرمجيات — عرض السبرنت'), { size: 16, w: 'b', fill: true }), T(L('6 of 11 seats · due Sun 27 Dec', '٦ من ١١ مقعدًا · التسليم الأحد ٢٧ ديسمبر'), { size: 13, color: 'gold-foreground', lh: 'auto' }), row({ gap: 8, fill_: true }, [fx(btnNode('Primary', 'Default', L('Accept', 'قبول'))), fx(btnNode('Outline', 'Default', L('Decline', 'رفض')))])]);
  const gcard = (t, s, n, d) => row({ pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', align: 'CENTER', fill_: true, name: 'Group card' }, [row({ w: 44, h: 44, r: 12, fill: 'secondary', align: 'CENTER', justify: 'CENTER' }, [icon('presentation', 'primary', 22)]), fx(col({ gap: 2 }, [T(t, { size: 15, w: 'sb', fill: true }), T(s, { size: 12, color: 'muted-foreground', lh: 'auto' })])), col({ gap: 2, align: 'MAX' }, [T(n, { size: 13, w: 'b', color: 'primary', lh: 'auto' }), T(d, { size: 11, color: 'muted-foreground', lh: 'auto' })])]);
  const g1 = gcard(L('Pharmacology case study', 'دراسة حالة علم الأدوية'), L('You own this group', 'أنت مالك المجموعة'), '4/11', L('Due 2 Jan', 'تسليم ٢ يناير'));
  bodyOf(f, [T(L('Presentation groups', 'مجموعات العروض'), { size: 26, w: 'b', lh: 'auto' }), inv, sectionTitle(L('My groups', 'مجموعاتي')), g1, gcard(L('Marketing pitch', 'عرض تسويقي'), L('Member', 'عضو'), '11/11', L('Full', 'مكتملة')), create]);
  const n = nav(f, 'Groups');
  return { f, create, g1, nav: n };
}
function sGroupCreate() {
  const f = screen('GRP-02', 'Create group');
  const bar = topBar(L('New group', 'مجموعة جديدة')); add(f, [bar]);
  const person = (n, ini, t, on) => row({ h: 56, gap: 12, align: 'CENTER', fill_: true }, [avatarNode(40, 'None', ini, t), fx(T(n, { size: 15, w: 'm', lh: 'auto' })), useInst('Checkbox') ? inst('Checkbox', { State: on ? 'On' : 'Off' }) : checkboxNode(on)]);
  const send = button('Primary', L('Send 3 invitations', 'إرسال ٣ دعوات'), { full: true });
  bodyOf(f, [input('Filled', L('Subject', 'المادة'), L('Software Engineering', 'هندسة البرمجيات')), input('Filled', L('Title', 'العنوان'), L('Sprint demo', 'عرض السبرنت')), input('Filled', L('Deadline', 'الموعد النهائي'), L('Sun 27 Dec 2026', 'الأحد ٢٧ ديسمبر ٢٠٢٦')),
    row({ align: 'CENTER', justify: 'SPACE_BETWEEN', fill_: true }, [T(L('Invite connections', 'ادعُ جهات اتصالك'), { size: 17, w: 'b', lh: 'auto' }), row({ h: 26, pad: [0, 10], r: 999, fill: 'secondary', align: 'CENTER' }, [T('3 / 10', { size: 13, w: 'b', color: 'primary', lh: 'auto', ar: false })])]),
    T(L('Up to 10 people plus you — 11 in total.', 'حتى ١٠ أشخاص بالإضافة إليك — ١١ إجمالًا.'), { size: 13, color: 'muted-foreground', lh: 'auto' }),
    person(L('Omar Khaled', 'عمر خالد'), 'OK', 1, true), person(L('Salma Reda', 'سلمى رضا'), 'SR', 2, true), person(L('Nour Hassan', 'نور حسن'), 'NH', 3, true), person(L('Youssef Tarek', 'يوسف طارق'), 'YT', 4, false), send], { gap: 14 });
  return { f, back: bar.children[CTX.rtl ? 2 : 0], send };
}
function sGroupDetail() {
  const f = screen('GRP-03', 'Group detail');
  const bar = topBar(L('Group', 'المجموعة')); add(f, [bar]);
  const m = (n, ini, t, role) => row({ h: 56, gap: 12, align: 'CENTER', fill_: true }, [avatarNode(40, 'None', ini, t), fx(T(n, { size: 15, w: 'm', lh: 'auto' })), T(role, { size: 12, w: 'sb', color: role === L('Owner', 'المالك') ? 'primary' : 'muted-foreground', lh: 'auto' })]);
  bodyOf(f, [T(L('Sprint demo', 'عرض السبرنت'), { size: 26, w: 'b', lh: 'auto' }), T(L('Software Engineering · due Sun 27 Dec', 'هندسة البرمجيات · التسليم الأحد ٢٧ ديسمبر'), { size: 14, color: 'muted-foreground', lh: 'auto' }),
    row({ gap: 8, align: 'CENTER' }, [rect(200, 8, { fill: 'primary', r: 4 }), rect(100, 8, { fill: 'muted', r: 4 }), T('4 / 11', { size: 13, w: 'b', color: 'primary', lh: 'auto', ar: false })]),
    sectionTitle(L('Members', 'الأعضاء')), m(L('Ahmed Fayed (you)', 'أحمد فايد (أنت)'), 'AF', 3, L('Owner', 'المالك')), m(L('Omar Khaled', 'عمر خالد'), 'OK', 1, L('Member', 'عضو')), m(L('Salma Reda', 'سلمى رضا'), 'SR', 2, L('Member', 'عضو')), m(L('Nour Hassan', 'نور حسن'), 'NH', 3, L('Invited', 'مدعو')),
    button('Secondary', L('Invite more · 7 seats left', 'ادعُ المزيد · ٧ مقاعد متبقية'), { full: true }), button('Outline', L('Transfer ownership', 'نقل الملكية'), { full: true }), T(L('You must transfer ownership before you can leave.', 'يجب نقل الملكية قبل المغادرة.'), { size: 12, color: 'muted-foreground', lh: 'auto' })], { gap: 12 });
  return { f, back: bar.children[CTX.rtl ? 2 : 0] };
}
function sNotifs() {
  const f = screen('NOTIF-01', 'Notifications');
  const bar = topBar(L('Notifications', 'الإشعارات'), { right: T(L('Mark all read', 'قراءة الكل'), { size: 13, w: 'sb', color: 'primary', lh: 'auto' }) }); add(f, [bar]);
  const req = col({ gap: 0, name: 'Request' }, [notifNode({ text: L('Youssef Tarek wants to connect', 'يوسف طارق يريد التواصل'), initials: 'YT', tone: 4, time: L('2 min ago', 'منذ دقيقتين'), icon: 'userPlus' }), row({ pad: [0, 16, 12, 76], gap: 8 }, [btnNode('Primary', 'Default', L('Accept', 'قبول'), null, { h: 36, px: 16 }), btnNode('Outline', 'Default', L('Decline', 'رفض'), null, { h: 36, px: 16 })])]);
  const msg = notifNode({ text: L('Omar Khaled: Are we presenting first on Sunday?', 'عمر خالد: هل سنعرض أولًا يوم الأحد؟'), initials: 'OK', tone: 1, time: L('5 min ago', 'منذ ٥ دقائق'), icon: 'message' });
  const grp = notifNode({ text: L('Omar invited you to “Sprint demo”', 'دعاك عمر إلى «عرض السبرنت»'), initials: 'OK', tone: 1, time: L('1 h ago', 'منذ ساعة'), icon: 'presentation' });
  const evt = notifNode({ text: L('Career fair moved to 2:30 PM', 'تم تغيير موعد معرض التوظيف إلى ٢:٣٠ م'), initials: 'CS', tone: 1, time: L('3 h ago', 'منذ ٣ ساعات'), read: true, icon: 'calendar' });
  const list = col({ name: 'List' }, [T(L('   Today', '   اليوم'), { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }), req, msg, grp, notifNode({ text: L('Nour Hassan reacted Fire to your post', 'تفاعلت نور حسن بـ«نار» على منشورك'), initials: 'NH', tone: 3, time: L('2 h ago', 'منذ ساعتين'), read: true, icon: 'flame' }), T(L('   Earlier', '   سابقًا'), { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }), evt, notifNode({ text: L('Your account was approved. Welcome to Oustians!', 'تمت الموافقة على حسابك. أهلًا بك في Oustians!'), initials: 'OU', tone: 0, time: L('Dec 12', '١٢ ديسمبر'), read: true, icon: 'verified' })]);
  add(f, [fx(list)]); for (const c of list.children) { try { c.layoutSizingHorizontal = 'FILL'; } catch (e) { } }
  return { f, back: bar.children[CTX.rtl ? 2 : 0], req, msg, grp, evt };
}
function sProfile() {
  const f = screen('PROF-03', 'Member profile · private');
  const cover = row({ w: 390, h: 150, fill: 'primary', pad: [44, 12, 0, 12], align: 'MIN', clip: true, name: 'Cover' }, [iconBtnNode('Soft', 'Default', 'left')]);
  abs(cover, roof(240, 'primary-hover', 'gold'), 140, 40);
  add(f, [cover]);
  const backB = cover.children[0];
  const av = avatarNode(96, 'None', 'YT', 4); av.strokes = [paint('background')]; av.strokeWeight = 4; av.strokeAlign = 'OUTSIDE';
  const connect = useInst('Connect button') ? fx(inst('Connect button', { State: 'Connect' })) : fx(connectNode('Connect'));
  const msgB = fx(btnNode('Outline', 'Disabled', L('Message', 'رسالة'), 'message'));
  const lock = col({ pad: 24, gap: 10, r: 16, fill: 'card', stroke: 'border', align: 'CENTER', fill_: true, name: 'Private content' }, [row({ w: 48, h: 48, r: 999, fill: 'secondary', align: 'CENTER', justify: 'CENTER' }, [icon('lock', 'primary', 22)]), T(L('This account is private', 'هذا الحساب خاص'), { size: 16, w: 'b', lh: 'auto', align: 'CENTER' }), T(L('Connect with Youssef to see posts and stories.', 'تواصل مع يوسف لرؤية المنشورات والقصص.'), { size: 14, color: 'muted-foreground', align: 'CENTER', width: 280 })]);
  bodyOf(f, [av, row({ gap: 6, align: 'CENTER' }, [T(L('Youssef Tarek', 'يوسف طارق'), { size: 24, w: 'b', lh: 'auto' }), badgeNode('Verified'), badgeNode('Student')]), T(L('@youssef · Business ’28', '@youssef · إدارة أعمال ٢٨'), { size: 14, color: 'muted-foreground', lh: 'auto' }),
    T(L('Debate club · coffee enthusiast', 'نادي المناظرات · محب للقهوة'), { size: 15, fill: true }),
    row({ gap: 10, fill_: true }, [connect, msgB]), T(L('Messaging unlocks once you’re connected.', 'تُتاح المراسلة بعد قبول الاتصال.'), { size: 12, color: 'muted-foreground', lh: 'auto' }), row({ gap: 24 }, [T(L('3 mutual connections', '٣ معارف مشتركون'), { size: 13, w: 'sb', color: 'primary', lh: 'auto' })]), lock], { gap: 12, pad: [0, 16, 40, 16] });
  return { f, back: backB };
}
function sStates() {
  const out = [];
  const a = screen('SYS-01a', 'Feed loading'); add(a, [headerNode()]); bodyOf(a, [useInst('Skeleton') ? COMP['Skeleton'].createInstance() : skeletonNode(), useInst('Skeleton') ? COMP['Skeleton'].createInstance() : skeletonNode()]); nav(a, 'Home'); out.push(a);
  const b = screen('SYS-01b', 'Feed empty'); add(b, [headerNode()]); bodyOf(b, [emptyNode(L('Your feed is quiet', 'لا جديد في صفحتك'), L('Connect with 3 classmates to start seeing posts. We suggest people from your faculty.', 'تواصل مع ٣ من زملائك لتبدأ برؤية المنشورات. نقترح عليك أشخاصًا من كليتك.'), L('Find people', 'ابحث عن أشخاص'))]); nav(b, 'Home'); out.push(b);
  const c = screen('SYS-01c', 'Feed error'); add(c, [headerNode()]); bodyOf(c, [col({ w: 358, pad: [32, 24], gap: 12, r: 16, fill: 'destructive-surface', stroke: 'destructive', align: 'CENTER' }, [icon('alert', 'destructive', 32), T(L('Couldn’t load your feed', 'تعذّر تحميل الصفحة'), { size: 18, w: 'b', lh: 'auto', align: 'CENTER' }), T(L('Check your connection and try again. Nothing you wrote was lost.', 'تحقق من الاتصال وحاول مجددًا. لم يُفقد شيء مما كتبته.'), { size: 14, color: 'muted-foreground', align: 'CENTER', width: 290 }), btnNode('Primary', 'Default', L('Try again', 'حاول مجددًا'), 'refresh')])]); nav(c, 'Home'); out.push(c);
  const d = screen('SYS-01d', 'Offline'); add(d, [headerNode(), offlineNode(390)]); bodyOf(d, [postNode({ name: L('Mariam Adel', 'مريم عادل'), initials: 'MA', meta: L('Saved · 2h', 'محفوظ · منذ ساعتين'), text: L('Our robotics team just qualified for the national finals!', 'فريق الروبوتات تأهل للنهائيات!'), comments: 8 }), toastNode('Undo')]); nav(d, 'Home'); out.push(d);
  return out;
}
function deskSidebar(active, admin) {
  const item = (ic, label, on) => row({ h: 44, pad: [0, 14], gap: 12, r: 12, fill: on ? 'secondary' : null, align: 'CENTER', fill_: true, name: label }, [icon(ic, on ? 'primary' : 'muted-foreground', 20), T(label, { size: 15, w: on ? 'sb' : 'm', color: on ? 'primary' : 'foreground', lh: 'auto' })]);
  const items = admin ? [['shield', 'Overview'], ['userCheck', 'Approvals · 12'], ['flag', 'Reports · 5'], ['verified', 'Badges'], ['info', 'Appeals & audit log']] : [['home', 'Home'], ['calendar', 'Events'], ['message', 'Messages'], ['presentation', 'Groups'], ['user', 'Profile'], ['users', 'People'], ['settings', 'Settings']];
  const kids = [row({ gap: 8, align: 'CENTER', pad: [8, 6, 24, 6] }, [roof(30, 'primary', 'gold'), T(admin ? 'Oustians Admin' : 'Oustians', { size: 20, w: 'b', color: 'primary', lh: 'auto' })])].concat(items.map(([ic, l]) => item(ic, l, l.indexOf(active) === 0)));
  if (!admin) { const c = btnNode('Primary', 'Default', 'Create', 'plus'); FX.add(c); kids.push(spacer(12), c, T('Magnetic CTA (Level 3)', { size: 11, w: 'sb', color: 'gold-foreground', lh: 'auto' })); }
  const sb = col({ w: 264, h: 900, pad: [20, 16], gap: 4, fill: 'card', name: 'Sidebar' }, kids);
  sb.strokes = [paint('border')]; sb.strokeRightWeight = 1; sb.strokeLeftWeight = 0; sb.strokeTopWeight = 0; sb.strokeBottomWeight = 0;
  return sb;
}
function deskHeader(w) { return row({ w: w, h: 64, pad: [0, 24], gap: 8, align: 'CENTER', justify: 'SPACE_BETWEEN', fill: 'background', name: 'Top header' }, [row({ w: 420, h: 42, pad: [0, 14], gap: 8, r: 12, fill: 'card', stroke: 'border', align: 'CENTER' }, [icon('search', 'muted-foreground', 18), T('Search people by name, handle or faculty', { size: 14, color: 'muted-foreground', lh: 'auto' })]), row({ gap: 4, align: 'CENTER' }, [row({ w: 36, h: 36, r: 999, stroke: 'border', align: 'CENTER', justify: 'CENTER' }, [T('ع', { size: 16, w: 'b', color: 'primary', lh: 'auto', ar: true })]), iconBtnNode('Ghost', 'Default', 'moon'), iconBtnNode('Ghost', 'Default', 'bell', { badge: true }), avatarNode(36, 'None', 'AF', 3)])]); }
function magnetTag(n) { n.strokes = [paint('gold')]; n.dashPattern = [4, 3]; n.strokeWeight = 1.5; return n; }
function sDesktopHome() {
  const f = box('h', { w: 1440, h: 900, fill: 'background', clip: true, name: 'FEED-01 · Home · Desktop 1440' });
  const main = col({ name: 'Main' }, [deskHeader(1176)]);
  const feed = col({ w: 640, gap: 18, pad: [8, 0, 40, 0], name: 'Feed column' }, [storyTray().tray,
    row({ w: 640, pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', align: 'CENTER', name: 'Composer prompt' }, [avatarNode(40, 'None', 'AF', 3), fx(T('Share something with OUST…', { size: 15, color: 'muted-foreground', lh: 'auto' })), magnetTag(btnNode('Primary', 'Default', 'Post', null, { h: 38, px: 18 }))]),
    postNode({ w: 640, name: 'Mariam Adel', initials: 'MA', meta: '@mariam · Engineering ’27 · 2h', text: 'Our robotics team just qualified for the national finals! Huge thanks to everyone who stayed late in the lab this week.', images: true, verified: true, badge: 'Student', comments: 8, active: 'Fire' })]);
  const rail = col({ w: 320, gap: 16, pad: [8, 0], name: 'Right rail' }, [
    col({ w: 320, pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', name: 'Suggestions' }, [T('People you may know', { size: 16, w: 'b', lh: 'auto' })].concat([['Omar Khaled', 'OK', 1], ['Salma Reda', 'SR', 2], ['Nour Hassan', 'NH', 3]].map(([n, i, t]) => row({ gap: 10, align: 'CENTER', fill_: true }, [avatarNode(40, 'None', i, t), fx(col({ gap: 0 }, [T(n, { size: 14, w: 'sb', lh: 'auto' }), T('Engineering ’27 · 4 mutual', { size: 12, color: 'muted-foreground', lh: 'auto' })])), btnNode('Secondary', 'Default', 'Connect', null, { h: 34, px: 12 })])))),
    col({ w: 320, pad: 16, gap: 12, r: 16, fill: 'card', stroke: 'border', name: 'Upcoming events' }, [T('Upcoming events', { size: 16, w: 'b', lh: 'auto' }), row({ gap: 10, align: 'CENTER' }, [col({ w: 48, h: 52, r: 12, fill: 'secondary', align: 'CENTER', justify: 'CENTER' }, [T('DEC', { size: 10, w: 'b', color: 'primary', lh: 'auto' }), T('24', { size: 18, w: 'b', color: 'primary', lh: 'auto' })]), col({ gap: 2 }, [T('Career fair', { size: 14, w: 'sb', lh: 'auto' }), badgeNode('Official')])]), magnetTag(fx(btnNode('Primary', 'Default', 'RSVP Going', 'check')))]),
    noteCard('Desktop rule', 'Sidebar + feed + right rail. Not an enlarged phone. Gold dashed outlines mark the magnetic CTAs.', 320, 'gold')]);
  add(main, [row({ gap: 24, pad: [0, 24], align: 'MIN', name: 'Content' }, [feed, rail])]);
  add(f, [deskSidebar('Home'), main]);
  return { f };
}
function sDesktopAdmin() {
  const f = box('h', { w: 1440, h: 900, fill: 'background', clip: true, name: 'ADM-05 · Reports + decision · Desktop 1440' });
  const rows = [['High', 'Post', 'Harassment', '2 reports', '12 min'], ['Medium', 'Comment', 'Spam', '1 report', '1 h'], ['Medium', 'User', 'Impersonation', '3 reports', '3 h'], ['Low', 'Message', 'Inappropriate', '1 report', '1 d']];
  const tbl = table(['Severity', 'Type', 'Reason', 'Volume', 'Age'], rows, [120, 110, 170, 120, 100], { name: 'Report queue', colorFor: v => v === 'High' ? 'destructive' : 'foreground' });
  const opt = (t, on, d) => row({ h: 48, pad: [0, 14], gap: 10, r: 12, stroke: on ? 'primary' : 'border', sw: on ? 2 : 1, fill: on ? 'secondary' : 'card', align: 'CENTER', fill_: true }, [row({ w: 18, h: 18, r: 999, stroke: on ? 'primary' : 'input', sw: on ? 5 : 1.5 }, []), fx(T(t, { size: 14, w: 'sb', lh: 'auto' })), d ? T(d, { size: 12, color: 'muted-foreground', lh: 'auto' }) : null]);
  const panel = col({ w: 460, pad: 24, gap: 14, r: 16, fill: 'card', stroke: 'border', effects: SHADOW_MD, name: 'Decision panel' }, [T('Report #R-1042 · Post', { size: 18, w: 'b', lh: 'auto' }), T('Scoped context only — the reported item and its comments. Private DMs are never browsable.', { size: 13, color: 'muted-foreground', width: 412 }),
    col({ pad: 14, r: 12, fill: 'muted', fill_: true }, [T('“Reported post content preview appears here, blurred until the moderator clicks Reveal.”', { size: 14, fill: true })]),
    opt('Dismiss', false), opt('Hide content', true), opt('Warn user', false), opt('Temporary suspension', false, '1–30 days'), opt('Permanent removal', false, 'Super admin only'),
    fx(inputNode('Focus', 'Reason (required, shown to user)', 'Targets a classmate by name — violates community rules §3')), row({ gap: 8, fill_: true }, [fx(btnNode('Primary', 'Default', 'Apply action')), fx(btnNode('Outline', 'Default', 'Add review note'))]), T('Writes an append-only audit record: moderator, action, reason, time.', { size: 12, color: 'muted-foreground', lh: 'auto' })]);
  const main = col({ gap: 20, pad: 32, name: 'Main' }, [T('Reports', { size: 28, w: 'b', lh: 'auto' }), row({ gap: 24, align: 'MIN' }, [col({ gap: 16 }, [tabsNode(['Open · 5', 'Resolved', 'Appeals · 1'], 0), tbl]), panel])]);
  add(f, [deskSidebar('Reports', true), main]);
  return { f };
}

async function buildScreens(page) {
  const S = {};
  const sections = [];
  const place = (title, frames) => { sections.push([title, frames.filter(Boolean)]); };
  CTX.inst = true; TH = 'light'; CTX.rtl = false; CTX.ar = false;
  S.login = await step('Screen AUTH-01', () => sLogin());
  S.invite = await step('Screen AUTH-02', () => sRegister());
  S.verify = await step('Screen AUTH-03', () => sVerify());
  S.setup = await step('Screen AUTH-04', () => sSetup());
  S.rejected = await step('Screen AUTH-06', () => sRejected());
  S.suspended = await step('Screen AUTH-07', () => sSuspended());
  S.recovery = await step('Screen AUTH-08', () => sRecovery());
  S.search = await step('Screen SRCH-01', () => sSearch());
  S.conns = await step('Screen CONN-01', () => sConnections());
  S.me = await step('Screen PROF-01', () => sMyProfile());
  S.editMe = await step('Screen PROF-02', () => sEditProfile());
  S.detail = await step('Screen FEED-03', () => sPostDetail());
  S.lightbox = await step('Screen FEED-04', () => sLightbox());
  S.report = await step('Screen FEED-05', () => sReport());
  S.storyNew = await step('Screen STOR-01', () => sStoryCompose());
  S.newEvent = await step('Screen EVT-03', () => sCreateEvent());
  S.settings = await step('Screen SET-01', () => sSettings());
  S.privacy = await step('Screen SET-02', () => sPrivacy());
  S.appear = await step('Screen SET-03', () => sAppearance());
  S.data = await step('Screen SET-04', () => sDataDelete());
  S.admOver = await step('Screen ADM-01', () => sAdminOverview());
  S.admApprove = await step('Screen ADM-02', () => sApprovals());
  S.admBadges = await step('Screen ADM-04', () => sBadges());
  S.admAudit = await step('Screen ADM-06', () => sAudit());
  S.pending = await step('Screen AUTH-05', () => sPending());
  S.home = await step('Screen FEED-01', () => sHome());
  S.comp = await step('Screen FEED-02', () => sComposer());
  S.story = await step('Screen STOR-02', () => sStory());
  S.chats = await step('Screen CHAT-01', () => sChatList());
  S.chat = await step('Screen CHAT-02', () => sChat());
  S.info = await step('Screen CHAT-03', () => sMsgInfo());
  S.events = await step('Screen EVT-01', () => sEvents());
  S.event = await step('Screen EVT-02', () => sEventDetail());
  S.groups = await step('Screen GRP-01', () => sGroups());
  S.gcreate = await step('Screen GRP-02', () => sGroupCreate());
  S.gdetail = await step('Screen GRP-03', () => sGroupDetail());
  S.notifs = await step('Screen NOTIF-01', () => sNotifs());
  S.profile = await step('Screen PROF-03', () => sProfile());
  S.states = await step('Screens SYS-01', () => sStates());
  S.desk = await step('Screen desktop home', () => sDesktopHome());
  S.admin = await step('Screen desktop admin', () => sDesktopAdmin());
  // Arabic RTL
  CTX.rtl = true; CTX.ar = true;
  S.arLogin = await step('Screen AUTH-01 AR', () => sLogin());
  S.arHome = await step('Screen FEED-01 AR', () => sHome());
  S.arChat = await step('Screen CHAT-02 AR', () => sChat());
  S.arEvent = await step('Screen EVT-02 AR', () => sEventDetail());
  S.arGroup = await step('Screen GRP-02 AR', () => sGroupCreate());
  S.arRegister = await step('Screen AUTH-02 AR', () => sRegister());
  S.arMe = await step('Screen PROF-01 AR', () => sMyProfile());
  CTX.rtl = false; CTX.ar = false;
  // Dark
  TH = 'dark';
  S.dHome = await step('Screen FEED-01 dark', () => sHome());
  S.dChat = await step('Screen CHAT-02 dark', () => sChat());
  S.dEvents = await step('Screen EVT-01 dark', () => sEvents());
  S.dLogin = await step('Screen AUTH-01 dark', () => sLogin());
  S.dMe = await step('Screen PROF-01 dark', () => sMyProfile());
  S.dAppear = await step('Screen SET-03 dark', () => sAppearance());
  TH = 'light';
  const g = k => S[k] && S[k].f;
  place('03 — Access and onboarding (no invite codes)', [g('login'), g('invite'), g('verify'), g('setup'), g('pending'), g('rejected'), g('suspended'), g('recovery')]);
  place('03 — Feed and stories', [g('home'), g('comp'), g('detail'), g('lightbox'), g('report'), g('storyNew'), g('story')]);
  place('03 — Messaging', [g('chats'), g('chat'), g('info')]);
  place('03 — Events', [g('events'), g('event'), g('newEvent')]);
  place('03 — Presentation groups', [g('groups'), g('gcreate'), g('gdetail')]);
  place('03 — People, profiles and notifications', [g('search'), g('conns'), g('me'), g('editMe'), g('profile'), g('notifs')]);
  place('03 — Settings and privacy', [g('settings'), g('privacy'), g('appear'), g('data')]);
  place('03 — UX states (loading, empty, error, offline)', S.states || []);
  place('03 — Desktop 1440 (home + admin)', [g('desk'), g('admOver'), g('admApprove'), g('admin'), g('admBadges'), g('admAudit')]);
  place('03 — Arabic and RTL', [g('arLogin'), g('arRegister'), g('arHome'), g('arMe'), g('arChat'), g('arEvent'), g('arGroup')]);
  place('03 — Dark mode', [g('dLogin'), g('dHome'), g('dMe'), g('dChat'), g('dEvents'), g('dAppear')]);
  let y = 0;
  for (const [title, frames] of sections) {
    await step('Place ' + title, () => {
      const s = figma.createSection(); page.appendChild(s); s.name = title; s.x = 0; s.y = y;
      let x = 80; let maxH = 0;
      const t = T(title.replace('03 — ', ''), { size: 32, w: 'b', color: 'primary', lh: 'auto' }); s.appendChild(t); t.x = 80; t.y = 60;
      for (const fr of frames) { const lab = T(fr.name, { size: 16, w: 'sb', color: 'muted-foreground', lh: 'auto', ar: false, align: 'LEFT' }); s.appendChild(lab); lab.x = x; lab.y = 130; s.appendChild(fr); fr.x = x; fr.y = 166; x += fr.width + 80; maxH = Math.max(maxH, fr.height); }
      s.resizeWithoutConstraints(Math.max(x, 900), 166 + maxH + 80); y += s.height + 120;
    });
  }
  await step('Prototype links', async () => {
    const R = react;
    if (S.login && S.invite) { await R(S.login.invite, [navTo(S.invite.f.id)]); await R(S.invite.back, [back()]); }
    if (S.login && S.home) await R(S.login.login, [navTo(S.home.f.id, 0.3, 'dissolve')]);
    if (S.invite && S.verify) await R(S.invite.cont, [navTo(S.verify.f.id)]);
    if (S.verify && S.setup) { await R(S.verify.open, [navTo(S.setup.f.id)]); await R(S.verify.back, [back()]); }
    if (S.setup && S.pending) await R(S.setup.submit, [navTo(S.pending.f.id)]);
    if (S.home && S.search) { const sb = S.home.f.findOne(n => n.name === 'icon/search'); if (sb && sb.parent) await R(sb.parent, [navTo(S.search.f.id, 0.2, 'dissolve')]); await R(S.search.cancel, [back()]); }
    if (S.home && S.detail && S.home.p2) { await R(S.home.p2, [navTo(S.detail.f.id)]); await R(S.detail.back, [back()]); }
    if (S.me && S.editMe) { await R(S.me.edit, [navTo(S.editMe.f.id)]); await R(S.editMe.back, [back()]); }
    if (S.events && S.newEvent && S.events.create) { await R(S.events.create, [navTo(S.newEvent.f.id, 0.25, 'up')]); await R(S.newEvent.back, [back()]); }
    if (S.pending && S.home) await R(S.pending.f, [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 3000 }, actions: [{ type: 'NODE', destinationId: S.home.f.id, navigation: 'NAVIGATE', transition: { type: 'DISSOLVE', easing: EASE_OUT, duration: 0.3 }, preserveScrollPosition: false }] }]);
    if (S.home) {
      if (S.comp) { await R(S.home.fab, [navTo(S.comp.f.id, 0.25, 'up')]); await R(S.comp.cancel, [back()]); await R(S.comp.publish, [navTo(S.home.f.id, 0.2, 'dissolve')]); }
      if (S.story) { await R(S.home.story, [navTo(S.story.f.id, 0.25)]); await R(S.story.close, [back()]); await R(S.story.f, [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 7000 }, actions: [{ type: 'BACK' }] }]); }
      if (S.notifs && S.home.bell) await R(S.home.bell, [navTo(S.notifs.f.id)]);
      if (S.profile) { await R(S.home.sug, [navTo(S.profile.f.id)]); await R(S.profile.back, [back()]); }
    }
    if (S.chats && S.chat) { await R(S.chats.first, [navTo(S.chat.f.id)]); await R(S.chat.back, [back()]); }
    if (S.chat && S.info) { await R(S.chat.bubble, [navTo(S.info.f.id, 0.2, 'dissolve')]); await R(S.info.ov, [back()]); }
    if (S.events && S.event) { await R(S.events.card, [navTo(S.event.f.id)]); await R(S.event.back, [back()]); }
    if (S.groups && S.gcreate) { await R(S.groups.create, [navTo(S.gcreate.f.id)]); await R(S.gcreate.back, [back()]); }
    if (S.gcreate && S.gdetail) { await R(S.gcreate.send, [navTo(S.gdetail.f.id)]); await R(S.gdetail.back, [back()]); }
    if (S.groups && S.gdetail) await R(S.groups.g1, [navTo(S.gdetail.f.id)]);
    if (S.notifs) { await R(S.notifs.back, [back()]); if (S.chat) await R(S.notifs.msg, [navTo(S.chat.f.id)]); if (S.profile) await R(S.notifs.req, [navTo(S.profile.f.id)]); if (S.groups) await R(S.notifs.grp, [navTo(S.groups.f.id)]); if (S.event) await R(S.notifs.evt, [navTo(S.event.f.id)]); }
    const dest = { Home: S.home, Events: S.events, Messages: S.chats, Groups: S.groups, Profile: S.me || S.profile };
    for (const k of ['home', 'chats', 'events', 'groups', 'me']) {
      const sc = S[k]; if (!sc || !sc.nav) continue;
      for (const [tab] of NAV) { const d = dest[tab]; if (!d || d === sc) continue; const item = sc.nav.findOne(n => n.name === tab); if (item) await R(item, [navTo(d.f.id, 0.2, 'dissolve')]); }
    }
    const starts = [];
    if (S.login) starts.push({ nodeId: S.login.f.id, name: 'P1 · Sign up → verify → profile → approval' });
    if (S.home) starts.push({ nodeId: S.home.f.id, name: 'P2–P4 · Social, posting, stories' });
    if (S.chats) starts.push({ nodeId: S.chats.f.id, name: 'P5 · Messaging (ticks animate)' });
    if (S.events) starts.push({ nodeId: S.events.f.id, name: 'P6 · Events and RSVP' });
    if (S.groups) starts.push({ nodeId: S.groups.f.id, name: 'P7 · Presentation groups' });
    if (S.notifs) starts.push({ nodeId: S.notifs.f.id, name: 'P8 · Notifications' });
    page.flowStartingPoints = starts;
  });
  return S;
}
