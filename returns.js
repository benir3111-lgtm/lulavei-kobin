// חזרות: מה חזר מהמיון ומה התייבש אצל לקוחות, מאיזה ספק זה הגיע, ומה עוד צריך להחזיר ולמי. לא משנה מלאי, חובות או תשלומים
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, kit = App.kit, F = App.flow, { esc, icon, money } = h, root = document.getElementById('app');
  const SORT = 'חזרה ממיון', DRY = 'התייבשות מלקוח', VAT = 1.18;
  const rows = t => h.rows[t] || [], byId = (t, id) => rows(t).find(r => r.id === id);
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; }, int = v => Math.min(99999, Math.round(num(v)));
  const fmt = n => Number(n).toLocaleString('en-US'), key = s => String(s || '').trim().toLowerCase(), today = () => new Date().toLocaleDateString('sv-SE');
  const day = d => d ? new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '';
  const sum = l => l.reduce((a, r) => a + int(r.qty), 0);

  // הספק נלקח תמיד מהמשאית, כך שתיקון במשאית מתקן גם את החזרה
  const loadOf = r => r.load ? byId('loads', r.load) : null, supId = r => loadOf(r)?.supplier || r.supplier || '', supName = id => byId('suppliers', id)?.name || 'ספק שנמחק';
  const itemOf = r => (loadOf(r)?.items || []).find(i => i.id === r.item);
  const worth = r => { const p = num(loadOf(r)?.prices?.[r.item]); return p ? Math.round(int(r.qty) * p * VAT * 100) / 100 : 0; };
  const custName = r => byId('customers', r.customer)?.name || '';
  const toSup = r => r.back !== 'לא' && !r.supAt, toCust = r => r.kind === DRY && r.give !== 'כלום' && !r.custAt;
  const derive = App.derive;
  App.derive = db => { derive(db); for (const l of db.loads || []) l.back = (db.returns || []).filter(r => r.kind === SORT && r.load === l.id).reduce((a, r) => a + int(r.qty), 0); };

  // ---------- המסך ----------
  const what = r => [r.prod, r.reason].filter(Boolean).join(' · ');
  const line = (r, btn) => `<div class="ret"><a href="#/t/returns/${esc(r.id)}/edit"><b>${fmt(int(r.qty))} לולבים</b><span class="ret__k ${r.kind === DRY ? 'dry' : ''}">${esc(r.kind)}</span><small>${esc([what(r), custName(r) && `לקוח: ${custName(r)}`, byId('orders', r.order)?.number].filter(Boolean).join(' · '))}</small><small>${esc([loadOf(r)?.number, itemOf(r)?.plot].filter(Boolean).join(' · '))}</small><small>${esc(App.moment(r))}</small></a>${btn}</div>`;
  const act = (r, k, label, ic = 'check') => `<button type="button" class="btn btn--ghost btn--sm" data-ret="${k}" data-id="${esc(r.id)}">${icon(ic)}<span>${label}</span></button>`;
  const letter = (s, list) => encodeURIComponent([`שלום ${s.name},`, 'אלה הלולבים להחזרה:', ...list.map(r => `- ${fmt(int(r.qty))} לולבים: ${[r.prod, r.kind === DRY ? 'התייבשו אצל לקוח' : 'נפסלו במיון', r.reason, itemOf(r)?.plot, loadOf(r) && `הגיעו ב־${day(loadOf(r).date)}`].filter(Boolean).join(', ')}`), `סה״כ: ${fmt(sum(list))} לולבים`, 'לולבי קובין'].join('\n'));
  App.view('returns', () => {
    const all = [...rows('returns')].sort((a, b) => String(b.date).localeCompare(String(a.date))), wait = all.filter(toSup), lost = wait.filter(r => !supId(r)), cust = all.filter(toCust), done = all.filter(r => !toSup(r) && !toCust(r));
    const ids = [...new Set(wait.map(supId).filter(Boolean))];
    const supCard = id => {
      const s = byId('suppliers', id) || { name: supName(id) }, list = wait.filter(r => supId(r) === id), w = list.reduce((a, r) => a + worth(r), 0), miss = list.filter(r => !worth(r)).length;
      const came = rows('loads').filter(l => l.supplier === id).reduce((a, l) => a + int(l.net), 0), back = sum(all.filter(r => supId(r) === id));
      return `<section class="card set retc"><h3>${esc(s.name)}</h3><div class="due plot__sum"><span>להחזיר לספק</span><b>${fmt(sum(list))}</b></div>${w ? `<p class="muted">שווי לפי המחיר במשאית, כולל מע״מ: <b class="ltr">${esc(money(w))}</b>${miss ? `. ב־${miss} מהשורות אין מחיר` : ''}</p>` : ''}${came ? `<p class="muted">סך החזרות מהספק: ${fmt(back)} מתוך ${fmt(came)} שהגיעו (${Math.round(back / came * 1000) / 10}%)</p>` : ''}
        ${list.map(r => line(r, act(r, 'sup', 'הוחזר'))).join('')}
        <div class="btn-row">${s.phone ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/${h.intl(s.phone)}?text=${letter(s, list)}">${icon('chat')}<span>הודעה לספק</span></a>` : ''}${list.length > 1 ? `<button type="button" class="btn btn--primary btn--sm" data-ret="all" data-id="${esc(id)}">${icon('check')}<span>הכל הוחזר</span></button>` : ''}</div></section>`;
    };
    return `${h.top('חזרות והתייבשות', '', '#/more')}
      <div class="btn-row retadd"><a class="btn btn--primary" href="#/t/returns/new?kind=sort">${icon('plus')}<span>${SORT}</span></a><a class="btn btn--primary" href="#/t/returns/new?kind=dry">${icon('plus')}<span>${DRY}</span></a></div>
      ${lost.length ? `<section class="card set retc"><h3>צריך לבחור ספק</h3><p class="alert">עוד לא נרשם מאיפה זה הגיע. לוחצים על השורה ובוחרים משאית או ספק.</p>${lost.map(r => line(r, '')).join('')}</section>` : ''}
      ${ids.sort((a, b) => supName(a).localeCompare(supName(b), 'he')).map(supCard).join('')}
      ${cust.length ? `<section class="card set retc"><h3>לסגור מול הלקוח</h3>${cust.map(r => line({ ...r, reason: `מגיע לו: ${r.give || 'זיכוי'}` }, act(r, 'cust', 'נסגר'))).join('')}</section>` : ''}
      ${all.length ? (wait.length || cust.length ? '' : '<div class="empty"><b>הכל טופל</b>אין כרגע מה להחזיר.</div>') : '<div class="empty"><b>עוד לא נרשמו חזרות</b>רושמים כמה חזר ומאיזו משאית, והמערכת מראה כמה להחזיר לכל ספק.</div>'}
      ${done.length ? `<details class="sumd card set retc"><summary>טופל (${done.length})</summary>${done.map(r => line({ ...r, reason: [r.reason, supId(r) && supName(supId(r)), r.supAt ? `הוחזר לספק ${App.full(r.supAt)}` : 'לא מוחזר לספק', r.custAt && `נסגר מול הלקוח ${App.full(r.custAt)}`].filter(Boolean).join(' · ') }, r.supAt || r.custAt ? act(r, 'undo', 'ביטול', 'edit') : '')).join('')}</details>` : ''}`;
  });
  App.retLink = q => h.role === 'packer' ? '' : `<a class="btn btn--ghost" href="#/t/returns/new?${q}">${icon('plus')}<span>${q.startsWith('order') ? DRY : SORT}</span></a>`;

  // ---------- טופס ----------
  const pills = (name, opts, v) => `<div class="pills">${opts.map(o => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === v ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
  const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
  const loadName = l => [l.number, supName(l.supplier), day(l.date)].filter(Boolean).join(' · ');
  const itemsHtml = (load, cur) => { const its = byId('loads', load)?.items || []; return its.length ? `<label for="ritem">איזו חלקה</label><select id="ritem" name="item">${its.length > 1 ? opt('', 'לא ידוע', cur) : ''}${its.map(i => opt(i.id, [i.plot || 'בלי שם חלקה', i.prod || (i.g && kit.gradeName(i.g))].filter(Boolean).join(' · '), cur)).join('')}</select>` : ''; };
  App.over['returns/form'] = (r, params) => {
    const o = !r && byId('orders', params.get('order')), v = r || { kind: o || params.get('kind') === 'dry' ? DRY : SORT, load: params.get('load') || '', order: o?.id, customer: o?.customer, back: 'כן', give: 'זיכוי', date: today() };
    const from = v.load ? 'l:' + v.load : v.supplier ? 's:' + v.supplier : '', who = v.order ? 'o:' + v.order : v.customer ? 'c:' + v.customer : '';
    const sent = rows('orders').filter(x => ['נשלחה', 'נמסרה'].includes(x.status) || x.id === v.order), names = [...new Set([...rows('grades').map(g => g.name), ...rows('loads').flatMap(l => (l.items || []).map(i => i.prod))].filter(Boolean))];
    return `${h.top(r ? 'עריכת חזרה' : 'רישום חזרה', '', '#/x/returns')}<form class="form" data-return="${esc(r?.id || '')}" novalidate>
      <div class="f"><span>מאיפה זה חזר</span>${pills('kind', [SORT, DRY], v.kind)}</div>
      <div class="f" data-dry ${v.kind === DRY ? '' : 'hidden'}><label for="rwho">איזה לקוח <i>*</i></label><select id="rwho" name="who">${opt('', 'בחירה', who)}${sent.length ? `<optgroup label="הזמנות שיצאו">${sent.map(x => opt('o:' + x.id, `${x.number} · ${kit.customerName(x)}`, who)).join('')}</optgroup>` : ''}${App.groups.customers.names.map(n => [n, rows('customers').filter(c => App.groups.customers.of(c) === n).sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'))]).filter(([, a]) => a.length).map(([n, a]) => `<optgroup label="${n}">${a.map(c => opt('c:' + c.id, c.name, who)).join('')}</optgroup>`).join('')}</select></div>
      <div class="f"><label for="rqty">כמה לולבים <i>*</i></label><input id="rqty" name="qty" inputmode="numeric" dir="ltr" maxlength="7" value="${esc(v.qty || '')}"></div>
      <div class="f"><label for="rprod">איזה סוג</label><input id="rprod" name="prod" maxlength="100" autocomplete="off" list="rprods" value="${esc(v.prod || '')}"><datalist id="rprods">${names.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
      <div class="f"><label for="rfrom">מאיזו משאית או ספק זה הגיע</label><select id="rfrom" name="from">${opt('', 'עוד לא ידוע', from)}${rows('loads').length ? `<optgroup label="משאיות">${rows('loads').map(l => opt('l:' + l.id, loadName(l), from)).join('')}</optgroup>` : ''}<optgroup label="ספק, בלי משאית">${rows('suppliers').map(s => opt('s:' + s.id, s.name, from)).join('')}</optgroup></select><div data-hint></div></div>
      <div class="f" data-item-box>${itemsHtml(v.load, v.item)}</div>
      <div class="f"><label for="rwhy">מה הבעיה</label><input id="rwhy" name="reason" maxlength="150" autocomplete="off" placeholder="לדוגמה: יבש, שבור" value="${esc(v.reason || '')}"></div>
      <div class="f"><span>צילום</span>${F.photos('photos', v.photos)}</div>
      <div class="f"><span>להחזיר לספק?</span>${pills('back', ['כן', 'לא'], v.back || 'כן')}</div>
      <div class="f" data-dry ${v.kind === DRY ? '' : 'hidden'}><span>מה מגיע ללקוח</span>${pills('give', ['זיכוי', 'סחורה אחרת', 'כלום'], v.give || 'זיכוי')}</div>
      <div class="f"><label for="rdate">תאריך</label><input id="rdate" name="date" type="date" value="${esc(v.date || today())}"></div>
      ${r?.supAt || r?.custAt ? `<div class="f"><p class="muted">${[r.supAt && `הוחזר לספק ${App.full(r.supAt)}`, r.custAt && `נסגר מול הלקוח ${App.full(r.custAt)}`].filter(Boolean).join(' · ')}</p><button type="button" class="btn btn--ghost" data-ret="undo" data-id="${esc(r.id)}"><span>ביטול הסימון</span></button></div>` : ''}
      ${r ? `<button type="button" class="btn btn--danger" data-delete="returns" data-id="${esc(r.id)}">${icon('trash')}<span>מחיקה</span></button>` : ''}
      <div style="height:70px"></div><div class="savebar"><a class="btn btn--ghost" href="#/x/returns"><span>ביטול</span></a><button class="btn btn--primary" type="submit">${icon('check')}<span>שמירה</span></button></div></form>`;
  };
  // רמז בלבד: משטחים שנרשמו עבור הלקוח הזה, ואם אין, משטחים עם אותו סוג. בעל העסק הוא שבוחר
  function hint(f) {
    const box = f.querySelector('[data-hint]'); box.innerHTML = '';
    if (f.kind.value !== DRY || f.from.value) return;
    const [t, id] = f.who.value.split(':'), c = key(byId('customers', t === 'o' ? byId('orders', id)?.customer : id)?.name), p = key(f.prod.value);
    const find = ok => [...new Set(rows('pallets').filter(x => x.load && (x.lines || []).some(ok)).map(x => x.load))].map(x => byId('loads', x)).filter(Boolean).slice(0, 4);
    const isP = l => key(kit.gradeName(l.g)) === p, mine = c ? find(l => key(l.who) === c && (!p || isP(l))) : [], same = !mine.length && p ? find(isP) : [], list = mine.length ? mine : same;
    if (list.length) box.innerHTML = `<p class="muted">${mine.length ? 'משטחים שנרשמו עבור הלקוח הזה הגיעו מ:' : 'משטחים עם הסוג הזה הגיעו מ:'}</p>${list.map(l => `<button type="button" class="chip-btn" data-from="l:${esc(l.id)}">${esc(loadName(l))}</button>`).join('')}`;
  }
  const items = f => { const [t, id] = f.from.value.split(':'); f.querySelector('[data-item-box]').innerHTML = t === 'l' ? itemsHtml(id, '') : ''; };
  root.addEventListener('change', e => {
    const f = e.target.closest('[data-return]'); if (!f) return;
    if (e.target.name === 'kind') f.querySelectorAll('[data-dry]').forEach(x => { x.hidden = f.kind.value !== DRY; });
    if (e.target.name === 'from') items(f);
    if (['kind', 'from', 'who', 'prod'].includes(e.target.name)) hint(f);
  });
  const after = App.after;
  App.after = el => { const f = el.querySelector('[data-return]'); if (f) hint(f); after(el); };
  let saving = false;
  root.addEventListener('submit', async e => {
    const f = e.target.closest('[data-return]'); if (!f) return;
    e.preventDefault(); if (saving) return;
    const old = byId('returns', f.dataset.return), kind = f.kind.value, dry = kind === DRY, qty = int(f.qty.value), [wt, wid] = dry ? f.who.value.split(':') : [], [ft, fid] = f.from.value.split(':');
    if (dry && !wid) return h.toast('צריך לבחור לקוח');
    if (!qty) return h.toast('צריך לכתוב כמה לולבים');
    if (!F.ready(f)) return;
    const o = wt === 'o' ? byId('orders', wid) : null, l = ft === 'l' ? byId('loads', fid) : null, item = f.item?.value || '', i = (l?.items || []).find(x => x.id === item);
    const others = rows('returns').filter(r => r.id !== old?.id);
    const sent = o ? (o.lines || []).reduce((a, x) => a + kit.unitsOf(x), 0) : 0, max = o ? sent - sum(others.filter(r => r.order === o.id)) : Infinity;
    if (o && sent && qty > max) return h.toast(`ב${o.number} היו ${fmt(sent)} לולבים. אפשר לרשום עוד ${fmt(Math.max(0, max))}`);
    const got = i ? int(i.qty) : int(l?.net), left = got - sum(others.filter(r => r.load === l?.id && (!i || r.item === item)));
    if (l && got && qty > left) return h.toast(`${i ? 'מהחלקה הזו' : 'במשאית הזו'} הגיעו ${fmt(got)} לולבים. אפשר לרשום עוד ${fmt(Math.max(0, left))}`);
    const row = { ...(old || {}), kind, qty, order: o?.id || '', customer: dry ? o?.customer || wid : '', load: l?.id || '', item, supplier: ft === 's' ? fid : '', prod: f.prod.value.trim(), reason: f.reason.value.trim(), photos: F.paths(f, 'photos'), back: f.back.value, give: dry ? f.give.value : '', date: f.date.value || today() };
    if (row.back === 'לא') row.supAt = ''; if (!dry || row.give === 'כלום') row.custAt = '';
    delete row._sample; saving = true;
    try { await h.save('returns', row); location.hash = '#/x/returns'; setTimeout(() => h.toast(supId(row) ? `נרשם אצל ${supName(supId(row))}` : 'נרשם. עוד צריך לבחור ספק'), 30); }
    catch { h.toast('השמירה נכשלה. מה שמילאת נשאר כאן, נסה שוב'); }
    finally { saving = false; }
  });
  let busy = false;
  root.addEventListener('click', async e => {
    const chip = e.target.closest('[data-from]');
    if (chip) { const f = chip.closest('[data-return]'); f.from.value = chip.dataset.from; items(f); hint(f); return; }
    const b = e.target.closest('[data-ret]'); if (!b || busy) return;
    const k = b.dataset.ret, r = byId('returns', b.dataset.id), list = k === 'all' ? rows('returns').filter(x => toSup(x) && supId(x) === b.dataset.id) : [r], was = list.map(x => ({ ...x, supAt: x.supAt || '', custAt: x.custAt || '' }));
    busy = true;
    try {
      for (const x of list) await h.save('returns', { ...x, ...(k === 'cust' ? { custAt: new Date().toISOString() } : k === 'undo' ? { supAt: '', custAt: '' } : { supAt: new Date().toISOString() }) });
      const y = scrollY; if (b.closest('[data-return]')) { location.hash = '#/x/returns'; await new Promise(ok => setTimeout(ok, 30)); } else { h.render(); scrollTo(0, y); }
      h.toast(k === 'undo' ? 'חזר לרשימה' : k === 'cust' ? 'נסגר מול הלקוח' : 'סומן שהוחזר לספק', k === 'undo' ? undefined : async () => { for (const x of was) await h.save('returns', x); h.render(); });
    } catch { h.render(); h.toast('השמירה נכשלה. נסה שוב'); } finally { busy = false; }
  });
  App.returnsSheet = () => ['חזרות', { head: ['תאריך', 'מאיפה חזר', 'ספק', 'משאית', 'חלקה', 'לקוח', 'הזמנה', 'סוג', 'מה הבעיה', 'לולבים', 'שווי כולל מע״מ', 'הוחזר לספק', 'מגיע ללקוח', 'נסגר מול הלקוח'], data: rows('returns').map(r => [App.moment(r), r.kind, supId(r) ? supName(supId(r)) : 'לא ידוע', loadOf(r)?.number || '', itemOf(r)?.plot || '', custName(r), byId('orders', r.order)?.number || '', r.prod || '', r.reason || '', int(r.qty), worth(r) || '', r.back === 'לא' ? 'לא מחזירים' : App.full(r.supAt) || 'עוד לא', r.give || '', r.kind === DRY && r.give !== 'כלום' ? App.full(r.custAt) || 'עוד לא' : '']) }];
  const home = () => { if (/^#\/t\/returns(\/(?!new)[^/?]+)?$/.test(location.hash)) location.replace('#/x/returns'); };
  addEventListener('hashchange', home); home();
})();
