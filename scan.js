// צילום שממלא לבד: קורא את המסמך (ocr.js, בתוך המכשיר), מבין מה כתוב, וממלא את הטופס הפתוח. רק שדות ריקים, ושום דבר לא נשמר בלי אישור
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc } = h, kit = App.kit, root = document.getElementById('app');
  const rows = t => h.rows[t] || [], fmt = n => Number(n).toLocaleString('en-US'), GOODS = ['נרתיקים', 'קורה', 'הדסים'];
  const norm = s => String(s || '').toLowerCase().replace(/["'׳״`´\-–.]/g, m => /[-–]/.test(m) ? ' ' : '').replace(/[^\u05d0-\u05eaa-z0-9]+/g, ' ').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ף/g, 'פ').replace(/ץ/g, 'צ').replace(/(^| )סה כ(?= |$)/g, '$1סהכ').trim();
  const near = (a, b, min = 5) => { if (a === b) return true; if (Math.min(a.length, b.length) < min || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };

  // ---------- מספרים ----------
  const numsIn = s => (String(s).replace(/\d{1,2}[/.]\d{1,2}[/.]\d{2,4}/g, ' ').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => ({ v: +(/^\d{1,3}(?:[.,]\d{3})+$/.test(x) ? x.replace(/[.,]/g, '') : /^\d+,\d{1,2}$/.test(x) ? x.replace(',', '.') : x.replace(/,/g, '')), dec: /\.\d{1,2}$|^\d+,\d{1,2}$/.test(x) })).filter(x => isFinite(x.v));
  // תא שכולו מספר: "10. 400" או "2.300 00" הם מספר אחד
  function cellNum(t) {
    const x = String(t).replace(/[^\d.,\s]/g, ' ').trim(); if (!/\d/.test(x) || (String(t).match(/[\u05d0-\u05eaA-Za-z]/g) || []).length > 2) return null;
    const j = x.replace(/\s*([.,])\s*/g, '$1').replace(/^[.,]+|[.,]+$/g, '').trim(), k = j.replace(/\s+/g, ' ').replace(/^(00) (\d{1,4})$/, '$2 $1').replace(/^(\d{2}) ([1-9])$/, '$2 $1'); // האגורות נקראו לפני השקלים
    let m = k.match(/^(\d{1,3}(?:[.,\s]\d{3})+)(?:[.,\s]?(\d{1,2}))?$/); if (m) return { v: +(m[1].replace(/\D/g, '') + '.' + (m[2] || '0')), dec: !!m[2] };
    m = k.match(/^(\d+)[.,\s](\d{1,2})$/); if (m) return { v: +(m[1] + '.' + m[2]), dec: true };
    m = k.replace(/\s/g, ''); return /^\d+$/.test(m) ? { v: +m, dec: false } : null;
  }
  const whole = n => n && !n.dec && Number.isInteger(n.v) && n.v > 0 && n.v < 1e6;
  // נקודה עשרונית קטנה נעלמת לפעמים בצילום. אם כמות כפול מחיר יוצא הסכום רק עם הנקודה, מחזירים אותה
  function solve(q, p, t) { if (p >= 100 && Number.isInteger(p) && Number.isInteger(t) && Math.abs(q * p - t) < 1) return { p: p / 100, t: t / 100 }; for (const a of [1, 100, 10]) for (const b of [1, 100, 10]) if (Math.abs(q * p / a - t / b) < 0.006 * t / b + 0.011) return { p: p / a, t: t / b }; return null; }

  // ---------- מה כתוב ----------
  const EN = { white: 'לבן', green: 'ירוק', silver: 'כסף', orange: 'כתום', kosher: 'כשר', black: 'שחור' };
  function gradeIn(s, loose) {
    const w = norm(s).replace(/(^| )(לולב|לילב)(?!ימ|י )(?=[\u05d0-\u05ea]{3})/g, '$1$2 ').split(' ').map(x => EN[x] ? norm(EN[x]) : x), list = rows('grades').map(g => ({ g, k: norm(g.name).split(' ') })).filter(x => x.k[0]).sort((a, b) => b.k.length - a.k.length);
    for (const { g, k } of list) for (let i = 0; i + k.length <= w.length; i++) if (k.every((x, j) => near(x, w[i + j]))) return g.id;
    if (loose) { // אות אחת לא ברורה בשם הסוג. רק אם יש סוג אחד שמתאים
      const one = (a, b) => a.length === b.length && [...a].filter((x, i) => x !== b[i]).length === 1, last = w.filter(x => !/^(לולב|לילב|לולכ|ארוכ|רגיל)/.test(x) && x.length > 2), hit = list.filter(x => x.k.length === 1 && last.some(y => one(x.k[0], y) || near(x.k[0], y, 4)));
      if (hit.length === 1) return hit[0].g.id;
    }
    const m = norm(s).match(/(?:סוג|רמה|מספר|מס) (\d{1,3})(?: |$)/); return (m && rows('grades').find(g => +g.num === +m[1])?.id) || '';
  }
  const OWN = /^(לולבי )?קובי?נ( לולבימ)?$|^kobin/, KIND = /^(ישיבת|ישיבה|ביהכנ|בית כנסת|מוסדות|קהילת|כולל|חברת) /;
  function nameIn(text, list) { // השם הארוך ביותר שמופיע במסמך. גרש בתוך מילה הוא בדרך כלל י שנקראה לא נכון
    const t = ` ${norm(text)} ${norm(String(text).replace(/(^|[\s\u05d0-\u05ea])['׳](?=[\u05d0-\u05ea])/g, '$1י'))} `, w = t.trim().split(' '); let best = null, top = 0, tie = false;
    for (const r of list) {
      const n = norm(r.name).replace(/ (בעמ|ltd|inc)$/, ''); if (n.length < 3 || OWN.test(n)) continue;
      const k = n.split(' '), bare = n.replace(KIND, ''); let hit = t.includes(` ${n} `) || (bare !== n && bare.length > 4 && t.includes(` ${bare} `)); if (!hit && k.length > 1) for (let i = 0; i + k.length <= w.length && !hit; i++) hit = k.every((x, j) => near(x, w[i + j], 4)) && k.some((x, j) => x === w[i + j] && x.length > 2);
      if (hit && n.length === top && best?.id !== r.id) tie = true; if (hit && n.length > top) { best = r; top = n.length; tie = false; }
    }
    return tie ? null : best;
  }
  const isoOf = s => { for (const m of s.matchAll(/(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})(?!\d)/g)) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3], d = new Date(y, m[2] - 1, +m[1], 12), now = new Date().getFullYear(); if (d.getDate() === +m[1] && d.getMonth() === m[2] - 1 && y >= now - 3 && y <= now + 1) return d.toLocaleDateString('sv-SE'); } return ''; };
  const HEAD = { qty: /^(סהכ )?(כמות|כמ|יחידות|יח|לולבימ|qty|quantity|units|סהכ לולבימ|סהכ יחידות)$/, price: /מחיר|price/, sum: /^(סהכ|סכומ|total|amount)( |$)/, plot: /חלקה|מגדל|plot/, what: /פריט|תיאור|סוג|מוצר|רמה|item|description|type/, box: /קרטונ|ארגז|אריזות|cartons|boxes/, each: /בכל|בקרטונ|באריזה|per/, who: /לקוח|עבור|customer/ };
  const headOf = s => { const n = norm(s); return n.length > 26 || /\d/.test(n) ? '' : HEAD.each.test(n) ? 'each' : Object.keys(HEAD).find(k => HEAD[k].test(n)) || ''; };

  // מספר עוסק וטלפון שמודפסים על התעודה מזהים את הספק גם כשהשם שלו לא נקרא. המערכת לומדת אותם בשמירה הראשונה
  const idsIn = s => [...new Set((s.match(/(?<!\d)(?:0\d-?\d{7}|\d{9})(?!\d)/g) || []).map(x => x.replace(/\D/g, '')))];
  const byIds = ids => { const m = rows('suppliers').filter(r => (r.ids || []).some(i => ids.includes(i))); return m.length === 1 ? m[0] : null; };
  let seen = null; // [הטופס, המספרים] של התעודה האחרונה
  root.addEventListener('submit', e => {
    const f = e.target; if (!f.dataset.load || seen?.[0] !== f || !seen[1].length) return; const ids = seen[1], name = F(f, 'sup')?.value.trim(), id = f.dataset.load; if (!name) return;
    setTimeout(async () => { const l = rows('loads').find(x => x.id === id), r = l && rows('suppliers').find(x => x.id === l.supplier && x.name.trim() === name); if (!r || r.ids?.length || rows('suppliers').some(x => (x.ids || []).some(i => ids.includes(i)))) return; try { await h.save('suppliers', { ...r, ids }); } catch { /* בלי הרשאה: לא לומדים */ } }, 4000);
  }, true);

  function understand(lines) {
    const text = lines.map(l => l.map(c => c.t).join('  ')), all = text.join('\n'), out = { text, items: [], skip: 0, date: '', docNo: '', driver: '', total: 0, count: 0 };
    out.date = isoOf(text.find(t => /תאריך|date/i.test(t) && isoOf(t)) || '') || isoOf(all);
    const label = (re, s) => { for (const t of text) { const m = t.match(re); if (m) return m[1].trim(); } return s || ''; };
    out.docNo = label(/(?:תעוד[הת]|חשבונית|קבלה|הזמנה|אסמכתא|invoice|note|order)[^\d]{0,30}?(\d{3,12})(?![\d/.])/i);
    out.driver = label(/(?:שם ה)?נהג[ :.\-]+([\u05d0-\u05ea][\u05d0-\u05ea'"׳״ ]{1,30})/).split(/\s{2,}/)[0];
    if (/^(רכב|טלפון|חתימה)/.test(out.driver) || !/[\u05d0-\u05ea]{2}/.test(out.driver)) out.driver = '';
    out.track = (all.match(/\b([A-Z]{4}\s?\d{6,7})\b/) || [])[1]?.replace(/\s/g, '') || label(/(?:מעקב|שטר(?: מטען)?|מכולה|tracking|awb|container)[^\dA-Z]{0,16}([A-Z0-9][A-Z0-9-]{5,24})/i);
    out.code = (all.match(/(?:^|\s)([A-Z]{1,2}-?\d{1,4})(?=\s|$)/m) || [])[1] || '';
    out.method = (/bit\b|ביט/i.test(all) && 'ביט') || (/העברה|transfer|wire/i.test(all) && 'העברה') || (/צ['׳]?ק|שיק|המחאה|cheque|check no/i.test(all) && 'צ׳ק') || (/אשראי|ויזה|visa|mastercard/i.test(all) && 'אשראי') || (/מזומן|cash/i.test(all) && 'מזומן') || '';
    out.by = (/מטוס|טיסה|awb|air ?freight/i.test(all) && 'מטוס') || (/אונייה|אוניה|מכולה|container|vessel|b\/l/i.test(all) && 'אונייה') || (/איסוף עצמי/.test(all) && 'איסוף עצמי') || '';
    out.reason = [...new Set((norm(all).match(/(?:^| )(יבש(?:ימ|ות)?|יבשימ|שבור(?:ימ)?|פתוח(?:ימ)?|רקוב(?:ימ)?|פגומ(?:ימ)?|נקטמ(?:ו)?)(?= |$)/g) || []).map(s => s.trim().replace(/מ$/, 'ם')))].join(', ');
    out.ids = idsIn(all); out.supplier = nameIn(all, rows('suppliers')) || byIds(out.ids); out.customer = nameIn(all, rows('customers')); out.year = (all.match(/(?:שנ[הת]|עונ[הת])\D{0,6}(20\d\d)/) || [])[1] || ''; out.rounds = {};
    let cols = null; const cents = /\d[.]\d\d(?!\d)/.test(all);
    lines.forEach((l, li) => {
      const s = text[li], n = norm(s), heads = l.map(c => ({ k: headOf(c.t), x: c.x })).filter(c => c.k), sum = /^(סהכ|סכ|total|sum|מעמ|לתשלומ|לפני מעמ)/.test(n) || /לתשלומ/.test(n);
      if (new Set(heads.map(c => c.k)).size >= 2 && !l.some(c => /^\d/.test(c.t))) { cols = heads; return; }
      const rd = s.match(/סבב\D{0,8}([1-6])\D+(\d[\d,]*)/); if (rd) { out.rounds[rd[1]] = +rd[2].replace(/,/g, ''); return; }
      if (sum) { const v = numsIn(s).pop(); if (v) { if (/לולבימ|יחידות|כמות/.test(n)) out.count = v.v; else if (/לתשלומ|total due/.test(n) || !out.pay) { out.total = Math.max(/לתשלומ/.test(n) ? 0 : out.total, v.v); if (/לתשלומ/.test(n)) out.pay = 1; } } return; }
      if (isoOf(s) || /טלפונ|נייד|פקס|עמ |חפ |phone|תעוד|חשבונית|קבלה/.test(n)) return;
      const cell = {}; if (cols) for (const c of l) { const near0 = cols.reduce((a, b) => Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a); cell[near0.k] = cell[near0.k] ? cell[near0.k] + ' ' + c.t : c.t; }
      const pm = s.match(/((?:מגדל|חלקה)\s*[\u05d0-\u05ea]?\s*\d{0,4}(?:\s*(?:חלקה)\s*\d+)?)/), g = gradeIn(cell.what || s), good = GOODS.find(x => n.split(' ').some(y => near(norm(x), y) || norm(x).replace(/ימ$/, '') === y)) || '';
      const plot = (cell.plot && /[\u05d0-\u05eaa-z]/i.test(cell.plot) ? cell.plot : cell.plot ? `חלקה ${cell.plot}` : pm?.[1] || '').trim();
      if (!g && !good && !plot && !(cols && cell.what && cell.qty) && !/לולב/.test(n)) { if (cols && l.filter(c => cellNum(c.t)).length > 1) out.skip++; return; }
      const it = { g, good, plot, len: /ארוכ|long/.test(n) ? 'ארוך' : 'רגיל', what: '', qty: 0, price: '', box: 0, each: 0, who: nameIn(cell.who || s, rows('customers'))?.name || '', y: li, x: l[0].x };
      it.what = String(cell.what || (l.find(c => /[\u05d0-\u05ea]/.test(c.t) && !/מגדל|חלקה/.test(c.t))?.t || '')).replace(/[\d,.]+/g, '').trim().slice(0, 60);
      if (!it.g && !good) { it.g = gradeIn(cell.what || l[0].t, /לולב|לילב|לולכ/.test(n) || !!cell.what); it.guess = !!it.g; }
      const one = k => cell[k] ? cellNum(cell[k]) || numsIn(cell[k])[0] : null, name = it.g && /\d/.test(kit.gradeName(it.g)) ? kit.gradeName(it.g) : '\u0000';
      const free = l.flatMap(c => { const x = cellNum(c.t); return x ? [x] : numsIn(c.t.replace(plot, ' ').replace(name, ' ')); });
      const bx = one('box') || (m => m && { v: +m[1] })(s.match(/(\d{1,4})\s*(?:קרטון|קרטונים|ארגז|ארגזים|cartons?|boxes)/i)), ea = one('each') || (m => m && { v: +m[1] })(s.match(/(?:קרטון|קרטונים|ארגז|ארגזים|cartons?|boxes)\s*(?:x|×|כפול|של|-|ב)?\s*(\d{1,4})/i));
      if (whole(bx)) it.box = bx.v; if (whole(ea)) it.each = ea.v;
      const int = x => x && Number.isInteger(x.v) && x.v > 0 ? { v: x.v } : x;
      let q = int(one('qty')), p = one('price'), t = one('sum'), fit = whole(q) && p && t && solve(q.v, p.v, t.v);
      if (!fit && !it.box && free.length > 2) { // שלושה מספרים בשורה שמסתדרים ביניהם: כמות, מחיר, סכום
        const set = free.map(int), seen = q?.v, rank = x => x.v === seen ? 1e9 : x.v; let top = null; const opts = new Set();
        for (const a of set) if (whole(a)) for (const b of free) for (const c of free) { if (a.v === b.v || c.v < a.v || c.v < b.v || b.v === 1 || a.v === 1) continue; const f = solve(a.v, b.v, c.v); if (f && f.p < 60 && f.p >= 0.3 && f.t >= a.v * 0.3) opts.add(a.v); if (f && f.p < 60 && f.p >= 0.3 && f.t >= a.v * 0.3 && (!top || rank(a) > rank(top.q))) top = { q: a, p: { v: f.p, dec: true }, t: { v: f.t }, f }; }
        if (top) { ({ q, p, t } = top); fit = top.f; if (seen ? seen !== q.v : opts.size > 1) it.fixed = true; }
      }
      if (!fit && p && t && p.dec && t.dec) { const x = t.v / p.v; if (Math.abs(x - Math.round(x)) < 0.002 && x >= 1 && (!whole(q) || String(Math.round(x)).includes(String(q.v)) || String(q.v).length === String(Math.round(x)).length)) { q = { v: Math.round(x) }; it.fixed = true; fit = { p: p.v, t: t.v }; } }
      if (!q && !it.box && !cell.qty) q = free.map(int).find(whole);
      if (whole(q)) it.qty = q.v; else if (it.box && it.each) it.qty = it.box * it.each;
      if (fit) { it.price = fit.p; it.sure = true; }
      else if (p && p.v < 1000 && !(p.dec && p.v < 0.3)) { it.price = p.dec || p.v < 100 ? p.v || '' : cents ? p.v / 100 : ''; if (t && it.qty) it.doubt = true; }
      it.raw = String(cell.qty || '').trim(); if (it.g && cell.what && /[^\s\u05d0-\u05eaa-z'"׳״]/i.test(cell.what.replace(kit.gradeName(it.g), '').replace(/[.,|]/g, ''))) it.guess = true;
      if (it.qty || it.box || g) out.items.push(it); else if (cols || free.length > 1) out.skip++;
    });
    let got = out.items.reduce((a, i) => a + i.qty, 0); const weak = out.items.filter(i => !i.sure);
    const cut = out.items.some(i => /\d[.,\s]+0{1,2}$/.test(i.raw)); // שאר הכמויות נכתבו עם .00, אז 7500 יכול להיות 75.00
    for (const i of out.items) { if (cut && /^\d+00$/.test(i.raw)) i.doubt = true; if (i.g && !i.plot && out.items.some(o => o !== i && o.g === i.g && o.len === i.len && !o.plot)) i.guess = true; }
    if (out.count && got !== out.count && weak.length === 1 && out.count - (got - weak[0].qty) > 0) { const i = weak[0], q = out.count - (got - i.qty); if (!i.box) { i.qty = q; i.fixed = true; if (i.price) i.doubt = false; got = out.count; } } // שורה אחת לא ברורה: מה שחסר עד לסה״כ שבמסמך
    out.off = out.count && got && out.count !== got ? [got, out.count] : null;
    out.any = out.items.length || out.date || out.docNo || out.total || out.supplier || out.customer || out.track || Object.keys(out.rounds).length;
    return out;
  }

  // תוויות על קרטונים: ליד כל סוג מחפשים את הכמות והלקוח שהכי קרובים אליו
  function labels(d, lines) {
    if (d.items.some(i => i.box)) return d.items.filter(i => i.box).map(i => ({ ...i, n: i.box, k: i.each || (i.qty > i.box && i.qty % i.box === 0 ? i.qty / i.box : 0) }));
    const cells = lines.flat(), by = {};
    for (const c of cells) {
      const g = gradeIn(c.t); if (!g) continue; const w = cells.filter(o => Math.abs(o.x - c.x) < c.h * 7 && o.y - c.y > -c.h * 1.5 && o.y - c.y < c.h * 6), rest = c.t.replace(kit.gradeName(g), ' ');
      const k = numsIn(rest).find(x => whole(x) && x.v <= 2000)?.v || w.filter(o => o !== c).map(o => ({ v: numsIn(o.t).find(x => whole(x) && x.v <= 2000)?.v, d: Math.hypot(o.x - c.x, o.y - c.y) - (/כמות|qty/i.test(o.t) ? 1e4 : 0) })).filter(o => o.v).sort((a, b) => a.d - b.d)[0]?.v || 0;
      const who = nameIn(w.map(o => o.t).join(' '), rows('customers'))?.name || '', len = /ארוך|long/i.test(w.filter(o => Math.abs(o.y - c.y) < c.h * 1.6).map(o => o.t).join(' ')) ? 'ארוך' : 'רגיל', key = [g, k, who, len].join('|');
      (by[key] = by[key] || { g, k, who, len, n: 0 }).n++;
    }
    // תווית שיש בה כמות אבל הסוג לא נקרא: שורה עם סוג ריק, כדי שלא תיעלם
    for (const c of cells.filter(o => /כמות|qty/i.test(o.t) && /\d/.test(o.t))) { if (cells.some(o => gradeIn(o.t) && Math.abs(o.x - c.x) < c.h * 7 && c.y - o.y > -c.h * 1.5 && c.y - o.y < c.h * 6)) continue; const k = numsIn(c.t).find(whole)?.v || 0, who = nameIn(cells.filter(o => Math.abs(o.x - c.x) < c.h * 7 && Math.abs(o.y - c.y) < c.h * 3).map(o => o.t).join(' '), rows('customers'))?.name || '', key = ['', k, who, ''].join('|'); (by[key] = by[key] || { g: '', k, who, len: 'רגיל', n: 0 }).n++; }
    return Object.values(by);
  }

  // משטח שלם: דף עם מספר המשטח, ומתחתיו הרבה מדבקות קטנות. קוראים הכל, ומה שחוזר על עצמו קובע
  async function pallets(pic, tell) {
    const { big, small } = await window.OCR.pallet(pic, tell), codes = [];
    for (const l of big) { const m = l.t.match(/(?:^|[^A-Za-z0-9])K\s?(\d{1,3})(?!\d)/); if (m && !codes.some(c => c.code === 'K' + +m[1])) codes.push({ code: 'K' + +m[1], y: l.y }); }
    codes.sort((a, b) => a.y - b.y); if (!codes.length) return [];
    const cust = rows('customers').map(r => ({ r, n: norm(r.name) })).filter(x => x.n.length > 3 && !OWN.test(x.n)), top = m => Object.entries(m).sort((a, b) => b[1] - a[1]), at = y => codes.reduce((a, c) => Math.abs(c.y - y) < Math.abs(a.y - y) ? c : a);
    for (const c of codes) c.w = {};
    for (const l of small) { const t = norm(l.t), c = at(l.y); for (const x of cust) if (` ${t} `.includes(` ${x.n} `) || t.split(' ').some(w => near(w, x.n, 6))) c.w[x.r.name] = (c.w[x.r.name] || 0) + 1; }
    const sure = m => { const [a, b] = top(m); return a && a[1] >= 3 && a[1] >= 3 * (b?.[1] || 0) ? a[0] : ''; }; // שם אחד שחוזר, אחרת לא ממלאים
    return codes.map(c => ({ code: c.code, who: sure(c.w) }));
  }

  // ---------- מילוי ----------
  const fire = (el, ...k) => k.forEach(x => el.dispatchEvent(new Event(x, { bubbles: true })));
  function put(el, v, log, name) { if (!el || v === '' || v == null || v === 0) return false; if (String(el.value || '').trim()) { if (String(el.value).trim() !== String(v)) log.kept.push(`${name}: ${v}`); return false; } el.value = v; if (el.value !== String(v)) { return false; } el.classList.add('got'); fire(el, 'input', 'change'); log.done.push(name); return true; }
  function pick(form, name, v, log, label) { const on = form.querySelector(`[name="${name}"]:checked`); if (!v) return; if (on) { if (on.value !== v) log.kept.push(`${label}: ${v}`); return; } const r = [...form.querySelectorAll(`[name="${name}"]`)].find(x => x.value === v); if (r) { r.checked = true; fire(r, 'change'); log.done.push(label); } }
  const F = (form, n) => form.querySelector(`[name="${n}"]`), K = (row, k) => row.querySelector(`[data-k="${k}"]`);
  const he = iso => new Date(iso + 'T12:00').toLocaleDateString('he-IL');
  const empty = (form, sel, ks) => [...form.querySelectorAll(sel)].every(r => ks.every(k => !K(r, k)?.value.trim()));
  function addRows(form, sel, btn, list, fill) { list.forEach((it, i) => { if (i) form.querySelector(`[data-row="${btn}"]`).click(); const all = form.querySelectorAll(sel), r = all[all.length - 1]; fill(r, it); r.classList.add('got'); }); }
  const force = (el, v) => { if (el && v !== '' && v != null) { el.value = v || ''; fire(el, 'input', 'change'); } };

  const FILL = {
    load(form, d, log) {
      if (d.supplier) put(F(form, 'sup'), d.supplier.name, log, 'ספק'); else log.miss.push('ספק');
      put(F(form, 'docno'), d.docNo, log, 'מספר תעודה'); put(F(form, 'driver'), d.driver, log, 'נהג');
      const dt = F(form, 'ldate'); if (dt) { if (d.date && dt.value !== d.date) log.kept.push(`תאריך: ${he(d.date)}`); } else if (d.date && d.date !== new Date().toLocaleDateString('sv-SE')) log.kept.push(`תאריך במסמך: ${he(d.date)}`);
      let items = d.items.filter(i => i.qty); if (!items.length) { log.hand = true; if (d.docNo) log.unsure.push(`מספר תעודה ${d.docNo}`); items = (d.hand?.rows || []).map(x => ({ qty: x.opts ? '' : x.q.v, price: x.price, len: 'רגיל', plot: '', what: '' })); }
      if (!items.length) return void log.miss.push('כמויות'); if (log.hand) log.miss.push('סוג');
      if (!empty(form, '[data-item]', ['qty', 'plot', 'prod'])) return void log.kept.push('שורות: כבר מילאת, ולכן לא שיניתי');
      addRows(form, '[data-item]', 'item', items, (r, i) => { force(K(r, 'prod'), i.g ? kit.gradeName(i.g) : i.good || i.what); force(K(r, 'plot'), i.plot); force(K(r, 'len'), i.len); force(K(r, 'qty'), i.qty); force(K(r, 'price'), i.price); });
      log.done.push(items.length === 1 ? 'שורה אחת' : `${items.length} שורות`);
    },
    pallet(form, d, log, lines) {
      const P = d.pal, first = P?.[0]; if (first) { d.code = first.code; if (P.length > 1) log.note.push(`בצילום יש גם את משטח ${P.slice(1).map(p => p.code).join(', ')}. רושמים כל משטח בנפרד.`); }
      const code = F(form, 'code'); if (d.code && !code.dataset.touched && !form.dataset.old && code.value !== d.code) { code.value = d.code; code.classList.add('got'); log.done.push('קוד המשטח'); }
      const list = labels(d, lines); if (!list.some(i => i.g || i.k) && first?.who) {
        log.miss.push('סוג וכמה קרטונים'); if (!empty(form, '[data-pal]', ['g', 'n', 'who'])) return; const r = form.querySelector('[data-pal]');
        force(K(r, 'who'), first.who); log.done.push('לקוח'); r.classList.add('got'); log.unsure.push(`לקוח ${first.who}, השם שנקרא הכי הרבה במשטח`); return;
      }
      if (!list.length) return void log.miss.push('סוגים וכמויות');
      if (!empty(form, '[data-pal]', ['g', 'n', 'who'])) return void log.kept.push('שורות: כבר מילאת, ולכן לא שיניתי');
      addRows(form, '[data-pal]', 'pal', list, (r, i) => { force(K(r, 't'), 'קרטון'); K(r, 'who').value = ''; force(K(r, 'g'), i.g); force(K(r, 'len'), i.len); force(K(r, 'n'), i.n); if (i.k) force(K(r, 'k'), i.k); force(K(r, 'who'), i.who); });
      if (list.some(i => !i.g)) log.miss.push('סוג של חלק מהקרטונים'); if (list.some(i => !i.k)) log.miss.push('כמות של חלק מהקרטונים');
      log.done.push(list.length === 1 ? 'שורה אחת' : `${list.length} שורות`); log.note.push('ספור את הקרטונים מול המשטח. בצילום רואים רק את מה שבחזית.');
    },
    order(form, d, log) {
      const c = F(form, 'customer'); if (d.customer) put(c, d.customer.id, log, 'לקוח'); else if (!c.value) log.miss.push('לקוח');
      let n = 0; const add = {};
      for (const i of d.items) { const k = i.g ? 'g:' + i.g : i.good ? 'x:' + i.good : ''; if (!k) continue; const a = add[k] = add[k] || { box: 0, u: 0, price: i.price }; if (i.g && i.box && !i.each) a.box += i.box; else a.u += i.qty; }
      for (const [k, a] of Object.entries(add)) { const el = [...form.querySelectorAll('.gl[data-g], .gl[data-x]')].find(x => k === 'g:' + x.dataset.g || k === 'x:' + x.dataset.x); if (!el || !(a.box || a.u)) continue; if (K(el, 'u').value || K(el, 'c')?.value) { log.kept.push(`${el.querySelector('b').innerText.trim()}: ${fmt(a.u || a.box)}`); continue; } if (a.box) force(K(el, 'c'), a.box); if (a.u) force(K(el, 'u'), a.u); if (a.price !== '') { K(el, 'p').dataset.touched = '1'; force(K(el, 'p'), a.price); } el.classList.add('got'); n++; }
      n ? log.done.push(n === 1 ? 'כמות מסוג אחד' : `כמויות מ־${n} סוגים`) : log.miss.push('כמויות');
    },
    ret(form, d, log) {
      const hr = d.hand?.rows || []; if (hr.length) log.hand = true; const q = d.count || d.items.reduce((a, i) => a + i.qty, 0) || (hr.length === 1 && !hr[0].opts ? hr[0].q.v : 0); q ? put(F(form, 'qty'), q, log, 'כמה לולבים') : log.miss.push('כמות');
      const g = [...new Set(d.items.map(i => i.g).filter(Boolean))]; if (g.length === 1) put(F(form, 'prod'), kit.gradeName(g[0]), log, 'סוג');
      put(F(form, 'reason'), d.reason, log, 'מה הבעיה'); if (d.supplier) put(F(form, 'from'), 's:' + d.supplier.id, log, 'ספק'); if (d.customer && !F(form, 'who').closest('[data-dry]').hidden) put(F(form, 'who'), 'c:' + d.customer.id, log, 'לקוח');
      const dt = F(form, 'date'); if (d.date && dt.value === new Date().toLocaleDateString('sv-SE') && dt.value !== d.date) { dt.value = d.date; dt.classList.add('got'); log.done.push('תאריך'); }
    },
    payments(form, d, log) {
      if (d.customer) put(F(form, 'customer'), d.customer.id, log, 'לקוח'); else if (!F(form, 'customer')?.value) log.miss.push('לקוח');
      const m = d.total || (d.text.join(' ').match(/(?:₪|\$|€|£|סך|סכום|amount)\s*:?\s*(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*(?:₪|\$|€|£|ש"ח|שח)/i) || []).slice(1).find(Boolean); m ? put(F(form, 'amount'), String(m).replace(/,/g, ''), log, 'סכום') : log.miss.push('סכום');
      put(F(form, 'date'), d.date, log, 'תאריך'); pick(form, 'method', d.method, log, 'איך שולם');
    },
    harvest(form, d, log) {
      const plot = d.items.find(i => i.plot)?.plot || (d.text.join('\n').match(/((?:מגדל|חלקה)[ :]*[\u05d0-\u05ea0-9]{1,12}(?: \d{1,4})?)/) || [])[1] || ''; put(F(form, 'plot'), plot, log, 'מגדל וחלקה'); put(F(form, 'year'), d.year || d.date.slice(0, 4), log, 'שנה');
      const k = Object.keys(d.rounds); k.forEach(i => put(F(form, 'r' + i), d.rounds[i], log, `סבב ${i}`)); if (!k.length) log.miss.push('כמויות לפי סבב');
    },
    ship(form, d, log) { d.track ? put(F(form, 'trk'), d.track, log, 'מספר מעקב') : log.miss.push('מספר מעקב'); pick(form, 'by', d.by, log, 'איך יוצאת'); }
  };
  const kindOf = f => !f ? '' : f.dataset.load ? 'load' : f.dataset.pallet ? 'pallet' : 'order' in f.dataset ? 'order' : 'return' in f.dataset ? 'ret' : 'ship' in f.dataset ? 'ship' : FILL[f.dataset.form] ? f.dataset.form : '';

  // ---------- סריקה ----------
  const image = file => new Promise((ok, no) => { const i = new Image(); i.onload = () => { URL.revokeObjectURL(i.src); ok(i); }; i.onerror = () => no(new Error('photo')); i.src = URL.createObjectURL(file); });
  const panel = (at, html, cls = '') => { let p = at.parentElement.querySelector(':scope > .scan'); if (!p) { p = document.createElement('div'); p.className = 'scan'; p.setAttribute('role', 'status'); at.after(p); } p.className = 'scan ' + cls; p.innerHTML = html; return p; };
  function show(at, d, log) {
    const li = (t, a) => a.length ? `<p><b>${t}</b> ${a.map(esc).join(' · ')}</p>` : '';
    panel(at, `<h4>${log.done.length ? 'הצילום נקרא' : 'לא מצאתי מה למלא'}</h4>${li('מולא:', log.done)}${li('לא נמצא:', log.miss)}${li('כתוב בצילום, ולא שיניתי:', log.kept)}${d.off ? `<p class="scan__w">השורות מסתכמות ב־${fmt(d.off[0])}, ובמסמך כתוב ${fmt(d.off[1])}. בדוק את הכמויות.</p>` : ''}${log.note.map(x => `<p>${esc(x)}</p>`).join('')}
      ${d.hand?.rows.length ? `<div class="scan__h"><b>קראתי מכתב היד. בדוק שזה נכון:</b>${d.hand.rows.map((x, i) => `<p><img src="${x.img}" alt="הכמות כפי שנכתבה"><span>${x.opts ? `מה כתוב כאן? ${x.opts.map(v => `<button type="button" class="btn btn--ghost btn--sm" data-hand="${i}:${v}"><span>${fmt(v)}</span></button>`).join(' ')}` : `כמות <b>${fmt(x.q.v)}</b>`}${x.price ? ` · מחיר <b>${x.price}</b>` : ''}</span></p>`).join('')}</div>` : log.hand && (d.docNo || d.supplier) ? '<p class="scan__w">הכמות לא נקראה, כנראה כי היא כתובה ביד ולא ברורה. צריך להקליד אותה.</p>' : ''}
      ${d.skip ? `<p class="scan__w">${d.skip === 1 ? 'שורה אחת במסמך לא נקראה' : `${d.skip} שורות במסמך לא נקראו`}. צריך להשלים אותן ידנית.</p>` : ''}
      ${(x => x.length ? `<p class="scan__w">לא בטוח, בדוק במיוחד: ${esc(x.join(' · '))}</p>` : '')(log.unsure || [])}
      <p class="scan__c">${log.done.length ? 'בדוק מול הצילום לפני שמירה.' : 'אפשר לצלם שוב מקרוב, ישר ובאור טוב, או למלא ידנית.'}</p>${d.text.length ? `<details><summary>כל מה שנקרא</summary><pre dir="rtl">${esc(d.text.join('\n'))}</pre></details>` : ''}`, log.done.length ? 'ok' : 'bad');
  }
  let pending = null, chain = Promise.resolve();
  async function read(files, at, kind) {
    let d = null, lines = [];
    for (const [i, f] of files.slice(0, 4).entries()) {
      const say = p => panel(at, `<h4>קורא את הצילום${files.length > 1 ? ` ${i + 1} מתוך ${Math.min(4, files.length)}` : ''}... ${p ? Math.round(p * 100) + '%' : ''}</h4><p class="scan__c">הקריאה נעשית במכשיר שלך, והצילום לא נשלח לזיהוי. בפעם הראשונה זה לוקח קצת יותר.</p>`);
      say(0); const pic = await image(f), ls = await window.OCR.scan(pic, kind === 'pallet' ? p => say(p * 0.6) : say), x = understand(ls); if (['load', 'order', 'ret'].includes(kind) && !x.items.some(i => i.qty)) { x.hand = await window.HAND?.read(ls).catch(() => null); if (x.hand?.date) x.date = x.hand.date; }
      if (kind === 'pallet') x.pal = await pallets(pic, p => say(0.6 + p * 0.4)); lines = lines.concat(ls);
      if (!d) d = x; else { d.text.push('', ...x.text); d.items.push(...x.items); for (const k of ['date', 'docNo', 'driver', 'track', 'code', 'method', 'by', 'reason', 'supplier', 'customer', 'year']) d[k] = d[k] || x[k]; d.total = d.total || x.total; d.count += x.count; d.skip += x.skip; Object.assign(d.rounds, x.rounds); d.off = d.off || x.off; if (x.hand) d.hand = d.hand ? { ...d.hand, rows: [...d.hand.rows, ...x.hand.rows] } : x.hand; if (x.pal) d.pal = [...(d.pal || []), ...x.pal.filter(p => !(d.pal || []).some(o => o.code === p.code))]; }
    }
    return { d, lines };
  }
  const fill = (form, kind, { d, lines }, at) => { const log = { done: [], miss: [], kept: [], note: [], unsure: ['load', 'order', 'ret'].includes(kind) ? d.items.filter(i => i.guess || i.fixed || i.doubt || !i.qty && !i.box || !i.g && !i.good).map(i => `${i.g ? kit.gradeName(i.g) : i.good || i.what || 'שורה בלי סוג'}${i.qty ? ` ${fmt(i.qty)}` : ', חסרה כמות'}`) : [] }; if (kind === 'load') seen = [form, d.ids || []];
    if (d.hand?.date && d.date === d.hand.date) log.unsure.push(`תאריך ${he(d.date)}, כתוב ביד`);
    if (d.any || d.items.length || d.text.length || d.pal?.length) FILL[kind](form, d, log, lines); show(at, d, log); };
  App.scan = { understand, labels, pallets };
  root.addEventListener('change', e => { // בשלב הראשון, לפני שההעלאה מרוקנת את השדה
    if (e.target.type !== 'file' || !e.target.files.length) return;
    const files = [...e.target.files], box = e.target.closest('.ph'), form = e.target.closest('form'), kind = kindOf(form), card = e.target.closest('[data-load-photos]');
    if (card ? box?.dataset.ph !== 'doc' : !kind) return;
    const at = box || e.target.closest('.photo-in');
    chain = chain.then(async () => {
      if (!at.isConnected) return;
      try {
        const r = await read(files, at, kind);
        if (!at.isConnected) return;
        if (!card) return fill(form, kind, r, at);
        const n = r.d.items.filter(i => i.qty).length; if (!n && !r.d.docNo) return show(at, r.d, { done: [], miss: [], kept: [], note: [] });
        pending = { id: card.dataset.loadPhotos, r }; panel(at, `<h4>הצילום נקרא</h4><p>${esc([r.d.docNo && `תעודה ${r.d.docNo}`, n && (n === 1 ? 'שורה אחת עם כמות' : `${n} שורות עם כמויות`)].filter(Boolean).join(' · '))}</p><button type="button" class="btn btn--primary btn--sm" data-scan-go><span>מילוי המשאית מהצילום</span></button>`, 'ok');
      } catch (x) { if (at.isConnected) panel(at, `<h4>הצילום לא נקרא</h4><p>${x?.message === 'photo' ? 'התמונה לא נפתחה. נסה תמונה אחרת.' : navigator.onLine === false ? 'בפעם הראשונה צריך קליטה כדי להוריד את הקורא. התמונה נשמרת, ואפשר למלא ידנית.' : 'התמונה נשמרת, ואפשר למלא ידנית או לצלם שוב.'}</p>`, 'bad'); }
    });
  }, true);
  root.addEventListener('click', e => { // בחירה בין שתי קריאות של אותו כתב יד
    const b = e.target.closest('[data-hand]'); if (!b) return; const [i, v] = b.dataset.hand.split(':'), form = b.closest('form'), el = form.dataset.load ? K(form.querySelectorAll('[data-item]')[+i], 'qty') : F(form, 'qty'); if (!el) return;
    force(el, v); el.classList.add('got'); b.parentElement.querySelectorAll('[data-hand]').forEach(x => { x.classList.toggle('btn--primary', x === b); x.classList.toggle('btn--ghost', x !== b); });
  });
  root.addEventListener('input', e => { if (e.target.id === 'code' && e.isTrusted) e.target.dataset.touched = '1'; if (e.isTrusted) e.target.classList.remove('got'); });
  root.addEventListener('click', e => { if (!e.target.closest('[data-scan-go]') || !pending) return; location.hash = `#/t/loads/${pending.id}/edit`; });
  new MutationObserver(() => { const f = pending && root.querySelector(`form[data-load="${CSS.escape(pending.id)}"]`); if (!f) return; const r = pending.r; pending = null; setTimeout(() => { if (f.isConnected) fill(f, 'load', r, f.querySelector('#docno')); }, 60); }).observe(root, { childList: true });
})();
