// לחיצה ארוכה על הזמנה, בדף הבית וברשימת ההזמנות: מחיקה, אחרי שאלה. מה שנמחק עובר ל"דברים שנמחקו"
(function () {
  'use strict';
  const h = window.LazyApp.helpers, { esc, icon } = h, root = document.getElementById('app');
  let timer = 0, from = null, eat = 0;
  const itemAt = t => ['', '#/', '#/t/orders'].includes(location.hash) && h.role !== 'packer' ? t.closest?.('a.item[href^="#/t/orders/"]:not([href$="/new"])') : null;
  const stop = () => { clearTimeout(timer); timer = 0; from?.a.classList.remove('held'); from = null; };
  function ask(id) {
    const o = (h.rows.orders || []).find(r => r.id === id); if (!o || document.querySelector('dialog[open]')) return;
    const c = (h.rows.customers || []).find(r => r.id === o.customer), d = document.createElement('dialog');
    d.className = 'ask'; d.setAttribute('aria-labelledby', 'ask-t');
    d.innerHTML = `<h2 id="ask-t">למחוק את ${esc(o.number)}?</h2><p>${esc([c?.name, o.status].filter(Boolean).join(' · '))}</p><p class="muted">אפשר לשחזר אותה אחר כך ב"דברים שנמחקו".</p><div class="btn-row"><button type="button" class="btn btn--ghost" data-no autofocus>ביטול</button><button type="button" class="btn btn--danger" data-yes>${icon('trash')}מחיקה</button></div>`;
    d.onclick = async e => {
      if (e.timeStamp < eat) return; // ההרמה של האצבע מהלחיצה הארוכה עצמה
      if (e.target.closest('[data-yes]')) { const y = scrollY; d.close(); await h.erase('orders', id); scrollTo(0, y); } else if (e.target === d || e.target.closest('[data-no]')) d.close();
    };
    d.onclose = () => d.remove();
    document.body.append(d); d.showModal();
  }
  document.addEventListener('pointerdown', () => { if (eat > performance.now() + 400) eat = 0; }, true); // נגיעה חדשה: הלחיצה הקודמת הסתיימה
  root.addEventListener('pointerdown', e => {
    stop(); const a = itemAt(e.target); if (!a || !e.isPrimary || e.button) return;
    from = { a, x: e.clientX, y: e.clientY }; a.classList.add('held');
    timer = setTimeout(() => { const id = decodeURIComponent(a.getAttribute('href').split('/')[3]); stop(); eat = performance.now() + 60000; navigator.vibrate?.(30); ask(id); }, 550);
  });
  document.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) stop(); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { stop(); if (eat > performance.now()) eat = performance.now() + 350; }, true);
  document.addEventListener('scroll', stop, { passive: true, capture: true });
  root.addEventListener('click', e => { if (e.timeStamp < eat && e.target.closest('a.item')) { e.preventDefault(); e.stopPropagation(); } }, true);
  root.addEventListener('contextmenu', e => { if (itemAt(e.target)) e.preventDefault(); });
  root.addEventListener('dragstart', e => { if (itemAt(e.target)) e.preventDefault(); });
})();
