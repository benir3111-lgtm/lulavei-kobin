// דברים שנמחקו: כל מחיקה שומרת עותק עם תאריך ושעה, ומכאן משחזרים או מוחקים לתמיד. השמירה עצמה: api.remove ב-app.js
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, root = document.getElementById('app');
  const rows = t => h.rows[t] || [], ONE = { orders: 'הזמנה', loads: 'משאית', pallets: 'משטח', customers: 'לקוח', suppliers: 'ספק', payments: 'תשלום', grades: 'רמה', intake: 'תיקון מלאי', returns: 'חזרה', harvest: 'שנת קטיף', notes: 'הערה' };
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  // שם של רשומה קשורה, גם אם גם היא נמחקה
  const linked = (t, id) => { const T = h.table(t), r = rows(t).find(x => x.id === id) || rows('trash').find(x => x.t === t && x.row?.id === id)?.row; return r ? String(r[T.title] || '') : ''; };
  const name = x => { const T = h.table(x.t), f = T && h.field(T, T.title), v = x.row[T?.title]; return (f?.type === 'relation' ? linked(f.table, v) : String(v || '')) || ONE[x.t] || 'רשומה'; };
  const info = ({ t, row: r }) => [
    t === 'orders' && [linked('customers', r.customer), r.status, App.linesText?.(r.lines)], t === 'loads' && [linked('suppliers', r.supplier), r.net && `${fmt(r.net)} לולבים`],
    t === 'pallets' && [r.summary], t === 'payments' && [r.amount && h.money(r.amount, r.currency), r.method], t === 'customers' && [r.city, r.phone], t === 'suppliers' && [r.phone], t === 'intake' && [r.kind, r.qty && `${fmt(r.qty)} לולבים`],
    t === 'returns' && [r.qty && `${fmt(r.qty)} לולבים`, r.prod, linked('customers', r.customer) || linked('loads', r.load)], t === 'harvest' && [r.year], t === 'notes' && [r.name]].flat().filter(Boolean).join(' · ');
  let sure = '';
  App.view('trash', () => {
    const list = rows('trash').filter(x => x.row && h.table(x.t) && !rows(x.t).some(r => r.id === x.row.id)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return `${h.top('דברים שנמחקו', '', '#/more')}<p class="muted">כל מה שנמחק נשמר כאן, עד שמשחזרים או מוחקים לתמיד.</p>
      ${list.map(x => `<article class="card set gone"><span class="ret__k">${esc(ONE[x.t] || '')}</span><h3>${esc(name(x))}</h3>${info(x) ? `<p>${esc(info(x))}</p>` : ''}<p class="muted">${x.row.created_at ? `נרשם: ${esc(App.full(x.row.created_at))}<br>` : ''}נמחק: ${esc(App.full(x.at))}</p>
        ${sure === x.id ? '<p class="alert">זה יימחק לגמרי, ואי אפשר יהיה לשחזר. למחוק?</p>' : ''}<div class="btn-row">${sure === x.id ? `<button type="button" class="btn btn--ghost btn--sm" data-gone="keep"><span>להשאיר</span></button><button type="button" class="btn btn--danger btn--sm" data-gone="kill" data-id="${esc(x.id)}"><span>כן, למחוק</span></button>` : `<button type="button" class="btn btn--primary btn--sm" data-gone="back" data-id="${esc(x.id)}"><span>שחזור</span></button><button type="button" class="btn btn--ghost btn--sm" data-gone="ask" data-id="${esc(x.id)}">${icon('trash')}<span>מחיקה לתמיד</span></button>`}</div></article>`).join('') || '<div class="empty"><b>אין דברים שנמחקו</b>כשמוחקים הזמנה, משאית, לקוח או כל דבר אחר, הוא מופיע כאן.</div>'}`;
  });
  // מה חייב לחזור קודם, ומה כבר תפוס
  function stop({ t, row: r }) {
    for (const f of h.table(t).fields) if (f.type === 'relation' && r[f.id] && !rows(f.table).some(x => x.id === r[f.id]) && rows('trash').some(x => x.t === f.table && x.row?.id === r[f.id])) return `קודם משחזרים את ה${ONE[f.table]}: ${linked(f.table, r[f.id])}`;
    if (['orders', 'pallets'].includes(t)) { const g = (r.lines || []).map(l => l.g).find(id => id && !rows('grades').some(x => x.id === id) && rows('trash').some(x => x.t === 'grades' && x.row?.id === id)); if (g) return `קודם משחזרים את הרמה: ${linked('grades', g)}`; }
    if (t === 'pallets' && rows('pallets').some(x => x.code === r.code)) return `כבר יש משטח אחר עם הקוד ${r.code}`;
    return t === 'customers' || t === 'harvest' ? App.check?.(t, r) || '' : '';
  }
  let busy = false;
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-gone]'); if (!b || busy) return;
    const k = b.dataset.gone, x = rows('trash').find(r => r.id === b.dataset.id), draw = () => { const y = scrollY; h.render(); scrollTo(0, y); };
    if (k === 'ask' || k === 'keep') { sure = k === 'ask' ? b.dataset.id : ''; draw(); return; }
    if (!x) return draw();
    busy = true;
    try {
      if (k === 'kill') { await h.remove('trash', x.id); sure = ''; draw(); h.toast('נמחק לתמיד'); return; }
      const r = JSON.parse(JSON.stringify(x.row)), why = stop({ t: x.t, row: r }); if (why) { h.toast(why); return; }
      // המספר ניתן בינתיים לאחרת: מסמנים, כדי שלא יהיו שתיים זהות
      if (r.number && rows(x.t).some(o => o.number === r.number)) r.number += ' (שוחזרה)';
      const n = name(x); await h.save(x.t, r); draw(); h.toast(`שוחזר: ${n}`);
    } catch { h.render(); h.toast('זה לא הצליח. בדוק שיש קליטה ונסה שוב'); } finally { busy = false; }
  });
})();
