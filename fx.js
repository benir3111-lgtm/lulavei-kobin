// המרה מדולר ומיורו לשקל בדף הבית. שער שוק ציבורי שמתעדכן כל דקה. נשלחת רק בקשה לשער, בלי שום מידע מהמערכת
(function () {
  'use strict';
  const App = window.LazyApp, KEY = 'lulavei-kobin-fx', CUR = { USD: ['דולר', '$'], EUR: ['יורו', '€'] };
  const good = n => n > 1.5 && n < 10; // מספר לא הגיוני לא מוצג
  let fx = null, cur = 'USD', sum = '', busy = false, tried = 0;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (good(s?.USD) && good(s?.EUR)) fx = s; } catch { /* אין שער שמור */ }
  const get = async url => { const r = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw new Error('fx'); return r.json(); };
  const both = async one => { const [USD, EUR] = await Promise.all(['USD', 'EUR'].map(one)); if (!good(USD) || !good(EUR)) throw new Error('fx'); return { USD, EUR }; };
  async function load() {
    if (busy || document.hidden || !document.querySelector('.fx') || Date.now() - tried < 55000) return;
    busy = true; tried = Date.now();
    try { fx = { ...await both(async c => +(await get(`https://api.coinbase.com/v2/exchange-rates?currency=${c}`)).data.rates.ILS), at: Date.now() }; }
    catch { // גיבוי: השער היומי של הבנק האירופי, רק אם אין שער חדש יותר
      try { let day; const r = await both(async c => { const j = await get(`https://api.frankfurter.dev/v1/latest?base=${c}&symbols=ILS`); day = j.date; return j.rates.ILS; }); const at = new Date(day + 'T16:00').getTime(); if (!fx || at > fx.at) fx = { ...r, at, daily: true }; } catch { /* נשאר השער האחרון, עם השעה שלו */ }
    }
    try { if (fx) localStorage.setItem(KEY, JSON.stringify(fx)); } catch { /* אין מקום שמור */ }
    busy = false; paint();
  }
  const money = n => '₪' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const when = () => { const d = new Date(fx.at), now = d.toDateString() === new Date().toDateString(); return fx.daily ? `שער יומי מ־${d.toLocaleDateString('he-IL')}` : `עודכן ${now ? '' : d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) + ' '}ב־${d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`; };
  function paint() {
    const box = document.querySelector('.fx'); if (!box) return;
    const n = parseFloat(sum.replace(/,/g, '')) || 0;
    box.querySelectorAll('[data-rate]').forEach(b => { b.textContent = fx ? `₪${fx[b.dataset.rate].toFixed(3)}` : '...'; });
    box.querySelector('output').textContent = fx ? money(n * fx[cur]) : '...';
    box.querySelector('.fx__t').textContent = fx ? `${when()}. שער שוק, בבנק הוא יכול להיות מעט שונה.` : busy || !tried ? 'טוען שער...' : 'אין כרגע שער. בודק שוב כל דקה.';
  }
  const home = App.homeExtra;
  App.homeExtra = () => {
    setTimeout(() => { paint(); load(); });
    return `<section class="card set fx"><h3>המרה לשקל</h3><div class="pills">${Object.entries(CUR).map(([k, [name, sign]]) => `<label><input type="radio" name="fxc" value="${k}" ${k === cur ? 'checked' : ''}><span>${sign} ${name}</span><b class="ltr" data-rate="${k}">...</b></label>`).join('')}</div>
      <div class="fx__r"><input id="fxn" inputmode="decimal" dir="ltr" maxlength="14" autocomplete="off" placeholder="סכום" aria-label="סכום להמרה" value="${sum.replace(/[^\d.,]/g, '')}"><span aria-hidden="true">=</span><output class="ltr" for="fxn" aria-live="polite">...</output></div><p class="muted fx__t"></p></section>${home ? home() : ''}`;
  };
  document.addEventListener('input', e => {
    if (e.target.id === 'fxn') { const v = e.target.value.replace(/[^\d.,]/g, ''); if (v !== e.target.value) e.target.value = v; sum = v; paint(); }
    if (e.target.name === 'fxc') { cur = e.target.value; paint(); }
  });
  setInterval(load, 60000);
  document.addEventListener('visibilitychange', load);
})();
