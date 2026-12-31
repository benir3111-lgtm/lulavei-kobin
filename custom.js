// המסכים המיוחדים של לולבי קובין: הזמנה לפי רמות, מלאי, אריזה, חובות וקישור לסוחרים.
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, BP = window.BLUEPRINT, EN = window.KOBIN_EN;
  const { esc, icon, money, titleOf } = h;
  const root = document.getElementById('app');
  const rows = t => h.rows[t] || [];
  const byId = (t, id) => rows(t).find(r => r.id === id);
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
  const fmt = n => Number(n).toLocaleString('en-US');
  const en = s => EN[s] || s;
  const round = n => Math.round(n * 100) / 100;
  const OPEN = ['אושרה', 'באריזה', 'מוכנה'], OUT = ['נשלחה', 'נמסרה'];
  const counts = o => OPEN.includes(o.status) || OUT.includes(o.status); // רק הזמנה שאושרה נחשבת לחוב ולמלאי

  // ---------- תאריך ושעה ----------
  // הרגע המדויק שבו כל דבר נרשם. אם התאריך של הרשומה שונה מיום הרישום, מציגים את שניהם
  const full = t => { const d = new Date(t); return !t || isNaN(d) ? '' : /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(t + 'T12:00').toLocaleDateString('he-IL') : d.toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const lastAt = (r, s) => (r.log || []).filter(x => x.v === s).pop()?.at || '';
  App.full = full;
  App.moment = r => { const c = r.created_at; return !c ? full(r.date) : !r.date || r.date === new Date(c).toLocaleDateString('sv-SE') ? full(c) : `${full(r.date)}, נרשם ${full(c)}`; };
  App.itemNote = (t, r) => t === 'orders' ? [(x => x ? `${r.status} · ${x}` : '')(r.status === 'נמסרה' && r.received ? full(r.received.at) : full(lastAt(r, r.status) || (r.status === 'חדשה' ? r.created_at : ''))), (n => n ? `חסר ${fmt(n)}` : '')(lackSum(r))].filter(Boolean).join(' · ') : ['loads', 'pallets', 'payments', 'intake'].includes(t) ? App.moment(r) : '';

  // ---------- חישובים ----------
  const packOf = l => num(l.k) || num(byId('grades', l.g)?.pack) || 0;
  const unitsOf = l => num(l.c) * packOf(l) + num(l.u);
  // מוצרים שאינם לולבים: שורה בהזמנה עם שם (x) במקום רמה. נכנסים לסכום ולאריזה, ולא נספרים כלולבים ולא במלאי
  const GOODS = App.goods = ['נרתיקים', 'קורה', 'הדסים'];
  const lulavOf = l => l.x ? 0 : unitsOf(l);
  const noPack = o => (o.lines || []).filter(l => num(l.c) && !packOf(l));
  const noPrice = o => (o.lines || []).filter(l => l.p === '' || l.p == null);
  const gradeName = id => byId('grades', id)?.name || 'רמה שנמחקה';
  const lineName = l => l.x || gradeName(l.g);
  // המספר שהלקוח מזמין לפיו: מה שנכתב ברמה, ואם לא נכתב, לפי הסדר הקבוע ב-words.js
  const noOf = g => (g && (num(g.num) || (window.KOBIN_NO || {})[String(g.name || '').trim()])) || '';
  const gradeNo = id => noOf(byId('grades', id)), noTag = n => n ? `<i class="gno">${esc(n)}</i>` : '';
  const orderCur = o => o.currency || byId('customers', o.customer)?.currency || 'שקל';
  App.derive = db => {
    if (db.grades) db.grades.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); // הסדר הקבוע של הרמות, גם בענן
    for (const o of db.orders || []) {
      o.currency = orderCur(o);
      o.total = round((o.lines || []).reduce((a, l) => a + unitsOf(l) * num(l.p), 0));
      o.paid = round((db.payments || []).filter(p => p.order === o.id).reduce((a, p) => a + num(p.amount), 0));
      o.balance = o.status === 'בוטלה' ? 0 : round(o.total - o.paid);
    }
  };
  function balances(cid) { // יתרה לכל מטבע בנפרד, בלי להמציא שער
    const b = {};
    rows('orders').filter(o => o.customer === cid && counts(o)).forEach(o => { b[o.currency] = (b[o.currency] || 0) + o.total; });
    rows('payments').filter(p => p.customer === cid).forEach(p => { const c = p.currency || 'שקל'; b[c] = (b[c] || 0) - num(p.amount); });
    return Object.entries(b).map(([c, v]) => [c, round(v)]).filter(([, v]) => v);
  }
  const debts = () => rows('customers').map(c => ({ c, owes: balances(c.id).filter(([, v]) => v > 0) })).filter(x => x.owes.length);
  const debtTotals = () => { const t = {}; debts().forEach(d => d.owes.forEach(([c, v]) => { t[c] = round((t[c] || 0) + v); })); return Object.entries(t); };
  App.kpiDebt = () => debtTotals().map(([c, v]) => `<span class="cur ltr">${esc(money(v, c))}</span>`).join('') || '<span class="cur ltr">₪0</span>';
  function stock() {
    return rows('grades').map(g => {
      const s = { g, in: 0, held: 0, out: 0, asked: 0, long: 0 };
      rows('pallets').forEach(p => (p.lines || []).filter(l => l.g === g.id).forEach(l => { const n = num(l.n) * num(l.k); s.in += n; if (l.len === 'ארוך') s.long += n; }));
      rows('intake').filter(i => i.grade === g.id).forEach(i => { s.in += (i.kind === 'פחת או תיקון' ? -1 : 1) * num(i.qty); });
      rows('orders').forEach(o => (o.lines || []).filter(l => l.g === g.id).forEach(l => {
        const n = unitsOf(l);
        if (OPEN.includes(o.status)) s.held += n; else if (OUT.includes(o.status)) s.out += n; else if (o.status === 'חדשה') s.asked += n;
      }));
      s.free = s.in - s.held - s.out;
      s.low = s.free < 0 || (num(g.low) > 0 && s.free < num(g.low));
      return s;
    });
  }
  // ---------- מה חסר ----------
  // אפשר להזמין ולאשר גם מעל המלאי. מה שיש מתחלק לפי התור: מה שכבר ארוז, אחר כך לפי זמן האישור, ובסוף הזמנות חדשות.
  // שום דבר לא נשמר: ברגע שנרשם משטח או תיקון מלאי, מחושב מחדש מה עוד חסר
  const RANK = ['מוכנה', 'באריזה', 'אושרה', 'חדשה'];
  const needOf = o => (o.lines || []).filter(l => !l.x).reduce((m, l) => (m[l.g] = (m[l.g] || 0) + unitsOf(l), m), {});
  const queue = () => rows('orders').filter(o => RANK.includes(o.status)).map(o => ({ o, r: RANK.indexOf(o.status), t: new Date((o.status !== 'חדשה' && lastAt(o, 'אושרה')) || o.created_at || 0).getTime() || 0 })).sort((a, b) => a.r - b.r || a.t - b.t).map(x => x.o);
  let lackMemo = null;
  function lacks() {
    if (lackMemo) return lackMemo;
    queueMicrotask(() => { lackMemo = null; });
    const left = Object.fromEntries(stock().map(s => [s.g.id, Math.max(0, s.in - s.out)])), all = {};
    for (const o of queue()) for (const [g, n] of Object.entries(needOf(o))) { const miss = Math.max(0, n - (left[g] || 0)); left[g] = Math.max(0, (left[g] || 0) - n); if (miss) (all[o.id] = all[o.id] || {})[g] = miss; }
    return (lackMemo = all);
  }
  const lackOf = o => lacks()[o.id] || {}, lackSum = o => Object.values(lackOf(o)).reduce((a, n) => a + n, 0);
  // כמה יש להזמנה הזו אחרי מי שלפניה בתור. הזמנה שעוד לא נשמרה היא האחרונה
  function availFor(id) {
    const left = Object.fromEntries(stock().map(s => [s.g.id, Math.max(0, s.in - s.out)]));
    for (const o of queue()) { if (o.id === id) break; for (const [g, n] of Object.entries(needOf(o))) left[g] = Math.max(0, (left[g] || 0) - n); }
    return left;
  }
  const lineText = l => [num(l.c) ? `${fmt(num(l.c))} קרטונים` : '', num(l.u) ? `${fmt(num(l.u))} יחידות` : ''].filter(Boolean).join(' + ');
  App.linesText = ls => (ls || []).map(l => l.x ? `${l.x}: ${fmt(unitsOf(l))}` : `${gradeName(l.g)}: ${lineText(l)} (${fmt(unitsOf(l))})`).join(' | ');
  const nextNumber = () => 'הזמנה ' + (Math.max(100, ...rows('orders').map(o => +(String(o.number).match(/\d+/) || [0])[0])) + 1);
  App.kit = { lackOf, debts, debtTotals, balances, mineLink: () => `${linkOf('')}#mine`, stock, unitsOf: lulavOf, lineName, noPack, gradeName, gradeNo, lackSum, customerName: o => customerName(o), orderOf: id => (h.role === 'packer' && h.live ? rows('packlist') : rows('orders')).find(o => o.id === id) };
  const isShabbat = d => d && new Date(d + 'T12:00').getDay() === 6;

  // ---------- שתי שפות ----------
  App.after = el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (w.nextNode()) { const n = w.currentNode; const t = n.data.trim(); if (t && Object.hasOwn(EN, t) && !n.parentElement.closest('option, textarea, script, .en, .no-en')) hits.push([n, EN[t]]); }
    hits.forEach(([n, t]) => { const i = document.createElement('i'); i.className = 'en'; i.lang = 'en'; i.textContent = t; n.after(i); });
  };

  // ---------- הזמנה: כרטיס ----------
  const customerName = o => titleOf(h.table('customers'), byId('customers', o.customer));
  App.over['orders/detail'] = o => {
    const c = byId('customers', o.customer) || {};
    const sf = h.statusField(h.table('orders'));
    const pays = rows('payments').filter(p => p.order === o.id);
    const wa = c.phone ? `https://wa.me/${h.intl(c.phone)}` : '';
    const f = (id, v) => v ? `<div><dt>${esc(h.field(h.table('orders'), id).label)}</dt><dd>${esc(v)}</dd></div>` : '';
    const warn = [];
    if (noPack(o).length) warn.push(`חסר כמה לולבים יש בקרטון: ${noPack(o).map(l => gradeName(l.g)).join(', ')}. ממלאים במסך "רמות ומלאי".`);
    if (noPrice(o).length) warn.push(`חסר מחיר: ${noPrice(o).map(lineName).join(', ')}.`);
    const lack = lackOf(o), lackText = Object.entries(lack).map(([g, n]) => `${gradeName(g)}: ${fmt(n)}`).join(', ');
    return `${h.top(o.number, '', '#/t/orders')}
      <section class="card detail-hero"><h2><a href="#/t/customers/${esc(o.customer)}">${esc(customerName(o))}</a></h2>
        <p>${esc([c.contact, c.city].filter(Boolean).join(' · '))}${o.fromForm ? ' · הוזמן בטופס הסוחרים' : ''}</p>
        <div class="statuses">${h.optList(sf).map(s => `<button style="--c:var(--c-${s.color})" class="${o.status === s.v ? 'on' : ''}" data-set-status="${esc(s.v)}" data-t="orders" data-id="${esc(o.id)}">${esc(s.v)}</button>`).join('')}</div>
      </section>
      ${lackText ? `<p class="card missbox"><b>חסר במלאי</b><span>${esc(lackText)}</span><small>כשתירשם סחורה זה יתעדכן לבד</small></p>` : ''}
      ${warn.map(w => `<p class="demo-note">${esc(w)}</p>`).join('')}
      ${App.track ? App.track(o) : ''}
      <div class="actions">${c.phone ? `<a class="action" href="tel:+${h.intl(c.phone)}">${icon('phone')}<span>חיוג</span></a><a class="action action--wa" href="${wa}" target="_blank" rel="noopener">${icon('chat')}<span>וואטסאפ</span></a>` : ''}
        <a class="action" href="#/t/orders/${esc(o.id)}/edit">${icon('edit')}<span>עריכה</span></a></div>
      <section class="card set"><h3>כמות מכל רמה</h3>
        <div class="lines">${(o.lines || []).map(l => `<div class="ln"><span class="g">${noTag(gradeNo(l.g))}<b>${esc(lineName(l))}</b></span><span>${esc(lineText(l))}<small>${fmt(unitsOf(l))} ${l.x ? 'יחידות' : 'לולבים'}${l.p === '' || l.p == null ? '' : ' × <span class="ltr">' + esc(money(l.p, o.currency)) + '</span>'}</small>${lack[l.g] ? `<small class="miss">חסר ${fmt(lack[l.g])}</small>` : ''}</span><strong class="ltr">${l.p === '' || l.p == null ? '–' : esc(money(unitsOf(l) * num(l.p), o.currency))}</strong></div>`).join('') || '<p class="muted">עוד לא נבחרו רמות.</p>'}</div>
        <div class="sum"><div><span>סה״כ</span><b class="ltr">${esc(money(o.total, o.currency))}</b></div><div><span>שולם</span><b class="ltr">${esc(money(o.paid, o.currency))}</b></div><div class="due"><span>נשאר לתשלום</span><b class="ltr">${esc(money(o.balance, o.currency))}</b></div></div>
        <a class="btn btn--primary" href="#/t/payments/new?customer=${encodeURIComponent(o.customer)}&order=${encodeURIComponent(o.id)}&amount=${o.balance > 0 ? o.balance : ''}">${icon('plus')}<span>תשלום</span></a>
      </section>
      <dl class="card fields">${f('ship', o.ship && h.relDay(o.ship))}${f('delivery', o.delivery)}${f('shipBy', o.shipBy)}${f('tracking', o.tracking)}${f('packNote', o.packNote)}${f('notes', o.notes)}</dl>
      ${c.phone ? `<section class="card set"><h3>הודעות ללקוח</h3><p class="muted">ההודעה נפתחת מוכנה בוואטסאפ, ואתה שולח.</p>
        <div class="wa">${[['approved', 'ההזמנה אושרה'], ['shipped', 'ההזמנה יצאה']].concat(o.balance > 0 && counts(o) ? [['due', 'נשארה יתרה']] : []).map(([k, l]) => `<a class="btn btn--ghost btn--sm" href="${wa}?text=${encodeURIComponent(message(k, o, c))}" target="_blank" rel="noopener">${icon('chat')}<span>${l}</span></a>`).join('')}</div></section>` : ''}
      ${h.live ? `<section class="card set"><h3>מייל לסוחר</h3><div data-mail="${esc(o.id)}" data-has="${c.email ? 1 : ''}"></div></section>` : ''}
      ${pays.length ? `<section class="section"><div class="section__head"><h2>תשלומים</h2></div><div class="list">${pays.map(p => h.itemHtml(h.table('payments'), p)).join('')}</div></section>` : ''}
      ${App.retLink && OUT.includes(o.status) ? `<div class="btn-row">${App.retLink(`order=${encodeURIComponent(o.id)}`)}</div>` : ''}
      <div class="btn-row"><a class="btn btn--ghost" href="#/x/slip?o=${encodeURIComponent(o.id)}">${icon('file')}<span>דף אריזה להדפסה</span></a></div>
      <div class="btn-row"><button class="btn btn--danger" data-delete="orders" data-id="${esc(o.id)}">${icon('trash')}<span>מחיקה</span></button></div>`;
  };
  function message(kind, o, c) {
    const eng = c.lang === 'אנגלית', n = String(o.number).replace(/\D/g, ''), who = c.contact || c.name;
    const date = o.ship ? new Date(o.ship + 'T12:00').toLocaleDateString(eng ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'long' }) : '';
    const ls = (o.lines || []).map(l => l.x ? `- ${eng ? en(l.x) : l.x}: ${fmt(unitsOf(l))}` : (n => eng ? `- ${n}${en(gradeName(l.g))}: ${fmt(unitsOf(l))} lulavim` : `- ${n}${gradeName(l.g)}: ${fmt(unitsOf(l))} לולבים`)(gradeNo(l.g) ? `${gradeNo(l.g)} · ` : '')).join('\n');
    const sign = eng ? 'Kobin Lulavim' : 'לולבי קובין\nהלולב שגדולי הדור מברכים עליו';
    const total = noPrice(o).length ? '' : (eng ? `Total: ${money(o.total, o.currency)}` : `סה״כ: ${money(o.total, o.currency)}`);
    const T = eng ? {
      approved: [`Hello ${who},`, `Order ${n} is approved:`, ls, total, date && `Ship date: ${date}`, `Track your order any time:\n${linkOf('')}#mine`],
      shipped: [`Hello ${who},`, `Order ${n} is on its way${{ 'אונייה': ' by sea', 'מטוס': ' by air' }[o.shipBy] || ''}.`, ls, o.tracking && `Tracking: ${o.tracking}`, `When it arrives, please confirm here:\n${linkOf('')}#mine`],
      due: [`Hello ${who},`, `A friendly reminder: the balance on order ${n} is ${money(o.balance, o.currency)}. Thank you.`]
    } : {
      approved: [`שלום ${who},`, `הזמנה ${n} אושרה:`, ls, total, date && `תאריך יציאה: ${date}`, `איפה ההזמנה עומדת, בכל רגע:\n${linkOf('')}#mine`],
      shipped: [`שלום ${who},`, `הזמנה ${n} יצאה לדרך.`, ls, o.shipBy && `יצא עם: ${o.shipBy}`, o.tracking && `מוביל ומעקב: ${o.tracking}`, `כשזה מגיע, מאשרים כאן:\n${linkOf('')}#mine`],
      due: [`שלום ${who},`, `תזכורת קטנה: בהזמנה ${n} נשארו לתשלום ${money(o.balance, o.currency)}. תודה רבה.`]
    };
    return T[kind].concat(sign).filter(Boolean).join('\n');
  }

  // ---------- הזמנה: טופס ----------
  const F = id => h.field(h.table('orders'), id);
  function lastPrice(cid, gid, cur, x) { // המחיר האחרון של הלקוח הזה, ואם אין, מחיר הבסיס (בשקלים בלבד)
    const past = rows('orders').filter(o => o.customer === cid && o.currency === cur).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).flatMap(o => o.lines || []).find(l => (x ? l.x === x : l.g === gid) && l.p !== '' && l.p != null);
    const was = past ? '' : App.pastPrice?.(cid, x || gid, cur); // ומהאקסל של עונות קודמות
    return past ? past.p : was !== undefined ? was : x ? '' : cur === 'שקל' ? byId('grades', gid)?.price ?? '' : '';
  }
  App.over['orders/form'] = (o, params) => {
    const v = o || App.likeOrder?.(params) || { customer: params.get('customer') || '', status: 'חדשה', lines: [] };
    const back = o ? `#/t/orders/${esc(o.id)}` : '#/t/orders';
    const known = [...rows('grades')].sort((a, b) => (noOf(a) || 999) - (noOf(b) || 999)).map(g => g.id);
    const all = [...known, ...(v.lines || []).filter(l => !l.x).map(l => l.g).filter(g => !known.includes(g))];
    return `${h.top(o ? 'עריכת הזמנה' : 'הזמנה חדשה', '', back)}
      <form class="form" data-order="${o ? esc(o.id) : ''}" novalidate>
        ${App.flow ? `<div class="f"><span>צילום הזמנה או רשימה</span>${App.flow.photos('order', o?.docs)}${App.flow.HINT}</div>` : ''}
        ${h.fieldHtml(F('customer'), v.customer)}
        <a class="chip-btn" style="justify-self:start" href="#/t/customers/new">${icon('plus')}<span>לקוח חדש</span></a>${o ? '' : '<div data-past></div>'}
        <div class="f"><span>כמות מכל רמה</span><div class="card grid-lines">
          <div class="gl gl--h"><span></span><span>קרטונים</span><span>יחידות</span><span>מחיר ללולב</span></div>
          ${all.map(g => { const l = (v.lines || []).find(x => x.g === g) || {}; const inp = (k, val) => `<input data-k="${k}" type="text" inputmode="decimal" dir="ltr" value="${esc(val || (k === 'p' && val === 0 ? 0 : ''))}" aria-label="${esc(gradeName(g))} ${k === 'c' ? 'קרטונים' : k === 'u' ? 'יחידות' : 'מחיר'}">`;
            return `<div class="gl" data-g="${esc(g)}" data-pack="${packOf({ g, k: l.k })}"><b>${noTag(gradeNo(g))}<span>${esc(gradeName(g))}</span></b>${inp('c', l.c)}${inp('u', l.u)}${inp('p', l.p)}<small data-line></small></div>`; }).join('')}
        </div></div>
        <div class="f"><span>מוצרים נוספים</span><div class="card grid-lines grid-goods">
          <div class="gl gl--h"><span></span><span>כמות</span><span>מחיר ליחידה</span></div>
          ${[...new Set([...GOODS, ...(v.lines || []).map(l => l.x).filter(Boolean)])].map(x => { const l = (v.lines || []).find(a => a.x === x) || {}, inp = (k, val, t) => `<input data-k="${k}" type="text" inputmode="decimal" dir="ltr" value="${esc(val ?? '')}" aria-label="${esc(x)} ${t}">`;
            return `<div class="gl" data-x="${esc(x)}"><b><span>${esc(x)}</span></b>${inp('u', l.u || '', 'כמות')}${inp('p', l.p, 'מחיר')}<small data-line></small></div>`; }).join('')}
        </div></div>
        <div class="card sum sum--live" data-total></div>
        ${h.fieldHtml(F('ship'), v.ship)}${h.fieldHtml(F('delivery'), v.delivery)}${h.fieldHtml(F('tracking'), v.tracking)}${h.fieldHtml(F('packNote'), v.packNote)}${h.fieldHtml(F('notes'), v.notes)}
        <div style="height:70px"></div>
        <div class="savebar"><a class="btn btn--ghost" href="${back}"><span>ביטול</span></a><button class="btn btn--primary" type="submit">${icon('check')}<span>שמירה</span></button></div>
      </form>`;
  };
  function readForm(form) {
    const old = form.dataset.order ? byId('orders', form.dataset.order) : null;
    const customer = form.querySelector('[name=customer]').value;
    const currency = old && old.customer === customer ? old.currency : byId('customers', customer)?.currency || 'שקל';
    const lines = [...form.querySelectorAll('.gl[data-g], .gl[data-x]')].map(el => {
      const x = el.dataset.x, get = k => el.querySelector(`[data-k=${k}]`).value.trim();
      if (x) { const l = { g: '', x, c: 0, u: Math.round(num(get('u'))), p: get('p') === '' ? '' : num(get('p')) }, was = (old?.lines || []).find(a => a.x === x); if (was?.d && was.u === l.u) l.d = true; return { el, l }; }
      const was = (old?.lines || []).find(l => l.g === el.dataset.g);
      const l = { g: el.dataset.g, c: Math.round(num(get('c'))), u: Math.round(num(get('u'))), k: +el.dataset.pack || '', p: get('p') === '' ? '' : num(get('p')) };
      if (was?.d && was.c === l.c && was.u === l.u) l.d = true;
      return { el, l };
    });
    return { old, customer, currency, lines };
  }
  function live(form, customerChanged) {
    const { old, customer, currency, lines } = readForm(form), have = !old || RANK.includes(old.status) ? availFor(old?.id) : null;
    const hint = form.querySelector('[data-past]'); if (hint) hint.innerHTML = App.pastHint?.(customer) || '';
    let total = 0, units = 0, goods = 0;
    for (const { el, l } of lines) {
      const p = el.querySelector('[data-k=p]');
      if (customerChanged && customer && !p.dataset.touched) { p.value = lastPrice(customer, l.g, currency, l.x); l.p = p.value === '' ? '' : num(p.value); }
      const n = unitsOf(l), used = l.c || l.u;
      total += n * num(l.p);
      if (l.x) { goods += n; el.querySelector('[data-line]').innerHTML = !used ? '' : `<span class="ltr">${l.p === '' ? 'בלי מחיר' : esc(money(n * num(l.p), currency))}</span>`; continue; }
      units += n;
      el.querySelector('[data-line]').innerHTML = !used ? '' : l.c && !packOf(l) ? 'חסר כמה לולבים יש בקרטון. אפשר לשמור, ולהשלים במסך "רמות ומלאי".' : `${fmt(n)} לולבים · <span class="ltr">${l.p === '' ? 'בלי מחיר' : esc(money(n * num(l.p), currency))}</span>${have && n > (have[l.g] || 0) ? ` · <span class="miss">חסר ${fmt(n - (have[l.g] || 0))}, אפשר להזמין</span>` : ''}`;
    }
    form.querySelector('[data-total]').innerHTML = `<div><span>${fmt(units)} לולבים${goods ? ` + ${fmt(goods)} מוצרים` : ''}</span></div><div class="due"><span>סה״כ</span><b class="ltr">${esc(money(round(total), currency))}</b></div>`;
  }
  root.addEventListener('input', e => { const f = e.target.closest('[data-order]'); if (!f) return; if (e.target.dataset.k === 'p') e.target.dataset.touched = '1'; if (e.target.dataset.k) live(f); });
  root.addEventListener('change', e => { const f = e.target.closest('[data-order]'); if (f && e.target.name === 'customer') live(f, true); });
  new MutationObserver(() => { const f = root.querySelector('[data-order]:not([data-on])'); if (f) { f.dataset.on = '1'; live(f, !f.dataset.order); } }).observe(root, { childList: true });
  let saving = false;
  root.addEventListener('submit', async e => {
    const form = e.target.closest('[data-order]');
    if (!form) return;
    e.preventDefault();
    if (saving) return;
    const { old, customer, currency, lines } = readForm(form);
    const used = lines.map(x => x.l).filter(l => l.c || l.u);
    const val = n => (form.querySelector(`[name="${n}"]`)?.value || '').trim();
    const ship = val('ship');
    if (App.flow && !App.flow.ready(form)) return;
    if (!customer) return h.toast('צריך לבחור לקוח');
    if (!used.length) return h.toast('צריך למלא כמות לפחות בשורה אחת');
    if (isShabbat(ship)) return h.toast('התאריך יוצא בשבת. בחר יום אחר');
    const row = { ...(old || { number: nextNumber(), status: 'חדשה' }), customer, currency, lines: used, ship, delivery: form.querySelector('[name=delivery]:checked')?.value || '', tracking: val('tracking'), packNote: val('packNote'), notes: val('notes') };
    const docs = App.flow?.paths(form, 'order') || []; if (docs.length || old?.docs) row.docs = docs;
    delete row._sample;
    saving = true;
    try { const s = await h.save('orders', row); location.hash = `#/t/orders/${s.id}`; setTimeout(() => h.toast(old ? 'השינויים נשמרו' : `${s.number} נוספה`), 30); }
    catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
    finally { saving = false; }
  });

  // ---------- בדיקות לפני שמירה, שינוי שלב ומחיקה ----------
  App.check = (t, r) => {
    if (t === 'grades') {
      if (r.num !== '' && r.num != null && !(Number.isInteger(num(r.num)) && num(r.num) > 0 && num(r.num) < 1000)) return 'המספר להזמנה צריך להיות מספר שלם, מ־1 ומעלה';
      const same = noOf(r) && rows('grades').find(g => g.id !== r.id && +noOf(g) === +noOf(r));
      if (same) return `המספר ${noOf(r)} כבר שייך ל${same.name}`;
    }
    if (t === 'payments') {
      const o = r.order && byId('orders', r.order);
      if (o) { if (o.customer !== r.customer) return 'ההזמנה הזו שייכת ללקוח אחר'; r.currency = o.currency; }
      else r.currency = byId('customers', r.customer)?.currency || 'שקל';
      if (!(r.amount > 0)) return 'הסכום צריך להיות גדול מאפס';
      if (!r.date) r.date = new Date().toLocaleDateString('sv-SE');
    }
    if (t === 'customers') {
      if (!r.currency) r.currency = 'שקל';
      r.email = String(r.email || '').trim().toLowerCase(); // המייל והטלפון הם הכניסה של הסוחר, ולכן מייל שייך ללקוח אחד
      const twin = r.email && rows('customers').find(c => c.id !== r.id && String(c.email || '').trim().toLowerCase() === r.email);
      if (twin) return `המייל הזה כבר רשום אצל ${twin.name}`;
    }
    if (t === 'intake') { if (!(r.qty > 0)) return 'הכמות צריכה להיות גדולה מאפס. להורדה בוחרים "פחת או תיקון"'; if (!r.date) r.date = new Date().toLocaleDateString('sv-SE'); }
    return '';
  };
  App.beforeStatus = (t, o, v) => {
    if (t === 'orders' && v === 'נשלחה' && !o.shipBy && ['אושרה', 'באריזה', 'מוכנה'].includes(o.status)) { location.hash = `#/x/ship?o=${o.id}`; return 'כאן מתעדים איך ההזמנה יוצאת'; }
    if (t !== 'orders' || v === 'חדשה' || v === 'בוטלה') return '';
    if (!(o.lines || []).length) return 'אין בהזמנה לולבים';
    if (noPack(o).length) return `קודם ממלאים כמה לולבים יש בקרטון: ${noPack(o).map(l => gradeName(l.g)).join(', ')}`;
    if (o.status === 'חדשה' || o.status === 'בוטלה') {
      o.lines.forEach(l => { if (!num(l.k)) l.k = packOf(l); }); // מרגע האישור, שינוי בגודל הקרטון לא משנה הזמנה ישנה
    }
    return '';
  };
  App.isUsed = (t, r) => t === 'grades' && [...rows('orders'), ...rows('pallets')].some(o => (o.lines || []).some(l => l.g === r.id));
  App.usedText = t => ({ loads: 'למשאית הזו כבר נרשמו משטחים או חזרות, ולכן אי אפשר למחוק אותה', suppliers: 'לספק הזה יש משאיות או חזרות, ולכן אי אפשר למחוק אותו', customers: 'ללקוח הזה יש הזמנות, תשלומים או חזרות, ולכן אי אפשר למחוק אותו', orders: 'להזמנה הזו יש תשלומים או חזרות. במקום למחוק, מסמנים "בוטלה"', grades: 'הרמה הזו מופיעה בהזמנות או במלאי, ולכן אי אפשר למחוק אותה' }[t] || 'אי אפשר למחוק, כי יש רשומות שמחוברות לזה');

  // ---------- מלאי ----------
  // הכרטיסים נגללים לרוחב. המקום נשמר גם כשהמסך מתעדכן לבד
  let stockAt = 0;
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('stocks')) stockAt = e.target.scrollLeft; }, true);
  const afterText = App.after;
  App.after = el => { afterText(el); const s = document.querySelector('.stocks'); if (!s) stockAt = 0; else if (stockAt) s.scrollLeft = stockAt; };
  const stockCard = s => `<article class="card stock ${s.low ? 'low' : ''}"><header><h3>${noTag(noOf(s.g))}<span>${esc(s.g.name)}</span></h3><b class="ltr">${fmt(Math.abs(s.free))}</b></header><p>${s.free < 0 ? 'חסר להזמנות' : 'פנוי למכירה'}</p>
    <p class="muted">יש במחסן עכשיו: <b>${fmt(s.in - s.out)}</b>${s.long ? ` · מהמשטחים שנכנסו, ארוכים: <b>${fmt(s.long)}</b>` : ''}</p>
    <dl><div><dt>נכנס</dt><dd>${fmt(s.in)}</dd></div><div><dt>שמור להזמנות</dt><dd>${fmt(s.held)}</dd></div><div><dt>יצא</dt><dd>${fmt(s.out)}</dd></div><div><dt>בהזמנות חדשות</dt><dd>${fmt(s.asked)}</dd></div></dl>
    ${(w => w.length ? `<div class="wait"><b>מחכות לסחורה</b>${w.slice(0, 5).map(o => `<a href="#/t/orders/${esc(o.id)}"><span>${esc(o.number)} · ${esc(customerName(o))}</span><strong class="miss">חסר ${fmt(lackOf(o)[s.g.id])}</strong></a>`).join('')}${w.length > 5 ? `<small>ועוד ${w.length - 5} הזמנות</small>` : ''}<small>כשתירשם סחורה זה יתעדכן לבד</small></div>` : '')(queue().filter(o => lackOf(o)[s.g.id]))}
    <div class="wa"><a class="btn btn--ghost btn--sm" href="#/t/intake/new?grade=${encodeURIComponent(s.g.id)}&kind=${encodeURIComponent('כניסה')}">${icon('plus')}<span>תיקון מלאי</span></a><a class="btn btn--ghost btn--sm" href="#/t/grades/${esc(s.g.id)}/edit">${icon('edit')}<span>עריכה</span></a></div></article>`;
  App.view('stock', () => `${h.top('מלאי')}<p class="muted">המלאי עולה לבד מכל משטח שנרשם, ויורד לבד כשהזמנה עוברת ל"אושרה". אפשר להזמין גם כשחסר.</p>
    ${rows('grades').some(g => !num(g.pack)) ? `<p class="demo-note">ברמות ${esc(rows('grades').filter(g => !num(g.pack)).map(g => g.name).join(', '))} עוד לא כתוב כמה לולבים יש בקרטון. לוחצים על "עריכה" וממלאים פעם אחת.</p>` : ''}
    <div class="stocks" tabindex="0" role="group" aria-label="מלאי לפי סוג, גלילה לרוחב">${stock().map(stockCard).join('')}</div><a class="btn btn--ghost" style="margin-top:14px" href="#/t/grades/new">${icon('plus')}<span>רמה חדשה</span></a>`);
  App.homeExtra = () => {
    const low = stock().filter(s => s.low);
    return low.length ? `<section class="section"><div class="section__head"><h2>המלאי עומד להיגמר</h2><a href="#/x/stock"><span>מלאי</span></a></div><div class="quick">${low.map(s => `<a class="chip-btn" href="#/x/stock"><span class="dot" style="--c:var(--c-red)"></span><span>${esc(s.g.name)}</span> ${s.free < 0 ? `<b class="miss">חסר ${fmt(-s.free)}</b>` : `<b class="ltr">${fmt(s.free)}</b>`}</a>`).join('')}</div></section>` : '';
  };

  // ---------- אריזה: בלי מחירים ----------
  // לעובד אריזה בענן השרת שולח את הרשימה כשהיא כבר בלי מחירים. אצל הבעלים היא נבנית כאן
  const packList = () => (h.role === 'packer' && h.live ? rows('packlist') : rows('orders').filter(o => OPEN.includes(o.status)).map(o => {
    const c = byId('customers', o.customer) || {};
    return { id: o.id, number: o.number, status: o.status, ship: o.ship, delivery: o.delivery, tracking: o.tracking, note: o.packNote, name: c.name, city: c.city, address: c.address, lines: (o.lines || []).map(l => ({ name: lineName(l), c: num(l.c), u: num(l.u), n: unitsOf(l), d: !!l.d })) };
  })).slice().sort((a, b) => (a.ship || '9999').localeCompare(b.ship || '9999'));
  App.view('pack', () => {
    const list = packList();
    return `${h.role === 'packer' ? `<header class="top"><div class="top__title"><h1>אריזה</h1></div><button class="btn btn--ghost btn--sm" data-act="leave"><span>${h.live ? 'יציאה' : 'חזרה לבעלים'}</span></button></header>` : h.top('אריזה')}
      <p class="muted">לפי תאריך היציאה, הקרוב ראשון. מסמנים כל רמה שנארזה.</p>
      <div class="packs">${list.map(o => {
        const late = o.ship && h.dayDiff(o.ship) < 0;
        const next = { 'אושרה': ['באריזה', 'התחלת אריזה'], 'באריזה': ['מוכנה', 'הכל ארוז'], 'מוכנה': ['נשלחה', 'ההזמנה נשלחה'] }[o.status];
        const blocked = o.status === 'באריזה' && o.lines.some(l => !l.d);
        return `<article class="card pack"><header><div><h3>${esc(o.number)}</h3><p>${esc([o.name, o.city].filter(Boolean).join(' · '))}</p></div><div class="pack__when"><b class="${late ? 'late' : ''}">${o.ship ? esc(h.relDay(o.ship)) : 'בלי תאריך'}</b>${h.statusChip(h.statusField(h.table('orders')), o.status)}</div></header>
          ${o.delivery ? `<p class="muted"><span>${esc(o.delivery)}</span>${o.address ? ' · ' + esc(o.address) : ''}</p>` : ''}${o.note ? `<p class="demo-note">${esc(o.note)}</p>` : ''}
          <div class="checks">${o.lines.map((l, i) => `<label><input type="checkbox" data-pack-line="${i}" data-id="${esc(o.id)}" ${l.d ? 'checked' : ''}><b>${noTag(noOf(rows('grades').find(g => g.name === l.name) || l))}<span>${esc(l.name)}</span></b><span>${esc(lineText(l))}</span><em class="ltr">${fmt(l.n)}</em></label>`).join('')}</div>
          ${o.status === 'מוכנה' ? `<a class="btn btn--primary" href="#/x/ship?o=${encodeURIComponent(o.id)}">${icon('truck')}<span>לתיעוד המשלוח</span></a>` : `<button class="btn btn--primary" data-act="next" data-id="${esc(o.id)}" data-v="${next[0]}" ${blocked ? 'disabled' : ''}><span>${next[1]}</span></button>`}</article>`;
      }).join('') || '<div class="empty"><b>אין מה לארוז</b>כאן יופיעו הזמנות אחרי שהן מאושרות.</div>'}</div>${h.role === 'packer' && h.live ? `<section class="card set">${pwCard}</section>` : ''}`;
  });
  async function packUpdate(id, status, lineIndex, done) {
    if (h.role === 'packer' && h.live) {
      const o = rows('packlist').find(x => x.id === id);
      const packed = o.lines.map((l, i) => (i === lineIndex ? done : l.d) ? i : -1).filter(i => i >= 0);
      await h.rpc('kobin_pack_update', { p_ws: h.ws.id, p_id: id, p_status: status || o.status, p_packed: packed });
      return h.reload();
    }
    const o = byId('orders', id);
    const lines = o.lines.map((l, i) => (i === lineIndex ? { ...l, d: done } : l));
    await h.save('orders', { ...o, lines, status: status || o.status });
    const y = scrollY; h.render(); scrollTo(0, y);
  }

  // ---------- דף אריזה להדפסה ----------
  App.view('slip', params => {
    const o = byId('orders', params.get('o'));
    if (!o) return h.top('דף אריזה', '', '#/t/orders');
    const c = byId('customers', o.customer) || {};
    return `${h.top('דף אריזה', '', `#/t/orders/${esc(o.id)}`)}
      <section class="slip"><header><div><b>לולבי קובין</b><small>Kobin Lulavim</small></div><h2>${esc(o.number)}</h2></header>
        <p><b>${esc(c.name || '')}</b><br>${esc([c.address, c.city].filter(Boolean).join(', '))}<br><span class="ltr">${esc(c.phone || '')}</span></p>
        <p>תאריך יציאה / Ship date: <b>${o.ship ? new Date(o.ship + 'T12:00').toLocaleDateString('he-IL') : '________'}</b><br>${esc(o.delivery || '')}${o.delivery ? ` / ${esc(en(o.delivery))}` : ''}</p>
        <table><thead><tr><th>רמה / Grade</th><th>קרטונים / Cartons</th><th>יחידות / Units</th><th>סה״כ / Total</th><th>✓</th></tr></thead><tbody>${(o.lines || []).map(l => { const n = lineName(l); return `<tr><td class="no-en"><b>${gradeNo(l.g) ? gradeNo(l.g) + ' · ' : ''}${esc(n)}</b>${EN[n] ? ' / ' + esc(EN[n]) : ''}</td><td>${fmt(num(l.c))}</td><td>${fmt(num(l.u))}</td><td>${fmt(unitsOf(l))}</td><td></td></tr>`; }).join('')}</tbody></table>
        ${o.packNote ? `<p><b>${esc(o.packNote)}</b></p>` : ''}<p>ארז / Packed by: ____________________</p></section>
      <div class="btn-row no-print"><button class="btn btn--primary" data-act="print">${icon('file')}<span>הדפסה</span></button></div>`;
  });

  // ---------- חובות ----------
  App.view('debts', () => {
    const list = debts();
    return `${h.top('גביה ותשלום')}<div class="kpis one"><div class="kpi"><b>${App.kpiDebt()}</b><span>נשאר לגבות</span></div></div>
      <p class="muted" style="margin-top:12px">רק הזמנות שאושרו. כל מטבע מחושב לחוד.</p>
      <div class="list">${list.map(({ c, owes }) => {
        const eng = c.lang === 'אנגלית', sums = owes.map(([k, v]) => money(v, k)).join(' + '), who = c.contact || c.name;
        const text = eng ? `Hello ${who},\nA friendly reminder: your open balance is ${sums}. Thank you.\nKobin Lulavim` : `שלום ${who},\nתזכורת קטנה: היתרה הפתוחה היא ${sums}. תודה רבה.\nלולבי קובין`;
        return `<div class="card debt"><a href="#/t/customers/${esc(c.id)}"><b>${esc(c.name)}</b><strong class="ltr">${esc(sums)}</strong></a><div class="wa"><a class="btn btn--ghost btn--sm" href="#/t/payments/new?customer=${encodeURIComponent(c.id)}">${icon('plus')}<span>תשלום</span></a>${c.phone ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/${h.intl(c.phone)}?text=${encodeURIComponent(text)}">${icon('chat')}<span>וואטסאפ</span></a>` : ''}</div></div>`;
      }).join('') || '<div class="empty"><b>אף אחד לא חייב</b>כל ההזמנות שאושרו שולמו.</div>'}</div>`;
  });

  // ---------- כרטיס לקוח וקישורים לסוחרים ----------
  const newToken = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
  const linkOf = t => `${location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '')}order.html${t ? '?t=' + t : ''}`;
  const local = !h.live;
  const LOCAL = 'לקוחות מהארץ', ABROAD = 'לקוחות מחו״ל';
  App.groups = { customers: { names: [LOCAL, ABROAD], colors: { [LOCAL]: '#176634', [ABROAD]: '#1D4ED8' }, of: c => c.kind === 'חו״ל' || (!c.kind && c.currency && c.currency !== 'שקל') ? ABROAD : LOCAL } };
  App.over['customers/extra'] = c => {
    const b = balances(c.id);
    return `<section class="card set"><h3>נשאר לתשלום</h3><p class="bal">${b.length ? b.map(([k, v]) => `<span class="ltr">${esc(money(Math.abs(v), k))}</span>${v < 0 ? ' זכות' : ''}`).join(' · ') : 'אין יתרה'}</p></section>
      <section class="card set"><h3>קישור לסוחרים</h3><p class="muted">${esc(c.name)} כותב את המייל והטלפון שבכרטיס הזה, ומזמין. הוא רואה רק את ההזמנות שלו, בלי מחירים. ${c.email ? `המייל שלו: <span class="ltr">${esc(c.email)}</span>` : 'עוד אין מייל בכרטיס. הוא יתמלא לבד בכניסה הראשונה מהקישור.'}</p>
      ${c.token ? `${local ? localNote : ''}<div class="wa"><a class="btn btn--ghost btn--sm" href="${linkOf(c.token)}" target="_blank" rel="noopener">${icon('file')}<span>פתיחת הטופס</span></a>${local ? '' : shareBtns(c.token, c)}</div>` : `<button class="btn btn--ghost" data-act="token" data-id="${esc(c.id)}"><span>יצירת קישור אישי</span></button>`}</section>`;
  };
  const localNote = '<p class="demo-note">הטופס עובד כרגע רק במחשב הזה. אפשר לשלוח אותו לסוחרים אחרי שהמערכת עולה לאינטרנט.</p>';
  const shareBtns = (t, c) => { const text = c?.lang === 'אנגלית' ? `Hello, order your lulavim here. Sign in with your email and phone number:\n${linkOf(t)}\nKobin Lulavim` : `שלום, כאן מזמינים לולבים. נכנסים עם המייל ומספר הטלפון:\n${linkOf(t)}\nלולבי קובין`; return `<button class="btn btn--ghost btn--sm" data-act="copy" data-v="${esc(linkOf(t))}"><span>העתקה</span></button><a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/${c?.phone ? h.intl(c.phone) : ''}?text=${encodeURIComponent(text)}">${icon('chat')}<span>וואטסאפ</span></a>`; };
  App.view('links', () => {
    return `${h.top('קישור לסוחרים', '', '#/more')}<section class="card set"><h3>קישור כללי</h3><p class="muted">פתוח לכל אחד. נכנסים עם מייל וטלפון ומזמינים. כל הזמנה מחכה לאישור שלך, ועד אז היא לא נחשבת במלאי ובגביה.</p>
      <div class="wa"><a class="btn btn--primary btn--sm" href="${linkOf('')}" target="_blank" rel="noopener">${icon('file')}<span>פתיחת הטופס</span></a>${local ? '' : shareBtns('')}</div></section>
      <section class="card set"><h3>קישור אישי</h3><p class="muted">רק ללקוח שכבר רשום אצלך בלי מייל. יוצרים את הקישור בתוך הכרטיס שלו, וההזמנות נרשמות אצלו.</p><a class="btn btn--ghost" href="#/t/customers"><span>לקוחות</span></a></section>`;
  });

  // ---------- הגדרות: צוות ----------
  const pwCard = '<h3>הטלפון לכניסה</h3><p class="muted">נכנסים עם המייל, הטלפון הזה וקוד שמגיע למייל. החלפת מספר? מעדכנים כאן.</p><form data-pw class="wa"><input type="tel" autocomplete="tel" required dir="ltr" placeholder="050-0000000" aria-label="הטלפון לכניסה" class="pw"><button class="btn btn--primary btn--sm">שמירה</button></form>';
  App.settingsExtra = () => local
    ? '<button class="btn btn--ghost" data-act="packer">לראות את המערכת כמו עובד</button>'
    : pwCard + '<h3>צוות</h3><p class="muted">בעלים רואה הכל. עובד מקבל משאיות, מצלם, רושם משטחים, אורז ושולח. בלי מחירים וגביה.</p><div data-team></div><form data-team-add class="form"><div class="f"><label for="tm">המייל של איש הצוות</label><input id="tm" type="email" dir="ltr" required></div><div class="wa"><button class="btn btn--primary btn--sm" value="member">הוספת עובד</button><button class="btn btn--ghost btn--sm" value="owner">הוספת בעלים</button></div></form>';
  async function drawTeam() {
    const box = root.querySelector('[data-team]:empty');
    if (!box || !h.sb) return;
    box.textContent = 'טוען...';
    h.rpc('kobin_staff_phone', { p_phone: null }).then(p => { const i = root.querySelector('[data-pw] input'); if (i && p && !i.value) i.value = '0' + p; }).catch(() => {});
    const { data, error } = await h.sb.from('members').select('email, role').eq('workspace_id', h.ws.id);
    box.innerHTML = error ? 'הצוות לא נטען' : data.map(m => `<div class="ln"><span><b class="ltr">${esc(m.email)}</b><small>${m.role === 'owner' ? 'בעלים' : 'עובד'}</small></span>${m.role === 'owner' ? '' : `<button class="btn btn--danger btn--sm" data-act="unteam" data-v="${esc(m.email)}">הסרה</button>`}</div>`).join('');
  }
  if (h.live) new MutationObserver(() => { drawTeam(); drawMail(); }).observe(root, { childList: true });
  // מה נשלח לסוחר במייל על ההזמנה הזו
  async function drawMail(again) {
    const box = root.querySelector(again ? '[data-mail]' : '[data-mail]:empty');
    if (!box) return;
    if (!box.dataset.has) { box.innerHTML = '<p class="muted">בכרטיס הלקוח אין מייל, ולכן לא נשלח אליו כלום.</p>'; return; }
    box.innerHTML = '<p class="muted">בודק...</p>';
    let list;
    try { list = await h.rpc('kobin_mail_info', { p_order: box.dataset.mail, p_again: !!again }); } catch { box.innerHTML = '<p class="muted">מצב המיילים לא נטען.</p>'; return; }
    const say = x => x.status === 'sent' ? 'נשלח' : x.status === 'error' ? (x.error === 'not configured' ? 'לא נשלח: תיבת המייל השולחת עוד לא חוברה' : 'לא נשלח. כדאי לבדוק את הכתובת ולשלוח שוב') : Date.now() - new Date(x.at) > 120000 ? 'לא נשלח: השירות לא ענה. אפשר לשלוח שוב' : 'בדרך';
    box.innerHTML = (list.map(x => `<div class="ln"><span><b>${x.kind === 'shipped' ? 'ההזמנה יצאה' : x.kind === 'approved' ? 'ההזמנה אושרה' : 'ההזמנה התקבלה'}</b><small>${say(x)}${x.to ? ` · <span class="ltr">${esc(x.to)}</span>` : ''}</small></span></div>`).join('') || '<p class="muted">עוד לא נשלח מייל.</p>') + '<button class="btn btn--ghost btn--sm" data-act="mail"><span>שליחה עכשיו</span></button>';
  }
  root.addEventListener('submit', async e => {
    if (!e.target.closest('[data-pw]')) return;
    e.preventDefault();
    const input = e.target.querySelector('input');
    if (input.value.replace(/\D/g, '').length < 9) { h.toast('מספר הטלפון לא מלא'); return; }
    try { await h.rpc('kobin_staff_phone', { p_phone: input.value, p_change: true }); h.toast('הטלפון נשמר. מעכשיו נכנסים איתו'); } catch { h.toast('השמירה נכשלה. נסה שוב'); }
  });
  root.addEventListener('submit', async e => {
    if (!e.target.closest('[data-team-add]')) return;
    e.preventDefault();
    const email = root.querySelector('#tm').value.trim().toLowerCase();
    const { error } = await h.sb.from('members').insert({ workspace_id: h.ws.id, email, role: e.submitter?.value === 'owner' ? 'owner' : 'member' });
    h.toast(error ? 'לא הצלחנו להוסיף. אולי הוא כבר בצוות?' : 'נוסף לצוות');
    if (!error) h.render();
  });

  root.addEventListener('change', async e => {
    const i = e.target.dataset.packLine;
    if (i === undefined) return;
    try { await packUpdate(e.target.dataset.id, '', +i, e.target.checked); } catch (err) { h.toast(err.message || 'העדכון נכשל'); }
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const d = b.dataset;
    try {
      if (d.act === 'print') window.print();
      if (d.act === 'mail') { b.disabled = true; await drawMail(true); h.toast('נכנס לשליחה'); setTimeout(() => { const x = root.querySelector('[data-mail]'); if (x) { x.innerHTML = ''; drawMail(); } }, 6000); }
      if (d.act === 'next') { b.disabled = true; await packUpdate(d.id, d.v); h.toast(`עודכן: ${d.v}`); }
      if (d.act === 'token') { await h.save('customers', { ...byId('customers', d.id), token: newToken() }); h.render(); }
      if (d.act === 'copy') { await navigator.clipboard.writeText(d.v); h.toast('הקישור הועתק'); }
      if (d.act === 'packer') { sessionStorage.setItem('kobin-role', 'packer'); location.hash = ''; location.reload(); }
      if (d.act === 'leave') { if (h.live) await h.sb.auth.signOut({ scope: 'local' }); sessionStorage.removeItem('kobin-role'); location.reload(); }
      if (d.act === 'unteam') { const { error } = await h.sb.from('members').delete().eq('workspace_id', h.ws.id).eq('email', d.v); if (error) throw error; h.render(); }
    } catch (err) { h.toast(err.message || 'הפעולה נכשלה'); }
  });
})();
