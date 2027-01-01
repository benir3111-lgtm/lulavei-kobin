// שומר את קבצי המערכת בטלפון, כדי שהיא תיפתח מהר גם עם קליטה חלשה.
// הנתונים עצמם תמיד מגיעים מהענן.
const CACHE = 'lulavei-kobin-v74';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'blueprint.js', 'config.js', 'custom.js', 'flow.js', 'returns.js', 'summary.js', 'fx.js', 'history.js', 'plots.js', 'container.js', 'trash.js', 'hold.js', 'find.js', 'alerts.js', 'agent-rules.js', 'agent-ask.js', 'agent.js', 'morning.js', 'connect.js', 'notes.js', 'pick.js', 'ocr.js', 'hand.js', 'scan.js', 'words.js', 'order.html', 'icon-180.png', 'icon.svg', 'agent.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('lulavei-kobin-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // קודם הרשת, ואם אין קליטה, מהזיכרון
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});

// סיכום הבוקר של הסוכן (נשלח מהענן, morning.js)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* התראה בלי תוכן */ }
  e.waitUntil(self.registration.showNotification(d.title || 'לולבי קובין', { body: d.body || '', icon: 'icon-180.png', badge: 'icon-180.png', tag: d.tag || 'kobin', dir: 'rtl', lang: 'he', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  // רק חלון של המערכת עצמה, לא של דף ההזמנות
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('order.html'));
    return w ? w.focus().then(x => x.navigate(url)).catch(() => self.clients.openWindow(url)) : self.clients.openWindow(url);
  }));
});
