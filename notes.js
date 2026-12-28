// הערות: שיחה של צוות המנהלים, כמו קבוצה. ליד כל הערה כתוב מי כתב אותה ומתי
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, BP = window.BLUEPRINT, root = document.getElementById('app');
  const KEY = BP.id + ':notes-name', SEEN = BP.id + ':notes-seen', INK = ['#b3261e', '#1f6f43', '#1d4fb8', '#8a3ab0', '#9a5200', '#0b6b74', '#a3195b', '#4b5a00'];
  const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* מצב פרטי */ } };
  const me = () => h.email || 'demo', here = () => location.hash.startsWith('#/x/notes');
  const list = () => [...(h.rows.notes || [])].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  // השם נשמר במכשיר. במכשיר חדש לוקחים את השם האחרון שנכתב מאותו מייל
  const myName = () => get(KEY) || [...list()].reverse().find(n => n.by === me())?.name || '';
  const ink = n => INK[[...new Set(list().map(x => x.by + '|' + x.name))].indexOf(n.by + '|' + n.name) % INK.length] || INK[0]; // לכל כותב צבע משלו
  const day = iso => new Date(iso).toLocaleDateString('sv-SE'), time = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const dayText = iso => { const d = day(iso), now = new Date(), y = new Date(now); y.setDate(y.getDate() - 1); return d === day(now) ? 'היום' : d === day(y) ? 'אתמול' : new Date(iso).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }); };
  let draft = '', open = '', naming = false, busy = false, limit = 200;

  const bubble = n => { const mine = n.by === me(), id = esc(n.id); return `<div class="chat__m${mine ? ' mine' : ''}" data-note="${id}"><div class="chat__b"${mine ? ` role="button" tabindex="0" aria-expanded="${open === n.id}"` : ''}><b class="chat__n" style="color:${ink(n)}">${esc(n.name || 'בלי שם')}</b><p dir="auto">${esc(n.text)}</p><time datetime="${esc(n.created_at)}">${time(n.created_at)}</time></div>${mine && open === n.id ? `<button type="button" class="btn btn--ghost btn--sm" data-note-del="${id}">${icon('trash')}<span>מחיקת ההערה</span></button>` : ''}</div>`; };
  function talk() {
    const all = list(), l = all.slice(-limit); let last = '';
    if (!l.length) return '<p class="chat__day chat__none">עוד אין הערות. כתוב את הראשונה, וכל המנהלים יראו אותה.</p>';
    return (all.length > l.length ? '<button type="button" class="chat__day chat__old" data-note-old>הערות ישנות יותר</button>' : '') + l.map(n => { const d = day(n.created_at), head = d === last ? '' : `<p class="chat__day">${esc(dayText(n.created_at))}</p>`; last = d; return head + bubble(n); }).join('');
  }
  const who = () => [...new Set(new Map(list().map(n => [n.by, n.name])).values())].filter(Boolean).join(', ') || 'קבוצת המנהלים';
  const foot = () => naming || !myName() ? `<form class="chat__name" data-note-name><label for="chat-name">איך קוראים לך? השם יופיע ליד כל הערה שלך</label><div><input id="chat-name" maxlength="30" autocomplete="name" value="${esc(myName())}"><button class="btn btn--primary" type="submit"><span>אישור</span></button></div></form>`
    : `<form class="chat__send" data-note-form><textarea rows="1" maxlength="2000" aria-label="הערה חדשה" placeholder="כתיבת הערה">${esc(draft)}</textarea><button type="submit" aria-label="שליחה"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M22 3 2 10.6v2.1l12 1.3v.1L2 15.4 4.5 21z" transform="rotate(8 12 12)"/></svg></button></form>`;
  const saw = () => { const l = list(); if (l.length) put(SEEN, l[l.length - 1].created_at); };
  const down = () => scrollTo(0, document.documentElement.scrollHeight), low = () => scrollY + innerHeight > document.documentElement.scrollHeight - 120;
  const grow = t => { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; };
  App.view('notes', () => `<div class="chat">${h.top('הערות', who(), '#/more')}<div class="chat__me">${myName() ? `<button type="button" data-note-rename class="no-en">אתה כותב בשם <b>${esc(myName())}</b> · שינוי</button>` : ''}</div><div class="chat__talk no-en" role="log" aria-label="הערות">${talk()}</div><div class="chat__foot">${foot()}</div></div>`);
  const redraw = (part, html) => { const e = root.querySelector(part); if (e) e.innerHTML = html; };
  const drawTalk = stick => { const at = stick ?? low(); redraw('.chat__talk', talk()); const s = root.querySelector('.chat .top small'); if (s) s.textContent = who(); if (at) down(); saw(); };

  // כניסה למסך: יורדים להערה האחרונה. רענון של המסך עצמו לא מזיז
  let inside = false;
  const after = App.after;
  App.after = el => { after?.(el); const on = !!el.querySelector('.chat'); if (on) { grow(el.querySelector('.chat__send textarea')); saw(); if (!inside) { limit = 200; open = ''; setTimeout(down, 0); } } inside = on; };

  // בזמן שהמסך פתוח בודקים כל כמה שניות אם מישהו כתב, גם באמצע הקלדה
  let polling = false;
  async function poll() {
    if (!here() || !h.live || !h.sb || polling || busy || document.hidden) return;
    polling = true;
    try {
      const { data, error } = await h.sb.from('records').select('id, data, created_at, updated_at').eq('workspace_id', h.ws.id).eq('table_name', 'notes').order('created_at', { ascending: false }).limit(1000);
      if (error || busy || !here()) return;
      const was = list().map(n => n.id).join(), had = h.rows.notes || [], next = data.map(r => ({ ...r.data, id: r.id, created_at: r.created_at, updated_at: r.updated_at }));
      const fresh = next.filter(n => !had.some(x => x.id === n.id)); fresh.forEach(n => App.mine?.(n.id)); had.filter(n => !next.some(x => x.id === n.id)).forEach(n => App.mine?.(n.id));
      h.rows.notes = next;
      if (list().map(n => n.id).join() !== was) drawTalk();
    } catch { /* ננסה שוב */ } finally { polling = false; }
  }
  setInterval(poll, 6000);

  async function send() {
    const box = root.querySelector('.chat__send textarea'), text = (box?.value || '').trim(); if (!text || busy) return;
    busy = true; const b = root.querySelector('.chat__send button'); b.disabled = true;
    try { await h.save('notes', { text, name: myName(), by: me() }); draft = ''; box.value = ''; grow(box); drawTalk(true); }
    catch { h.toast('ההערה לא נשלחה. בדוק שיש קליטה ונסה שוב'); } finally { busy = false; b.disabled = false; box.focus(); }
  }
  root.addEventListener('submit', e => {
    if (e.target.matches('[data-note-form]')) { e.preventDefault(); send(); }
    if (e.target.matches('[data-note-name]')) { e.preventDefault(); const v = e.target.querySelector('input').value.trim(); if (!v) return h.toast('צריך לכתוב שם'); put(KEY, v); naming = false; h.render(); down(); root.querySelector('.chat__send textarea')?.focus(); }
  });
  root.addEventListener('input', e => { if (e.target.closest('.chat__send')) { draft = e.target.value; grow(e.target); } });
  const toggle = el => { const id = el.closest('[data-note]').dataset.note, at = low(); open = open === id ? '' : id; redraw('.chat__talk', talk()); if (at) down(); root.querySelector(`[data-note="${CSS.escape(id)}"] .chat__b`)?.focus({ preventScroll: true }); };
  root.addEventListener('keydown', e => {
    if (e.target.closest('.chat__send') && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); send(); }
    if (e.target.matches('.mine .chat__b') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(e.target); }
  });
  root.addEventListener('click', async e => {
    if (!e.target.closest('.chat')) return;
    if (e.target.closest('[data-note-rename]')) { naming = true; h.render(); down(); root.querySelector('#chat-name')?.focus(); return; }
    if (e.target.closest('[data-note-old]')) { const t = document.documentElement.scrollHeight - scrollY; limit += 200; redraw('.chat__talk', talk()); scrollTo(0, document.documentElement.scrollHeight - t); return; }
    const d = e.target.closest('[data-note-del]');
    if (d && !busy) { busy = true; try { await h.remove('notes', d.dataset.noteDel); open = ''; drawTalk(); h.toast('ההערה נמחקה. אפשר לשחזר ב"דברים שנמחקו"'); } catch { h.toast('המחיקה לא הצליחה. נסה שוב'); } finally { busy = false; } return; }
    const m = e.target.closest('.mine .chat__b'); if (m && !String(getSelection())) toggle(m);
  });

  // ב"עוד": כמה הערות חדשות, ומה נכתב אחרון
  const row = BP.more.find(n => n.view === 'notes');
  if (row) Object.defineProperty(row, 'sub', { get: () => { const l = list(), n = l[l.length - 1]; if (!n) return 'כותבים הערות לכל המנהלים, כמו בקבוצה'; const s = get(SEEN), k = l.filter(x => x.by !== me() && (!s || new Date(x.created_at) > new Date(s))).length; return `${k ? (k === 1 ? 'הערה חדשה · ' : `${k} הערות חדשות · `) : ''}${n.name}: ${String(n.text).replace(/\s+/g, ' ').slice(0, 60)}`; } });
})();
