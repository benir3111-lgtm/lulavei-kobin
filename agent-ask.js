// הסוכן, החלק שמבין: שאלה או בקשה בעברית רגילה. עונה מתוך הנתונים, ומכין פעולה שמחכה לאישור. הכל במכשיר, בלי לשלוח כלום החוצה
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, A = App.agent, kit = App.kit, { money } = h, { fmt } = A;
  const rows = t => h.rows[t] || [], byId = (t, id) => rows(t).find(r => r.id === id);
  const norm = s => String(s ?? '').toLowerCase().replace(/[\u0591-\u05c7]/g, '').replace(/["'׳״`’”]/g, '').replace(/[^\u05d0-\u05eaa-z0-9./]+/g, ' ').replace(/(^|\s)[./]+|[./]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const has = (q, ...w) => w.some(x => new RegExp(`(^| )[ושהלבמכ]{0,2}(${x})( |$)`).test(q)); // מילה שלמה, גם עם אותיות שימוש לפניה
  const link = (href, label) => ({ href, label });
  const oLine = o => ({ href: `#/t/orders/${o.id}`, a: `${o.number} · ${A.who(o)}`, b: [o.status, o.ship && `יציאה ${h.relDay(o.ship)}`, `${fmt(A.units(o))} לולבים`].filter(Boolean).join(' · ') });
  const totals = () => kit.debtTotals().map(([c, v]) => money(v, c)).join(' + ');
  const many = (n, one, more) => n === 1 ? one : `${fmt(n)} ${more}`;

  // ---------- תזכורת ----------
  const DAYS = { ראשון: 0, שני: 1, שלישי: 2, רביעי: 3, חמישי: 4, שישי: 5, שבת: 6 }, NUM = { יומיים: 2, שלושה: 3, ארבעה: 4, חמישה: 5, שישה: 6, שבוע: 7, שבועיים: 14, חודש: 30 };
  function remind(raw) {
    let t = String(raw).trim().replace(/^(אפשר |בבקשה |תוכל )*/, '').replace(/^(תזכיר|תזכירי|להזכיר|הזכר|תזכורת|תרשום תזכורת)( לי| לנו)?[\s:,]*/, ''), d = A.today(), found = '', m;
    const cut = (re, f) => { if (found) return; const x = t.match(re); if (!x) return; const v = f(x); if (!v) return; found = v; t = (t.slice(0, x.index) + ' ' + t.slice(x.index + x[0].length)); };
    const E = '(?=[\\s,.!?]|$)', S = '(?:^|\\s)';
    cut(new RegExp(S + 'מחרתיים' + E), () => A.plus(d, 2)); cut(new RegExp(S + 'מחר' + E), () => A.plus(d, 1)); cut(new RegExp(S + 'היום' + E), () => d);
    cut(new RegExp(S + 'בעוד (\\d{1,3}) (ימים|יום|שבועות)' + E), x => A.plus(d, +x[1] * (x[2] === 'שבועות' ? 7 : 1)));
    cut(new RegExp(S + `בעוד (${Object.keys(NUM).join('|')})( ימים)?` + E), x => A.plus(d, NUM[x[1]]));
    cut(new RegExp(S + `(?:ביום|יום|בשבת)(?: (${Object.keys(DAYS).join('|')}))?(?: הבא| הקרוב)?` + E), x => { const w = x[1] ? DAYS[x[1]] : /בשבת/.test(x[0]) ? 6 : -1; if (w < 0) return ''; const n = (w - new Date(d + 'T12:00').getDay() + 7) % 7; return A.plus(d, n || 7); });
    cut(new RegExp(S + 'ב?[-־]?(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?' + E), x => { const y0 = +d.slice(0, 4), y = x[3] ? (+x[3] < 100 ? 2000 + +x[3] : +x[3]) : y0, mk = yy => { const s = `${yy}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}`; return A.ymd(new Date(s + 'T12:00')) === s ? s : ''; }; const v = mk(y); return v && v < d && !x[3] ? mk(y0 + 1) : v; });
    m = t.replace(/\s+/g, ' ').replace(/^[\s,:]*(ש(?=אני|צריך|יש)|לגבי )?/, '').replace(/[\s,.]+$/, '').trim();
    if (!m) return { text: 'מה להזכיר לך? למשל: "תזכיר לי מחר להתקשר לספק".' };
    if (found && found < d) return { text: 'התאריך הזה כבר עבר. כתוב תאריך אחר.' };
    const date = found || A.workday();
    return { text: `להזכיר ב${A.day(date)}: ${m}`, act: { kind: 'note', text: m, date, label: 'לשמור את התזכורת' }, sub: found ? '' : 'לא כתבת מתי, אז בחרתי את היום הקרוב.' };
  }

  // ---------- הזמנה לפי מספר ----------
  function orderOf(q) {
    for (const m of q.match(/\d+/g) || []) { const o = rows('orders').find(x => h.digits(x.number) === m); if (o && (m.length > 2 || has(q, 'הזמנה'))) return o; }
    return null;
  }
  function order(o, q, ask) {
    const st = o.status, info = { text: `${o.number} של ${A.who(o)}: ${st}`, sub: [o.ship && `יציאה ${h.relDay(o.ship)}`, `${fmt(A.units(o))} לולבים`, kit.lackSum(o) && `חסר במלאי ${fmt(kit.lackSum(o))}`, o.balance > 0 && `נשאר לתשלום ${money(o.balance, o.currency)}`].filter(Boolean).join(' · '), links: [link(`#/t/orders/${o.id}`, 'להזמנה')] };
    if (ask) return info;
    const want = has(q, 'תאשר', 'תאשרי', 'לאשר', 'אשר', 'אישור', 'מאושרת') ? 'אושרה' : has(q, 'תתחיל', 'להתחיל', 'לארוז', 'תארוז', 'תעביר לאריזה') ? 'באריזה' : has(q, 'מוכנה', 'ארוזה', 'נארזה', 'סיימנו') ? 'מוכנה' : has(q, 'נשלחה', 'יצאה', 'לשלוח', 'תשלח') ? 'נשלחה' : has(q, 'תבטל', 'לבטל', 'בטל', 'למחוק', 'תמחק') ? 'x' : '';
    if (!want) return info;
    if (want === 'x') return { ...info, text: `ביטול ומחיקה עושים בתוך ${o.number} עצמה`, sub: 'כדי שלא יקרה בטעות.' };
    if (want === st) return { ...info, text: `${o.number} כבר בשלב: ${st}` };
    if (want === 'נשלחה') return ['מוכנה'].includes(st) ? { ...info, text: `מתעדים איך ${o.number} יצאה`, links: [link(`#/x/ship?o=${encodeURIComponent(o.id)}`, 'לתיעוד המשלוח')] } : { ...info, text: `${o.number} עוד לא מוכנה למשלוח`, sub: `היא בשלב: ${st}` };
    const from = { 'אושרה': ['חדשה'], 'באריזה': ['אושרה'], 'מוכנה': ['אושרה', 'באריזה'] }[want];
    if (!from.includes(st)) return { ...info, text: `אי אפשר להעביר את ${o.number} לשלב "${want}"`, sub: `היא עכשיו בשלב: ${st}` };
    return { ...info, text: `להעביר את ${o.number} של ${A.who(o)} לשלב "${want}"?`, act: { kind: 'status', id: o.id, from: st, v: want, label: { 'אושרה': 'כן, לאשר', 'באריזה': 'כן, להתחיל אריזה', 'מוכנה': 'כן, היא מוכנה' }[want] } };
  }

  // ---------- שם של לקוח או ספק ----------
  const NOT = new Set('כמה מה מי יש לי של את עם על כל אני הוא היא לו לה חייב חייבת חייבים הזמנה הזמנות לקוח לקוחות ספק ספקים מצב תראה תגיד לולב לולבים לולבי עוד נשאר היום מחר השבוע לשלוח הודעה מייל תשלום כסף סוחר חנות בית ישיבה ישיבת כנסת קובין העסק הזמין הביא שלי איפה מתי ולמה עכשיו'.split(' '));
  function named(q, list) {
    const parts = q.split(' ').filter(w => w.length > 1), score = r => {
      const n = norm(r.name); if (!n) return 0; if (n.length > 2 && ` ${q} `.includes(` ${n} `)) return 100 + n.length;
      const w = n.split(' ').filter(x => x.length > 2 && !NOT.has(x)); let s = 0;
      for (const p of parts) if (p.length > 2 && !NOT.has(p) && w.some(x => x === p || (p.length > 3 && /^[לשהובמ]/.test(p) && x === p.slice(1)))) s += p.length;
      return s;
    };
    const l = list.map(r => ({ r, s: score(r) })).filter(x => x.s).sort((a, b) => b.s - a.s);
    return l.filter(x => x.s === l[0].s).map(x => x.r);
  }
  function customer(c) {
    const os = rows('orders').filter(o => o.customer === c.id && o.status !== 'בוטלה'), b = kit.balances(c.id), owes = b.filter(([, v]) => v > 0), plus = b.filter(([, v]) => v < 0), old = A.silent().find(x => x.c.id === c.id);
    return { text: `${c.name}: ${owes.length ? `חייב ${A.sums(owes)}` : 'אין חוב פתוח'}`, sub: [plus.length && `יש לו זכות של ${A.sums(plus.map(([k, v]) => [k, -v]))}`, os.length ? many(os.length, 'הזמנה אחת', 'הזמנות') : 'אין הזמנות העונה', old && `ב־${old.y} לקח ${fmt(old.n)}`].filter(Boolean).join(' · '),
      list: os.slice(0, 6).map(oLine), links: [link(`#/t/customers/${c.id}`, 'לכרטיס הלקוח'), old ? link(old.href, `הזמנה לפי ${old.y}`) : link(`#/t/orders/new?customer=${encodeURIComponent(c.id)}`, 'הזמנה חדשה')], wa: owes.length ? A.wa(c, A.msg.due(c, owes)) : '', waText: 'תזכורת תשלום' };
  }
  function supplier(s) {
    const ls = rows('loads').filter(l => l.supplier === s.id), net = ls.reduce((a, l) => a + (+l.net || 0), 0), open = ls.filter(l => l.status !== 'המיון הסתיים').length;
    return { text: `${s.name}: ${ls.length ? `${many(ls.length, 'משאית אחת', 'משאיות')}, ${fmt(net)} לולבים` : 'עוד לא הגיעה ממנו סחורה'}`, sub: open ? `${many(open, 'משאית אחת', 'משאיות')} עוד לא סיימו מיון` : '', list: ls.slice(0, 6).map(l => ({ href: `#/t/loads/${l.id}`, a: l.number, b: [l.status, `${fmt(l.net)} לולבים`, App.moment(l)].join(' · ') })), links: [link(`#/t/suppliers/${s.id}`, 'לכרטיס הספק')] };
  }

  // ---------- נושאים ----------
  const stockLine = s => ({ href: '#/x/stock', a: s.g.name, b: s.free < 0 ? `חסרים להזמנות ${fmt(-s.free)}` : `פנויים ${fmt(s.free)} · במחסן ${fmt(s.in - s.out)} · שמורים להזמנות ${fmt(s.held)}` });
  const T = {
    debts() { const l = kit.debts(); return l.length ? { text: `נשאר לגבות ${totals()}`, sub: many(l.length, 'מלקוח אחד', 'לקוחות'), list: l.slice(0, 8).map(({ c, owes }) => ({ href: `#/t/customers/${c.id}`, a: c.name, b: A.sums(owes) })), links: [link('#/x/debts', 'לגביה ותשלום')] } : { text: 'אף אחד לא חייב כרגע', sub: 'נספרות רק הזמנות שאושרו.' }; },
    paid() { const d = A.today(), l = rows('payments').filter(p => (A.ymd(p.date) || A.ymd(p.created_at)).slice(0, 7) === d.slice(0, 7)), by = {}; l.forEach(p => { const c = p.currency || 'שקל'; by[c] = (by[c] || 0) + (+p.amount || 0); }); return l.length ? { text: `החודש נכנסו ${A.sums(Object.entries(by))}`, sub: many(l.length, 'תשלום אחד', 'תשלומים'), links: [link('#/t/payments', 'לכל התשלומים')] } : { text: 'החודש עוד לא נרשמו תשלומים', links: [link('#/t/payments/new', 'רישום תשלום')] }; },
    stock(only) { const l = kit.stock().filter(s => !only || only.includes(s.g.id)), miss = l.filter(s => s.free < 0); return { text: only ? 'ככה זה עומד במלאי' : miss.length ? `חסר סחורה ב${A.some(miss, s => s.g.name, 7)}` : `פנויים למכירה ${fmt(l.reduce((a, s) => a + s.free, 0))} לולבים`, list: l.map(stockLine), links: [link('#/x/stock', 'למלאי')] }; },
    going(a, b, name) { const l = A.going(a, b), late = A.going(-999, -1); return { text: l.length ? `${name}: ${many(l.length, 'יוצאת הזמנה אחת', 'הזמנות יוצאות')}, ${fmt(l.reduce((x, o) => x + A.units(o), 0))} לולבים` : `${name}: אין הזמנות שצריכות לצאת`, sub: late.length ? `ועוד ${many(late.length, 'הזמנה אחת מאחרת', 'הזמנות מאחרות')}` : '', list: [...late, ...l].slice(0, 10).map(oLine), links: [link('#/x/ships', 'למשלוחים יוצאים')] }; },
    fresh() { const l = rows('orders').filter(o => o.status === 'חדשה'); return { text: l.length ? `${many(l.length, 'הזמנה אחת מחכה', 'הזמנות מחכות')} לאישור` : 'אין הזמנות שמחכות לאישור', list: l.slice(0, 10).map(oLine), links: [link('#/t/orders', 'לכל ההזמנות')] }; },
    loads() { const l = rows('loads').filter(x => x.status !== 'המיון הסתיים'), left = l.reduce((a, x) => a + Math.max(0, (+x.net || 0) - (+x.out || 0) - (+x.back || 0)), 0); return { text: l.length ? `${many(l.length, 'משאית אחת פתוחה', 'משאיות פתוחות')}, נשארו למיין ${fmt(left)} לולבים` : 'אין מיון פתוח', list: l.map(x => ({ href: `#/t/loads/${x.id}`, a: `${x.number} · ${A.supOf(x)}`, b: `${x.status} · מוינו ${fmt(x.out)} מתוך ${fmt(x.net)}` })), links: [link('#/x/sort', 'למיון')] }; },
    silent() { const l = A.silent(); return l.length ? { text: `${many(l.length, 'לקוח אחד', 'לקוחות')} מעונות קודמות עוד לא הזמינו`, sub: 'מי שלקח הכי הרבה ראשון.', list: l.slice(0, 10).map(x => ({ href: x.href, a: x.c.name, b: `ב־${x.y} לקח ${fmt(x.n)}` })) } : { text: 'כל הלקוחות מהעונות הקודמות כבר הזמינו' }; },
    urgent() { const l = A.all().filter(t => !t.off && t.level < 3); return l.length ? { text: many(l.length, 'דבר אחד מחכה לטיפול', 'דברים מחכים לטיפול'), sub: 'אלה הראשונים בתור:', list: l.slice(0, 6).map(t => ({ href: t.href || '', a: t.title, b: t.sub })) } : { text: 'הכל מטופל. אין משהו דחוף.' }; },
    day() { const d = A.today(), on = t => A.ymd(t) === d, st = (o, v) => (o.log || []).some(x => x.v === v && on(x.at)), n = (l, a, b) => l.length ? many(l.length, a, b) : '', os = rows('orders'), l = [n(os.filter(o => on(o.created_at)), 'הזמנה חדשה אחת', 'הזמנות חדשות'), n(os.filter(o => st(o, 'נשלחה')), 'משלוח אחד יצא', 'משלוחים יצאו'), n(os.filter(o => st(o, 'נמסרה')), 'משלוח אחד התקבל', 'משלוחים התקבלו'), n(rows('loads').filter(x => (A.ymd(x.date) || A.ymd(x.created_at)) === d), 'משאית אחת הגיעה', 'משאיות הגיעו'), n(rows('pallets').filter(x => (A.ymd(x.date) || A.ymd(x.created_at)) === d), 'משטח אחד מוין', 'משטחים מוינו'), n(rows('payments').filter(x => (A.ymd(x.date) || A.ymd(x.created_at)) === d), 'תשלום אחד נרשם', 'תשלומים נרשמו')].filter(Boolean); return { text: l.length ? `היום: ${l.join(', ')}` : 'היום עוד לא נרשם כלום', links: [link('#/x/summary', 'לסיכום המלא')] }; },
    inbox() { const off = new Set(A.all().filter(t => t.off).map(t => t.key)), l = A.inbox().filter(x => !off.has(`${x.rule}:${x.id}`)), on = rows('agent_mail').length || rows('agent_wa_state').length; return l.length ? { text: many(l.length, 'הודעה אחת מחכה לתשובה', 'הודעות מחכות לתשובה'), sub: 'מי שמחכה הכי הרבה ראשון. התשובות מוכנות למטה, ב"מחכים לתשובה שלך".', list: l.slice(0, 10).map(x => ({ href: '', a: x.title, b: x.sub })) } : on ? { text: 'אין הודעות שמחכות לתשובה', sub: [!rows('agent_mail').length && 'המייל עוד לא מחובר', !rows('agent_wa_state').length && 'הוואטסאפ עוד לא מחובר'].filter(Boolean).join(' · ') } : { text: 'המייל והוואטסאפ עוד לא מחוברים', sub: 'אחרי החיבור אדע מי כתב ועוד לא קיבל תשובה.', links: [link('#/x/connect', 'למסך החיבור')] }; },
    sukkot() { const s = A.sukkot(); return s.n > 0 ? { text: `נשארו ${fmt(s.n)} ימים עד ערב סוכות`, sub: A.day(s.date) } : { text: s.n === 0 ? 'ערב סוכות היום' : 'סוכות כבר כאן' }; },
    help() { return { text: 'לא הבנתי את השאלה', sub: 'אפשר לכתוב שם של לקוח או ספק, מספר הזמנה, סוג לולב, או לבחור אחת מהשאלות שלמעלה.' }; }
  };
  const grades = q => { let rest = ` ${q} `; return [...rows('grades')].filter(g => g.name).sort((a, b) => b.name.length - a.name.length).filter(g => { const re = new RegExp(` [הלבמו]{0,2}${norm(g.name).replace(/[.]/g, '\\.')}(ים|ות)?(?= )`); if (!re.test(rest)) return false; rest = rest.replace(re, ' '); return true; }).map(g => g.id); };

  App.agent.ask = raw => {
    const q = norm(raw), ask = /\?/.test(raw) || has(q, 'מה', 'איפה', 'האם', 'מתי', 'כמה', 'מצב'); if (!q) return null;
    if (/^((אפשר|בבקשה|תוכל) )*(תזכיר|תזכירי|להזכיר|הזכר|תזכורת|תרשום תזכורת)( |$)/.test(q)) return remind(raw);
    const o = orderOf(q); if (o) return order(o, q, ask);
    if (has(q, 'הזמנה') && /\d{2,}/.test(q) && !has(q, '20\\d\\d')) return { text: `לא מצאתי הזמנה עם המספר ${q.match(/\d{2,}/)[0]}`, links: [link('#/t/orders', 'לכל ההזמנות')] };
    const cs = named(q, rows('customers')), ss = named(q, rows('suppliers'));
    if (cs.length === 1 && !(ss.length && has(q, 'ספק', 'הביא', 'משאית'))) return customer(cs[0]);
    if (ss.length === 1 && !cs.length || (ss.length === 1 && has(q, 'ספק', 'הביא', 'משאית'))) return supplier(ss[0]);
    if (cs.length > 1) return { text: `מצאתי ${fmt(cs.length)} לקוחות בשם דומה. למי התכוונת?`, list: cs.slice(0, 10).map(c => ({ href: `#/t/customers/${c.id}`, a: c.name, b: c.city || '' })) };
    if (has(q, 'לתשובה', 'לענות', 'עניתי', 'כתב', 'כתבו', 'מיילים', 'מייל', 'וואטסאפ', 'ווטסאפ', 'הודעה', 'הודעות')) return T.inbox();
    const owe = has(q, 'חייב', 'חייבים', 'חייבת', 'חוב', 'חובות', 'גביה', 'גבייה', 'לגבות', 'יתרה', 'כסף פתוח');
    if (owe) return T.debts();
    if (has(q, 'לא הזמינו', 'עוד לא הזמין', 'לא הזמין', 'עונה קודמת', 'עונות קודמות', 'שנה שעברה')) return T.silent();
    if (has(q, 'נכנס כסף', 'שילמו', 'שילם', 'תשלומים', 'שולם', 'תשלום', 'הכנסות') || (has(q, 'כסף') && has(q, 'נכנס', 'החודש'))) return T.paid();
    if (has(q, 'סוכות', 'ערב חג', 'החג')) return T.sukkot();
    const gs = grades(q), stock = has(q, 'מלאי', 'לולבים', 'לולב', 'נשאר', 'נשארו', 'פנוי', 'פנויים', 'מחסן', 'חסר', 'חסרים', 'סוג');
    if (gs.length === 1 && byId('grades', gs[0])?.name === 'כסף' && !stock) { const a = T.debts(); return { ...a, sub: [a.sub, 'אם התכוונת ללולב מסוג כסף, כתוב "מלאי כסף"'].filter(Boolean).join(' · ') }; }
    if (gs.length) return T.stock(gs);
    if (has(q, 'מה קרה', 'קרה היום', 'סיכום', 'תסכם')) return T.day();
    if (has(q, 'דחוף', 'לעשות', 'לטפל', 'בוער', 'פתוח היום', 'סדר יום', 'חשוב')) return T.urgent();
    if (has(q, 'לאישור', 'לאשר', 'חדשות', 'הזמנות חדשות', 'מחכות')) return T.fresh();
    if (stock) return T.stock();
    if (has(q, 'משאית', 'משאיות', 'מיון', 'למיין', 'סחורה', 'ממיינים')) return T.loads();
    if (has(q, 'מאחרות', 'מאחרת', 'איחור', 'באיחור')) return T.going(-999, -1, 'מאחרות');
    if (has(q, 'מחר')) return T.going(1, 1, 'מחר');
    if (has(q, 'יוצא', 'יוצאות', 'יוצאים', 'לצאת', 'משלוח', 'משלוחים', 'שבוע', 'היום', 'לוז')) return has(q, 'היום') ? T.going(0, 0, 'היום') : T.going(0, 6, 'בשבוע הקרוב');
    if (has(q, 'כסף')) return T.debts();
    if (has(q, 'חזרות', 'התייבשות', 'חזר', 'חזרו')) return { text: 'כל החזרות מרוכזות במסך אחד', links: [link('#/x/returns', 'לחזרות והתייבשות')] };
    if (has(q, 'חלקה', 'חלקות', 'קטיף', 'צפי')) return { text: 'הצפי לכל חלקה מחושב במסך החלקות', links: [link('#/x/plots', 'לחלקות וצפי קטיף')] };
    if (has(q, 'מכולה', 'מכולות')) return { text: 'את המכולה מחשבים במסך שלה', links: [link('#/x/container', 'לכמה נכנס במכולה')] };
    if (has(q, 'הזמנות', 'הזמנה')) return T.fresh();
    return T.help();
  };
})();
