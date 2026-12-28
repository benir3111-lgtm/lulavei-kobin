// בחירת לקוח: חלון עם חיפוש, ושתי קבוצות בצבעים שונים. החלון הרגיל של הטלפון לא מציג צבעים
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, G = App.groups.customers;
  const clean = s => String(s || '').toLowerCase().replace(/["'׳״`.\-–]/g, '').replace(/\s+/g, ' ').trim();
  let show = '';
  function paint(s) { const g = s.selectedOptions[0]?.parentElement?.label, c = G.colors[g]; s.classList.toggle('pk__on', !!c); s.style.setProperty('--g', c || 'inherit'); }
  function open(s, title) {
    if (document.querySelector('dialog[open]')) return;
    const groups = [...s.querySelectorAll('optgroup')].map(o => ({ name: o.label, color: G.colors[o.label] || '#54606B', rows: [...o.children].map(x => ({ v: x.value, t: x.text })) })), first = [...s.children].find(x => x.tagName === 'OPTION');
    const d = document.createElement('dialog'); d.className = 'pick'; d.setAttribute('aria-label', title); show = '';
    d.innerHTML = `<div class="pick__top"><div class="pick__h"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="סגירה">×</button></div>
      <input type="search" placeholder="חיפוש לפי שם" aria-label="חיפוש לפי שם" autocomplete="off">
      <div class="pick__tabs">${[{ name: '', color: '#111B21', n: 'הכל' }, ...groups].map(g => `<button type="button" data-g="${esc(g.name)}" style="--g:${g.color}" aria-pressed="${!g.name}">${esc(g.n || g.name.replace('לקוחות ', ''))}</button>`).join('')}</div></div><div class="pick__list"></div>`;
    const list = d.querySelector('.pick__list'), box = d.querySelector('input');
    const draw = () => {
      const q = clean(box.value).split(' ').filter(Boolean), out = groups.filter(g => !show || g.name === show).map(g => ({ ...g, rows: g.rows.filter(r => q.every(w => clean(r.t).includes(w))) })).filter(g => g.rows.length);
      list.innerHTML = (first && s.value && !q.length && !show ? `<button type="button" class="pick__none" data-v="">בלי בחירה</button>` : '') + (out.map(g => `<section style="--g:${g.color}"><h3>${esc(g.name)}<span>${g.rows.length}</span></h3>${g.rows.map(r => `<button type="button" data-v="${esc(r.v)}"${r.v === s.value ? ' aria-current="true"' : ''}>${esc(r.t)}${r.v === s.value ? icon('check') : ''}</button>`).join('')}</section>`).join('') || '<p class="muted">לא נמצא לקוח בשם הזה.</p>');
      list.scrollTop = 0;
    };
    box.oninput = draw;
    d.onclick = e => {
      const t = e.target.closest('[data-g]'), v = e.target.closest('[data-v]');
      if (t) { show = t.dataset.g; d.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b === t)); draw(); return; }
      if (v) { d.close(); if (s.isConnected && s.value !== v.dataset.v) { s.value = v.dataset.v; for (const n of ['input', 'change']) s.dispatchEvent(new Event(n, { bubbles: true })); } return; }
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    };
    d.onclose = () => { d.remove(); };
    draw(); document.body.append(d); d.showModal(); d.querySelector('[data-close]').focus({ preventScroll: true });
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  }
  const after = App.after;
  App.after = el => {
    after?.(el);
    for (const s of el.querySelectorAll('select')) {
      if (s.closest('.pk') || ![...s.querySelectorAll('optgroup')].some(o => G.colors[o.label])) continue;
      const w = document.createElement('div'), b = document.createElement('button'), lab = s.id && el.querySelector(`label[for="${CSS.escape(s.id)}"]`), name = lab ? [...lab.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' ').trim() : 'לקוח';
      w.className = 'pk'; b.type = 'button'; b.className = 'pk__b'; b.id = (s.id || s.name) + '-pick'; b.setAttribute('aria-haspopup', 'dialog');
      const say = () => { paint(s); b.setAttribute('aria-label', `${name}: ${s.selectedOptions[0]?.text || ''}`); };
      s.before(w); w.append(s, b); s.tabIndex = -1; s.setAttribute('aria-hidden', 'true'); if (lab) lab.htmlFor = b.id;
      b.onclick = () => open(s, name.startsWith('איזה') ? name : `בחירת ${name}`); s.addEventListener('change', say); say();
    }
  };
})();
