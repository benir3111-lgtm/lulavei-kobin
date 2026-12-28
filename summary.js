// סיכום: מה הוזמן, מה נשלח ומה שאר, לפי יום, לפי שבוע ובסך הכל. הכל מחושב מההזמנות, מהמשטחים ומהמשלוחים, ושום מספר לא מוקלד כאן
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, kit = App.kit, { esc, icon } = h;
  const rows = t => h.rows[t] || [], byId = (t, id) => rows(t).find(r => r.id === id);
  const int = v => Math.max(0, parseInt(v, 10) || 0), num = v => parseFloat(v) || 0, fmt = n => Number(n || 0).toLocaleString('en-US');
  const dayOf = t => t ? (/^\d{4}-\d{2}-\d{2}$/.test(t) ? t : new Date(t).toLocaleDateString('sv-SE')) : '';
  const today = () => dayOf(new Date()), move = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return dayOf(x); };
  const nice = d => new Date(d + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const clock = t => t ? new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
  const OPEN = ['אושרה', 'באריזה', 'מוכנה'], OUT = ['נשלחה', 'נמסרה'];
  const units = o => (o.lines || []).reduce((a, l) => a + kit.unitsOf(l), 0);
  const who = o => byId('customers', o.customer)?.name || o.name || '';
  const at = (o, s) => (o.log || []).filter(x => x.v === s).pop()?.at || '';
  const born = o => dayOf(o.created_at || o.log?.[0]?.at) || today();
  const dated = r => dayOf(r.date || r.created_at) || today();

  // באיזה שלב ההזמנה הייתה בסוף היום שנבחר, לפי התיעוד שלה
  function statusAt(o, d) {
    if (d >= today()) return o.status;
    if (born(o) > d) return '';
    const past = (o.log || []).filter(x => x.v && dayOf(x.at) <= d);
    return past.length ? past[past.length - 1].v : (o.log || []).length ? 'חדשה' : o.status;
  }
  function state(d) {
    const now = d >= today();
    const list = rows('grades').map(g => {
      const s = { name: g.name, in: 0, asked: 0, held: 0, out: 0 };
      rows('pallets').filter(p => now || dated(p) <= d).forEach(p => (p.lines || []).filter(l => l.g === g.id).forEach(l => { s.in += int(l.n) * int(l.k); }));
      rows('intake').filter(i => i.grade === g.id && (now || dated(i) <= d)).forEach(i => { s.in += (i.kind === 'פחת או תיקון' ? -1 : 1) * num(i.qty); });
      rows('orders').forEach(o => { const st = statusAt(o, d), k = OPEN.includes(st) ? 'held' : OUT.includes(st) ? 'out' : st === 'חדשה' ? 'asked' : ''; if (k) (o.lines || []).filter(l => l.g === g.id).forEach(l => { s[k] += kit.unitsOf(l); }); });
      return Object.assign(s, { ordered: s.asked + s.held + s.out, have: s.in - s.out, free: s.in - s.out - s.held });
    });
    const sum = { name: 'סה״כ' };
    ['in', 'asked', 'held', 'out', 'ordered', 'have', 'free'].forEach(k => { sum[k] = list.reduce((a, s) => a + s[k], 0); });
    return { list, sum };
  }
  // התקופה שנבחרה: יום, שבוע (ראשון עד שבת) או הכל. הסוף אף פעם לא אחרי היום
  const MODES = { day: 'יומי', week: 'שבועי', all: 'כללי' };
  function span(m, d) {
    if (m === 'all') return ['', today()];
    if (m === 'day') return [d, d];
    const a = move(d, -new Date(d + 'T12:00').getDay()), b = move(a, 6);
    return [a, b > today() ? today() : b];
  }
  const short = d => d.split('-').reverse().map(Number).join('.');
  const label = (m, d) => { const [a] = span(m, d); return m === 'all' ? 'הכל, עד עכשיו' : m === 'day' ? nice(d) : `שבוע ${short(a)} עד ${short(move(a, 6))}`; };
  const sentAt = o => dayOf(at(o, 'נשלחה') || at(o, 'נמסרה')) || born(o);
  // הוזמן, נשלח ונכנס: בתוך התקופה. כל השאר: המצב בסוף התקופה
  function period(m, d) {
    const [a, b] = span(m, d), s = state(b);
    if (m === 'all') return s;
    const old = state(move(a, -1)), within = x => x >= a && x <= b;
    s.list.forEach((g, i) => {
      const id = rows('grades')[i].id, add = f => rows('orders').filter(f).reduce((n, o) => n + (o.lines || []).filter(l => l.g === id).reduce((x, l) => x + kit.unitsOf(l), 0), 0);
      g.ordered = add(o => within(born(o)) && !['', 'בוטלה'].includes(statusAt(o, b)));
      g.out = add(o => OUT.includes(statusAt(o, b)) && within(sentAt(o)));
      g.in -= old.list[i].in;
    });
    ['ordered', 'out', 'in'].forEach(k => { s.sum[k] = s.list.reduce((n, g) => n + g[k], 0); });
    return s;
  }
  // כל מה שקרה בתקופה: [תאריך, שעה, מה קרה, מספר, מי, פירוט, לולבים]
  function events(a, b = a) {
    const e = [], within = x => x && x >= a && x <= b, put = (d, x) => { if (within(d)) e.push([d, ...x]); };
    rows('orders').forEach(o => {
      put(born(o), [clock(o.created_at), 'הזמנה חדשה', o.number, who(o), App.linesText(o.lines), units(o)]);
      put(dayOf(at(o, 'אושרה')), [clock(at(o, 'אושרה')), 'הזמנה אושרה', o.number, who(o), App.linesText(o.lines), units(o)]);
      if (OUT.includes(o.status)) put(dayOf(at(o, 'נשלחה')), [clock(at(o, 'נשלחה')), 'משלוח נשלח', o.number, who(o), [o.shipBy, o.tracking].filter(Boolean).join(' · '), units(o)]);
      const got = o.received?.at || at(o, 'נמסרה');
      if (o.status === 'נמסרה') put(dayOf(got), [clock(got), 'משלוח התקבל', o.number, who(o), o.received?.note || '', units(o)]);
    });
    rows('loads').forEach(l => put(dated(l), [clock(l.created_at), 'סחורה הגיעה', l.number, byId('suppliers', l.supplier)?.name || '', (l.items || []).map(i => `${i.prod || (i.g && kit.gradeName(i.g)) || i.plot || 'בלי שם'} ${fmt(int(i.qty) - int(i.ret))}`).join(' | '), int(l.net)]));
    rows('pallets').forEach(p => put(dated(p), [clock(p.created_at), 'משטח מוין', p.code, byId('loads', p.load)?.number || '', p.summary || '', int(p.qty)]));
    rows('intake').forEach(i => put(dated(i), [clock(i.created_at), 'תיקון מלאי', '', i.source || '', `${kit.gradeName(i.grade)} · ${i.kind}`, (i.kind === 'פחת או תיקון' ? -1 : 1) * num(i.qty)]));
    rows('returns').forEach(r => put(dated(r), [clock(r.created_at), r.kind, byId('orders', r.order)?.number || byId('loads', r.load)?.number || '', byId('suppliers', byId('loads', r.load)?.supplier || r.supplier)?.name || '', [r.prod, r.reason].filter(Boolean).join(' · '), int(r.qty)]));
    return e.sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1]));
  }
  const KINDS = ['סחורה הגיעה', 'משטח מוין', 'הזמנה חדשה', 'הזמנה אושרה', 'משלוח נשלח', 'משלוח התקבל', 'תיקון מלאי', 'חזרה ממיון', 'התייבשות מלקוח'];
  const holes = () => rows('orders').filter(o => o.status !== 'בוטלה' && kit.noPack(o).length);

  // ---------- המסך ----------
  let day = '', wideOpen = false, mode = 'day';
  App.view('summary', () => {
    const d = day || today(), [from, to] = span(mode, d), live = to >= today(), { list, sum } = period(mode, d), ev = events(from, to), bad = holes(), left = rows('loads').filter(l => l.status !== 'המיון הסתיים').reduce((a, l) => a + Math.max(0, int(l.net) - int(l.out)), 0);
    const row = (s, c = '') => `<tr class="${c}"><th scope="row">${esc(s.name)}</th>${['ordered', 'out', 'have', 'free'].map(k => `<td class="${s[k] < 0 ? 'neg' : ''}"><bdi dir="ltr">${fmt(s[k])}</bdi></td>`).join('')}</tr>`;
    return `${h.top('סיכום', '', '#/more')}
      <div class="seg-view sumseg" role="group" aria-label="איזה סיכום">${Object.entries(MODES).map(([k, v]) => `<button type="button" class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}" data-summode="${k}"><span>${v}</span></button>`).join('')}</div>
      ${mode === 'all' ? '' : `<div class="sumday"><button class="btn btn--ghost" data-sum="-1" aria-label="${mode === 'day' ? 'היום הקודם' : 'השבוע הקודם'}"><span>קודם</span></button><input type="date" data-sumday aria-label="בחירת יום" value="${d}" max="${today()}"><button class="btn btn--ghost" data-sum="1" aria-label="${mode === 'day' ? 'היום הבא' : 'השבוע הבא'}" ${live ? 'disabled' : ''}><span>הבא</span></button></div>`}
      <button class="btn btn--primary sumx" data-sumx>${icon('download')}<span>הורדה לאקסל</span></button>
      ${bad.length ? `<p class="demo-note">ב${bad.length === 1 ? esc(bad[0].number) : `־${bad.length} הזמנות`} יש קרטונים שלא כתוב כמה לולבים בכל אחד, ולכן הם לא נספרים כאן. ממלאים במסך <a href="#/x/stock">מלאי</a>.</p>` : ''}
      <section class="card set"><h3>${esc(label(mode, d))}</h3><table class="sumt"><thead><tr><th scope="col">סוג</th><th scope="col">הוזמן</th><th scope="col">נשלח</th><th scope="col">יש</th><th scope="col">שאר</th></tr></thead><tbody>${list.map(s => row(s)).join('')}${row(sum, 'all')}</tbody></table>
        <p class="muted">${mode === 'all' ? 'הוזמן ונשלח: מתחילת העבודה, חוץ ממה שבוטל.' : `הוזמן ונשלח: רק ${mode === 'day' ? 'ביום הזה' : 'בשבוע הזה'}, חוץ ממה שבוטל.`} ${live ? 'יש: נמצא עכשיו במחסן.' : `יש: היה במחסן בסוף ${mode === 'day' ? 'היום' : 'השבוע'}.`} שאר: פנוי אחרי ההזמנות שאושרו.</p></section>
      <section class="card set"><h3>${mode === 'day' ? 'מה קרה ביום הזה' : mode === 'week' ? 'מה קרה בשבוע הזה' : 'כל מה שקרה'}</h3>${ev.length ? `<div class="lines">${KINDS.map(k => [k, ev.filter(x => x[2] === k)]).filter(([, x]) => x.length).map(([k, x]) => `<div class="ln"><b>${k}</b><span>${x.length === 1 ? 'פעם אחת' : `${x.length} פעמים`}</span><strong><bdi dir="ltr">${fmt(x.reduce((a, y) => a + y[6], 0))}</bdi></strong></div>`).join('')}</div>
        <details class="sumd" ${wideOpen ? 'open' : ''}><summary>פירוט</summary><ul>${ev.slice(-150).reverse().map(x => `<li><b>${esc([[mode === 'day' ? '' : short(x[0]), x[1]].filter(Boolean).join(', '), x[2], x[3]].filter(Boolean).join(' · '))}</b><span>${esc([x[4], x[5]].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>${ev.length > 150 ? '<p class="muted">מוצגים 150 האחרונים. הכל נמצא בקובץ האקסל.</p>' : ''}</details>` : `<p class="muted">לא נרשם כלום ${mode === 'day' ? 'ביום הזה' : mode === 'week' ? 'בשבוע הזה' : 'עד עכשיו'}.</p>`}
        ${left && live ? `<p class="muted">עוד לא מוין, במשאיות הפתוחות: <b>${fmt(left)}</b></p>` : ''}</section>`;
  });

  // ---------- אקסל: קובץ אמיתי עם כמה גיליונות, מימין לשמאל ----------
  const X = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  function sheet({ head, data, title }) {
    const all = [...(title ? [[title]] : []), head, ...data], top = title ? 2 : 1;
    const wide = head.map((x, i) => Math.min(48, Math.max(10, ...[head, ...data].map(r => String(r[i] ?? '').length + 3))));
    const cell = (v, r, c) => { const ref = col(c) + (r + 1), st = r + 1 === top ? ' s="1"' : title && r === 0 ? ' s="2"' : typeof v === 'number' ? ' s="3"' : ''; return v === '' || v == null ? '' : typeof v === 'number' ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`; };
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="${top}" topLeftCell="A${top + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${wide.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${all.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A${top}:${col(head.length - 1)}${Math.max(top, all.length)}"/></worksheet>`;
  }
  function zip(files) { // קובץ אקסל הוא תיקייה דחוסה. כאן היא נארזת בלי דחיסה ובלי ספרייה חיצונית
    const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const enc = new TextEncoder(), parts = [], dir = []; let pos = 0;
    const rec = (n, f) => { const v = new DataView(new ArrayBuffer(n)); let p = 0; f((x, s) => { s === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += s; }); return new Uint8Array(v.buffer); };
    for (const [name, text] of files) {
      const n = enc.encode(name), b = enc.encode(text), c = crc(b), start = pos, meta = w => { w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x21, 2); w(c, 4); w(b.length, 4); w(b.length, 4); w(n.length, 2); w(0, 2); };
      const head = rec(30, w => { w(0x04034b50, 4); meta(w); }); parts.push(head, n, b); pos += 30 + n.length + b.length;
      dir.push(rec(46, w => { w(0x02014b50, 4); w(20, 2); meta(w); w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(start, 4); }), n);
    }
    const size = dir.reduce((a, x) => a + x.length, 0);
    return new Blob([...parts, ...dir, rec(22, w => { w(0x06054b50, 4); w(0, 2); w(0, 2); w(files.length, 2); w(files.length, 2); w(size, 4); w(pos, 4); w(0, 2); })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function book(day0, m = mode) {
    const [from, d] = span(m, day0), upto = r => d >= today() || dated(r) <= d, when = t => t ? `${dayOf(t)} ${clock(t)}` : '', stamp = r => dated(r) === dayOf(r.created_at) ? when(r.created_at) : dated(r) + (r.created_at ? ` (נרשם ${when(r.created_at)})` : '');
    const S = [
      ...[m, ...Object.keys(MODES).filter(k => k !== m)].map(k => { const { list, sum } = period(k, day0), e = span(k, day0)[1]; return [`סיכום ${MODES[k]}`, { title: `לולבי קובין · סיכום ${MODES[k]} · ${label(k, day0)}${e >= today() ? ` · ${clock(new Date())}` : ''}`, head: ['סוג', 'הוזמן', 'נשלח', 'נכנס למלאי', 'מחכה לאישור', 'שמור להזמנות', 'יש במחסן', 'שאר פנוי'], data: [...list, sum].map(s => [s.name, s.ordered, s.out, s.in, s.asked, s.held, s.have, s.free]) }]; }),
      ['מה קרה', { head: ['תאריך', 'שעה', 'מה קרה', 'מספר', 'לקוח או ספק', 'פירוט', 'לולבים'], data: events(from, d) }],
      ['הזמנות', { head: ['הזמנה', 'לקוח', 'נפתחה', 'אושרה', 'מצב', 'סוג', 'קרטונים', 'בודדים', 'לולבים', 'תאריך יציאה', 'יצאה עם', 'מעקב', 'נשלחה', 'התקבלה'], data: rows('orders').filter(o => statusAt(o, d)).flatMap(o => { const st = statusAt(o, d); return (o.lines || []).map(l => [o.number, who(o), when(o.created_at) || born(o), st === 'חדשה' || st === 'בוטלה' ? '' : when(at(o, 'אושרה')), st, kit.gradeName(l.g), num(l.c), num(l.u), kit.noPack({ lines: [l] }).length ? 'חסר כמה בקרטון' : kit.unitsOf(l), o.ship || '', ...(OUT.includes(st) ? [o.shipBy || '', o.tracking || '', when(at(o, 'נשלחה'))] : ['', '', '']), st === 'נמסרה' ? when(o.received?.at || at(o, 'נמסרה')) : '']); }) }],
      ['משטחים', { head: ['משטח', 'תאריך', 'משאית', 'סוג', 'אורך', 'אריזה', 'כמה', 'בכל אחד', 'לולבים', 'עבור'], data: rows('pallets').filter(upto).flatMap(p => (p.lines || []).map(l => [p.code, stamp(p), byId('loads', p.load)?.number || '', kit.gradeName(l.g), l.len || '', l.t || '', int(l.n), int(l.k), int(l.n) * int(l.k), l.who || ''])) }],
      ['סחורה מספקים', { head: ['משאית', 'ספק', 'נהג', 'תאריך', 'מוצר', 'מגדל וחלקה', 'אורך', 'טרי או מוקדם', 'ממוין', 'ארוז', 'לולבים'], data: rows('loads').filter(upto).flatMap(l => (l.items || []).map(i => [l.number, byId('suppliers', l.supplier)?.name || '', l.driver || '', stamp(l), i.prod || (i.g && kit.gradeName(i.g)) || '', i.plot || '', i.len || '', i.state === 'ישן' ? 'מוקדם' : i.state || '', i.sorted ? 'כן' : '', i.packed ? 'כן' : '', int(i.qty) - int(i.ret)])) }],
      ...(rows('returns').length && App.returnsSheet ? [App.returnsSheet()] : []),
      ...(rows('harvest').length && App.plotsSheet ? [App.plotsSheet()] : [])
    ];
    const NS = 'http://schemas.openxmlformats.org', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return zip([
      ['[Content_Types].xml', `${H}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${S.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${S.map(([n], i) => `<sheet name="${X(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${NS}/package/2006/relationships">${S.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF176634"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ...S.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(x)])
    ]);
  }
  App.summary = { state, period, events, book };

  document.addEventListener('click', e => {
    const s = e.target.closest('[data-sum]'), x = e.target.closest('[data-sumx]'), sm = e.target.closest('[data-summode]'), d = day || today();
    if (sm) { mode = sm.dataset.summode; h.render(); }
    if (s) { const n = move(d, +s.dataset.sum * (mode === 'week' ? 7 : 1)); day = n >= today() ? '' : n; h.render(); }
    if (x) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(book(d)); a.download = `לולבי-קובין-סיכום-${MODES[mode]}-${d}.xlsx`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000); h.toast('הקובץ ירד');
    }
  });
  document.addEventListener('toggle', e => { if (e.target.matches?.('.sumd')) wideOpen = e.target.open; }, true); // נשאר פתוח גם כשהמסך מתעדכן
  document.addEventListener('change', e => { if (e.target.matches('[data-sumday]') && e.target.value) { day = e.target.value >= today() ? '' : e.target.value; h.render(); } });
})();
