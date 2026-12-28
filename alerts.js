// התראה על המסך כשמשהו משתנה במערכת (הזמנה חדשה, משלוח שאושר, עדכון של איש צוות). רק כשהמערכת פתוחה, ולא על מה שעשית בעצמך
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc } = h, BP = window.BLUEPRINT;
  const mine = new Map(), SCREEN = { returns: '#/x/returns', harvest: '#/x/plots', notes: '#/x/notes' };
  let seen = null, lack = null, box;
  App.mine = id => { if (id) mine.set(id, Date.now()); };
  const own = id => Date.now() - (mine.get(id) || 0) < 60000;
  const she = (t, m, f) => t.gender === 'f' ? f : m;
  const name = (t, r) => { const c = r.customer && t.id !== 'customers' && t.title !== 'customer' ? (h.rows.customers || []).find(x => x.id === r.customer)?.name : ''; return [h.titleOf(t, r), c].filter(Boolean).join(' · '); };
  function show(list) {
    if (!box) { box = document.createElement('div'); box.className = 'alerts'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'התראות'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
    const top = list.slice(0, 3), card = (href, a, b) => { const d = document.createElement('div'); d.className = 'alert'; d.innerHTML = `<a href="${href}"><b>${esc(a)}</b><span>${esc(b)}</span></a><button type="button" aria-label="סגירת ההתראה">×</button>`; box.append(d); setTimeout(() => d.remove(), 20000); };
    top.forEach(x => card(x.href, x.what, x.name));
    if (list.length > 3) card('#/x/summary', `ועוד ${list.length - 3} שינויים`, 'לכל מה שקרה היום');
    while (box.children.length > 4) box.firstChild.remove();
  }
  // נקרא אחרי כל טעינה מהענן, ומשווה למה שהיה בטעינה הקודמת
  App.changed = () => {
    const now = new Map(), out = [];
    for (const t of BP.tables) for (const r of h.rows[t.id] || []) {
      const sf = h.statusField(t), st = sf ? r[sf.id] : '', was = seen?.get(r.id), href = SCREEN[t.id] || `#/t/${t.id}/${r.id}`;
      now.set(r.id, { t, at: r.updated_at, st, name: name(t, r) });
      if (!seen || own(r.id) || (t.id === 'notes' && location.hash.startsWith('#/x/notes'))) continue;
      if (!was) out.push({ k: t.id === 'orders' ? 0 : 2, href, what: `${t.item} ${she(t, 'חדש', 'חדשה')}`, name: name(t, r) });
      else if (was.st !== st) out.push({ k: 1, href, what: t.id === 'orders' && st === 'נמסרה' ? 'המשלוח התקבל אצל הלקוח' : `${t.item} ${she(t, 'עבר', 'עברה')} לשלב: ${st}`, name: name(t, r) });
      else if (was.at !== r.updated_at) out.push({ k: 3, href, what: `${t.item} ${she(t, 'עודכן', 'עודכנה')}`, name: name(t, r) });
    }
    // הזמנה שחיכתה לסחורה, ועכשיו כבר לא חסר לה כלום
    const orders = (h.rows.orders || []).filter(o => ['חדשה', 'אושרה', 'באריזה', 'מוכנה'].includes(o.status)), miss = new Set(orders.filter(o => App.kit.lackSum(o)).map(o => o.id));
    if (lack) for (const o of orders) if (lack.has(o.id) && !miss.has(o.id)) out.push({ k: 0, href: `#/t/orders/${o.id}`, what: 'הסחורה הגיעה, כבר לא חסר', name: name(h.table('orders'), o) });
    lack = miss;
    if (seen) for (const [id, w] of seen) if (!now.has(id) && !own(id)) out.push({ k: 4, href: '#/x/trash', what: `${w.t.item} ${she(w.t, 'נמחק', 'נמחקה')}`, name: w.name });
    seen = now;
    if (out.length) show(out.sort((a, b) => a.k - b.k));
  };
  document.addEventListener('click', e => { const a = e.target.closest('.alert'); if (a && e.target.closest('a, button')) setTimeout(() => a.remove(), 0); });
})();
