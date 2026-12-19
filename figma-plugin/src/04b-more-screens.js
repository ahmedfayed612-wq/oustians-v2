// ---------- Remaining P0 screens (added 19 Dec 2026; no invite codes) ----------
ICON.mail = '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>';
ICON.camera = '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>';
ICON.down = '<path d="m6 9 6 6 6-6"/>';
ICON.download = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>';
ICON.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
ICON.globe = '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>';
ICON.eyeOff = '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>';

function stepTag(n) { return T(L('Step ' + n + ' of 3', 'الخطوة ' + n + ' من 3'), { size: 13, w: 'sb', color: 'primary', lh: 'auto' }); }
function title(t) { return T(t, { size: 26, w: 'b', fill: true }); }
function sub(t) { return T(t, { size: 15, color: 'muted-foreground', fill: true }); }
function listRow(ic, a, b, right, tone) {
  return row({ h: b ? 64 : 52, gap: 12, align: 'CENTER', fill_: true, name: 'List row · ' + a }, [
    ic ? row({ w: 36, h: 36, r: 10, fill: tone === 'danger' ? 'destructive-surface' : 'secondary', align: 'CENTER', justify: 'CENTER' }, [icon(ic, tone === 'danger' ? 'destructive' : 'primary', 18)]) : null,
    fx(col({ gap: 2 }, [T(a, { size: 15, w: 'm', color: tone === 'danger' ? 'destructive' : 'foreground', lh: 'auto' }), b ? T(b, { size: 12, color: 'muted-foreground', fill: true }) : null])),
    right === undefined ? icon('right', 'muted-foreground', 18) : right,
  ]);
}
function group(t, kids) { return col({ gap: 4, fill_: true, name: 'Group · ' + t }, [T(t, { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }), col({ pad: [4, 16], r: 16, fill: 'card', stroke: 'border', fill_: true }, kids)]); }
function chip(t, on) { return row({ h: 36, pad: [0, 14], gap: 6, r: 999, fill: on ? 'primary' : 'card', stroke: on ? null : 'border', align: 'CENTER', name: 'Chip' }, [on ? icon('check', 'primary-foreground', 14, 3) : null, T(t, { size: 14, w: 'sb', color: on ? 'primary-foreground' : 'foreground', lh: 'auto' })]); }
function selectField(label, value) { return fx(col({ gap: 6, name: 'Select' }, [T(label, { size: 14, w: 'm', lh: 'auto' }), fx(row({ h: 48, pad: [0, 14], r: 12, fill: 'card', stroke: 'input', align: 'CENTER', justify: 'SPACE_BETWEEN' }, [T(value, { size: 15, lh: 'auto' }), icon('down', 'muted-foreground', 18)]))])); }
function textArea(label, value, h) { return fx(col({ gap: 6, name: 'Textarea' }, [T(label, { size: 14, w: 'm', lh: 'auto' }), fx(col({ h: h || 96, pad: 14, r: 12, fill: 'card', stroke: 'input' }, [T(value, { size: 15, color: value ? 'foreground' : 'muted-foreground', fill: true })]))])); }
function radio(t, on, d) { return row({ h: d ? 64 : 52, pad: [0, 14], gap: 12, r: 12, fill: on ? 'secondary' : 'card', stroke: on ? 'primary' : 'border', sw: on ? 2 : 1, align: 'CENTER', fill_: true, name: 'Radio · ' + t }, [row({ w: 20, h: 20, r: 999, stroke: on ? 'primary' : 'input', sw: on ? 6 : 1.5 }, []), fx(col({ gap: 2 }, [T(t, { size: 15, w: 'sb', lh: 'auto' }), d ? T(d, { size: 12, color: 'muted-foreground', lh: 'auto' }) : null]))]); }
function bigIcon(ic, tone) { return row({ w: 72, h: 72, r: 24, fill: tone === 'danger' ? 'destructive-surface' : tone === 'gold' ? 'gold-surface' : 'secondary', align: 'CENTER', justify: 'CENTER' }, [icon(ic, tone === 'danger' ? 'destructive' : tone === 'gold' ? 'gold' : 'primary', 34)]); }

function sRegister() {
  const f = screen('AUTH-02', 'Create account');
  const bar = topBar(''); add(f, [bar]);
  const cont = button('Primary', L('Continue', 'متابعة'), { full: true });
  bodyOf(f, [stepTag(1), title(L('Create your account', 'أنشئ حسابك')), sub(L('Oustians is for OUST students, faculty and staff. An admin reviews every new account before you can see campus content.', 'Oustians لطلاب وأعضاء هيئة تدريس وموظفي جامعة العبور. يراجع المشرف كل حساب جديد قبل ظهور محتوى الجامعة.')),
    input('Filled', L('Full name (as in university records)', 'الاسم الكامل (كما في سجلات الجامعة)'), L('Mariam Adel Hassan', 'مريم عادل حسن')),
    input('Error', L('Email', 'البريد الإلكتروني'), 'mariam.adel@example.com', L('This email already has an account. Log in or reset your password.', 'هذا البريد مسجّل بالفعل. سجّل الدخول أو أعد تعيين كلمة المرور.')),
    input('Focus', L('Password', 'كلمة المرور'), '••••••••••', L('At least 10 characters.', '١٠ أحرف على الأقل.')),
    T(L('I am a…', 'أنا…'), { size: 14, w: 'm', lh: 'auto' }), row({ gap: 8 }, [chip(L('Student', 'طالب'), true), chip(L('Faculty', 'هيئة تدريس'), false), chip(L('Staff', 'موظف'), false)]),
    T(L('Your role is verified by an admin before a badge appears.', 'يتحقق المشرف من دورك قبل ظهور الشارة.'), { size: 12, color: 'muted-foreground', lh: 'auto' }),
    cont, T(L('Already have an account? Log in', 'لديك حساب؟ سجّل الدخول'), { size: 14, w: 'sb', color: 'primary', lh: 'auto' })], { gap: 14, pad: [8, 24, 24, 24] });
  return { f, back: bar.children[CTX.rtl ? 2 : 0], cont };
}
function sVerify() {
  const f = screen('AUTH-03', 'Verify email');
  const bar = topBar(''); add(f, [bar]);
  const open = button('Primary', L('I’ve verified — continue', 'أكدت البريد — متابعة'), { full: true });
  bodyOf(f, [stepTag(2), bigIcon('mail'), title(L('Check your email', 'تحقق من بريدك')), sub(L('We sent a link to mariam.adel@example.com. Open it to confirm your email. The link works for 24 hours.', 'أرسلنا رابطًا إلى mariam.adel@example.com. افتحه لتأكيد بريدك. الرابط صالح ٢٤ ساعة.')), open,
    fx(btnNode('Outline', 'Disabled', L('Resend link in 0:42', 'إعادة الإرسال بعد ٠:٤٢'), 'refresh')), T(L('Wrong email? Change it', 'بريد خاطئ؟ غيّره'), { size: 14, w: 'sb', color: 'primary', lh: 'auto' }),
    noteCard(L('Link expired?', 'انتهت صلاحية الرابط؟'), L('Opening an old link shows “This link has expired” with a Resend button. Nothing you entered is lost.', 'فتح رابط قديم يعرض «انتهت صلاحية الرابط» مع زر إعادة الإرسال، دون فقدان بياناتك.'), 342, 'teal')], { gap: 16, pad: [8, 24, 24, 24] });
  return { f, back: bar.children[CTX.rtl ? 2 : 0], open };
}
function sSetup() {
  const f = screen('AUTH-04', 'Profile setup');
  add(f, [topBar(L('Profile', 'الملف'))]);
  const av = avatarNode(88, 'None', 'MA', 0); const cam = row({ w: 30, h: 30, r: 999, fill: 'primary', align: 'CENTER', justify: 'CENTER' }, [icon('camera', 'primary-foreground', 16)]); cam.strokes = [paint('background')]; cam.strokeWeight = 2; abs(av, cam, 58, 58); av.clipsContent = false;
  const submit = button('Primary', L('Submit for review', 'إرسال للمراجعة'), { full: true });
  bodyOf(f, [stepTag(3), title(L('Set up your profile', 'جهّز ملفك')), row({ gap: 14, align: 'CENTER' }, [av, col({ gap: 2 }, [T(L('Add a photo', 'أضف صورة'), { size: 15, w: 'sb', lh: 'auto' }), T(L('Optional · you can add a cover later', 'اختياري · يمكنك إضافة غلاف لاحقًا'), { size: 12, color: 'muted-foreground', lh: 'auto' })])]),
    input('Filled', L('Handle', 'اسم المستخدم'), '@mariam', L('✓ Available', '✓ متاح')), selectField(L('Faculty', 'الكلية'), L('Engineering', 'الهندسة')), selectField(L('Graduation year', 'سنة التخرج'), '2027'),
    textArea(L('Bio (optional)', 'نبذة (اختياري)'), L('Robotics team · coffee before 9 am', 'فريق الروبوتات · قهوة قبل ٩ صباحًا'), 72),
    row({ gap: 12, align: 'CENTER', fill_: true }, [fx(col({ gap: 2 }, [T(L('Private account', 'حساب خاص'), { size: 15, w: 'sb', lh: 'auto' }), T(L('Only connections see your posts and stories', 'يرى منشوراتك وقصصك جهات اتصالك فقط'), { size: 12, color: 'muted-foreground', fill: true })])), switchNode(false)]), submit], { gap: 14, pad: [0, 24, 24, 24] });
  return { f, submit };
}
function sRejected() {
  const f = screen('AUTH-06', 'Not approved');
  bodyOf(f, [spacer(40), bigIcon('alert', 'danger'), title(L('Your account wasn’t approved yet', 'لم تتم الموافقة على حسابك بعد')),
    col({ pad: 18, gap: 6, r: 16, fill: 'card', stroke: 'border', fill_: true }, [T(L('Reason from the admin', 'سبب المشرف'), { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }), T(L('The name on your profile doesn’t match university records. Please use your full official name.', 'الاسم في ملفك لا يطابق سجلات الجامعة. استخدم اسمك الرسمي الكامل.'), { size: 15, fill: true })]),
    row({ gap: 8, align: 'CENTER' }, [rect(72, 6, { fill: 'primary', r: 3 }), rect(72, 6, { fill: 'muted', r: 3 }), rect(72, 6, { fill: 'muted', r: 3 }), T(L('2 of 3 resubmissions left', 'متبقٍ ٢ من ٣ محاولات'), { size: 13, w: 'sb', color: 'primary', lh: 'auto' })]),
    button('Primary', L('Fix details and resubmit', 'عدّل بياناتك وأعد الإرسال'), { full: true }), button('Ghost', L('Contact support', 'تواصل مع الدعم'), { full: true }),
    T(L('After 3 resubmissions, the support contact is the next step.', 'بعد ٣ محاولات يكون التواصل مع الدعم هو الخطوة التالية.'), { size: 12, color: 'muted-foreground', fill: true })], { gap: 16, pad: [8, 24, 24, 24] });
  return { f };
}
function sSuspended() {
  const f = screen('AUTH-07', 'Suspended');
  bodyOf(f, [spacer(40), bigIcon('shield', 'gold'), title(L('Your account is suspended', 'حسابك موقوف مؤقتًا')),
    col({ pad: 18, gap: 10, r: 16, fill: 'card', stroke: 'border', fill_: true }, [listRow('flag', L('Reason', 'السبب'), L('Repeated spam in comments', 'رسائل مزعجة متكررة في التعليقات'), null), listRow('clock', L('Ends', 'ينتهي'), L('Sat 2 Jan 2027, 10:00', 'السبت ٢ يناير ٢٠٢٧، ١٠:٠٠'), null)]),
    textArea(L('Appeal — tell us what happened', 'التظلّم — أخبرنا بما حدث'), '', 110), button('Primary', L('Submit appeal', 'إرسال التظلّم'), { full: true }),
    T(L('One open appeal at a time. A different moderator reviews it.', 'تظلّم واحد مفتوح في كل مرة، ويراجعه مشرف آخر.'), { size: 12, color: 'muted-foreground', fill: true })], { gap: 16, pad: [8, 24, 24, 24] });
  return { f };
}
function sRecovery() {
  const f = screen('AUTH-08', 'Password recovery');
  add(f, [topBar('')]);
  bodyOf(f, [title(L('Reset your password', 'إعادة تعيين كلمة المرور')), sub(L('Enter the email you signed up with.', 'أدخل البريد الذي سجلت به.')), input('Filled', L('Email', 'البريد الإلكتروني'), 'mariam.adel@example.com'), button('Primary', L('Send reset link', 'إرسال الرابط'), { full: true }),
    col({ pad: 16, gap: 6, r: 14, fill: 'success-surface', fill_: true }, [row({ gap: 8, align: 'CENTER' }, [icon('check', 'success', 18, 3), T(L('Check your inbox', 'تحقق من بريدك'), { size: 15, w: 'sb', color: 'success', lh: 'auto' })]), T(L('If an account exists for this email, a link is on its way. (We never say whether an email is registered.)', 'إذا كان هناك حساب بهذا البريد فالرابط في الطريق. (لا نكشف إن كان البريد مسجّلًا.)'), { size: 13, fill: true })])], { gap: 16, pad: [8, 24, 24, 24] });
  return { f };
}
function personRow(n, ini, t, meta, right) { return row({ h: 64, gap: 12, align: 'CENTER', fill_: true, name: 'Person · ' + n }, [avatarNode(44, 'None', ini, t), fx(col({ gap: 2 }, [T(n, { size: 15, w: 'sb', lh: 'auto' }), T(meta, { size: 12, color: 'muted-foreground', lh: 'auto' })])), right]); }
function sSearch() {
  const f = screen('SRCH-01', 'People search');
  const cancel = T(L('Cancel', 'إلغاء'), { size: 15, w: 'sb', color: 'primary', lh: 'auto' });
  add(f, [row({ w: 390, h: 64, pad: [0, 16], gap: 10, align: 'CENTER', name: 'Search bar' }, [fx(row({ h: 44, pad: [0, 14], gap: 8, r: 12, fill: 'card', stroke: 'ring', sw: 2, align: 'CENTER' }, [icon('search', 'primary', 18), T(L('eng', 'هند'), { size: 15, lh: 'auto' })])), cancel])]);
  bodyOf(f, [T(L('People · matching name, @handle or faculty', 'أشخاص · بالاسم أو @المعرّف أو الكلية'), { size: 12, w: 'sb', color: 'muted-foreground', lh: 'auto' }),
    personRow(L('Omar Khaled', 'عمر خالد'), 'OK', 1, L('@omar · Engineering ’27 · Connected', '@omar · هندسة ٢٧ · متصل'), icon('message', 'primary', 20)),
    personRow(L('Engy Samir', 'إنجي سمير'), 'ES', 2, L('@engy · Pharmacy ’26 · 3 mutual', '@engy · صيدلة ٢٦ · ٣ مشتركون'), btnNode('Secondary', 'Default', L('Connect', 'تواصل'), null, { h: 34, px: 12 })),
    personRow(L('Eng. Tamer Lotfy', 'م. تامر لطفي'), 'TL', 4, L('@tlotfy · Staff · Requested', '@tlotfy · موظف · تم الإرسال'), btnNode('Outline', 'Default', L('Requested', 'مُرسل'), null, { h: 34, px: 12 })),
    personRow(L('Youssef Tarek', 'يوسف طارق'), 'YT', 3, L('@youssef · Business ’28 · Private', '@youssef · إدارة ٢٨ · خاص'), icon('lock', 'muted-foreground', 18)),
    noteCard(L('Search rules', 'قواعد البحث'), L('Arabic letters are normalised (أ إ ا, ة ه, ى ي). Blocked people never appear. Private accounts show a limited card.', 'يتم توحيد الحروف العربية. لا يظهر المحظورون، وتظهر الحسابات الخاصة ببطاقة محدودة.'), 358, 'teal')], { gap: 8 });
  return { f, cancel };
}
function sConnections() {
  const f = screen('CONN-01', 'Connections');
  add(f, [topBar(L('Connections', 'جهات الاتصال'))]);
  const reqRow = (n, ini, t, m) => col({ gap: 0, fill_: true }, [personRow(n, ini, t, m, null), row({ gap: 8, pad: [0, 0, 8, 56], noFlip: CTX.rtl ? false : true }, [btnNode('Primary', 'Default', L('Accept', 'قبول'), null, { h: 36, px: 16 }), btnNode('Outline', 'Default', L('Decline', 'رفض'), null, { h: 36, px: 16 })])]);
  bodyOf(f, [useInst('Tabs') ? fx(inst('Tabs', { Active: '1' })) : fx(tabsNode([L('Requests · 2', 'الطلبات · ٢'), L('Connections', 'المتصلون'), L('Sent', 'المرسلة')], 0)),
    reqRow(L('Youssef Tarek', 'يوسف طارق'), 'YT', 4, L('Business ’28 · 2 mutual', 'إدارة ٢٨ · ٢ مشتركان')), reqRow(L('Hana Mostafa', 'هنا مصطفى'), 'HM', 2, L('Dentistry ’27', 'أسنان ٢٧')),
    sectionTitle(L('Suggested for you', 'مقترحون لك'), L('Faculty · year · mutuals', 'الكلية · السنة · المشتركون')), row({ gap: 10 }, [suggestCard(L('Engy Samir', 'إنجي سمير'), 'ES', 2, L('Pharmacy ’26', 'صيدلة ٢٦')), suggestCard(L('Karim Adel', 'كريم عادل'), 'KA', 0, L('Engineering ’27', 'هندسة ٢٧'))]),
    T(L('Declined someone? They can ask again after 7 days.', 'رفضت أحدهم؟ يمكنه الطلب مجددًا بعد ٧ أيام.'), { size: 12, color: 'muted-foreground', lh: 'auto' })]);
  return { f };
}
function sMyProfile() {
  const f = screen('PROF-01', 'My profile');
  add(f, [headerNode()]);
  const edit = button('Outline', L('Edit profile', 'تعديل الملف'), { full: true });
  const item = (done, t) => row({ gap: 10, align: 'CENTER', fill_: true }, [row({ w: 22, h: 22, r: 999, fill: done ? 'success' : null, stroke: done ? null : 'input', sw: 1.5, align: 'CENTER', justify: 'CENTER' }, [done ? icon('check', 'primary-foreground', 14, 3) : null]), fx(T(t, { size: 14, w: done ? 'r' : 'sb', color: done ? 'muted-foreground' : 'foreground', lh: 'auto' }))]);
  const checklist = col({ pad: 18, gap: 10, r: 16, fill: 'card', stroke: 'primary', fill_: true, name: 'Onboarding checklist' }, [row({ fill_: true, justify: 'SPACE_BETWEEN', align: 'CENTER' }, [T(L('Get started', 'ابدأ'), { size: 16, w: 'b', lh: 'auto' }), T('3/5', { size: 14, w: 'b', color: 'primary', lh: 'auto', ar: false })]), row({ gap: 4, fill_: true }, [fx(rect(10, 6, { fill: 'primary', r: 3 })), fx(rect(10, 6, { fill: 'primary', r: 3 })), fx(rect(10, 6, { fill: 'primary', r: 3 })), fx(rect(10, 6, { fill: 'muted', r: 3 })), fx(rect(10, 6, { fill: 'muted', r: 3 }))]),
    item(true, L('Add a photo', 'أضف صورة')), item(true, L('Write a bio', 'اكتب نبذة')), item(true, L('Check privacy', 'راجع الخصوصية')), item(false, L('Connect with 3 classmates · 1/3', 'تواصل مع ٣ زملاء · ١/٣')), item(false, L('Post or react for the first time', 'انشر أو تفاعل لأول مرة'))]);
  const stats = row({ gap: 24 }, [[L('Connections', 'جهات الاتصال'), '24'], [L('Posts', 'منشورات'), '7'], [L('Groups', 'مجموعات'), '2']].map(([a, b]) => col({ gap: 0 }, [T(b, { size: 18, w: 'b', lh: 'auto', ar: false }), T(a, { size: 12, color: 'muted-foreground', lh: 'auto' })])));
  bodyOf(f, [row({ gap: 14, align: 'CENTER' }, [avatarNode(72, 'Unseen', 'AF', 3), col({ gap: 2 }, [row({ gap: 6, align: 'CENTER' }, [T(L('Ahmed Fayed', 'أحمد فايد'), { size: 20, w: 'b', lh: 'auto' }), badgeNode('Verified')]), T(L('@ahmed · Engineering ’27', '@ahmed · هندسة ٢٧'), { size: 13, color: 'muted-foreground', lh: 'auto' }), badgeNode('Student')])]), stats, edit, checklist], { gap: 16 });
  const n = nav(f, 'Profile');
  return { f, edit, nav: n };
}
function sEditProfile() {
  const f = screen('PROF-02', 'Edit profile');
  const bar = topBar(L('Edit profile', 'تعديل الملف'), { right: T(L('Save', 'حفظ'), { size: 15, w: 'b', color: 'primary', lh: 'auto' }) }); add(f, [bar]);
  const cover = row({ h: 110, r: 16, fill: 'primary', align: 'CENTER', justify: 'CENTER', fill_: true, clip: true, name: 'Cover' }, [row({ h: 36, pad: [0, 12], gap: 6, r: 999, fill: 'inverse', fillOpacity: 0.5, align: 'CENTER' }, [icon('camera', 'inverse-foreground', 16), T(L('Change cover', 'تغيير الغلاف'), { size: 13, w: 'sb', color: 'inverse-foreground', lh: 'auto' })])]);
  bodyOf(f, [cover, input('Filled', L('Display name', 'الاسم'), L('Ahmed Fayed', 'أحمد فايد')), input('Filled', L('Handle', 'اسم المستخدم'), '@ahmed'), selectField(L('Faculty', 'الكلية'), L('Engineering', 'الهندسة')), selectField(L('Graduation year', 'سنة التخرج'), '2027'), textArea(L('Bio', 'نبذة'), L('Building Oustians · OUST ’27', 'أبني Oustians · العبور ٢٧'), 72),
    T(L('Your role badge can only be changed by an admin.', 'لا يغيّر شارة الدور إلا المشرف.'), { size: 12, color: 'muted-foreground', lh: 'auto' })], { gap: 14 });
  return { f, back: bar.children[CTX.rtl ? 2 : 0] };
}
function sPostDetail() {
  const f = screen('FEED-03', 'Post and comments');
  const bar = topBar(L('Post', 'منشور')); add(f, [bar]);
  const comment = (n, ini, t, txt, time, reply) => row({ gap: 10, align: 'MIN', fill_: true, pad: [0, 0, 0, reply ? 44 : 0], name: reply ? 'Reply' : 'Comment' }, [avatarNode(reply ? 28 : 34, 'None', ini, t), fx(col({ gap: 6 }, [col({ pad: [10, 12], gap: 2, r: 14, fill: 'muted', fill_: true }, [T(n, { size: 13, w: 'sb', lh: 'auto' }), T(txt, { size: 14, fill: true })]), row({ gap: 14 }, [T(time, { size: 12, color: 'muted-foreground', lh: 'auto' }), T(L('React', 'تفاعل'), { size: 12, w: 'sb', color: 'muted-foreground', lh: 'auto' }), reply ? null : T(L('Reply', 'رد'), { size: 12, w: 'sb', color: 'muted-foreground', lh: 'auto' })])]))]);
  bodyOf(f, [postNode({ name: L('Mariam Adel', 'مريم عادل'), initials: 'MA', meta: L('@mariam · Engineering ’27 · 2h', '@mariam · هندسة ٢٧ · منذ ساعتين'), text: L('Our robotics team just qualified for the national finals!', 'فريق الروبوتات تأهل للنهائيات!'), verified: true, badge: 'Student', comments: 3, active: 'Fire' }),
    comment(L('Omar Khaled', 'عمر خالد'), 'OK', 1, L('Congrats!! When is the final?', 'مبروك!! متى النهائي؟'), '1h'), comment(L('Mariam Adel', 'مريم عادل'), 'MA', 0, L('@omar 14 January 🤞', '@omar ١٤ يناير 🤞'), '45m', true), comment(L('Salma Reda', 'سلمى رضا'), 'SR', 2, L('So proud of you all', 'فخورون بكم'), '20m'),
    T(L('Replies stay one level deep; replying to a reply adds @handle.', 'الردود بمستوى واحد؛ الرد على رد يضيف @المعرّف.'), { size: 12, color: 'muted-foreground', lh: 'auto' })], { gap: 14, pad: [8, 16, 110, 16] });
  const c = col({ w: 390, pad: [8, 12, 22, 12], gap: 6, fill: 'card', name: 'Comment composer' }, [row({ gap: 6, align: 'CENTER', pad: [0, 8] }, [T(L('Replying to @omar', 'رد على @omar'), { size: 12, w: 'sb', color: 'primary', lh: 'auto' }), icon('close', 'muted-foreground', 14)]), row({ gap: 8, align: 'CENTER', fill_: true }, [fx(row({ h: 44, pad: [0, 16], r: 999, fill: 'muted', align: 'CENTER' }, [T(L('Add a reply…', 'أضف ردًا…'), { size: 15, color: 'muted-foreground', lh: 'auto' })])), row({ w: 44, h: 44, r: 999, fill: 'primary', align: 'CENTER', justify: 'CENTER' }, [icon('send', 'primary-foreground', 20)])])]);
  abs(f, c, 0, 844 - c.height);
  return { f, back: bar.children[CTX.rtl ? 2 : 0] };
}
function sLightbox() {
  const f = screen('FEED-04', 'Media lightbox', { fill: 'inverse' });
  const close = iconBtnNode('Ghost', 'Default', 'close', { color: 'inverse-foreground' });
  add(f, [row({ w: 390, h: 100, pad: [44, 12, 0, 16], align: 'CENTER', justify: 'SPACE_BETWEEN' }, [T('1 / 2', { size: 15, w: 'sb', color: 'inverse-foreground', lh: 'auto', ar: false }), close]), row({ w: 390, h: 560, fill: 'secondary', align: 'CENTER', justify: 'CENTER', name: 'Image (pinch to zoom)' }, [roof(260, 'primary', 'gold')]), row({ w: 390, pad: 20, gap: 8, justify: 'CENTER' }, [dot(8, 'inverse-foreground'), (() => { const d = dot(8, 'inverse-foreground'); d.opacity = 0.4; return d; })()]), row({ w: 390, pad: [0, 16], justify: 'CENTER' }, [T(L('Swipe to browse · swipe down to close', 'اسحب للتصفح · اسحب لأسفل للإغلاق'), { size: 12, color: 'inverse-foreground', lh: 'auto', align: 'CENTER' })])]);
  return { f, close };
}
function sReport() {
  const f = screen('FEED-05', 'Report dialog');
  const ov = rect(390, 844, { fill: 'inverse', opacity: 0.45, name: 'Overlay' }); abs(f, ov, 0, 0);
  const sheet = col({ w: 390, pad: [10, 20, 34, 20], gap: 10, r: 24, fill: 'card', effects: SHADOW_LG, name: 'Sheet' }, [row({ fill_: true, justify: 'CENTER' }, [rect(40, 4, { fill: 'border', r: 2 })]), T(L('Report post', 'الإبلاغ عن منشور'), { size: 20, w: 'b', lh: 'auto' }), T(L('Mariam won’t know who reported it.', 'لن تعرف مريم من أبلغ.'), { size: 13, color: 'muted-foreground', lh: 'auto' }),
    radio(L('Harassment or bullying', 'تحرش أو تنمّر'), true), radio(L('Spam', 'رسائل مزعجة'), false), radio(L('Hate or violence', 'كراهية أو عنف'), false), radio(L('Pretending to be someone', 'انتحال شخصية'), false), radio(L('Something else', 'شيء آخر'), false),
    textArea(L('Add details (optional)', 'تفاصيل (اختياري)'), '', 64), fx(btnNode('Destructive', 'Default', L('Submit report', 'إرسال البلاغ')))]);
  abs(f, sheet, 0, 844 - sheet.height);
  return { f, ov };
}
function sStoryCompose() {
  const f = screen('STOR-01', 'Story composer', { fill: 'inverse' });
  const close = iconBtnNode('Ghost', 'Default', 'close', { color: 'inverse-foreground' });
  add(f, [row({ w: 390, h: 100, pad: [44, 12, 0, 16], align: 'CENTER', justify: 'SPACE_BETWEEN' }, [T(L('Your story', 'قصتك'), { size: 17, w: 'sb', color: 'inverse-foreground', lh: 'auto' }), close]),
    row({ w: 390, h: 560, fill: 'primary', align: 'CENTER', justify: 'CENTER', name: 'Image 9:16 · drag to crop' }, [roof(260, 'primary-hover', 'gold')]),
    col({ w: 390, pad: [16, 16], gap: 12 }, [T(L('Image only · visible for 24 hours to approved OUST members (connections only if your account is private)', 'صورة فقط · تظهر ٢٤ ساعة لأعضاء العبور (لجهات الاتصال فقط إذا كان حسابك خاصًا)'), { size: 12, color: 'inverse-foreground', fill: true }), fx(btnNode('Primary', 'Default', L('Share to story', 'شارك في القصة'), 'send'))])]);
  return { f, close };
}
function sCreateEvent() {
  const f = screen('EVT-03', 'Create event');
  const bar = topBar(L('New event', 'فعالية جديدة')); add(f, [bar]);
  const cover = row({ h: 120, r: 16, fill: 'card', stroke: 'input', align: 'CENTER', justify: 'CENTER', fill_: true, name: 'Cover upload' }, [col({ gap: 6, align: 'CENTER' }, [icon('image', 'primary', 24), T(L('Add a cover image', 'أضف صورة غلاف'), { size: 13, w: 'sb', color: 'primary', lh: 'auto' })])]); cover.dashPattern = [6, 4];
  const off = row({ pad: 14, gap: 12, r: 14, fill: 'gold-surface', stroke: 'gold', align: 'CENTER', fill_: true, name: 'Official toggle (permission-gated)' }, [icon('verified', 'gold', 22), fx(col({ gap: 2 }, [T(L('Mark as Official', 'تمييز كفعالية رسمية'), { size: 15, w: 'sb', color: 'gold-foreground', lh: 'auto' }), T(L('Shown only to people an admin granted this permission', 'يظهر فقط لمن منحه المشرف هذه الصلاحية'), { size: 12, color: 'gold-foreground', fill: true })])), switchNode(true)]);
  bodyOf(f, [cover, input('Filled', L('Title', 'العنوان'), L('Career fair: meet 30 employers', 'معرض التوظيف')), row({ gap: 10, fill_: true }, [fx(selectField(L('Date', 'التاريخ'), L('Thu 24 Dec', 'الخميس ٢٤ ديسمبر'))), fx(selectField(L('Time', 'الوقت'), '2:00 PM'))]), input('Filled', L('Place', 'المكان'), L('Venue (sample)', 'المكان (مثال)')), selectField(L('Category', 'التصنيف'), L('Career', 'توظيف')), textArea(L('Description', 'الوصف'), '', 72), off, button('Primary', L('Publish event', 'نشر الفعالية'), { full: true })], { gap: 12 });
  return { f, back: bar.children[CTX.rtl ? 2 : 0] };
}
function sSettings() {
  const f = screen('SET-01', 'Settings');
  add(f, [topBar(L('Settings', 'الإعدادات'))]);
  bodyOf(f, [group(L('Account', 'الحساب'), [listRow('user', L('Profile', 'الملف الشخصي'), '@ahmed'), listRow('mail', L('Email and password', 'البريد وكلمة المرور'))]), group(L('Privacy and safety', 'الخصوصية والأمان'), [listRow('lock', L('Privacy', 'الخصوصية'), L('Private account · on', 'حساب خاص · مفعّل')), listRow('eyeOff', L('Blocked and muted', 'المحظورون والمكتومون'), '2 · 1')]),
    group(L('Display', 'العرض'), [listRow('sun', L('Appearance', 'المظهر'), L('System', 'النظام')), listRow('globe', L('Language', 'اللغة'), 'English')]), group(L('Your data', 'بياناتك'), [listRow('download', L('Download my data', 'تنزيل بياناتي')), listRow('trash', L('Delete account', 'حذف الحساب'), null, undefined, 'danger')]),
    button('Ghost', L('Log out', 'تسجيل الخروج'), { full: true })], { gap: 18 });
  return { f };
}
function sPrivacy() {
  const f = screen('SET-02', 'Privacy, blocked, muted');
  add(f, [topBar(L('Privacy', 'الخصوصية'))]);
  bodyOf(f, [group(L('Visibility', 'الظهور'), [listRow('lock', L('Private account', 'حساب خاص'), L('Posts, stories and details only for connections', 'المنشورات والقصص والتفاصيل لجهات الاتصال فقط'), switchNode(true))]),
    noteCard(L('Who can see public accounts?', 'من يرى الحسابات العامة؟'), L('Only approved OUST members — never the open internet. Search shows your name, handle and faculty.', 'أعضاء العبور المعتمدون فقط — لا أحد خارج المجتمع. يظهر في البحث اسمك ومعرّفك وكليتك.'), 358, 'teal'),
    group(L('Blocked · 2', 'المحظورون · ٢'), [personRow(L('Spam Account', 'حساب مزعج'), 'SA', 4, '@spam123', btnNode('Outline', 'Default', L('Unblock', 'إلغاء الحظر'), null, { h: 34, px: 12 })), personRow(L('Kareem N.', 'كريم ن.'), 'KN', 3, '@kn', btnNode('Outline', 'Default', L('Unblock', 'إلغاء الحظر'), null, { h: 34, px: 12 }))]),
    group(L('Muted · 1', 'المكتومون · ١'), [personRow(L('Nour Hassan', 'نور حسن'), 'NH', 3, L('Posts and stories hidden', 'المنشورات والقصص مخفية'), btnNode('Outline', 'Default', L('Unmute', 'إلغاء الكتم'), null, { h: 34, px: 12 }))])], { gap: 16 });
  return { f };
}
function sAppearance() {
  const f = screen('SET-03', 'Appearance and language');
  add(f, [topBar(L('Appearance', 'المظهر'))]);
  const theme = (ic, t, on) => fx(col({ pad: 12, gap: 8, r: 14, fill: on ? 'secondary' : 'card', stroke: on ? 'primary' : 'border', sw: on ? 2 : 1, align: 'CENTER', name: 'Theme · ' + t }, [icon(ic, 'primary', 22), T(t, { size: 13, w: 'sb', lh: 'auto' })]));
  bodyOf(f, [T(L('Theme', 'السمة'), { size: 17, w: 'b', lh: 'auto' }), row({ gap: 10, fill_: true }, [theme('sun', L('Light', 'فاتح'), false), theme('moon', L('Dark', 'داكن'), false), theme('settings', L('System', 'النظام'), true)]), T(L('System follows your phone. No flash of the wrong theme on load.', 'يتبع النظام إعداد هاتفك دون وميض عند الفتح.'), { size: 12, color: 'muted-foreground', fill: true }),
    T(L('Language', 'اللغة'), { size: 17, w: 'b', lh: 'auto' }), radio('English', !CTX.ar, L('Left to right', 'من اليسار لليمين')), radio('العربية', CTX.ar, L('Right to left · ع', 'من اليمين لليسار · ع')), T(L('Switching flips the whole layout instantly.', 'التبديل يقلب الواجهة فورًا.'), { size: 12, color: 'muted-foreground', fill: true })], { gap: 14 });
  return { f };
}
function sDataDelete() {
  const f = screen('SET-04', 'Data and account deletion');
  add(f, [topBar(L('Your data', 'بياناتك'))]);
  bodyOf(f, [col({ pad: 18, gap: 10, r: 16, fill: 'card', stroke: 'border', fill_: true }, [T(L('Download my data', 'تنزيل بياناتي'), { size: 16, w: 'b', lh: 'auto' }), T(L('A copy of your profile, posts, comments and messages. We’ll notify you when the file is ready.', 'نسخة من ملفك ومنشوراتك وتعليقاتك ورسائلك. سنبلغك عند جاهزية الملف.'), { size: 14, color: 'muted-foreground', fill: true }), fx(btnNode('Secondary', 'Default', L('Request my data', 'اطلب بياناتي'), 'download'))]),
    col({ pad: 18, gap: 10, r: 16, fill: 'destructive-surface', stroke: 'destructive', fill_: true }, [T(L('Delete account', 'حذف الحساب'), { size: 16, w: 'b', color: 'destructive', lh: 'auto' }), T(L('Your account is hidden right away and permanently deleted after 14 days. Log in before then to cancel.', 'يُخفى حسابك فورًا ويُحذف نهائيًا بعد ١٤ يومًا. سجّل الدخول قبلها للإلغاء.'), { size: 14, fill: true }), fx(btnNode('Destructive', 'Default', L('Request deletion', 'طلب الحذف'), 'trash'))]),
    noteCard(L('Deletion requested state', 'حالة طلب الحذف'), L('Banner: “Deletion scheduled for 2 Jan · Cancel deletion”. Grace period length needs legal sign-off (D-06).', 'شريط: «الحذف مجدول في ٢ يناير · إلغاء الحذف». مدة المهلة تحتاج مراجعة قانونية.'), 358, 'gold')], { gap: 16 });
  return { f };
}
function adminFrame(name, active, kids) {
  const f = box('h', { w: 1440, h: 900, fill: 'background', clip: true, name: name });
  add(f, [deskSidebar(active, true), col({ gap: 20, pad: 32, name: 'Main' }, kids)]);
  return f;
}
function kpi(t, n, tone) { return col({ w: 250, pad: 20, gap: 6, r: 16, fill: 'card', stroke: 'border', name: 'KPI · ' + t }, [T(t, { size: 13, w: 'sb', color: 'muted-foreground', lh: 'auto' }), T(n, { size: 30, w: 'b', color: tone || 'foreground', lh: 'auto' })]); }
function sAdminOverview() {
  return { f: adminFrame('ADM-01 · Admin overview · Desktop 1440', 'Overview', [T('Overview', { size: 28, w: 'b', lh: 'auto' }), row({ gap: 16 }, [kpi('Pending approvals', '12', 'primary'), kpi('Open reports', '5', 'destructive'), kpi('Open appeals', '1', 'gold-foreground'), kpi('Active suspensions', '3')]),
    T('Recent admin actions (append-only)', { size: 18, w: 'b', lh: 'auto' }), table(['Time', 'Admin', 'Action', 'Target', 'Reason'], [['10:42', 'Moderator · Dina', 'Approved account', 'Mariam Adel', 'Matches records'], ['10:15', 'Moderator · Dina', 'Hid post', '#P-8812', 'Harassment'], ['09:50', 'Super admin · Ali', 'Granted official-event permission', 'Career Services', 'Scope: career events'], ['Yesterday', 'Moderator · Sara', 'Suspended 7 days', '@spam123', 'Repeated spam']], [140, 200, 300, 200, 260])]) };
}
function sApprovals() {
  const panel = col({ w: 460, pad: 24, gap: 14, r: 16, fill: 'card', stroke: 'border', effects: SHADOW_MD, name: 'Applicant review' }, [row({ gap: 12, align: 'CENTER' }, [avatarNode(56, 'None', 'MA', 0), col({ gap: 2 }, [T('Mariam Adel Hassan', { size: 18, w: 'b', lh: 'auto' }), T('mariam.adel@example.com · Student · Engineering ’27', { size: 13, color: 'muted-foreground', lh: 'auto' })])]),
    T('No invite codes: every account is reviewed by hand. Check name and role against university records before approving.', { size: 13, color: 'muted-foreground', width: 412 }),
    listRow('verified', 'Email verified', '18 Dec, 21:04', null), listRow('refresh', 'Submission 1 of 3', 'First attempt', null),
    selectField('Reject reason (required to reject)', 'Name doesn’t match university records'), textArea('Note to applicant', 'Please use your full official name.', 64),
    row({ gap: 8, fill_: true }, [fx(btnNode('Primary', 'Default', 'Approve', 'check')), fx(btnNode('Destructive', 'Default', 'Reject with reason'))]), T('Every decision writes an audit record.', { size: 12, color: 'muted-foreground', lh: 'auto' })]);
  return { f: adminFrame('ADM-02 · Approval queue · Desktop 1440', 'Approvals', [T('Approval queue', { size: 28, w: 'b', lh: 'auto' }), row({ gap: 24, align: 'MIN' }, [table(['Name', 'Type', 'Submitted', 'Attempt'], [['Mariam Adel Hassan', 'Student', '18 Dec, 21:10', '1 of 3'], ['Hany Fawzy', 'Faculty', '18 Dec, 19:02', '1 of 3'], ['Omar Saeed', 'Student', '17 Dec, 08:40', '2 of 3'], ['Laila Nabil', 'Staff', '16 Dec, 14:15', '1 of 3']], [220, 120, 160, 110]), panel])]) };
}
function sBadges() {
  const panel = col({ w: 520, pad: 24, gap: 16, r: 16, fill: 'card', stroke: 'border', effects: SHADOW_MD, name: 'Badge and permission' }, [row({ gap: 12, align: 'CENTER' }, [avatarNode(48, 'None', 'CS', 1), col({ gap: 2 }, [T('Career Services', { size: 18, w: 'b', lh: 'auto' }), T('@careers · Staff', { size: 13, color: 'muted-foreground', lh: 'auto' })])]),
    col({ pad: 16, gap: 10, r: 14, fill: 'background', stroke: 'border', fill_: true }, [T('1 · Display badge (identity only)', { size: 15, w: 'b', lh: 'auto' }), row({ gap: 8 }, [badgeNode('Staff'), badgeNode('Organizer')]), T('Shows on the profile. Grants nothing.', { size: 12, color: 'muted-foreground', lh: 'auto' })]),
    col({ pad: 16, gap: 10, r: 14, fill: 'gold-surface', stroke: 'gold', fill_: true }, [row({ gap: 12, align: 'CENTER', fill_: true }, [fx(T('2 · Official-event permission', { size: 15, w: 'b', color: 'gold-foreground', lh: 'auto' })), switchNode(true)]), selectField('Scope', 'Career events'), T('Separate grant (D-07). Revoking it hides the Official toggle in EVT-03 immediately.', { size: 12, color: 'gold-foreground', width: 440 })]),
    fx(btnNode('Primary', 'Default', 'Save with reason')), T('Super admins only. Audit record written.', { size: 12, color: 'muted-foreground', lh: 'auto' })]);
  return { f: adminFrame('ADM-04 · Badges and permissions · Desktop 1440', 'Badges', [T('Badges and permissions', { size: 28, w: 'b', lh: 'auto' }), row({ gap: 24, align: 'MIN' }, [table(['Person', 'Badge', 'Official events'], [['Career Services', 'Staff · Organizer', 'Granted · career'], ['Robotics Club', 'Organizer', 'Not granted'], ['Dr. Hany Fawzy', 'Faculty', 'Not granted'], ['Student Union', 'Organizer', 'Granted · all']], [220, 200, 180]), panel])]) };
}
function sAudit() {
  const appeal = col({ w: 460, pad: 24, gap: 12, r: 16, fill: 'card', stroke: 'border', effects: SHADOW_MD, name: 'Appeal review' }, [T('Appeal · @spam123', { size: 18, w: 'b', lh: 'auto' }), T('Sanction: 7-day suspension by Moderator · Sara (you can’t review your own decision).', { size: 13, color: 'muted-foreground', width: 412 }),
    col({ pad: 14, r: 12, fill: 'muted', fill_: true }, [T('“My account was hacked, those comments weren’t me. I’ve changed my password.”', { size: 14, fill: true })]),
    radio('Uphold appeal — lift suspension', false), radio('Deny appeal — keep suspension', true), textArea('Reason (sent to user)', 'Comments came from your usual device over several days.', 64), fx(btnNode('Primary', 'Default', 'Submit decision'))]);
  return { f: adminFrame('ADM-06 · Appeals and audit log · Desktop 1440', 'Appeals', [T('Appeals and audit log', { size: 28, w: 'b', lh: 'auto' }), row({ gap: 24, align: 'MIN' }, [col({ gap: 12 }, [T('Audit log — append-only, cannot be edited or deleted', { size: 15, w: 'sb', color: 'muted-foreground', lh: 'auto' }), table(['Time', 'Admin', 'Action', 'Reason'], [['10:42', 'Dina', 'Approved account · Mariam Adel', 'Matches records'], ['10:15', 'Dina', 'Hid post #P-8812', 'Harassment'], ['09:50', 'Ali', 'Granted official events · Career Services', 'Scope: career'], ['Yesterday', 'Sara', 'Suspended @spam123 · 7 days', 'Repeated spam']], [110, 100, 320, 180])]), appeal])]) };
}
