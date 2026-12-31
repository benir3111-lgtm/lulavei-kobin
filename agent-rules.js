// הקוד הזה רץ גם בענן, בסיכום הבוקר: אחרי כל שינוי כאן מריצים supabase/build-morning.mjs ומתקינים מחדש את kobin-morning
// הסוכן, החלק שחושב: עובר על כל נתוני העסק ומחזיר מה צריך טיפול, מהדחוף לפחות דחוף. בלי מסך, ושום דבר לא משתנה כאן
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, kit = App.kit, { money } = h;
  const rows = t => h.rows[t] || [], byId = (t, id) => rows(t).find(r => r.id === id);
  const fmt = n => Number(n || 0).toLocaleString('en-US'), int = v => Math.max(0, parseInt(v, 10) || 0);
  const ymd = v => !v ? '' : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : isNaN(new Date(v)) ? '' : new Date(v).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  const today = () => ymd(new Date());
  const plus = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x); };
  const workday = () => { const x = plus(today(), 1); return new Date(x + 'T12:00').getDay() === 6 ? plus(x, 1) : x; }; // מחר, ואם זה שבת אז יום ראשון
  const gap = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5); // כמה ימים מ-a עד b
  const ago = n => n <= 0 ? 'היום' : n === 1 ? 'אתמול' : n === 2 ? 'לפני יומיים' : `לפני ${n} ימים`;
  const day = d => new Date(d + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
  const OPEN = ['אושרה', 'באריזה', 'מוכנה'], OUT = ['נשלחה', 'נמסרה'];
  const at = (o, s) => ymd((o.log || []).filter(x => x.v === s).pop()?.at);
  const who = o => byId('customers', o.customer)?.name || 'לקוח בלי שם';
  const units = o => (o.lines || []).reduce((a, l) => a + kit.unitsOf(l), 0);
  const sums = owes => owes.map(([c, v]) => money(v, c)).join(' + ');
  const some = (list, f = x => x, n = 3) => list.slice(0, n).map(f).join(', ') + (list.length > n ? ` ועוד ${list.length - n}` : '');
  const supOf = l => byId('suppliers', l?.supplier)?.name || 'ספק לא ידוע';
  const wa = (c, text) => c?.phone && h.digits(c.phone).length > 8 ? `https://wa.me/${h.intl(c.phone)}?text=${encodeURIComponent(text)}` : '';
  const eng = c => c?.lang === 'אנגלית', hi = c => eng(c) ? `Hello ${c.contact || c.name},` : `שלום ${c.contact || c.name},`, SIGN = c => eng(c) ? 'Kobin Lulavim' : 'לולבי קובין';
  const msg = {
    due: (c, owes) => [hi(c), eng(c) ? `A friendly reminder: your open balance is ${sums(owes)}. Thank you.` : `תזכורת קטנה: היתרה הפתוחה היא ${sums(owes)}. תודה רבה.`, SIGN(c)].join('\n'),
    got: (c, o) => [hi(c), eng(c) ? `Has order ${h.digits(o.number)} arrived? Please confirm here:` : `${o.number} הגיעה? מאשרים כאן:`, kit.mineLink(), SIGN(c)].join('\n'),
    again: c => [hi(c), eng(c) ? 'We are taking lulav orders for the coming season. You can order here:' : 'אנחנו מקבלים הזמנות לעונה הקרובה. מזמינים כאן:', kit.mineLink().replace(/#.*$/, ''), SIGN(c)].join('\n')
  };
  // תשובה מוכנה להודעה שנכנסה. מצב ההזמנה נכתב רק כששואלים עליו ויש הזמנה אחת פעילה
  const SAY = { 'חדשה': ['התקבלה ומחכה לאישור', 'was received and is waiting for approval'], 'אושרה': ['אושרה', 'is approved'], 'באריזה': ['באריזה', 'is being packed'], 'מוכנה': ['מוכנה לצאת', 'is ready to ship'], 'נשלחה': ['יצאה לדרך', 'is on its way'] };
  function reply(c, text) {
    if (!c) return 'שלום,\n';
    const l = rows('orders').filter(o => o.customer === c.id && SAY[o.status]), o = l.length === 1 && /הזמנה|איפה|מתי|הגיע|יצא|מוכנ|משלוח|order|when|where|status|ship/i.test(text) ? l[0] : null, en = eng(c);
    return [hi(c), o && (en ? `Order ${h.digits(o.number)} ${SAY[o.status][1]}.` : `${o.number} ${SAY[o.status][0]}.`), o && o.ship && !['נשלחה', 'חדשה'].includes(o.status) && gap(today(), ymd(o.ship)) >= 0 && (en ? `Planned ship date: ${ymd(o.ship).split('-').reverse().join('.')}.` : `תאריך היציאה המתוכנן: ${ymd(o.ship).split('-').reverse().join('.')}.`), !o && ' ', SIGN(c)].filter(Boolean).join('\n');
  }
  // מיילים והודעות וואטסאפ שעוד לא נענו. מגיעים מהחיבורים שבמסך connect
  const flat = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim(), low = s => flat(s).toLowerCase();
  function inbox() {
    const d = today(), out = [], people = [...rows('customers').map(c => ({ c })), ...rows('suppliers').map(s => ({ s }))], one = f => { const l = people.filter(x => f(x.c || x.s)); return l.length === 1 ? l[0] : null; };
    const waits = n => n <= 0 ? 'הגיע היום' : `מחכה ${n === 1 ? 'מאתמול' : n === 2 ? 'כבר יומיים' : `כבר ${n} ימים`}`;
    const bill = s => !/^(re|fwd?|השב|הועבר)\s*:/i.test(s) && /חשבונית.*\d{4,}/.test(s); // חשבונית אוטומטית לא מחכה לתשובה
    rows('agent_mail').forEach(b => (b.items || []).filter(x => x && x.id && !bill(flat(x.subject))).forEach(x => {
      const n = Math.max(0, gap(ymd(x.at) || d, d)), p = one(r => r.email && low(r.email) === low(x.addr)), who = p ? (p.c || p.s).name : flat(x.from) || flat(x.addr);
      out.push({ rule: 'mail', id: `${x.id}|${x.at}`, n, p, who, title: `${who} מחכה לתשובה במייל`, sub: [waits(n), flat(x.subject), flat(x.text)].filter(Boolean).join(' · '), href: `https://mail.google.com/mail/?authuser=${encodeURIComponent(b.account || '')}#all/${encodeURIComponent(x.id)}`, open: 'פתיחת המייל', copy: p?.c ? reply(p.c, `${x.subject} ${x.text}`) : '' });
    }));
    rows('agent_wa').forEach(x => {
      const n = Math.max(0, gap(ymd(x.at) || d, d)); if (n > 14) return;
      const dg = /^[+\d\s()-]+$/.test(flat(x.name)) && h.digits(x.name).length > 8 ? h.intl(x.name) : '', p = one(r => dg ? r.phone && h.intl(r.phone) === dg : [r.name, r.contact].some(v => v && low(v) === low(x.name))), who = p ? (p.c || p.s).name : flat(x.name), tel = dg || (p && (p.c || p.s).phone ? h.intl((p.c || p.s).phone) : '');
      out.push({ rule: 'wa', id: `${x.id}|${x.at}`, n, p, who, title: `${who} מחכה לתשובה בוואטסאפ`, sub: [waits(n), flat(x.text)].filter(Boolean).join(' · '), wa: tel.length > 8 ? `https://wa.me/${tel}?text=${encodeURIComponent(reply(p?.c, x.text))}` : '', note: tel ? '' : 'אין לי מספר שלו, אז עונים מהטלפון' });
    });
    return out.sort((a, b) => b.n - a.n);
  }
  // כמה זמן מחכים ללקוח לפני ששואלים אם המשלוח הגיע
  const travel = o => o.shipBy === 'אונייה' ? 30 : o.shipBy === 'מטוס' ? 5 : o.delivery === 'משלוח לחו״ל' && !o.shipBy ? 14 : 2;

  function all() {
    const d = today(), out = [];
    // level: 0 דחוף, 1 היום, 2 כדאי, 3 להשלים · group: note, orders, goods, money, fix
    const add = (rule, id, level, group, t) => out.push({ key: `${rule}:${id}`, rule, level, group, ...t });

    rows('agent_notes').filter(n => !n.done && ymd(n.date) && ymd(n.date) <= d).forEach(n => add('note', n.id, 0, 'note', { title: n.text, sub: ymd(n.date) === d ? 'תזכורת להיום' : `תזכורת מ${day(ymd(n.date))}`, note: n.id }));

    for (const o of rows('orders')) {
      const c = byId('customers', o.customer) || {}, name = who(o), href = `#/t/orders/${o.id}`, base = { href, open: 'להזמנה', order: o.id };
      const ship = ymd(o.ship), left = ship ? gap(d, ship) : null, st = o.status, lack = kit.lackSum(o);
      const what = [`${fmt(units(o))} לולבים`, lack && `חסר במלאי ${fmt(lack)}`].filter(Boolean).join(' · ');
      const when = left == null ? '' : left < 0 ? `הייתה צריכה לצאת ${ago(-left)}` : left === 0 ? 'יוצאת היום' : left === 1 ? 'יוצאת מחר' : `יוצאת ב${day(ship)}`;
      if (st === 'חדשה') add('new', o.id, left != null && left <= 2 ? 0 : 1, 'orders', { ...base, title: `${o.number} של ${name} מחכה לאישור`, sub: [`הגיעה ${ago(gap(ymd(o.created_at) || d, d))}`, what, when].filter(Boolean).join(' · '), act: { v: 'אושרה', label: 'אישור ההזמנה' } });
      if (OPEN.includes(st)) {
        const ready = st === 'מוכנה', packed = st === 'באריזה' && (o.lines || []).length && o.lines.every(l => l.d);
        const act = st === 'אושרה' ? { v: 'באריזה', label: 'התחלת אריזה' } : packed ? { v: 'מוכנה', label: 'הכל ארוז' } : null;
        const go = ready ? { href: `#/x/ship?o=${encodeURIComponent(o.id)}`, open: 'לתיעוד המשלוח' } : act ? base : { href: '#/x/pack', open: 'לאריזה' };
        const step = ready ? 'מוכנה, ועוד לא תועד שיצאה' : packed ? 'הכל סומן כארוז' : st === 'באריזה' ? 'עוד באריזה' : 'עוד לא התחילו לארוז';
        if (left != null && left < 0) add('late', `${o.id}:${st}`, 0, 'orders', { ...go, order: o.id, title: `${o.number} של ${name} מאחרת`, sub: [when, step, what].join(' · '), act });
        else if (left != null && left <= 2) add('soon', `${o.id}:${st}:${ship}`, left ? 1 : 0, 'orders', { ...go, order: o.id, title: `${o.number} של ${name} ${when}`, sub: [step, what].join(' · '), act });
        else if (ready || packed) add('ready', `${o.id}:${st}`, 2, 'orders', { ...go, order: o.id, title: `${o.number} של ${name} ${ready ? 'מוכנה לצאת' : 'ארוזה'}`, sub: [step, when, what].filter(Boolean).join(' · '), act });
        else if (left == null) add('nodate', o.id, 2, 'fix', { href: `${href}/edit`, open: 'להוסיף תאריך', title: `ל${o.number} של ${name} אין תאריך יציאה`, sub: [st, what].join(' · ') });
      }
      if (st === 'נשלחה') {
        const sent = at(o, 'נשלחה') || ship, n = sent ? gap(sent, d) : 0;
        if (n >= travel(o)) add('got', o.id, 2, 'orders', { ...base, title: `לבדוק ש${o.number} הגיעה אל ${name}`, sub: [`יצאה ${ago(n)}`, o.shipBy, 'הלקוח עוד לא אישר'].filter(Boolean).join(' · '), wa: c.email ? wa(c, msg.got(c, o)) : '' });
      }
      if (OPEN.includes(st) || OUT.includes(st) || st === 'חדשה') {
        const np = (o.lines || []).filter(l => l.p === '' || l.p == null), nk = kit.noPack(o);
        if (np.length) add('price', o.id, st === 'חדשה' ? 2 : 1, 'fix', { href: `${href}/edit`, open: 'להשלים מחיר', title: `חסר מחיר ב${o.number} של ${name}`, sub: some(np, l => kit.lineName(l), 7) });
        if (nk.length) add('pack', o.id, 1, 'fix', { href: '#/x/stock', open: 'למלאי', title: `לא כתוב כמה לולבים יש בקרטון`, sub: `${o.number} של ${name}: ${some(nk, l => kit.lineName(l), 7)}` });
      }
    }

    // לקוחות עם הזמנה פעילה שחסרים אצלם פרטים
    const active = new Set(rows('orders').filter(o => ['חדשה', ...OPEN, 'נשלחה'].includes(o.status)).map(o => o.customer));
    rows('customers').filter(c => active.has(c.id) && (!c.phone || !c.email)).forEach(c => add('who', c.id, 3, 'fix', { href: `#/t/customers/${c.id}/edit`, open: 'להשלים פרטים', title: `אצל ${c.name} חסר ${[!c.phone && 'טלפון', !c.email && 'מייל'].filter(Boolean).join(' וגם ')}`, sub: !c.email ? 'בלי מייל הלקוח לא מקבל עדכונים ולא יכול לאשר קבלה' : 'בלי טלפון אי אפשר לשלוח לו וואטסאפ' }));

    // מלאי
    const queue = rows('orders').filter(o => ['חדשה', ...OPEN].includes(o.status));
    for (const s of kit.stock()) {
      const wait = queue.filter(o => kit.lackOf(o)[s.g.id]), miss = wait.reduce((a, o) => a + kit.lackOf(o)[s.g.id], 0);
      if (miss) add('lack', s.g.id, wait.some(o => o.ship && gap(d, ymd(o.ship)) <= 7) ? 0 : 1, 'goods', { href: '#/x/stock', open: 'למלאי', title: `חסרים ${fmt(miss)} לולבים מסוג ${s.g.name}`, sub: `מחכות לזה: ${some(wait, o => `${o.number} של ${who(o)}`)}` });
      else if (s.low) add('low', s.g.id, 2, 'goods', { href: '#/x/stock', open: 'למלאי', title: `${s.g.name} עומד להיגמר`, sub: `נשארו פנויים ${fmt(s.free)}` });
    }

    // משאיות ומיון
    for (const l of rows('loads')) {
      const from = ymd(l.date) || ymd(l.created_at) || d, n = gap(from, d), net = int(l.net), done = int(l.out) + int(l.back), base = { href: `#/t/loads/${l.id}`, open: 'למשאית' }, name = `${l.number} של ${supOf(l)}`;
      if (l.status === 'הגיעה') add('sort', l.id, n >= 2 ? 0 : 1, 'goods', { ...base, title: `${name} מחכה למיון`, sub: [`הגיעה ${ago(n)}`, net && `${fmt(net)} לולבים`, l.place].filter(Boolean).join(' · ') });
      else if (l.status === 'במיון') {
        if (net && done === net) add('sorted', l.id, 2, 'goods', { ...base, title: `המיון של ${name} נגמר`, sub: 'כל הכמות נרשמה. נשאר ללחוץ "סיום המיון"' });
        else if (n >= 2 && done < net) add('sorting', l.id, 1, 'goods', { ...base, title: `המיון של ${name} עוד פתוח`, sub: `מוינו ${fmt(l.out)} מתוך ${fmt(net)} · התחיל ${ago(n)}` });
      }
      if (net && l.out > net) add('over', l.id, 1, 'fix', { ...base, title: `יותר מדי לולבים ב${name}`, sub: `הגיעו ${fmt(net)}, ונרשמו ${fmt(l.out)} במשטחים. כדאי לבדוק` });
      if (l.status !== 'המיון הסתיים' && !l.doc?.length) add('doc', l.id, 3, 'fix', { ...base, title: `אין צילום תעודה ל${name}`, sub: 'מצלמים או מעלים בתוך כרטיס המשאית' });
    }

    // חזרות
    const R = { href: '#/x/returns', open: 'לחזרות' }, ret = rows('returns'), supId = r => byId('loads', r.load)?.supplier || r.supplier || '', sum = l => l.reduce((a, r) => a + int(r.qty), 0);
    const back = ret.filter(r => r.back !== 'לא' && !r.supAt), ids = [...new Set(back.map(supId))];
    ids.forEach(id => { const l = back.filter(r => supId(r) === id); add('ret', `${id || 'none'}:${l.length}`, id ? 2 : 1, id ? 'goods' : 'fix', { ...R, title: id ? `להחזיר ${fmt(sum(l))} לולבים אל ${byId('suppliers', id)?.name || 'ספק שנמחק'}` : `ל־${fmt(sum(l))} לולבים שחזרו לא נבחר ספק`, sub: some([...new Set(l.map(r => r.reason || r.prod || r.kind).filter(Boolean))]) }); });
    ret.filter(r => r.kind === 'התייבשות מלקוח' && r.give !== 'כלום' && !r.custAt).forEach(r => add('dry', r.id, 1, 'money', { ...R, title: `לסגור עם ${byId('customers', r.customer)?.name || 'הלקוח'} על ${fmt(int(r.qty))} לולבים שהתייבשו`, sub: `מגיע לו: ${r.give || 'זיכוי'}` }));

    // גביה: רק מי שכבר קיבל סחורה לפני שלושה ימים ויותר
    for (const { c, owes } of kit.debts()) {
      const sent = rows('orders').filter(o => o.customer === c.id && OUT.includes(o.status)).map(o => at(o, 'נשלחה') || at(o, 'נמסרה') || ymd(o.ship) || ymd(o.created_at)).filter(Boolean).sort()[0], n = sent ? gap(sent, d) : 0;
      if (sent && n >= 3) add('debt', c.id, n >= 14 ? 1 : 2, 'money', { title: `${c.name}: נשארו לגבות ${sums(owes)}`, sub: `הסחורה יצאה ${ago(n)}${c.phone ? '' : ' · אין טלפון בכרטיס'}`, wa: wa(c, msg.due(c, owes)), href: `#/t/payments/new?customer=${encodeURIComponent(c.id)}`, open: 'רישום תשלום' });
    }

    // הודעות: לקוח או ספק מוכר קודם, ומי שמחכה מאתמול דחוף
    inbox().forEach(x => add(x.rule, x.id, x.p ? x.n ? 0 : 1 : 2, 'msg', { title: x.title, sub: [x.sub, x.note].filter(Boolean).join(' · '), href: x.href || (x.p ? `#/t/${x.p.c ? 'customers' : 'suppliers'}/${(x.p.c || x.p.s).id}` : ''), open: x.open || 'לכרטיס', out: x.rule === 'mail', wa: x.wa, waText: 'תשובה', copy: x.copy, ans: true }));
    const cut = (t, hours) => rows(t)[0]?.at && Date.now() - new Date(rows(t)[0].at) > hours * 36e5, CON = { href: '#/x/connect', open: 'למסך החיבור' };
    if (cut('agent_mail', 6)) add('conn', 'mail', 1, 'fix', { ...CON, title: 'החיבור למייל נעצר', sub: 'אני לא רואה מיילים חדשים עד שמחברים שוב' });
    if (cut('agent_wa_state', 96)) add('conn', 'wa', 2, 'fix', { ...CON, title: 'לא הגיע וואטסאפ כבר כמה ימים', sub: 'כדאי לפתוח את MacroDroid בטלפון ולבדוק שהיא פועלת' });

    const marks = {}; rows('agent_marks').forEach(m => { if (!marks[m.key] || String(m.updated_at || '') > String(marks[m.key].updated_at || '')) marks[m.key] = m; });
    out.forEach(t => { const u = marks[t.key]?.until || ''; t.off = u > d ? u : ''; });
    return out.sort((a, b) => a.level - b.level);
  }

  // מי שהזמין בעונה הקודמת (מהאקסל) ועוד אין לו הזמנה במערכת
  function silent() {
    const has = new Set(rows('orders').filter(o => o.status !== 'בוטלה').map(o => o.customer));
    return rows('customers').filter(c => !has.has(c.id)).map(c => { const y = (Array.isArray(c.past) ? c.past : []).filter(x => x?.lines?.length).sort((a, b) => b.y - a.y)[0]; return y && { c, y: y.y, n: y.lines.filter(l => !/^(משלוח|מונית|מודעות)/.test(l.t)).reduce((a, l) => a + (+l.q || +l.h || 0), 0), wa: wa(c, msg.again(c)), href: `#/t/orders/new?customer=${encodeURIComponent(c.id)}&like=${y.y}` }; }).filter(Boolean).sort((a, b) => b.y - a.y || b.n - a.n);
  }
  // הזמנות מאושרות שיוצאות בטווח של ימים מהיום, כמו המספר בדף הבית
  const going = (a, b) => rows('orders').filter(o => OPEN.includes(o.status) && o.ship && (n => n >= a && n <= b)(gap(today(), ymd(o.ship)))).sort((x, y) => x.ship.localeCompare(y.ship));
  // כמה ימים עד ערב סוכות, לפי הלוח העברי
  let suk = null;
  function sukkot() {
    const d = today(); if (suk?.d === d) return suk;
    try { const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' }); for (let i = 0; i < 390; i++) { const x = plus(d, i); if (/^(15 Tishr[ie]i?|Tishr[ie]i? 15)$/.test(f.format(new Date(x + 'T12:00')))) return (suk = { d, n: i - 1, date: plus(x, -1) }); } } catch { /* דפדפן ישן */ }
    return (suk = { d, n: -9 });
  }
  // שבת וחג: בלי התראות
  function rest(d) {
    if (new Date(d + 'T12:00').getDay() === 6) return true;
    const p = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' }).formatToParts(new Date(d + 'T12:00')), g = t => (p.find(x => x.type === t) || {}).value;
    return ['Tishri 1', 'Tishri 2', 'Tishri 10', 'Tishri 15', 'Tishri 22', 'Nisan 15', 'Nisan 21', 'Sivan 6'].includes(`${g('month')} ${g('day')}`);
  }
  // סיכום הבוקר: כותרת ועד ארבע שורות
  function brief() {
    const l = all().filter(t => !t.off && t.level < 3), hot = l.filter(t => !t.level).length, out = going(0, 0).length, old = silent().length, s = sukkot();
    const body = l.length ? [out && (out === 1 ? 'היום יוצאת הזמנה אחת' : `היום יוצאות ${out} הזמנות`), ...l.slice(0, 3).map(t => `• ${t.title}`), l.length > 3 && `ועוד ${l.length - 3}`]
      : [old && (old === 1 ? 'לקוח אחד מעונות קודמות עוד לא הזמין' : `${old} לקוחות מעונות קודמות עוד לא הזמינו`), s.n > 0 && `${fmt(s.n)} ימים עד ערב סוכות`];
    return { title: `בוקר טוב · ${l.length ? `${l.length === 1 ? 'דבר אחד מחכה לך' : `${l.length} דברים מחכים לך`}${hot ? `, ${hot === 1 ? 'אחד דחוף' : `${hot} דחופים`}` : ''}` : 'הכל מטופל'}`, body: body.filter(Boolean).join('\n'), url: './#/x/agent', tag: 'kobin-morning' };
  }
  App.agent = { rest, brief, inbox, all, silent, going, sukkot, today, plus, workday, gap, ago, day, ymd, fmt, units, who, sums, some, wa, msg, supOf, OPEN, OUT };
})();
