// סיכום בוקר: כל יום ב-8:00 הסוכן שולח התראה לטלפון, גם כשהמערכת סגורה. מפעילים פעם אחת בכל מכשיר. השליחה עצמה בענן (kobin-morning)
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, root = document.getElementById('app'), T = 'push_subs';
  const VAPID = 'BDekGlFBYOrVRDIN8m68xq4_ZDpW2TSqQ1SyTdi08dIIyqpyJgII-6IjiWFY3i1wxv5HbbPWGla6F02kjuPJW_c';
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const rows = () => h.rows[T] || (h.rows[T] = []), b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)); };
  const wait = ms => new Promise(r => setTimeout(r, ms)), reg = () => Promise.race([navigator.serviceWorker.ready, wait(8000).then(() => { throw new Error('sw'); })]);
  const now = async () => can() ? (await reg()).pushManager.getSubscription() : null;
  const mine = s => s && rows().find(r => r.endpoint === s.endpoint);
  let busy = false;

  async function test(id) { // שולח עכשיו את הסיכום למכשיר הזה בלבד, ומחכה לתשובה
    const job = await h.rpc('kobin_brief_test', { p_ws: h.ws.id, p_sub: id });
    for (let i = 0; i < 12; i++) { await wait(1500); const s = await h.rpc('kobin_brief_state', { p_id: job }); if (s === 'sent') return true; if (s !== 'new' && s !== 'sending') return false; }
    return false;
  }
  async function on() {
    if (await Notification.requestPermission() !== 'granted') return h.toast('הטלפון חסם את ההתראות. מאשרים אותן בהגדרות של הדפדפן');
    const r = await reg(), s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) })), j = s.toJSON();
    const row = await h.save(T, { ...(mine(s) || {}), endpoint: j.endpoint, keys: j.keys, by: h.email, device: ios ? 'אייפון' : /android/i.test(navigator.userAgent) ? 'אנדרואיד' : 'מחשב' });
    await paint(); h.toast('הופעל. שולח לך עכשיו סיכום לדוגמה');
    if (!await test(row.id)) h.toast('ההתראות הופעלו, אבל הדוגמה לא יצאה. נסה "שליחת דוגמה"');
  }
  async function off() {
    const s = await now(), r = mine(s);
    if (r) { const { error } = await h.sb.from('records').delete().eq('id', r.id); if (error) throw error; h.rows[T] = rows().filter(x => x.id !== r.id); }
    await s?.unsubscribe(); await paint(); h.toast('סיכום הבוקר כבוי במכשיר הזה');
  }
  async function paint() {
    const box = root.querySelector('[data-morning]'); if (!box || !h.live) return;
    let html;
    if (!can()) html = `<p>${ios && !home ? 'באייפון, ההתראות עובדות רק כשפותחים את המערכת מהאייקון שבמסך הבית.' : 'הדפדפן הזה לא תומך בהתראות. אפשר להפעיל בטלפון.'}</p>`;
    else {
      let s = null; try { s = await now(); } catch { /* הדפדפן עוד לא מוכן */ }
      const r = Notification.permission === 'granted' && mine(s);
      html = r ? `<p>פעיל במכשיר הזה. ההתראה מגיעה כל יום ב־8:00, חוץ משבת וחג.</p><div class="agt__b"><button type="button" class="btn btn--ghost btn--sm" data-mor="test"><span>שליחת דוגמה</span></button><button type="button" class="btn btn--ghost btn--sm" data-mor="off"><span>כיבוי</span></button></div>`
        : `<p>כל יום ב־8:00 תגיע לטלפון התראה עם מה שדחוף, גם כשהמערכת סגורה. חוץ משבת וחג.</p><button type="button" class="btn btn--primary" data-mor="on">${icon('check')}<span>להפעיל במכשיר הזה</span></button>`;
    }
    const b = root.querySelector('[data-morning]'); if (b) { b.innerHTML = `<h3>סיכום בוקר לטלפון</h3>${html}`; b.hidden = false; }
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-mor]'); if (!b || busy) return;
    busy = true; b.disabled = true;
    try { if (b.dataset.mor === 'on') await on(); if (b.dataset.mor === 'off') await off(); if (b.dataset.mor === 'test') { h.toast('שולח...'); h.toast(await test(mine(await now()).id) ? 'נשלח. ההתראה אמורה להופיע עכשיו' : 'הדוגמה לא יצאה. נסה שוב בעוד דקה'); } }
    catch (x) { h.toast(x?.message === 'sw' ? 'סגור את המערכת, פתח אותה שוב ונסה' : /too soon/.test(x?.message || '') ? 'כבר נשלחה דוגמה. חכה חצי דקה ונסה שוב' : 'זה לא הצליח. בדוק שיש קליטה ונסה שוב'); }
    finally { busy = false; b.disabled = false; }
  });
  const after = App.after;
  App.after = el => { after?.(el); paint(); };
})();
