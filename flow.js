// לולבי קובין: מהמשאית ועד הלקוח. קבלת סחורה, מיון, משטחים, משלוח ותיעוד. החלק של הענן: supabase/kobin-flow.sql
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon, money } = h, kit = App.kit;
  const root = document.getElementById('app');
  const rows = t => h.rows[t] || (h.rows[t] = []);
  const byId = (t, id) => rows(t).find(r => r.id === id);
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
  const int = v => Math.min(99999, Math.round(num(v)));
  const fmt = n => Number(n).toLocaleString('en-US');
  const uuid = () => crypto.randomUUID();
  const owner = () => h.role !== 'packer';
  const VAT = 1.18;
  const today = () => new Date().toLocaleDateString('sv-SE');
  const when = iso => App.full(iso);
  const supplier = l => byId('suppliers', l.supplier)?.name || '';
  const qtyOf = ls => (ls || []).reduce((a, l) => a + int(l.n) * int(l.k), 0);
  const typeName = l => `${kit.gradeName(l.g)}${l.len === 'ארוך' ? ' ארוך' : ''}`;
  const boxText = (n, t) => t === 'בודדים' ? (n === 1 ? 'לולב אחד' : `${fmt(n)} בודדים`) : t === 'חבילה' ? (n === 1 ? 'חבילה אחת' : `${fmt(n)} חבילות`) : (n === 1 ? 'קרטון אחד' : `${fmt(n)} קרטונים`);

  // ---------- חישובים ----------
  const derive = App.derive;
  App.derive = db => {
    derive(db);
    for (const p of db.pallets || []) {
      p.qty = qtyOf(p.lines);
      const by = {};
      (p.lines || []).forEach(l => { const k = typeName(l); by[k] = (by[k] || 0) + int(l.n) * int(l.k); });
      p.summary = Object.entries(by).map(([k, v]) => `${k} ${fmt(v)}`).join(' · ');
    }
    for (const l of db.loads || []) {
      l.net = (l.items || []).reduce((a, i) => a + int(i.qty) - int(i.ret), 0);
      l.out = (db.pallets || []).filter(p => p.load === l.id).reduce((a, p) => a + p.qty, 0);
    }
  };
  // תיעוד מקומי. בענן השרת כותב את התיעוד בעצמו, וזה רק מה שמוצג עד הרענון הבא
  App.stamp = (t, r, old) => {
    if (!['orders', 'loads', 'pallets'].includes(t)) return;
    const log = old?.log || r.log || [];
    if (!old || old.status !== r.status) r.log = [...log, { at: new Date().toISOString(), by: '', v: r.status || '' }];
  };

  // ---------- שמירה ----------
  const ERR = { 'code taken': 'כבר יש משטח עם הקוד הזה', 'missing photo': 'צריך לצלם את המשטח', 'missing code': 'צריך לכתוב את קוד המשטח', 'bad lines': 'חסר סוג או כמות באחת השורות', 'missing supplier': 'צריך לכתוב מי הספק', 'order is not ready': 'ההזמנה עוד לא מוכנה למשלוח', 'no access': 'אין לך הרשאה לזה' };
  const say = e => ERR[e?.message] || (navigator.onLine === false || /fetch|network/i.test(e?.message || '') ? 'אין קליטה. מה שמילאת נשאר כאן, נסה שוב' : 'השמירה נכשלה. נסה שוב');
  const put = (t, row) => { const was = byId(t, row.id); if (was) Object.assign(was, row); else rows(t).unshift(row); return row; };
  async function saveLoad(id, patch) {
    if (h.live) { const r = put('loads', await h.rpc('kobin_load_save', { p_ws: h.ws.id, p_id: id, p_patch: patch })); if (patch.supplierName && !byId('suppliers', r.supplier)) put('suppliers', { id: r.supplier, name: patch.supplierName, created_at: new Date().toISOString() }); return r; }
    const old = byId('loads', id), { supplierName, ...rest } = patch;
    const row = { ...(old || { id, number: 'משאית ' + (Math.max(0, ...rows('loads').map(l => +h.digits(l.number) || 0)) + 1), status: 'הגיעה', date: today() }), ...rest };
    for (const k of ['doc', 'before', 'taken']) if (patch[k]) row[k] = [...(old?.[k] || []), ...patch[k]];
    if (supplierName) row.supplier = (rows('suppliers').find(s => s.name.trim().toLowerCase() === supplierName.toLowerCase()) || await h.save('suppliers', { name: supplierName })).id;
    delete row._sample;
    return h.save('loads', row);
  }
  async function addPallet(id, p) {
    if (h.live) { const r = put('pallets', await h.rpc('kobin_pallet_add', { p_ws: h.ws.id, p_id: id, p })); const l = byId('loads', r.load); if (l?.status === 'הגיעה') l.status = 'במיון'; return r; }
    if (rows('pallets').some(x => x.code === p.code)) throw new Error('code taken');
    const r = await h.save('pallets', { ...p, id, date: today() });
    const l = byId('loads', p.load);
    if (l?.status === 'הגיעה') await h.save('loads', { ...l, status: 'במיון' });
    return r;
  }

  // ---------- תמונות ----------
  const urls = new Map(), waiting = new Map();
  function shrink(file, max, q) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c); };
      img.onerror = () => no(new Error('photo')); img.src = URL.createObjectURL(file);
    });
  }
  async function upload(file) {
    if (!h.live) return (await shrink(file, 700)).toDataURL('image/jpeg', 0.7);
    const c = await shrink(file, 1800), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72)), path = `${h.ws.id}/${uuid()}.jpg`;
    const { error } = await h.sb.storage.from('kobin-flow').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    urls.set(path, { u: URL.createObjectURL(blob), till: Infinity });
    return path;
  }
  const tile = p => `<button type="button" class="tile" data-photo-path="${esc(p)}" aria-label="הגדלת התמונה"><img data-src="${esc(p)}" alt=""></button>`;
  const photos = (kind, list, add = true) => `<div class="ph" data-ph="${kind}">${(list || []).map(tile).join('')}${add ? `<label class="tile tile--add">${icon('camera')}<span>מצלמה</span><input type="file" accept="image/*" capture="environment" hidden></label><label class="tile tile--add">${icon('image')}<span>גלריה</span><input type="file" accept="image/*" multiple hidden></label>` : ''}</div>`;
  const paths = (el, kind) => [...el.querySelectorAll(`[data-ph="${kind}"] [data-photo-path]`)].map(x => x.dataset.photoPath);
  async function hydrate() {
    const imgs = [...root.querySelectorAll('img[data-src]:not([src])')], need = [];
    for (const i of imgs) { const p = i.dataset.src, u = urls.get(p); if (p.startsWith('data:image/')) i.src = p; else if (u && u.till > Date.now()) i.src = u.u; else need.push(p); }
    if (!need.length || !h.live || !h.sb) return;
    const { data } = await h.sb.storage.from('kobin-flow').createSignedUrls([...new Set(need)], 3600);
    (data || []).forEach(d => { if (d.signedUrl) urls.set(d.path, { u: d.signedUrl, till: Date.now() + 33e5 }); });
    imgs.forEach(i => { const u = urls.get(i.dataset.src); if (!i.src && u) i.src = u.u; });
  }
  const after = App.after;
  App.after = el => { after(el); hydrate().catch(() => {}); };
  function zoom(src) {
    const d = document.createElement('dialog');
    d.className = 'zoom'; d.innerHTML = `<button type="button" class="btn btn--primary">סגירה</button><img alt="התמונה בגדול">`;
    d.querySelector('img').src = src; d.onclick = e => { if (e.target.tagName !== 'IMG') d.close(); }; d.onclose = () => d.remove();
    document.body.append(d); d.showModal();
  }
  async function send(el, file) { // el: ריבוע ההמתנה. אם אין קליטה התמונה לא הולכת לאיבוד, ולוחצים עליה כדי לנסות שוב
    el.className = 'tile wait'; el.innerHTML = '<span>עולה...</span>';
    try {
      const p = await upload(file), box = el.closest('.ph'), on = box?.closest('[data-load-photos]');
      if (on) await saveLoad(on.dataset.loadPhotos, { [box.dataset.ph]: [p] });
      el.outerHTML = tile(p); waiting.delete(el); hydrate();
    } catch (e) { waiting.set(el, file); el.className = 'tile fail'; el.innerHTML = '<span>לא עלתה. לחץ לניסיון נוסף</span>'; }
  }
  root.addEventListener('change', e => {
    const box = e.target.closest('.ph'); if (!box || e.target.type !== 'file') return;
    for (const f of e.target.files) { const b = document.createElement('button'); b.type = 'button'; box.querySelector('.tile--add').before(b); send(b, f); }
    e.target.value = '';
  });
  const ready = form => { if (form.querySelector('.ph .wait')) { h.toast('תמונה עוד עולה. רגע...'); return false; } if (form.querySelector('.ph .fail')) { h.toast('יש תמונה שלא עלתה. לחץ עליה לניסיון נוסף'); return false; } return true; };

  // ---------- רכיבים ----------
  const pills = (name, opts, v) => `<div class="pills">${opts.map(o => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === v ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
  const inp = (k, label, v, extra = 'inputmode="numeric" dir="ltr"') => `<label class="mini"><span>${label}</span><input data-k="${k}" ${extra} value="${esc(v || '')}"></label>`;
  const sel = (k, label, opts, v) => `<label class="mini"><span>${label}</span><select data-k="${k}">${opts.map(([id, n]) => `<option value="${esc(id)}" ${id === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const bar = back => `<div style="height:70px"></div><div class="savebar"><a class="btn btn--ghost" href="${back}"><span>ביטול</span></a><button class="btn btn--primary" type="submit">${icon('check')}<span>שמירה</span></button></div>`;
  const logHtml = r => (r.log || []).filter(x => x.v).length ? `<section class="card set"><h3>תיעוד</h3><ol class="log">${r.log.filter(x => x.v).map(x => `<li><b>${esc(x.v)}</b><span>${esc(when(x.at))}${x.by ? ` · <bdi>${esc(x.by)}</bdi>` : ''}</span></li>`).join('')}</ol></section>` : '';
  const read = row => Object.fromEntries([...row.querySelectorAll('[data-k]')].filter(i => i.type !== 'radio' || i.checked).map(i => [i.dataset.k, i.type === 'checkbox' ? (i.checked ? '1' : '') : i.value.trim()]));

  const HINT = '<p class="muted">הצילום ממלא את הטופס לבד. הקריאה נעשית במכשיר שלך.</p>';
  App.flow = { photos, paths, ready, HINT };

  // ---------- משאית: טופס ----------
  const PLACES = ['רחוב', 'טירת צבי', 'קרית ספר'];
  const LEN = [['רגיל', 'רגיל'], ['ארוך', 'ארוך']];
  // נשמר בענן כ"ישן", מוצג "מוקדם"
  const stateName = s => s === 'ישן' ? 'מוקדם' : s || '';
  const itemMarks = (i, id) => `<div class="pills">${['טרי', 'ישן'].map(s => `<label><input type="radio" name="st-${esc(id)}" data-k="state" value="${s}" ${i.state === s ? 'checked' : ''}><span>${stateName(s)}</span></label>`).join('')}${[['sorted', 'ממוין'], ['packed', 'ארוז']].map(([k, s]) => `<label><input type="checkbox" data-k="${k}" ${i[k] ? 'checked' : ''}><span>${s}</span></label>`).join('')}</div>`;
  // מוצרי לולב: כתיבה חופשית, עם הצעות מהסוגים ומכל מה שכבר נרשם במשאיות
  const prodOf = i => i.prod || (i.g && kit.gradeName(i.g)) || '';
  const prods = () => [...new Set(['אמבטיות', ...rows('grades').map(g => g.name), ...rows('loads').flatMap(l => (l.items || []).map(i => i.prod))].filter(Boolean))];
  // כל הספקים ככפתורים, מי שמביא הכי הרבה ראשון. לחיצה ממלאת את השדה, והקלדה מסמנת את הכפתור המתאים
  const supList = () => { const n = {}; rows('loads').forEach(x => { n[x.supplier] = (n[x.supplier] || 0) + 1; }); return [...rows('suppliers')].sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0) || a.name.localeCompare(b.name, 'he')).map(s => s.name); };
  document.addEventListener('change', e => { if (e.target.name === 'suppick') e.target.closest('form').querySelector('[name=sup]').value = e.target.value; });
  document.addEventListener('input', e => { if (e.target.name === 'sup') e.target.closest('form').querySelectorAll('[name=suppick]').forEach(r => { r.checked = r.value === e.target.value.trim(); }); });
  const itemRow = (i = {}, price = '', id = i.id || uuid().slice(0, 8)) => `<div class="card row" data-item="${esc(id)}">${inp('prod', 'מוצרי לולב', prodOf(i), `maxlength="100" autocomplete="off" placeholder="לדוגמה: אמבטיות" list="pr-${esc(id)}"`)}<div class="r2">${inp('plot', 'מגדל וחלקה', i.plot, 'maxlength="100"')}${sel('len', 'אורך', LEN, i.len || 'רגיל')}</div>${itemMarks(i, id)}
    <div class="r2">${inp('qty', 'כמות', i.qty)}${owner() ? inp('price', 'מחיר לפני מע״מ', price, 'inputmode="decimal" dir="ltr"') : ''}</div>
    <div class="r2">${inp('cut', 'תאריך קטיף', i.cut, 'type="date"')}<button type="button" class="btn btn--ghost btn--sm" data-row="del">${icon('trash')}<span>הסרה</span></button></div><datalist id="pr-${esc(id)}">${prods().map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>`;
  App.over['loads/form'] = l => {
    const v = l || {}, back = l ? `#/t/loads/${esc(l.id)}` : '#/t/loads', items = v.items?.length ? v.items : [{}];
    return `${h.top(l ? 'עריכת משאית' : 'משאית הגיעה', '', back)}<form class="form" data-load="${esc(v.id || uuid())}" data-old="${l ? 1 : ''}" novalidate>
      <div class="f"><label for="sup">ספק <i>*</i></label><div class="pills sups">${supList().map(n => `<label><input type="radio" name="suppick" value="${esc(n)}" ${l && supplier(l) === n ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div><input placeholder="ספק אחר? כותבים כאן" id="sup" name="sup" list="sups" maxlength="100" autocomplete="off" value="${esc(l ? supplier(l) : '')}"><datalist id="sups">${rows('suppliers').map(s => `<option value="${esc(s.name)}">`).join('')}</datalist></div>
      <div class="f"><label for="driver">מי הנהג</label><input id="driver" name="driver" list="drivers" maxlength="60" autocomplete="off" value="${esc(v.driver || '')}"><datalist id="drivers">${[...new Set(rows('loads').map(x => x.driver).filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      ${l ? '' : `<div class="f"><span>צילום תעודת משלוח או קבלה</span>${photos('doc', [])}${HINT}</div>`}
      <div class="f"><span>איפה ממיינים</span>${pills('place', v.place && !PLACES.includes(v.place) ? [...PLACES, v.place] : PLACES, v.place)}</div>
      <div class="f"><label for="docno">מספר תעודה</label><input id="docno" name="docno" dir="ltr" maxlength="50" value="${esc(v.docNo)}"></div>
      ${l ? `<div class="f"><label for="ldate">תאריך</label><input id="ldate" name="ldate" type="date" value="${esc(v.date)}"></div>` : ''}
      <div class="f"><span>מה הגיע</span><div class="rows">${items.map(i => itemRow(i, v.prices?.[i.id])).join('')}</div><button type="button" class="chip-btn" data-row="item">${icon('plus')}<span>עוד שורה</span></button><p class="muted" data-sum></p></div>
      <div class="f"><label for="lnote">הערות</label><textarea id="lnote" name="lnote" rows="2" maxlength="500">${esc(v.note)}</textarea></div>${bar(back)}</form>`;
  };

  // ---------- משאית: כרטיס ----------
  App.over['loads/detail'] = l => {
    const ps = rows('pallets').filter(p => p.load === l.id), done = l.status === 'המיון הסתיים', field = PLACES.includes(l.place) || l.place === 'בשטח' || l.before?.length || l.taken?.length;
    const cost = (l.items || []).reduce((a, i) => a + (int(i.qty) - int(i.ret)) * num(l.prices?.[i.id]), 0);
    const by = {}; ps.forEach(p => (p.lines || []).forEach(x => { const k = typeName(x); by[k] = (by[k] || 0) + int(x.n) * int(x.k); }));
    const pct = n => l.net ? ` (${Math.round(n / l.net * 1000) / 10}%)` : '';
    return `${h.top(l.number, '', '#/t/loads')}
      <section class="card detail-hero"><h2>${esc(supplier(l) || 'ספק')}</h2><p>${esc([`הגיעה ${App.moment(l)}`, l.driver && `נהג: ${l.driver}`, l.place && `מיון ${l.place}`, l.docNo && `תעודה ${l.docNo}`].filter(Boolean).join(' · '))}</p>
        <div class="statuses">${h.optList(h.statusField(h.table('loads'))).map(s => `<button style="--c:var(--c-${s.color})" class="${l.status === s.v ? 'on' : ''}" data-load-status="${esc(s.v)}" data-id="${esc(l.id)}">${esc(s.v)}</button>`).join('')}</div></section>
      ${l.doc?.length ? '' : '<p class="demo-note">עוד לא צולמה תעודת משלוח או קבלה.</p>'}
      <div data-load-photos="${esc(l.id)}"><section class="card set"><h3>צילום תעודת משלוח או קבלה</h3>${photos('doc', l.doc)}</section>
      ${field ? `<section class="card set"><h3>לפני המיון</h3>${photos('before', l.before)}</section><section class="card set"><h3>מה לוקחים</h3>${photos('taken', l.taken)}</section>` : ''}</div>
      <section class="card set"><h3>מה הגיע</h3><div class="lines">${(l.items || []).map(i => `<div class="ln"><span class="g"><b>${esc(i.plot || 'בלי שם חלקה')}</b><small>${esc([prodOf(i), i.len, stateName(i.state), i.sorted && 'ממוין', i.packed && 'ארוז', i.cut && `נקטף ${new Date(i.cut + 'T12:00').toLocaleDateString('he-IL')}`].filter(Boolean).join(' · '))}</small></span><span>${int(i.ret) ? `${fmt(int(i.qty))} פחות ${fmt(int(i.ret))} חזרות` : ''}</span><strong>${fmt(int(i.qty) - int(i.ret))}</strong></div>`).join('') || '<p class="muted">עוד לא נרשמה כמות.</p>'}</div>
        <div class="sum"><div class="due"><span>סה״כ</span><b>${fmt(l.net || 0)}</b></div>${owner() && cost ? `<div><span>עלות כולל מע״מ</span><b class="ltr">${esc(money(Math.round(cost * VAT * 100) / 100))}</b></div>` : ''}</div>
        <a class="btn btn--ghost" href="#/t/loads/${esc(l.id)}/edit">${icon('edit')}<span>עריכה</span></a></section>
      <section class="card set"><h3>מה יצא מהמיון</h3><div class="lines">${Object.entries(by).map(([k, n]) => `<div class="ln"><b>${esc(k)}</b><span>${pct(n)}</span><strong>${fmt(n)}</strong></div>`).join('') || '<p class="muted">מוסיפים משטח, והסיכום מתמלא לבד.</p>'}</div>
        ${ps.length ? `<div class="sum"><div class="due"><span>נכנס למלאי</span><b>${fmt(l.out)}${pct(l.out)}</b></div>${l.net - l.back > l.out ? `<div><span>${done ? 'לא נכנס למלאי' : 'עוד לא נרשם'}</span><b>${fmt(l.net - l.out - l.back)}</b></div>` : ''}</div>` : ''}
        ${l.back ? `<p><a href="#/x/returns">חזרות ממיון: <b>${fmt(l.back)}</b></a></p>` : ''}
        ${l.net && l.out > l.net ? '<p class="alert">נרשמו יותר לולבים ממה שהגיע. כדאי לבדוק את הכמויות.</p>' : ''}
        ${done ? '' : `<a class="btn btn--primary" href="#/t/pallets/new?load=${encodeURIComponent(l.id)}">${icon('plus')}<span>משטח חדש</span></a>${ps.length ? `<button class="btn btn--ghost" data-load-status="המיון הסתיים" data-id="${esc(l.id)}">${icon('check')}<span>סיום המיון</span></button>` : ''}`}${App.retLink ? App.retLink(`load=${encodeURIComponent(l.id)}`) : ''}</section>
      ${ps.length ? `<section class="section"><div class="section__head"><h2>משטחים</h2></div><div class="list">${ps.map(p => h.itemHtml(h.table('pallets'), p)).join('')}</div></section>` : ''}
      ${l.note ? `<dl class="card fields"><div><dt>הערות</dt><dd class="long">${esc(l.note)}</dd></div></dl>` : ''}${logHtml(l)}
      ${owner() ? `<div class="btn-row"><button class="btn btn--danger" data-delete="loads" data-id="${esc(l.id)}">${icon('trash')}<span>מחיקה</span></button></div>` : ''}`;
  };

  // ---------- משטח ----------
  const lastK = (g, t) => { if (t === 'בודדים') return 1; for (const p of rows('pallets')) for (const l of p.lines || []) if (l.g === g && l.t === t) return l.k; return byId('grades', g)?.[t === 'חבילה' ? 'bundle' : 'pack'] || ''; };
  const palRow = (l = {}) => `<div class="card row" data-pal><div class="r3">${sel('g', 'סוג', [['', 'בחירה'], ...rows('grades').map(g => [g.id, g.name])], l.g || '')}${sel('len', 'אורך', LEN, l.len || 'רגיל')}${sel('t', 'אריזה', ['קרטון', 'בודדים', ...(l.t === 'חבילה' ? ['חבילה'] : [])].map(x => [x, x]), l.t || 'קרטון')}</div>
    <div class="r2">${inp('n', 'כמה כאלה', l.n)}${inp('k', 'לולבים בכל אחד', l.k)}</div><div class="r2">${inp('who', 'למי מיועד', l.who, 'list="whos" maxlength="60" autocomplete="off"')}<button type="button" class="btn btn--ghost btn--sm" data-row="del">${icon('trash')}<span>הסרה</span></button></div><p class="muted" data-line></p></div>`;
  const nextCode = () => { const m = String(rows('pallets')[0]?.code || 'K0').match(/^(\D*)(\d+)$/); if (!m) return ''; const same = rows('pallets').map(p => String(p.code).match(/^(\D*)(\d+)$/)).filter(x => x && x[1] === m[1]).map(x => +x[2]); return m[1] + (Math.max(0, ...same) + 1); };
  App.over['pallets/form'] = (p, params) => {
    const v = p || { load: params.get('load') || '', code: nextCode() }, back = p ? `#/t/pallets/${esc(p.id)}` : v.load ? `#/t/loads/${esc(v.load)}` : '#/t/pallets';
    const whos = [...new Set([...rows('customers').map(c => c.name), ...rows('pallets').flatMap(x => (x.lines || []).map(l => l.who))].filter(Boolean))];
    return `${h.top(p ? 'עריכת משטח' : 'משטח חדש', '', back)}<form class="form" data-pallet="${esc(p?.id || uuid())}" data-old="${p ? 1 : ''}" novalidate>
      <div class="f"><span>צילום המשטח</span>${photos('photos', v.photos)}${p ? '' : HINT}</div>
      <div class="f"><label for="code">קוד המשטח <i>*</i></label><input id="code" name="code" dir="ltr" maxlength="20" autocapitalize="characters" value="${esc(v.code)}"></div>
      <div class="f"><label for="pload">מאיזו משאית</label><select id="pload" name="pload"><option value="">מעורב או לא ידוע</option>${rows('loads').filter(l => l.status !== 'המיון הסתיים' || l.id === v.load).map(l => `<option value="${esc(l.id)}" ${l.id === v.load ? 'selected' : ''}>${esc(`${l.number} · ${supplier(l)}`)}</option>`).join('')}</select></div>
      <div class="f"><span>מה יש על המשטח</span><p class="muted">שורה לכל סוג. אם הכמות בקרטון שונה, פותחים עוד שורה.</p><div class="rows">${(v.lines?.length ? v.lines : [{}]).map(palRow).join('')}</div><button type="button" class="chip-btn" data-row="pal">${icon('plus')}<span>עוד שורה</span></button></div>
      <datalist id="whos">${whos.map(w => `<option value="${esc(w)}">`).join('')}</datalist>
      <div class="card sum sum--live"><div class="due"><span>סה״כ לולבים</span><b data-sum>0</b></div></div>
      <div class="f"><label for="pnote">הערות</label><textarea id="pnote" name="pnote" rows="2" maxlength="500">${esc(v.note)}</textarea></div>${bar(back)}</form>`;
  };
  App.over['pallets/detail'] = p => {
    const l = byId('loads', p.load);
    return `${h.top(`משטח ${p.code}`, '', l ? `#/t/loads/${esc(l.id)}` : '#/t/pallets')}<section class="card detail-hero"><h2>${fmt(p.qty)} לולבים</h2><p>${esc([l && `${l.number}, ${supplier(l)}`, App.moment(p)].filter(Boolean).join(' · '))}</p></section>
      <section class="card set"><h3>צילום המשטח</h3>${photos('photos', p.photos, false)}</section>
      <section class="card set"><h3>מה יש על המשטח</h3><div class="lines">${(p.lines || []).map(x => `<div class="ln"><span class="g"><b>${esc(typeName(x))}</b>${x.who ? `<small>עבור ${esc(x.who)}</small>` : ''}</span><span>${esc(boxText(int(x.n), x.t))}${x.t === 'בודדים' ? '' : `, ${fmt(int(x.k))} בכל אחד`}</span><strong>${fmt(int(x.n) * int(x.k))}</strong></div>`).join('')}</div></section>
      ${p.note ? `<dl class="card fields"><div><dt>הערות</dt><dd class="long">${esc(p.note)}</dd></div></dl>` : ''}
      ${owner() ? `<div class="btn-row"><a class="btn btn--ghost" href="#/t/pallets/${esc(p.id)}/edit">${icon('edit')}<span>עריכה</span></a><button class="btn btn--danger" data-delete="pallets" data-id="${esc(p.id)}">${icon('trash')}<span>מחיקה</span></button></div>` : ''}`;
  };

  // ---------- מיון: מה פתוח עכשיו, כמה כבר מוין, ומשטח חדש ----------
  App.view('sort', () => {
    const all = rows('loads'), now = all.filter(l => l.status === 'במיון'), wait = all.filter(l => l.status === 'הגיעה'), ps = rows('pallets');
    const card = l => {
      const k = ps.filter(p => p.load === l.id).length, pct = l.net ? Math.min(100, Math.round(l.out / l.net * 100)) : 0;
      return `<article class="card set sort"><a class="sort__h" href="#/t/loads/${esc(l.id)}"><b>${esc(l.number)}</b><span>${esc([supplier(l), l.place, App.moment(l)].filter(Boolean).join(' · '))}</span></a>
        ${l.net ? `<div class="sort__bar" aria-hidden="true"><i style="width:${pct}%"></i></div>` : ''}
        <p>${l.net ? `מוינו ${fmt(l.out)} מתוך ${fmt(l.net)} לולבים` : `מוינו ${fmt(l.out)} לולבים`}${k ? ` · ${k === 1 ? 'משטח אחד' : `${k} משטחים`}` : ''}${l.back ? ` · חזרו ${fmt(l.back)}` : ''}</p>${l.net && l.out > l.net ? '<p class="alert">נרשמו יותר לולבים ממה שהגיע. כדאי לבדוק את הכמויות.</p>' : ''}
        <div class="btn-row"><a class="btn btn--primary" href="#/t/pallets/new?load=${encodeURIComponent(l.id)}">${icon('plus')}<span>משטח חדש</span></a>${k ? `<button class="btn btn--ghost" data-load-status="המיון הסתיים" data-id="${esc(l.id)}">${icon('check')}<span>סיום המיון</span></button>` : ''}${App.retLink ? App.retLink(`load=${encodeURIComponent(l.id)}`) : ''}</div></article>`;
    };
    const part = (t, list) => list.length ? `<section class="section"><div class="section__head"><h2>${t}</h2></div><div class="list">${list.map(card).join('')}</div></section>` : '';
    return `${h.top('מיון')}${part('ממיינים עכשיו', now)}${part('מחכות למיון', wait)}
      ${now.length || wait.length ? '' : `<div class="empty"><b>אין מיון פתוח</b><p>כשמשאית מגיעה, היא מופיעה כאן.</p><a class="btn btn--primary" href="#/t/pallets/new">${icon('check')}<span>ממוין</span></a></div>`}
      <section class="section"><div class="section__head"><h2>משטחים אחרונים</h2><a href="#/t/pallets">הכל</a></div>${ps.length ? `<div class="list">${ps.slice(0, 5).map(p => h.itemHtml(h.table('pallets'), p)).join('')}</div>` : '<p class="muted">עוד לא נרשמו משטחים.</p>'}<a class="chip-btn" href="#/t/pallets/new">${icon('plus')}<span>משטח בלי משאית</span></a></section>`;
  });

  // ---------- תיעוד משלוחים: מה מחכה לתיעוד, מה בדרך ומה כבר אצל הלקוח ----------
  // התיעוד עצמו פתוח ישר במסך. הוא נחשב "טופס פתוח" (class form) רק אחרי שנגעו בו, כדי שהמסך ימשיך להתרענן לבד כל עוד הוא ריק
  const wayOf = o => o ? o.shipBy || (o.delivery === 'משלוח לחו״ל' ? '' : o.delivery || '') : '';
  const shipNow = list => {
    const one = list.length === 1 ? list[0] : null, name = o => o.name || byId('customers', o.customer)?.name || '';
    return `<form class="card set shipnow" data-ship="${esc(one?.id || '')}" data-here="1" novalidate><h3>תיעוד משלוח חדש</h3>
      ${list.length ? '' : '<p class="demo-note">אין כרגע הזמנה מוכנה. אחרי שמסיימים לארוז הזמנה, אפשר לתעד אותה כאן.</p>'}
      <fieldset ${list.length ? '' : 'disabled'}><div class="f"><label for="sord">איזו הזמנה יוצאת</label><select id="sord" name="sord">${one ? '' : '<option value="">בחירה</option>'}${list.map(o => `<option value="${esc(o.id)}">${esc([o.number, name(o)].filter(Boolean).join(' · '))}</option>`).join('')}</select></div>
      <div class="f"><span>צילומי המשלוח</span>${photos('ship', one?.shipPhotos)}</div>
      <div class="f"><span>איך ההזמנה יוצאת</span>${pills('by', ['אונייה', 'מטוס', 'הובלה בארץ', 'איסוף עצמי'], wayOf(one))}</div>
      <div class="f"><label for="trk">מוביל ומספר מעקב</label><input id="trk" name="trk" maxlength="200" placeholder="מספר מכולה, שטר מטען או שם הנהג" value="${esc(one?.tracking || '')}"></div>
      <button class="btn btn--primary" type="submit">${icon('check')}<span>ההזמנה יצאה לדרך</span></button></fieldset></form>`;
  };
  root.addEventListener('change', e => {
    const f = e.target.closest('.shipnow'); if (!f) return;
    f.classList.add('form');
    if (e.target.name !== 'sord') return;
    f.dataset.ship = e.target.value;
    const w = wayOf(kit.orderOf(e.target.value));
    f.querySelectorAll('[name=by]').forEach(r => { r.checked = r.value === w; });
  });
  root.addEventListener('input', e => { e.target.closest('.shipnow')?.classList.add('form'); });
  App.view('ships', () => {
    const all = h.role === 'packer' && h.live ? rows('packlist') : rows('orders'), of = s => all.filter(o => o.status === s);
    const card = o => {
      const c = byId('customers', o.customer), sent = (o.log || []).filter(x => x.v === 'נשלחה').pop(), pics = o.shipPhotos?.length, go = `#/x/ship?o=${encodeURIComponent(o.id)}`;
      return `<article class="card set sort"><a class="sort__h" href="${owner() ? `#/t/orders/${esc(o.id)}` : go}"><b>${esc(o.number)}</b><span>${esc([o.name || c?.name, o.city || c?.city].filter(Boolean).join(' · '))}</span></a>
        ${o.status === 'מוכנה' ? ((o.log || []).some(x => x.v === 'מוכנה') ? `<p>מוכנה מאז ${esc(when((o.log || []).filter(x => x.v === 'מוכנה').pop().at))}</p>` : '') : `<p>${esc([sent && `יצאה ${when(sent.at)}`, o.shipBy, o.tracking].filter(Boolean).join(' · ') || 'בלי פרטי משלוח')}</p>${pics ? photos('ship', o.shipPhotos, false) : '<p class="alert">אין צילום של המשלוח</p>'}`}
        ${o.received ? `<p>הלקוח קיבל · ${esc(when(o.received.at))}</p>` : ''}
        ${o.status === 'נמסרה' ? '' : `<div class="btn-row"><a class="btn ${o.status === 'מוכנה' ? 'btn--primary' : 'btn--ghost'}" href="${go}">${icon('camera')}<span>${o.status === 'מוכנה' ? 'לתיעוד המשלוח' : 'פרטי המשלוח'}</span></a></div>`}</article>`;
    };
    const part = (t, list) => list.length ? `<section class="section"><div class="section__head"><h2>${t}</h2></div><div class="list">${list.slice(0, 30).map(card).join('')}</div></section>` : '';
    return `${h.top('משלוחים יוצאים')}${shipNow(of('מוכנה'))}${part('יצאו לדרך', of('נשלחה'))}${part('הגיעו ללקוח', of('נמסרה'))}`;
  });

  // ---------- אישור קבלת משלוח: מה יצא ועוד לא אושר, ומה כבר התקבל ----------
  const ask = (o, c) => {
    if (!c?.email || !c?.phone) return `<p class="alert">כדי שהלקוח יוכל לאשר, צריך מייל וטלפון בכרטיס שלו</p>${c ? `<a class="btn btn--ghost" href="#/t/customers/${esc(c.id)}/edit">${icon('edit')}<span>השלמת פרטים</span></a>` : ''}`;
    const link = kit.mineLink(), text = c.lang === 'אנגלית' ? `Hello ${c.name},\nHas ${String(o.number).replace('הזמנה', 'order')} arrived? Please confirm here, with or without a photo:\n${link}\nKobin Lulavim` : `שלום ${c.name},\n${o.number} הגיעה? מאשרים כאן, בלחיצה או עם צילום:\n${link}\nלולבי קובין`;
    return `<a class="btn btn--primary" target="_blank" rel="noopener" href="https://wa.me/${h.intl(c.phone)}?text=${encodeURIComponent(text)}">${icon('chat')}<span>שליחת קישור לאישור</span></a>`;
  };
  App.view('got', () => {
    const sentAt = o => (o.log || []).filter(x => x.v === 'נשלחה').pop()?.at || '', gotAt = o => o.received?.at || (o.log || []).filter(x => x.v === 'נמסרה').pop()?.at || '';
    const wait = rows('orders').filter(o => o.status === 'נשלחה').sort((a, b) => sentAt(a).localeCompare(sentAt(b))), done = rows('orders').filter(o => o.status === 'נמסרה').sort((a, b) => gotAt(b).localeCompare(gotAt(a)));
    const card = o => {
      const c = byId('customers', o.customer), sent = sentAt(o), got = gotAt(o);
      return `<article class="card set sort"><a class="sort__h" href="#/t/orders/${esc(o.id)}"><b>${esc(o.number)}</b><span>${esc([c?.name, c?.city].filter(Boolean).join(' · '))}</span></a>
        <p>${esc([`יצאה לדרך ${sent ? when(sent) : ''}`.trim(), o.shipBy, o.tracking].filter(Boolean).join(' · '))}</p>
        ${o.status === 'נשלחה' ? ask(o, c)
          : `<p><b>${o.received ? 'הלקוח אישר שקיבל' : 'סומן אצלנו שהתקבל'}</b>${got ? ` · ${esc(when(got))}` : ''}${o.received?.note ? `<br>${esc(o.received.note)}` : ''}</p>${o.received?.photo ? `<button class="btn btn--ghost btn--sm" data-receipt="${esc(o.id)}">${icon('camera')}<span>התמונה של הלקוח</span></button>` : ''}`}</article>`;
    };
    const part = (t, list) => list.length ? `<section class="section"><div class="section__head"><h2>${t}</h2></div><div class="list">${list.slice(0, 30).map(card).join('')}</div></section>` : '';
    return `${h.top('אישור קבלת משלוח')}<p class="muted">הלקוח מאשר לבד בקישור לסוחרים: בלחיצה או עם צילום. כאן שולחים לו את הקישור ורואים מה אושר.</p>${wait.length ? '' : '<div class="empty"><b>אין משלוח שמחכה לאישור</b>כאן מופיעה כל הזמנה שיצאה לדרך, עד שמאשרים שהיא התקבלה.</div>'}${part('מחכים לאישור', wait)}${part('התקבלו', done)}`;
  });

  // ---------- משלוח ----------
  App.view('ship', params => {
    const o = kit.orderOf(params.get('o'));
    if (!o) return `${h.top('משלוח', '', '#/x/pack')}<div class="empty"><b>ההזמנה לא נמצאה</b></div>`;
    const c = byId('customers', o.customer), name = o.name || c?.name || '', def = o.shipBy || (o.delivery === 'משלוח לחו״ל' ? '' : o.delivery || '');
    return `${h.top('משלוח', '', owner() ? `#/t/orders/${esc(o.id)}` : '#/x/pack')}<form class="form" data-ship="${esc(o.id)}" novalidate>
      <section class="card detail-hero"><h2>${esc(o.number)}</h2><p>${esc([name, o.city || c?.city].filter(Boolean).join(' · '))}</p></section>
      ${o.status === 'מוכנה' || o.status === 'נשלחה' ? `<div class="f"><span>איך ההזמנה יוצאת</span>${pills('by', ['אונייה', 'מטוס', 'הובלה בארץ', 'איסוף עצמי'], def)}</div>
      <div class="f"><label for="trk">מוביל ומספר מעקב</label><input id="trk" name="trk" maxlength="200" placeholder="מספר מכולה, שטר מטען או שם הנהג" value="${esc(o.tracking)}"></div>
      <div class="f"><span>צילומי המשלוח</span>${photos('ship', o.shipPhotos)}</div>
      <button class="btn btn--primary" type="submit">${icon('check')}<span>${o.status === 'נשלחה' ? 'שמירה' : 'ההזמנה יצאה לדרך'}</span></button>` : '<p class="demo-note">קודם מסיימים לארוז ומסמנים "מוכנה". אחר כך מתעדים כאן את המשלוח.</p>'}</form>`;
  });

  // ---------- מסלול ההזמנה, בכרטיס של הבעלים ----------
  const plain = s => String(s || '').toLowerCase().replace(/[^\u05d0-\u05eaa-z0-9]+/g, ' ').trim();
  const sameName = (a, b) => { a = plain(a); b = plain(b); return a.length > 2 && b.length > 2 && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `)); };
  // כמה מההזמנה כבר נמצא על משטחים שמיועדים ללקוח. מה שכבר נשלח, ומה ששייך להזמנות קודמות שלו, יורד קודם
  App.onPallets = o => {
    const c = byId('customers', o.customer); if (!c || !['חדשה', 'אושרה', 'באריזה', 'מוכנה'].includes(o.status)) return '';
    const num0 = x => +(String(x.number).match(/\d+/) || [0])[0], mine = rows('orders').filter(x => x.customer === o.customer && x.id !== o.id && x.status !== 'בוטלה' && (['נשלחה', 'נמסרה'].includes(x.status) || num0(x) < num0(o)));
    const units = (x, g) => (x.lines || []).filter(l => l.g === g).reduce((a, l) => a + kit.unitsOf(l), 0);
    const list = [...new Set((o.lines || []).map(l => l.g))].map(g => {
      const on = rows('pallets').flatMap(p => p.lines || []).filter(l => l.g === g && sameName(l.who, c.name)).reduce((a, l) => a + int(l.n) * int(l.k), 0);
      return { g, on, need: units(o, g), have: Math.min(units(o, g), Math.max(0, on - mine.reduce((a, x) => a + units(x, g), 0))) };
    });
    if (!list.some(x => x.on)) return '';
    return `<section class="card set"><h3>כבר על משטחים</h3><div class="lines">${list.map(x => `<div class="ln"><b>${esc(kit.gradeName(x.g))}</b><span>${x.have >= x.need ? 'מוכן' : `חסרים ${fmt(x.need - x.have)}`}</span><strong>${fmt(x.have)} / ${fmt(x.need)}</strong></div>`).join('')}</div></section>`;
  };
  App.track = o => {
    const last = {}; (o.log || []).forEach(x => { last[x.v] = x; });
    if (!last['חדשה'] && o.created_at) last['חדשה'] = { at: o.created_at };
    const steps = ['חדשה', 'אושרה', 'באריזה', 'מוכנה', 'נשלחה', 'נמסרה'], at = steps.indexOf(o.status);
    return `${App.onPallets(o)}${o.docs?.length ? `<section class="card set"><h3>צילום ההזמנה</h3>${photos('order', o.docs, false)}</section>` : ''}<section class="card set"><h3>מסלול ההזמנה</h3>${o.status === 'בוטלה' ? '<p class="muted">ההזמנה בוטלה.</p>' : `<ol class="track">${steps.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><b>${s}</b><span>${i <= at && last[s] ? `${esc(when(last[s].at))}${last[s].by ? ` · <bdi>${esc(last[s].by)}</bdi>` : ''}` : ''}</span></li>`).join('')}</ol>`}
      ${o.shipPhotos?.length ? `<b>צילומי המשלוח</b>${photos('ship', o.shipPhotos, false)}` : ''}
      ${o.received ? `<p><b>הלקוח קיבל</b> <span>${esc(when(o.received.at))}</span>${o.received.note ? `<br>${esc(o.received.note)}` : ''}</p>${o.received.photo ? `<button class="btn btn--ghost btn--sm" data-receipt="${esc(o.id)}">${icon('camera')}<span>התמונה של הלקוח</span></button>` : ''}` : ''}
      ${o.status === 'מוכנה' || o.status === 'נשלחה' ? `<a class="btn ${o.status === 'מוכנה' ? 'btn--primary' : 'btn--ghost'}" href="#/x/ship?o=${encodeURIComponent(o.id)}">${icon('truck')}<span>${o.status === 'מוכנה' ? 'לתיעוד המשלוח' : 'פרטי המשלוח'}</span></a>` : ''}</section>`;
  };

  // ---------- מעבר בין הבועות בהחלקה: רק במסכים הראשיים, ולא כשיש טופס שהתחילו למלא ----------
  let sw = null;
  const sideways = el => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; return false; };
  document.addEventListener('touchstart', e => {
    const p = e.touches[0];
    sw = e.touches.length > 1 || innerWidth > 959 || p.clientX < 24 || p.clientX > innerWidth - 24 || e.target.closest('input, textarea, select, .nav, dialog, [role=dialog]') || sideways(e.target) ? null : { x: p.clientX, y: p.clientY, at: Date.now() };
  }, { passive: true });
  document.addEventListener('touchcancel', () => { sw = null; }, { passive: true });
  document.addEventListener('touchend', e => {
    const s = sw, p = e.changedTouches[0]; sw = null;
    if (!s || e.touches.length || !p || (window.visualViewport?.scale || 1) > 1.05) return;
    const dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s.at > 800 || document.querySelector('form.form')) return;
    // התפריט מימין לשמאל: הבועה הבאה נמצאת משמאל, ולכן היא נכנסת כשהאצבע זזה ימינה
    const tabs = [...document.querySelectorAll('.nav a')].filter(a => a.offsetWidth), at = tabs.findIndex(a => a.getAttribute('href') === (location.hash || '#/')), to = at < 0 ? null : tabs[at + (dx > 0 ? 1 : -1)];
    if (!to) return;
    addEventListener('hashchange', () => setTimeout(() => {
      scrollTo(0, 0);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const el of document.querySelector('.app')?.children || []) if (getComputedStyle(el).position !== 'fixed') el.animate?.([{ transform: `translateX(${dx > 0 ? -36 : 36}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }), { once: true });
    location.hash = to.getAttribute('href');
  }, { passive: true });

  // ---------- בית ----------
  const home = App.homeExtra;
  App.homeExtra = () => {
    const open = rows('loads').filter(l => l.status !== 'המיון הסתיים');
    return `${open.length ? `<section class="section"><div class="section__head"><h2>מיון פתוח</h2><a href="#/t/loads">הכל</a></div><div class="list">${open.slice(0, 4).map(l => h.itemHtml(h.table('loads'), l)).join('')}</div></section>` : ''}${home()}`;
  };

  // ---------- אירועים ----------
  function live(form) {
    if (form.dataset.pallet) {
      let sum = 0;
      form.querySelectorAll('[data-pal]').forEach(r => { const one = r.querySelector('[data-k=t]').value === 'בודדים', kf = r.querySelector('[data-k=k]'); if (one) kf.value = 1; kf.closest('label').style.display = one ? 'none' : ''; const v = read(r), n = int(v.n) * int(v.k); sum += n; r.querySelector('[data-line]').textContent = n ? one ? `${boxText(int(v.n), v.t)}` : `${boxText(int(v.n), v.t)} כפול ${fmt(int(v.k))} = ${fmt(n)} לולבים` : ''; });
      form.querySelector('[data-sum]').textContent = fmt(sum);
    } else {
      const n = [...form.querySelectorAll('[data-item]')].map(read).reduce((a, v) => a + int(v.qty), 0);
      form.querySelector('[data-sum]').textContent = n ? `סה״כ ${fmt(n)} לולבים` : '';
    }
  }
  const FORMS = '[data-pallet], [data-load]';
  root.addEventListener('input', e => { const f = e.target.closest(FORMS); if (!f) return; if (e.target.dataset.k === 'k') e.target.dataset.touched = '1'; if (e.target.dataset.k) live(f); });
  root.addEventListener('change', e => {
    const r = e.target.closest('[data-pal]');
    if (r && ['g', 't'].includes(e.target.dataset.k)) { const v = read(r), k = r.querySelector('[data-k=k]'); if (e.target.dataset.k === 't' && v.t !== 'בודדים' && k.value === '1') { delete k.dataset.touched; k.value = ''; } if (v.g && !k.dataset.touched) k.value = lastK(v.g, v.t); live(r.closest('form')); }
  });
  new MutationObserver(() => { const f = root.querySelector('[data-pallet]:not([data-on]), [data-load]:not([data-on])'); if (f) { f.dataset.on = 1; live(f); } }).observe(root, { childList: true });
  const redraw = () => { const y = scrollY; h.render(); scrollTo(0, y); };
  const en = el => { const box = document.createElement('div'); box.innerHTML = el; after(box); return box.firstElementChild; };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (waiting.has(b)) return void send(b, waiting.get(b));
    if (b.dataset.photoPath) { const s = b.querySelector('img').src; if (s) zoom(s); return; }
    if (b.dataset.receipt) { try { const p = h.live ? await h.rpc('kobin_receipt', { p_order: b.dataset.receipt }) : ''; if (p) zoom(p); } catch { h.toast('התמונה לא נטענה'); } return; }
    if (b.dataset.loadStatus) { try { await saveLoad(b.dataset.id, { status: b.dataset.loadStatus }); redraw(); h.toast(`עודכן: ${b.dataset.loadStatus}`); } catch (x) { h.toast(say(x)); } return; }
    const k = b.dataset.row; if (!k) return;
    const form = b.closest('form'), box = form.querySelector('.rows');
    if (k === 'del') { if (box.children.length > 1) b.closest('.row').remove(); else b.closest('.row').querySelectorAll('input').forEach(i => { i.value = ''; }); }
    if (k === 'item') box.append(en(itemRow({ len: read(box.lastElementChild).len })));
    if (k === 'pal') { const v = read(box.lastElementChild); box.append(en(palRow({ g: v.g, len: v.len, t: v.t, who: v.who }))); box.lastElementChild.querySelector('[data-k=n]').focus(); }
    live(form);
  });
  let busy = false;
  root.addEventListener('submit', async e => {
    const form = e.target.closest('[data-pallet], [data-load], [data-ship]'); if (!form) return;
    e.preventDefault();
    if (busy || !ready(form)) return;
    const val = n => (form.querySelector(`[name="${n}"]`)?.value || '').trim(), pick = n => form.querySelector(`[name="${n}"]:checked`)?.value || '';
    const d = form.dataset; let go, act, msg;
    if (d.load) {
      if (!val('sup')) return h.toast('צריך לכתוב מי הספק');
      if (!pick('place')) return h.toast('בוחרים איפה ממיינים');
      const items = [], prices = {};
      for (const r of form.querySelectorAll('[data-item]')) { const v = read(r); if (!int(v.qty)) { if (v.plot || v.prod) return h.toast(`חסרה כמות: ${v.plot || v.prod}`); continue; } items.push({ id: r.dataset.item, plot: v.plot, len: v.len, cut: v.cut, qty: int(v.qty), ret: 0, prod: v.prod || '', g: rows('grades').find(g => g.name === v.prod)?.id || '', state: v.state || '', sorted: !!v.sorted, packed: !!v.packed }); if (v.price) prices[r.dataset.item] = num(v.price); }
      const doc = paths(form, 'doc');
      if (!d.old && !doc.length && !form.dataset.warned) { form.dataset.warned = 1; return h.toast('לא צולמה תעודה. שמירה נוספת תמשיך בלי צילום'); }
      const patch = { supplierName: val('sup'), driver: val('driver'), place: pick('place'), docNo: val('docno'), note: val('lnote'), items };
      if (owner()) patch.prices = prices; if (doc.length) patch.doc = doc; if (val('ldate')) patch.date = val('ldate');
      act = () => saveLoad(d.load, patch); go = `#/t/loads/${d.load}`; msg = d.old ? 'השינויים נשמרו' : 'המשאית נרשמה';
    } else if (d.pallet) {
      const code = val('code').toUpperCase(), ph = paths(form, 'photos'), lines = [];
      if (!ph.length && !d.old) return h.toast('צריך לצלם את המשטח');
      if (!code) return h.toast('צריך לכתוב את קוד המשטח');
      if (rows('pallets').some(p => p.code === code && p.id !== d.pallet)) return h.toast(ERR['code taken']);
      for (const r of form.querySelectorAll('[data-pal]')) { const v = read(r); if (!v.g || !int(v.n) || !int(v.k)) return h.toast('חסר סוג או כמות באחת השורות'); lines.push({ g: v.g, len: v.len, t: v.t, n: int(v.n), k: int(v.k), who: v.who }); }
      const p = { code, load: val('pload'), lines, photos: ph, note: val('pnote') };
      act = async () => { if (!d.old) return addPallet(d.pallet, p); const row = { ...byId('pallets', d.pallet), ...p }; delete row._sample; return h.save('pallets', row); };
      go = p.load ? `#/t/loads/${p.load}` : `#/t/pallets/${d.pallet}`; msg = `המשטח נשמר. ${fmt(qtyOf(lines))} לולבים במלאי`;
    } else {
      if (!d.ship) return h.toast('בוחרים איזו הזמנה יוצאת');
      const by = pick('by'); if (!by) return h.toast('בוחרים איך ההזמנה יוצאת');
      const ph = paths(form, 'ship'), o = kit.orderOf(d.ship);
      act = async () => {
        if (h.live) { await h.rpc('kobin_ship', { p_ws: h.ws.id, p_id: d.ship, p_by: by, p_tracking: val('trk'), p_photos: ph.filter(x => !(o.shipPhotos || []).includes(x)) }); form.remove(); await h.reload(); }
        else { const row = { ...byId('orders', d.ship), status: 'נשלחה', shipBy: by, tracking: val('trk'), shipPhotos: ph }; delete row._sample; await h.save('orders', row); }
      };
      go = d.here ? '#/x/ships' : owner() ? `#/t/orders/${d.ship}` : '#/x/pack'; msg = 'המשלוח תועד';
    }
    busy = true;
    try { await act(); if (location.hash === go) { h.render(); scrollTo(0, 0); } else location.hash = go; setTimeout(() => h.toast(msg), 60); }
    catch (x) { h.toast(say(x)); }
    finally { busy = false; }
  });
})();
