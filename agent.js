// הסוכן, המסך: מה צריך טיפול בכל העסק, שאלות, תזכורות, והפעולה הבאה מוכנה. שום דבר לא משתנה ולא נשלח בלי לחיצה של הבעלים
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, A = App.agent, kit = App.kit, { esc, icon, money } = h, { fmt } = A, root = document.getElementById('app');
  const rows = t => h.rows[t] || [], byId = (t, id) => rows(t).find(r => r.id === id), NEVER = '9999-12-31', SHOW = 4;
  const GROUPS = [['note', 'תזכורות'], ['msg', 'מחכים לתשובה שלך'], ['orders', 'הזמנות ומשלוחים'], ['goods', 'סחורה ומלאי'], ['money', 'כסף וגביה'], ['fix', 'פרטים להשלמה']];
  const CHIPS = ['מה הכי דחוף?', 'מי מחכה לתשובה?', 'מי חייב לי?', 'מה יוצא השבוע?', 'כמה נשאר במלאי?', 'מה קרה היום?', 'מי עוד לא הזמין?'];
  let sure = '', later = '', wide = new Set(), offOpen = false, oldOpen = false, busy = false, draft = '', talk = null;
  const here = () => /^#\/x\/agent/.test(location.hash), paint = () => { const y = scrollY; h.render(); scrollTo(0, y); };
  const oops = e => h.toast(navigator.onLine === false || /fetch|network/i.test(e?.message || '') ? 'אין קליטה. שום דבר לא השתנה, נסה שוב' : 'זה לא נשמר. נסה שוב');
  const waBtn = (href, text = 'וואטסאפ', key = '') => `<a class="btn btn--sm agt__wa" target="_blank" rel="noopener" ${key ? `data-agt-wa="${esc(key)}"` : ''} href="${esc(href)}">${icon('chat')}<span>${esc(text)}</span></a>`;

  // מה בדיוק יקרה אחרי האישור
  function warn(o, v) {
    const c = byId('customers', o.customer) || {}, l = [];
    if (v === 'אושרה') { l.push(App.linesText(o.lines)); if (o.total) l.push(`סה״כ ${money(o.total, o.currency)}`); if (kit.lackSum(o)) l.push(`חסר במלאי ${fmt(kit.lackSum(o))}, ואפשר לאשר בכל זאת`); l.push(!h.live || !c.email ? 'לא יישלח מייל ללקוח' : 'ללקוח יישלח מייל שההזמנה אושרה'); }
    if (v === 'מוכנה') { const n = (o.lines || []).filter(x => !x.d).length; if (n) l.push(`${n === 1 ? 'שורה אחת' : `${n} שורות`} עוד לא סומנו כארוזות`); }
    return l;
  }
  const askBox = (o, v, from) => `<div class="agt__sure"><b>${esc({ 'אושרה': 'לאשר את', 'באריזה': 'להתחיל לארוז את', 'מוכנה': 'לסמן שמוכנה' }[v])} ${esc(o.number)} של ${esc(A.who(o))}?</b>${warn(o, v).map(x => `<p>${esc(x)}</p>`).join('')}<div class="agt__b"><button type="button" class="btn btn--primary btn--sm" data-agt="do" data-id="${esc(o.id)}" data-was="${esc(from)}" data-v="${esc(v)}">${icon('check')}<span>כן</span></button><button type="button" class="btn btn--ghost btn--sm" data-agt="no"><span>לא עכשיו</span></button></div></div>`;
  function card(t) {
    const o = t.order && byId('orders', t.order), k = esc(t.key);
    const go = t.href ? `<a class="btn btn--sm ${t.act || t.wa ? 'btn--ghost' : 'btn--primary'}" ${t.out ? 'target="_blank" rel="noopener" ' : ''}href="${esc(t.href)}"><span>${esc(t.open)}</span></a>${t.copy ? `<button type="button" class="btn btn--ghost btn--sm" data-agt="copy" data-text="${esc(t.copy)}"><span>העתקת תשובה</span></button>` : ''}` : '';
    return `<article class="card set agt__t l${t.level}" data-key="${k}"><div><b>${esc(t.title)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div>
      ${sure === t.key && o && t.act ? askBox(o, t.act.v, o.status) : `<div class="agt__b">${t.note ? `<button type="button" class="btn btn--primary btn--sm" data-agt="done" data-id="${esc(t.note)}">${icon('check')}<span>בוצע</span></button>` : ''}${t.act ? `<button type="button" class="btn btn--primary btn--sm" data-agt="ask">${icon('check')}<span>${esc(t.act.label)}</span></button>` : ''}${t.wa ? waBtn(t.wa, t.waText || 'וואטסאפ', t.key) : ''}${go}${t.ans ? `<button type="button" class="btn btn--ghost btn--sm" data-agt="off" data-n="x" data-ans>${icon('check')}<span>עניתי</span></button>` : ''}<button type="button" class="btn btn--ghost btn--sm" data-agt="later" aria-expanded="${later === t.key}"><span>לדחות</span></button></div>
      ${later === t.key ? `<div class="agt__b agt__later"><button type="button" class="chip-btn" data-agt="off" data-n="1">${A.workday() === A.plus(A.today(), 1) ? 'למחר' : 'ליום ראשון'}</button><button type="button" class="chip-btn" data-agt="off" data-n="7">לעוד שבוע</button>${t.note || t.ans ? '' : '<button type="button" class="chip-btn" data-agt="off" data-n="x">לא צריך</button>'}</div>` : ''}`}</article>`;
  }
  const answer = a => { const o = a.act?.kind === 'status' && byId('orders', a.act.id); return `<div class="agt__a" role="status"><b>${esc(a.text)}</b>${a.sub ? `<p>${esc(a.sub)}</p>` : ''}${o ? warn(o, a.act.v).map(x => `<p>${esc(x)}</p>`).join('') : ''}
    ${a.act ? `<div class="agt__b"><button type="button" class="btn btn--primary btn--sm" ${o ? `data-agt="do" data-id="${esc(o.id)}" data-was="${esc(a.act.from)}" data-v="${esc(a.act.v)}"` : 'data-agt="keep"'}>${icon('check')}<span>${esc(a.act.label)}</span></button><button type="button" class="btn btn--ghost btn--sm" data-agt="hush"><span>ביטול</span></button></div>` : ''}
    ${a.list?.length ? `<ul>${a.list.map(x => `<li>${x.href ? `<a href="${esc(x.href)}">` : '<span>'}<b>${esc(x.a)}</b>${x.b ? `<small>${esc(x.b)}</small>` : ''}${x.href ? '</a>' : '</span>'}</li>`).join('')}</ul>` : ''}
    ${!a.act && (a.links?.length || a.wa) ? `<div class="agt__b">${(a.links || []).map(x => `<a class="btn btn--ghost btn--sm" href="${esc(x.href)}"><span>${esc(x.label)}</span></a>`).join('')}${a.wa ? waBtn(a.wa, a.waText) : ''}</div>` : ''}</div>`; };

  const screen = () => {
    if (h.role === 'packer') return h.top('הסוכן');
    const list = A.all(), open = list.filter(t => !t.off), off = list.filter(t => t.off), hot = open.filter(t => !t.level).length, main = open.filter(t => t.level < 3).length, minor = open.length - main, d = A.today(), old = A.silent(), suk = A.sukkot(), owe = kit.debtTotals(), week = A.going(0, 6);
    const next = rows('agent_notes').filter(n => !n.done && A.ymd(n.date) > d).sort((a, b) => a.date.localeCompare(b.date));
    return `${h.top('הסוכן', '', '#/')}<div class="agt">
      <section class="agt__sum"><div class="agt__hi"><img class="agt-pic" src="agent.svg" alt="" width="92" height="92"><div><b>${main ? main === 1 ? 'דבר אחד מחכה לך' : `${main} דברים מחכים לך` : 'הכל מטופל'}</b>${hot ? `<strong>${hot === 1 ? 'אחד מהם דחוף' : `${hot} מהם דחופים`}</strong>` : ''}${minor ? `<small>${minor === 1 ? 'ועוד פרט קטן אחד להשלמה' : `ועוד ${minor} פרטים קטנים להשלמה`}</small>` : ''}</div></div>
        <dl><div><dt>יוצאות השבוע</dt><dd>${week.length}</dd></div><div><dt>נשאר לגבות</dt><dd>${owe.length ? owe.map(([c, v]) => `<span class="ltr">${esc(money(v, c))}</span>`).join(' ') : '<span class="ltr">₪0</span>'}</dd></div>${suk.n >= 0 ? `<div><dt>ימים עד ערב סוכות</dt><dd>${fmt(suk.n)}</dd></div>` : ''}</dl></section>
      <section class="card set agt__ask"><form data-agt-ask><label for="agt-q">שאל אותי, או תגיד לי מה לעשות</label><div><input id="agt-q" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="למשל: תזכיר לי מחר להתקשר לספק" value="${esc(draft)}"><button class="btn btn--primary" type="submit"><span>שלח</span></button></div></form>
        <div class="agt__chips">${CHIPS.map(c => `<button type="button" class="chip-btn" data-agt="chip">${esc(c)}</button>`).join('')}</div>
        ${talk ? `<div class="agt__talk"><p class="agt__q">${esc(talk.q)}</p><div class="agt__say"><img class="agt-pic" src="agent.svg" alt="" width="44" height="44">${answer(talk.a)}</div></div>` : ''}</section>
      ${GROUPS.map(([g, label]) => { const l = open.filter(t => t.group === g), show = wide.has(g) ? l : l.slice(0, SHOW); return l.length ? `<section class="section agt__g"><div class="section__head"><h2>${label}</h2><span class="muted">${l.length}</span></div><div class="agt__list">${show.map(card).join('')}</div>${l.length > SHOW ? `<button type="button" class="btn btn--ghost agt__more" data-agt="wide" data-g="${g}"><span>${wide.has(g) ? 'להציג פחות' : `עוד ${l.length - SHOW}`}</span></button>` : ''}</section>` : ''; }).join('')}
      ${old.length ? `<section class="section"><button type="button" class="card agt__fold" data-agt="old" aria-expanded="${oldOpen}"><span><b>לקוחות שעוד לא הזמינו</b><small>${old.length === 1 ? 'לקוח אחד שהזמין' : `${old.length} לקוחות שהזמינו`} בעונות קודמות</small></span><i>${oldOpen ? 'סגירה' : 'פתיחה'}</i></button>
        ${oldOpen ? `<div class="agt__list">${(wide.has('old') ? old : old.slice(0, 12)).map(x => `<article class="card set agt__t l3"><div><b>${esc(x.c.name)}</b><small>${esc([`ב־${x.y} לקח ${fmt(x.n)}`, x.c.city, !x.wa && 'אין טלפון בכרטיס'].filter(Boolean).join(' · '))}</small></div><div class="agt__b">${x.wa ? waBtn(x.wa) : `<a class="btn btn--ghost btn--sm" href="#/t/customers/${esc(x.c.id)}/edit"><span>להוסיף טלפון</span></a>`}<a class="btn btn--ghost btn--sm" href="${esc(x.href)}"><span>הזמנה חדשה</span></a></div></article>`).join('')}</div>${old.length > 12 && !wide.has('old') ? `<button type="button" class="btn btn--ghost agt__more" data-agt="wide" data-g="old"><span>עוד ${old.length - 12}</span></button>` : ''}` : ''}</section>` : ''}
      ${next.length ? `<section class="section"><div class="section__head"><h2>תזכורות לימים הבאים</h2></div><div class="card agt__rows">${next.map(n => `<div><span><b>${esc(n.text)}</b><small>${esc(A.day(A.ymd(n.date)))}</small></span><button type="button" class="btn btn--ghost btn--sm" data-agt="done" data-id="${esc(n.id)}"><span>הסרה</span></button></div>`).join('')}</div></section>` : ''}
      <section class="card set agt__mor" data-morning hidden></section>
      <a class="card agt__fold agt__con" href="#/x/connect"><span><b>חיבור למייל ולוואטסאפ</b><small>${[['agent_mail', 'המייל'], ['agent_wa_state', 'הוואטסאפ']].map(([t, n]) => `${n} ${rows(t).length ? 'מחובר' : 'עוד לא מחובר'}`).join(' · ')}</small></span><i>פתיחה</i></a>
      ${off.length ? `<section class="section"><button type="button" class="card agt__fold" data-agt="offs" aria-expanded="${offOpen}"><span><b>מה שנדחה</b><small>${off.length === 1 ? 'דבר אחד' : `${off.length} דברים`}</small></span><i>${offOpen ? 'סגירה' : 'פתיחה'}</i></button>${offOpen ? `<div class="card agt__rows">${off.map(t => `<div data-key="${esc(t.key)}"><span><b>${esc(t.title)}</b><small>${t.off === NEVER ? 'סומן שלא צריך' : `יחזור ב${esc(A.day(t.off))}`}</small></span><button type="button" class="btn btn--ghost btn--sm" data-agt="back"><span>להחזיר</span></button></div>`).join('')}</div>` : ''}</section>` : ''}</div>`;
  };

  // ---------- פעולות ----------
  const mark = (key, until) => { const m = rows('agent_marks').filter(x => x.key === key).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0]; return h.save('agent_marks', { ...(m || {}), key, until }); };
  async function move(id, from, v) {
    const o = byId('orders', id); if (!o) return h.toast('ההזמנה לא נמצאה');
    if (o.status !== from) { sure = ''; talk = null; paint(); return h.toast(`ההזמנה כבר בשלב: ${o.status}`); }
    const copy = JSON.parse(JSON.stringify(o)), stop = App.beforeStatus?.('orders', copy, v); if (stop) return h.toast(stop); // עותק, כדי שאם השמירה נכשלת שום דבר לא משתנה
    delete copy._sample; await h.save('orders', { ...copy, status: v });
    sure = ''; talk = null; paint(); h.toast(`${o.number}: ${v}`);
  }
  function say(q) { q = q.trim(); if (!q) return root.querySelector('#agt-q')?.focus(); const a = A.ask(q); talk = { q, a: a || { text: 'לא הבנתי את השאלה' } }; draft = ''; document.activeElement?.blur(); paint(); root.querySelector('.agt__talk')?.scrollIntoView({ block: 'nearest' }); }
  root.addEventListener('submit', e => { if (!e.target.matches('[data-agt-ask]')) return; e.preventDefault(); say(e.target.querySelector('input').value); });
  root.addEventListener('input', e => { if (e.target.id === 'agt-q') draft = e.target.value; });
  root.addEventListener('click', async e => {
    if (!here()) return;
    const w = e.target.closest('[data-agt-wa]');
    if (w) { const key = w.dataset.agtWa; try { await mark(key, A.plus(A.today(), 3)); setTimeout(() => { if (here()) { paint(); h.toast('אם זה לא ייסגר, אזכיר שוב בעוד 3 ימים', async () => { await mark(key, '').catch(oops); paint(); }); } }, 500); } catch { h.toast('הוואטסאפ נפתח, אבל הדחייה לא נשמרה'); } return; }
    const b = e.target.closest('[data-agt]'); if (!b || busy) return;
    const k = b.dataset.agt, key = b.closest('[data-key]')?.dataset.key, flip = (s, x) => s.has(x) ? s.delete(x) : s.add(x);
    if (k === 'chip') return say(b.textContent);
    if (k === 'ask') { sure = key; later = ''; return paint(); }
    if (k === 'copy') return h.toast(await App.copy(b.dataset.text) ? 'התשובה הועתקה. מדביקים אותה במייל' : 'ההעתקה נכשלה. לחץ שוב');
    if (k === 'no') { sure = ''; return paint(); }
    if (k === 'hush') { talk = null; return paint(); }
    if (k === 'later') { later = later === key ? '' : key; return paint(); }
    if (k === 'wide') { flip(wide, b.dataset.g); return paint(); }
    if (k === 'offs') { offOpen = !offOpen; return paint(); }
    if (k === 'old') { oldOpen = !oldOpen; return paint(); }
    busy = true; b.disabled = true;
    try {
      if (k === 'do') await move(b.dataset.id, b.dataset.was, b.dataset.v);
      if (k === 'keep') { const { text, date } = talk.a.act; await h.save('agent_notes', { text, date, done: false }); talk = null; paint(); h.toast(date === A.today() ? 'נוסף לרשימה של היום' : `אזכיר ב${A.day(date)}`); }
      if (k === 'done') { const n = byId('agent_notes', b.dataset.id); await h.save('agent_notes', { ...n, done: true }); paint(); h.toast('ירד מהרשימה', async () => { await h.save('agent_notes', { ...byId('agent_notes', n.id), done: false }).catch(oops); paint(); }); }
      if (k === 'off') { const n = b.dataset.n; await mark(key, n === 'x' ? NEVER : n === '1' ? A.workday() : A.plus(A.today(), +n)); later = ''; paint(); h.toast(b.dataset.ans != null ? 'סומן שענית' : n === 'x' ? 'לא אזכיר את זה יותר' : n === '1' ? `אזכיר ב${A.day(A.workday())}` : 'אזכיר בעוד שבוע', async () => { await mark(key, '').catch(oops); paint(); }); }
      if (k === 'back') { await mark(key, ''); paint(); }
    } catch (x) { oops(x); } finally { busy = false; b.disabled = false; }
  });

  // ---------- בראש דף הבית ----------
  const top = App.homeTop;
  const homeCard = () => { const l = A.all().filter(t => !t.off && t.level < 3), hot = l.some(t => !t.level); return `<a class="agt-home" href="#/x/agent"><img class="agt-pic" src="agent.svg" alt="" width="64" height="64"><span><b>הסוכן</b><small>${l.length ? `${esc(l[0].title)}${l.length > 1 ? `, ועוד ${l.length - 1}` : ''}` : 'הכל מטופל'}</small></span><i class="${hot ? 'hot' : ''}">${l.length || icon('check')}</i></a>`; };
  // תקלה בסוכן, או קובץ ישן שנשאר בדפדפן אחרי עדכון, אף פעם לא עוצרת את המערכת
  const safe = (f, instead) => { try { return f(); } catch (e) { console.warn('agent', e); return instead(); } };
  App.homeTop = () => safe(homeCard, () => '') + (top ? top() : '');
  App.view('agent', () => safe(screen, () => `${h.top('הסוכן', '', '#/')}<div class="empty"><b>המערכת מתעדכנת</b>סגור ופתח אותה שוב בעוד כמה דקות.</div>`));
})();
