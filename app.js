// מנוע המערכות של קלוד לעצלנים.
// קורא את window.BLUEPRINT (blueprint.js) ובונה ממנו מערכת מלאה, מובייל פירסט:
// דשבורד, רשימות עם חיפוש וסינון, לוח עמודות, כרטיס פרטים, טפסים, הגדרות וייצוא לאקסל.
// עם Supabase (config.js): כניסה במייל ושמירה בענן לפי צוות. בלי Supabase: מצב הדגמה בדפדפן.
// ?preview=1&theme=<סגנון> מציג את המערכת עם נתוני הדוגמה, בלי לשמור (משמש את blueprint.html).
(function () {
  'use strict';
  const BP = window.BLUEPRINT;
  const CFG = window.APP_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  const Q = new URLSearchParams(location.search);
  const PREVIEW = Q.has('preview') && !/github\.io$/.test(location.hostname);
  const STORE_KEY = 'lazy-app:' + BP.id;
  const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  const root = document.getElementById('app');
  // מה הגיע בכתובת מהקישור במייל (לפני שהספרייה של הענן מנקה אותה)
  const LINK_HASH = location.hash || '';
  const LINK_ERR = /error_code=|error=/.test(LINK_HASH) ? (/otp_expired|expired/.test(LINK_HASH) ? 'expired' : 'bad') : '';
  if (LINK_ERR) history.replaceState(null, '', location.pathname + location.search);

  const THEMES = {
    'clean-pro': { label: 'נקי ומקצועי', sw: ['#F4F5F7', '#FFFFFF', '#111827', '#2563EB'] },
    'bold-dark': { label: 'כהה ונועז', sw: ['#0C0C0F', '#18181D', '#F4F4F6', '#FFE14D'] },
    'soft-air': { label: 'רך ואוורירי', sw: ['#EEECF5', '#FFFFFF', '#1F1C2E', '#5B5BD6'] },
    'photo-immersive': { label: 'חווייתי ותמונתי', sw: ['#0E1714', '#1D3A30', '#F3F6F4', '#FFFFFF'] },
    'playful-blocks': { label: 'צבעוני ושמח', sw: ['#FFF9EF', '#FFE48A', '#E3DAFF', '#1C1B1F'] },
    'school-soft': { label: 'סגול ורך', sw: ['#F3F1FB', '#FFFFFF', '#1E1B3A', '#6C4CF1'] }
  };
  // מין דקדוקי של פריט בטבלה: gender: 'f' או 'm' ב-blueprint.js. בלי הגדרה, ניחוש לפי האות האחרונה (ה = נקבה)
  const fem = t => (t && t.gender) ? t.gender === 'f' : /ה$/.test((t && t.item) || '');
  const g = (t, m, f) => (fem(t) ? f : m);

  // ---------- אייקונים ----------
  const ICONS = {
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14.6A6.5 6.5 0 0 1 21.5 20"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-2.5z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 13h2M3 10h18"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 6.2l2.1 2.1M17.7 15.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 17.8l2.1-2.1M17.7 8.3l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    phone: '<path d="M5 4h3l1.5 4.5-2 1.2a11 11 0 0 0 6.8 6.8l1.2-2L20 16v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    chat: '<path d="M4 12a8 8 0 1 1 3.3 6.5L4 20l1.3-3.5A7.9 7.9 0 0 1 4 12z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
    rows: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><rect x="3" y="11" width="18" height="5" rx="1.5"/><path d="M3 20h18"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    map: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M5 18l5-5 3 3 3-3 4 4"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    structure: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="8.5" y="14" width="7" height="7" rx="2"/><path d="M6.5 10v2h11v-2M12 12v2"/>'
  };
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.list}</svg>`;

  // ---------- כלים ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const digits = s => String(s || '').replace(/\D/g, '');
  const intl = s => { if (/^\s*(\+|00)/.test(s || '')) return digits(s).replace(/^00/, ''); let d = digits(s); if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };
  const CUR = { 'שקל': 'ILS', 'דולר': 'USD', 'אירו': 'EUR', 'ליש״ט': 'GBP' };
  const money = (n, c) => (n === '' || n == null || isNaN(+n)) ? '' : new Intl.NumberFormat('en-US', { style: 'currency', currency: CUR[c] || 'ILS', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(+n);
  const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = iso => Math.round((dayStart(iso) - dayStart(new Date())) / 864e5);
  function relDay(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const diff = dayDiff(d);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'מחר';
    if (diff === -1) return 'אתמול';
    return d.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  const timeOf = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const pad = n => String(n).padStart(2, '0');
  const toLocalInput = iso => { const d = new Date(iso); if (isNaN(d)) return ''; return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function resolveSampleDate(v, type) {
    if (typeof v !== 'string') return v;
    const m = v.match(/^(today|[+-]\d+d)(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (!m) return v;
    const d = new Date();
    if (m[1] !== 'today') d.setDate(d.getDate() + parseInt(m[1], 10));
    if (m[2]) d.setHours(+m[2], +m[3], 0, 0); else d.setHours(9, 0, 0, 0);
    return type === 'date' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : d.toISOString();
  }
  function onColor(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length < 6) return '#ffffff';
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 0.45 ? '#111111' : '#ffffff';
  }
  const initials = s => /^(הזמנה|משאית) \d+$/.test(s || '') ? s.slice(6) : /^[A-Z]{1,3}\d+$/i.test(s || '') ? s : String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');
  const T = id => BP.tables.find(t => t.id === id);
  const F = (t, id) => t.fields.find(f => f.id === id);
  const statusField = t => t.status ? F(t, t.status) : t.fields.find(f => f.type === 'status');
  const optList = f => (f.options || []).map(o => (typeof o === 'string' ? { v: o } : o));
  const optColor = (f, v) => { const o = optList(f).find(x => x.v === v); return `var(--c-${(o && o.color) || 'gray'})`; };
  // סטטוס "סגור": מסומן done בקובץ המבנה, ואם לא, לפי המילים המקובלות
  const isDone = (f, v) => { if (!f || !v) return false; const o = optList(f).find(x => x.v === v); if (o && 'done' in o) return Boolean(o.done); return /הושלמ|הושלם|נסגר|סגור|שולם|בוטל|הסתיים|בוצע/.test(v); };
  // סטטוס מבוטל לא מופיע ב"בימים הקרובים": מסומן cancelled בקובץ המבנה, ואם לא, לפי המילה "בוטל"
  const isCancelled = (f, v) => { if (!f || !v) return false; const o = optList(f).find(x => x.v === v); if (o && 'cancelled' in o) return Boolean(o.cancelled); return /בוטל/.test(v); };

  // ---------- נתונים ----------
  let DB = { rows: {}, settings: {} };
  let sb = null;
  let ws = null; // הסביבה של העסק בענן
  let session = null;
  // owner רואה הכל. packer (עובד אריזה) מקבל רק את מסך האריזה, ובענן גם הנתונים שמגיעים אליו הם בלי מחירים
  let role = !LIVE && sessionStorage.getItem('kobin-role') === 'packer' && !PREVIEW ? 'packer' : 'owner';

  // מידע אמיתי של העסק, כמו מחירון: real: true על טבלה ב-tables, או על שורה אחת ב-samples.
  // הוא לא מסומן כדוגמה, לא נמחק עם הדוגמאות, ונכנס גם לענן. בלי הסימון הזה כל שורה היא דוגמה.
  const isReal = (t, r) => Boolean('real' in r && !F(t, 'real') ? r.real : t.real);
  function seedTable(t) {
    return (BP.samples?.[t.id] || []).map((r, i) => {
      const real = isReal(t, r);
      const row = { ...r, id: r.id || (real ? `${t.id}-${i + 1}` : uid()), created_at: new Date(Date.now() - i * 36e5).toISOString(), _sample: true };
      if (real) delete row._sample;
      if (!F(t, 'real')) delete row.real;
      for (const f of t.fields) if ((f.type === 'date' || f.type === 'datetime') && row[f.id]) row[f.id] = resolveSampleDate(row[f.id], f.type);
      return row;
    });
  }
  const seedRows = () => Object.fromEntries(BP.tables.map(t => [t.id, seedTable(t)]));
  const realRows = t => seedTable(t).filter(r => !r._sample);

  // מכניס למערכת מידע אמיתי שעוד לא נכנס, ומחזיר את מה שנוסף (או null כשאין מה לעשות).
  // כל שורה נכנסת פעם אחת בלבד, לפי settings.realLoaded: מה שבעל העסק שינה או מחק במסך לא חוזר.
  function addReal(db, cloud) {
    const loaded = { ...db.settings.realLoaded };
    const added = [];
    let changed = false;
    for (const t of BP.tables) {
      const before = loaded[t.id];
      const fresh = realRows(t).filter(r => !(before || []).includes(r.id));
      if (!fresh.length) continue;
      changed = true;
      const list = db.rows[t.id] || (db.rows[t.id] = []);
      const managed = !before && list.some(r => !r._sample); // בעל העסק כבר מילא את הטבלה בעצמו
      for (const r of fresh) {
        const row = cloud ? cloudRow(t, r) : r;
        const at = list.findIndex(x => x.id === row.id);
        if (at >= 0) { if (list[at]._sample) list[at] = row; } // סומן כאמיתי אחרי שכבר נטען כדוגמה
        else if (!managed) { list.push(row); added.push({ table: t.id, row }); }
      }
      loaded[t.id] = [...(before || []), ...fresh.map(r => r.id)];
    }
    return changed ? { loaded, added } : null;
  }

  // בענן כל מזהה הוא uuid. הוא נגזר מהעסק, מהטבלה ומהמזהה בתוכנית, ולכן אותה שורה לא נכנסת פעמיים
  function cloudId(tableId, id) {
    const s = `${ws.id}|${tableId}|${id}`;
    let hex = '';
    for (let k = 0; k < 4; k++) {
      let h = 0x811c9dc5 ^ Math.imul(k + 1, 0x9e3779b1);
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      hex += ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
    }
    return hex.replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, '$1-$2-8$3-a$4-$5');
  }
  function cloudRow(t, r) {
    const row = { ...r, id: cloudId(t.id, r.id) };
    for (const f of t.fields) {
      if (f.type !== 'relation' || !row[f.id]) continue;
      row[f.id] = realRows(T(f.table)).some(x => x.id === row[f.id]) ? cloudId(f.table, row[f.id]) : ''; // הדוגמאות לא עולות לענן
    }
    return row;
  }

  const Demo = {
    load() {
      if (PREVIEW) return { rows: seedRows(), settings: {} };
      let s = null;
      try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { /* ריק */ }
      const isNew = !(s && s.rows);
      if (isNew) s = { rows: seedRows(), settings: {} };
      const real = addReal(s);
      if (real) s.settings.realLoaded = real.loaded;
      if (isNew || real) Demo.persist(s);
      return s;
    },
    persist(s = DB) {
      if (PREVIEW) return true;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); return true; } catch { return false; }
    }
  };

  const api = {
    async save(tableId, row) {
      const now = new Date().toISOString();
      const list = DB.rows[tableId] || (DB.rows[tableId] = []);
      const existing = list.find(r => r.id === row.id);
      const clean = { ...row, updated_at: now };
      if (App.stamp) App.stamp(tableId, clean, existing);
      if (!clean.id) clean.id = uid();
      if (!existing) clean.created_at = clean.created_at || now;
      App.mine?.(clean.id);
      if (LIVE) {
        const { id, created_at, updated_at, _sample, ...data } = clean;
        const { error } = await sb.from('records').upsert({ id, workspace_id: ws.id, table_name: tableId, data, updated_at: now, ...(!existing && row.created_at ? { created_at: row.created_at } : {}) }); // רשומה משוחזרת חוזרת עם השעה המקורית שלה
        if (error) throw error;
      }
      if (existing) Object.assign(existing, clean); else list.unshift(clean);
      if (!LIVE && !Demo.persist()) throw new Error('הדפדפן לא הצליח לשמור. אולי התמונה גדולה מדי.');
      if (!existing && tableId !== 'trash') for (const x of (DB.rows.trash || []).filter(x => x.row?.id === clean.id)) await api.remove('trash', x.id).catch(() => {}); // חזרה מהמחיקה
      return clean;
    },
    async remove(tableId, id) {
      // קודם נשמר עותק ב"דברים שנמחקו", ורק אחר כך מוחקים. אם העותק לא נשמר, לא מוחקים
      const row = tableId !== 'trash' && (DB.rows[tableId] || []).find(r => r.id === id);
      const kept = row && !row._sample && await api.save('trash', { t: tableId, row: { ...row }, at: new Date().toISOString() });
      App.mine?.(id);
      if (LIVE) { const { error } = await sb.from('records').delete().eq('id', id); if (error) { if (kept) await api.remove('trash', kept.id).catch(() => {}); throw error; } }
      DB.rows[tableId] = (DB.rows[tableId] || []).filter(r => r.id !== id);
      if (!LIVE) Demo.persist();
    },
    async saveSettings(patch) {
      Object.assign(DB.settings, patch);
      if (LIVE) { const { error } = await sb.from('workspaces').update({ settings: DB.settings }).eq('id', ws.id); if (error) throw error; }
      else Demo.persist();
    },
    async uploadPhoto(file) {
      return shrink(file, 800);
    }
  };

  function shrink(file, max) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // ---------- ערכת נושא ----------
  function applyTheme() {
    const theme = Q.get('theme') || DB.settings.theme || BP.style || 'clean-pro';
    document.documentElement.dataset.theme = THEMES[theme] ? theme : 'clean-pro';
    const accent = DB.settings.accent || BP.styleAccents?.[theme] || BP.brand?.accent;
    const st = document.documentElement.style;
    if (accent) { st.setProperty('--accent', accent); st.setProperty('--on-accent', onColor(accent)); }
    else { st.removeProperty('--accent'); st.removeProperty('--on-accent'); }
    if (BP.cover) st.setProperty('--cover', `url("${BP.cover}")`);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  }

  // ---------- תצוגת ערכים ----------
  const titleOf = (t, r) => (r && display(t, F(t, t.title), r[t.title], r)) || '(ללא שם)';
  function display(t, f, v, r) {
    if (v === '' || v == null) return '';
    switch (f.type) {
      case 'money': return money(v, r && r.currency);
      case 'lines': return App.linesText ? App.linesText(v) : '';
      case 'date': return relDay(v);
      case 'datetime': return `${relDay(v)}, ${timeOf(v)}`;
      case 'checkbox': return v ? 'כן' : 'לא';
      case 'relation': { const rt = T(f.table); const rr = (DB.rows[f.table] || []).find(x => x.id === v); return rr ? titleOf(rt, rr) : ''; }
      default: return String(v);
    }
  }
  const statusChip = (f, v) => v ? `<span class="status" style="--c:${optColor(f, v)}">${esc(v)}</span>` : '';

  function itemHtml(t, r, compact) {
    const sf = statusField(t);
    const sub = t.subtitle ? display(t, F(t, t.subtitle), r[t.subtitle]) : '';
    const df = t.date ? F(t, t.date) : null;
    const mf = t.money ? F(t, t.money) : null;
    const photoF = t.fields.find(f => f.type === 'photo');
    const av = photoF && r[photoF.id] ? `<img src="${esc(r[photoF.id])}" alt="">` : esc(initials(titleOf(t, r)));
    const when = df && r[df.id] ? display(t, df, r[df.id]) : '';
    const late = df && r[df.id] && dayDiff(r[df.id]) < 0 && sf && !isDone(sf, r[sf.id]);
    return `<a class="item" href="#/t/${t.id}/${esc(r.id)}">
      ${compact ? '' : `<span class="item__av">${av}</span>`}
      <span class="item__main"><b>${esc(titleOf(t, r))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${App.itemNote && App.itemNote(t.id, r) ? `<small class="at">${esc(App.itemNote(t.id, r))}</small>` : ''}${compact && when ? `<small>${esc(when)}</small>` : ''}</span>
      <span class="item__end">${!compact && sf && !App.groups?.[t.id] ? statusChip(sf, r[sf.id]) : ''}${mf && r[mf.id] ? `<span class="money ltr">${esc(money(r[mf.id], r.currency))}</span>` : ''}${!compact && when && !(App.itemNote && ['loads', 'pallets', 'payments', 'intake'].includes(t.id)) ? `<small style="${late ? 'color:var(--c-red)' : ''}">${esc(when)}</small>` : ''}</span>
    </a>`;
  }

  // ---------- ניווט ----------
  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, query] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    return { parts, params: new URLSearchParams(query || '') };
  }
  // מסכים מיוחדים שלא נכנסו לסרגל (מהשני והלאה) מופיעים בראש "עוד"
  const moreViews = () => BP.more;
  function navHtml(active) {
    const items = role === 'packer' ? BP.nav.filter(i => ['loads', 'x-sort', 'x-ships'].includes(i.key)).concat({ href: '#/x/pack', icon: 'box', label: 'אריזה', key: 'x-pack' }, { href: '#/t/pallets', icon: 'box', label: 'משטחים', key: 'pallets' }) : BP.nav;
    return `<nav class="nav" aria-label="ניווט">${items.map(i => `<a href="${i.href}" class="${i.key === active ? 'on' : ''}${i.wide ? ' wide' : ''}" aria-label="${esc(i.label)}">${icon(i.icon)}<span>${esc(i.label)}</span></a>`).join('')}</nav>`;
  }
  const topHtml = (title, sub, back) => `<header class="top">
      ${back ? `<a class="icon-btn" href="${back}" aria-label="חזרה">${icon('back')}</a>` : ''}
      <div class="top__title"><h1>${esc(title)}</h1>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      ${back || role === 'packer' ? '' : `<a class="avatar" href="#/settings" aria-label="הגדרות">${esc(initials(DB.settings.owner || BP.owner || 'א'))}</a>`}
    </header>`;
  const fabHtml = t => t ? `<a class="fab" href="#/t/${t.id}/new">${icon('plus')}${esc(t.addLabel || `${t.item} ${g(t, 'חדש', 'חדשה')}`)}</a>` : '';

  // ---------- מסכים ----------
  const views = {};
  const ui = { search: {}, filter: {}, mode: {} };

  views.home = () => {
    const name = DB.settings.owner || BP.owner || '';
    const hour = new Date().getHours();
    const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
    const dash = BP.dashboard || {};
    const kpis = (dash.kpis || []).slice(0, 4).map(k => `<div class="kpi"><b>${kpiValue(k)}</b><span>${esc(k.label)}</span></div>`).join('');
    const focusT = dash.focus ? T(dash.focus.table) : null;
    const focusRows = focusT ? filterWhere(DB.rows[focusT.id] || [], dash.focus.where).slice(0, 4) : [];
    const up = dash.upcoming ? T(dash.upcoming.table) : null;
    const upSf = up && statusField(up);
    const upRows = up ? (DB.rows[up.id] || []).filter(r => { if (upSf && isCancelled(upSf, r[upSf.id])) return false; const d = r[dash.upcoming.field]; if (!d) return false; const dd = dayDiff(d); return dd >= 0 && dd <= (dash.upcoming.days || 7); }).sort((a, b) => new Date(a[dash.upcoming.field]) - new Date(b[dash.upcoming.field])).slice(0, 6) : [];
    const theme = document.documentElement.dataset.theme;
    const header = theme === 'photo-immersive'
      ? `<div class="cover"><h1>${esc(hello)},<br><b>${esc(name)}</b></h1><p>${esc(DB.settings.name || BP.name)}</p></div>`
      : `<div class="greet"><h1>${esc(hello)}${name ? ', ' + esc(name) : ''}</h1><p>${esc(new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>`;
    return `${theme === 'photo-immersive' ? '' : topHtml(DB.settings.name || BP.name)}
      ${header}
      ${App.homeTop ? App.homeTop() : ''}
      <div class="kpis">${kpis}</div>
      ${BP.quick.length ? `<div class="quick">${BP.quick.map(q => `<a class="chip-btn" href="${q.href}">${icon(q.icon || 'plus')}${esc(q.label)}</a>`).join('')}</div>` : ''}
      ${App.homeExtra ? App.homeExtra() : ''}
      ${focusT ? `<section class="section"><div class="section__head"><h2>${esc(dash.focus.label || 'מחכה לטיפול')}</h2><a href="#/t/${focusT.id}">הכל</a></div>
        <div class="list">${focusRows.length ? focusRows.map(r => itemHtml(focusT, r)).join('') : `<div class="empty"><b>אין כרגע מה לטפל</b>הכל מטופל. כל הכבוד.</div>`}</div></section>` : ''}
      ${up ? `<section class="section"><div class="section__head"><h2>לו״ז לימים הקרובים</h2><a href="#/t/${up.id}">הכל</a></div>
        <div class="list">${upRows.length ? upRows.map(r => itemHtml(up, r)).join('') : `<div class="empty"><b>היומן פנוי</b>אין כלום ב-${dash.upcoming.days || 7} הימים הקרובים.</div>`}</div></section>` : ''}`;
  };

  function filterWhere(rows, where) {
    if (!where) return rows;
    return rows.filter(r => Object.entries(where).every(([f, v]) => (Array.isArray(v) ? v.includes(r[f]) : r[f] === v)));
  }
  function kpiValue(k) {
    if (k.calc) return App[k.calc](DB.rows);
    let rows = filterWhere(DB.rows[k.table] || [], k.count && typeof k.count === 'object' ? k.count : k.where);
    if (k.period) {
      const t = T(k.table);
      const now = new Date();
      const when = r => new Date(r[t.date] || r.created_at);
      if (k.period === 'today') rows = rows.filter(r => dayDiff(when(r)) === 0);
      if (k.period === 'week') rows = rows.filter(r => { const d = dayDiff(when(r)); return d >= 0 && d < 7; });
      if (k.period === 'month') rows = rows.filter(r => { const d = when(r); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    }
    if (k.sum) return money(rows.reduce((a, r) => a + (+r[k.sum] || 0), 0)) || '₪0';
    return rows.length;
  }

  views.list = t => {
    const all = DB.rows[t.id] || [];
    const sf = statusField(t);
    const q = (ui.search[t.id] || '').trim();
    const fv = ui.filter[t.id] || '';
    const mode = ui.mode[t.id] || (t.board && document.documentElement.dataset.theme === 'bold-dark' ? 'board' : 'list');
    let rows = all;
    if (q) rows = rows.filter(r => t.fields.some(f => String(display(t, f, r[f.id], r) || '').includes(q)));
    const counts = sf ? Object.fromEntries(optList(sf).map(o => [o.v, rows.filter(r => r[sf.id] === o.v).length])) : {};
    const gr = App.groups?.[t.id]; // קבוצות ברשימה, למשל לקוחות מהארץ ומחו״ל, לפי האל״ף־בי״ת
    const listRows = !fv ? rows : gr ? rows.filter(r => gr.of(r) === fv) : rows.filter(r => r[sf.id] === fv);
    const sorted = gr ? [...listRows].sort((a, b) => titleOf(t, a).localeCompare(titleOf(t, b), 'he')) : sortRows(t, listRows);
    const body = mode === 'board' && sf
      ? `<div class="board">${optList(sf).map(o => { const col = sortRows(t, rows.filter(r => r[sf.id] === o.v)); return `<div class="col"><div class="col__head"><span class="dot" style="--c:var(--c-${o.color || 'gray'})"></span>${esc(o.v)}<em>${col.length}</em></div>${col.length ? col.map(r => itemHtml(t, r, true)).join('') : '<div class="empty">ריק</div>'}</div>`; }).join('')}</div>`
      : gr && sorted.length ? gr.names.map(n => [n, sorted.filter(r => gr.of(r) === n)]).filter(([, a]) => a.length).map(([n, a]) => `<section class="section grp" style="--g:${gr.colors[n]}"><div class="section__head"><h2>${esc(n)}</h2><b>${a.length}</b></div><div class="list">${a.map(r => itemHtml(t, r)).join('')}</div></section>`).join('')
      : `<div class="list">${sorted.length ? sorted.map(r => itemHtml(t, r)).join('') : emptyHtml(t, all.length > 0)}</div>`;
    return `${topHtml(t.label, `${all.length} ${all.length === 1 ? t.item : t.many || t.label}`)}
      <div class="search">${icon('search')}<input type="search" data-search="${t.id}" value="${esc(q)}" placeholder="חיפוש ב${esc(t.label)}" aria-label="חיפוש"></div>
      ${sf && !gr && mode !== 'board' ? `<div class="chips"><button class="chip-btn ${fv ? '' : 'on'}" data-filter="${t.id}" data-v="">הכל <em>${rows.length}</em></button>${optList(sf).map(o => `<button class="chip-btn ${fv === o.v ? 'on' : ''}" data-filter="${t.id}" data-v="${esc(o.v)}"><span class="dot" style="--c:var(--c-${o.color || 'gray'})"></span>${esc(o.v)} <em>${counts[o.v]}</em></button>`).join('')}</div>` : ''}
      ${gr ? `<div class="chips">${['', ...gr.names].map(n => `<button class="chip-btn ${n ? 'grp-chip' : ''} ${fv === n ? 'on' : ''}" ${n ? `style="--g:${gr.colors[n]}"` : ''} aria-pressed="${fv === n}" data-filter="${t.id}" data-v="${esc(n)}"><span>${esc(n.replace('לקוחות ', '') || 'הכל')}</span> <em>${n ? rows.filter(r => gr.of(r) === n).length : rows.length}</em></button>`).join('')}</div>` : ''}
      ${t.board && sf ? `<div class="toolbar"><small>${listRows.length} מוצגים</small><div class="seg-view"><button class="${mode === 'list' ? 'on' : ''}" data-mode="${t.id}" data-v="list">${icon('rows')}רשימה</button><button class="${mode === 'board' ? 'on' : ''}" data-mode="${t.id}" data-v="board">${icon('board')}לוח</button></div></div>` : ''}
      ${body}
      ${fabHtml(t)}`;
  };
  // סדר: קודם מה שפתוח ומתוכנן (הקרוב ביותר ראשון), אחר כך פתוח בלי תאריך, ובסוף מה שסגור או עבר (האחרון ראשון)
  function sortRows(t, rows) {
    const sf = statusField(t);
    const created = r => new Date(r.created_at).getTime();
    if (!t.date) return [...rows].sort((a, b) => created(b) - created(a));
    const rank = r => {
      const d = r[t.date] ? new Date(r[t.date]) : null;
      if (sf && isDone(sf, r[sf.id])) return 3;
      if (d && dayDiff(d) < 0) return 0;
      if (d) return 1;
      return 2;
    };
    return [...rows].sort((a, b) => {
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      const da = a[t.date] ? new Date(a[t.date]).getTime() : 0, db = b[t.date] ? new Date(b[t.date]).getTime() : 0;
      if (ra === 3) return (db || created(b)) - (da || created(a));
      if (ra === 2) return created(b) - created(a);
      return da - db;
    });
  }
  const emptyHtml = (t, filtered) => filtered
    ? `<div class="empty"><b>לא נמצא</b>נסו מילה אחרת או סינון אחר.</div>`
    : `<div class="empty"><b>עוד אין ${esc(t.label)}</b>כאן יופיעו כל ה${esc(t.label)}.<div class="btn-row"><a class="btn btn--primary" href="#/t/${t.id}/new">${icon('plus')}הוספת ${esc(t.item)}</a></div></div>`;

  views.detail = (t, id) => {
    const r = (DB.rows[t.id] || []).find(x => x.id === id);
    if (r && App.over[t.id + '/detail']) return App.over[t.id + '/detail'](r);
    if (!r) return `${topHtml('לא נמצא', '', `#/t/${t.id}`)}<div class="empty"><b>הרשומה לא קיימת</b>אולי היא נמחקה.</div>`;
    const sf = statusField(t);
    const phones = t.fields.filter(f => f.type === 'phone' && r[f.id]);
    const relPhones = t.fields.filter(f => f.type === 'relation' && r[f.id]).flatMap(f => { const rt = T(f.table); const rr = (DB.rows[f.table] || []).find(x => x.id === r[f.id]); return rr ? rt.fields.filter(x => x.type === 'phone' && rr[x.id]).map(x => rr[x.id]) : []; });
    const phone = phones[0] ? r[phones[0].id] : relPhones[0];
    const email = t.fields.find(f => f.type === 'email' && r[f.id]);
    const actions = [];
    if (phone) { actions.push(`<a class="action" href="tel:+${intl(phone)}">${icon('phone')}חיוג</a>`); actions.push(`<a class="action action--wa" href="https://wa.me/${intl(phone)}" target="_blank" rel="noopener">${icon('chat')}וואטסאפ</a>`); }
    if (email) actions.push(`<a class="action" href="mailto:${esc(r[email.id])}">${icon('mail')}מייל</a>`);
    actions.push(`<a class="action" href="#/t/${t.id}/${esc(r.id)}/edit">${icon('edit')}עריכה</a>`);
    const shown = t.fields.filter(f => f.id !== t.title && f.id !== (sf && sf.id) && r[f.id] !== '' && r[f.id] != null);
    const related = BP.tables.flatMap(ot => ot.fields.filter(f => f.type === 'relation' && f.table === t.id).map(f => ({ ot, f })));
    return `${topHtml(t.item, '', `#/t/${t.id}`)}
      <section class="card detail-hero">
        <h2>${esc(titleOf(t, r))}</h2>
        ${t.subtitle && r[t.subtitle] ? `<p>${esc(display(t, F(t, t.subtitle), r[t.subtitle]))}</p>` : ''}
        ${sf ? `<div class="statuses">${optList(sf).map(o => `<button style="--c:var(--c-${o.color || 'gray'})" class="${r[sf.id] === o.v ? 'on' : ''}" data-set-status="${esc(o.v)}" data-t="${t.id}" data-id="${esc(r.id)}">${esc(o.v)}</button>`).join('')}</div>` : ''}
      </section>
      <div class="actions">${actions.join('')}</div>
      ${App.over[t.id + '/extra'] ? App.over[t.id + '/extra'](r) : ''}
      ${shown.length ? `<dl class="card fields">${shown.map(f => `<div><dt>${esc(f.label)}</dt><dd class="${f.type === 'longtext' ? 'long' : ''}">${f.type === 'photo' ? `<img src="${esc(r[f.id])}" alt="">` : f.type === 'phone' || f.type === 'email' || f.type === 'money' ? `<span class="ltr">${esc(display(t, f, r[f.id], r))}</span>` : esc(display(t, f, r[f.id], r))}</dd></div>`).join('')}</dl>` : ''}
      ${related.map(({ ot, f }) => { const rows = sortRows(ot, (DB.rows[ot.id] || []).filter(x => x[f.id] === r.id)); return `<section class="section"><div class="section__head"><h2>${esc(ot.label)} (${rows.length})</h2><a href="#/t/${ot.id}/new?${f.id}=${encodeURIComponent(r.id)}">+ ${esc(ot.item)}</a></div><div class="list">${rows.length ? rows.map(x => itemHtml(ot, x)).join('') : `<div class="empty">עוד אין ${esc(ot.label)} ל${esc(t.item)} ${g(t, 'הזה', 'הזאת')}</div>`}</div></section>`; }).join('')}
      ${r.created_at && App.full ? `<p class="muted at">נרשם: ${esc(App.full(r.created_at))}</p>` : ''}
      <div class="btn-row"><button class="btn btn--danger" data-delete="${t.id}" data-id="${esc(r.id)}">${icon('trash')}מחיקה</button></div>`;
  };

  views.form = (t, id, params) => {
    const r = id ? (DB.rows[t.id] || []).find(x => x.id === id) : null;
    if (id && !r) return views.detail(t, id);
    if (App.over[t.id + '/form']) return App.over[t.id + '/form'](r, params);
    const values = r ? { ...r } : {};
    if (!r) {
      params.forEach((v, k) => { values[k] = v; });
      const sf = statusField(t);
      if (sf && !values[sf.id]) values[sf.id] = optList(sf)[0]?.v;
    }
    return `${topHtml(r ? `עריכת ${t.item}` : `${t.item} ${g(t, 'חדש', 'חדשה')}`, '', r ? `#/t/${t.id}/${esc(r.id)}` : `#/t/${t.id}`)}
      <form class="form" data-form="${t.id}" data-id="${r ? esc(r.id) : ''}" novalidate>
        ${t.fields.filter(f => !f.auto).map(f => fieldHtml(f, values[f.id])).join('')}
        <div style="height:70px"></div>
        <div class="savebar"><a class="btn btn--ghost" href="${r ? `#/t/${t.id}/${esc(r.id)}` : `#/t/${t.id}`}">ביטול</a><button class="btn btn--primary" type="submit">${icon('check')}שמירה</button></div>
      </form>`;
  };

  function fieldHtml(f, v) {
    const req = f.required ? ' <i>*</i>' : '';
    const id = `f-${f.id}`;
    const val = v ?? '';
    const wrap = (inner, labelFor = true) => `<div class="f" data-f="${f.id}">${labelFor ? `<label for="${id}">${esc(f.label)}${req}</label>` : `<span>${esc(f.label)}${req}</span>`}${inner}<span class="err" hidden></span></div>`;
    switch (f.type) {
      case 'longtext': return wrap(`<textarea id="${id}" name="${f.id}" rows="3">${esc(val)}</textarea>`);
      case 'phone': return wrap(`<input id="${id}" name="${f.id}" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" value="${esc(val)}" placeholder="050-0000000">`);
      case 'email': return wrap(`<input id="${id}" name="${f.id}" type="email" inputmode="email" dir="ltr" value="${esc(val)}">`);
      case 'number': return wrap(`<input id="${id}" name="${f.id}" type="text" inputmode="decimal" dir="ltr" value="${esc(val)}">`);
      case 'money': return wrap(`<div class="money-in"><input id="${id}" name="${f.id}" type="text" inputmode="decimal" dir="ltr" value="${esc(val)}">${f.nosign ? '' : '<b>₪</b>'}</div>`);
      case 'date': return wrap(`<input id="${id}" name="${f.id}" type="date" value="${esc(val ? String(val).slice(0, 10) : '')}">`);
      case 'datetime': return wrap(`<input id="${id}" name="${f.id}" type="datetime-local" value="${esc(val ? toLocalInput(val) : '')}">`);
      case 'checkbox': return `<div class="f" data-f="${f.id}"><label class="switch">${esc(f.label)}<input type="checkbox" name="${f.id}" ${val ? 'checked' : ''}></label></div>`;
      case 'status':
      case 'select': return wrap(`<div class="pills" role="radiogroup">${optList(f).map(o => `<label class="${f.type === 'status' ? 'st' : ''}" style="--c:var(--c-${o.color || 'gray'})"><input type="radio" name="${f.id}" value="${esc(o.v)}" ${val === o.v ? 'checked' : ''}>${esc(o.v)}</label>`).join('')}</div>`, false);
      case 'relation': {
        const rt = T(f.table);
        const rows = [...(DB.rows[f.table] || [])].sort((a, b) => titleOf(rt, a).localeCompare(titleOf(rt, b), 'he')), opt = x => `<option value="${esc(x.id)}" ${val === x.id ? 'selected' : ''}>${esc(titleOf(rt, x))}</option>`, gr = App.groups?.[f.table];
        return wrap(`<select id="${id}" name="${f.id}"><option value="">בחירת ${esc(rt.item)}</option>${gr ? gr.names.map(n => [n, rows.filter(x => gr.of(x) === n)]).filter(([, a]) => a.length).map(([n, a]) => `<optgroup label="${esc(n)}">${a.map(opt).join('')}</optgroup>`).join('') : rows.map(opt).join('')}</select>`);
      }
      case 'photo': return wrap(`<div class="photo-in">${val ? `<img src="${esc(val)}" alt="">` : ''}<label class="btn btn--ghost btn--sm">${icon('camera')}${val ? 'החלפה' : 'צילום או העלאה'}<input type="file" accept="image/*" capture="environment" data-photo="${f.id}" hidden></label><input type="hidden" name="${f.id}" value="${esc(val)}"></div>`, false);
      default: return wrap(`<input id="${id}" name="${f.id}" type="text" value="${esc(val)}">`);
    }
  }

  views.settings = () => {
    const theme = document.documentElement.dataset.theme;
    const accent = DB.settings.accent || BP.brand?.accent || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const hasSamples = BP.tables.some(t => (DB.rows[t.id] || []).some(r => r._sample));
    const kept = BP.tables.filter(t => realRows(t).length && (DB.rows[t.id] || []).some(r => !r._sample)).map(t => t.label).join(', ');
    return `${topHtml('הגדרות')}
      <section class="card set"><h3>העסק</h3>
        <div class="f"><label for="s-name">שם המערכת</label><input id="s-name" data-setting="name" value="${esc(DB.settings.name || BP.name)}"></div>
        <div class="f"><label for="s-owner">השם שלך</label><input id="s-owner" data-setting="owner" value="${esc(DB.settings.owner || BP.owner || '')}"></div>
      </section>
      <section class="card set"><h3>סגנון</h3>
        <div class="themes">${Object.entries(THEMES).map(([k, v]) => `<button class="theme-card ${k === theme ? 'on' : ''}" data-theme-pick="${k}"><span class="swatches">${v.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${v.label}</b></button>`).join('')}</div>
        <div class="f"><label for="s-accent">צבע הדגשה</label><div style="display:flex;gap:10px;align-items:center"><input id="s-accent" type="color" data-accent value="${esc(accent.startsWith('#') ? accent : '#2563EB')}" style="width:64px;padding:4px"><button class="btn btn--ghost btn--sm" data-accent-reset>חזרה לברירת המחדל</button></div></div>
      </section>
      <section class="card set"><h3>ייצוא לאקסל</h3>
        <div class="btn-row" style="margin:0;flex-wrap:wrap">${BP.tables.map(t => `<button class="btn btn--ghost btn--sm" data-export="${t.id}">${icon('download')}${esc(t.label)}</button>`).join('')}</div>
      </section>
      <section class="card set"><h3>נתונים</h3>
        ${hasSamples ? `<button class="btn btn--ghost" data-clear-samples>מחיקת נתוני הדוגמה ותחילת עבודה</button>${kept ? `<p class="muted">המידע האמיתי שלך (${esc(kept)}) יישאר.</p>` : ''}` : '<p class="muted">אין נתוני דוגמה. כל מה שכאן שלך.</p>'}
        <a class="btn btn--ghost" href="blueprint.html">${icon('structure')}מבנה המערכת</a>
        ${LIVE ? `<p class="muted">מחובר בתור <span class="ltr">${esc(session?.user?.email || '')}</span></p><button class="btn btn--danger" data-logout>יציאה</button>` : `<p class="demo-note"><b>מצב הדגמה.</b> הנתונים נשמרים רק בדפדפן הזה. אחרי חיבור לענן המערכת עובדת מכל מכשיר, ועם הצוות.</p>`}
        ${App.settingsExtra ? App.settingsExtra() : ''}
      </section>
      <section class="card set"><h3>להוספה למסך הבית</h3>
        <p class="muted">באייפון: כפתור השיתוף ואז "הוספה למסך הבית". באנדרואיד: התפריט של Chrome ואז "התקנת אפליקציה".</p>
      </section>`;
  };

  views.more = () => {
    const row = n => `<a class="item" href="${n.href || '#/x/' + n.view}"><span class="item__av">${icon(n.icon || 'chart')}</span><span class="item__main"><b>${esc(n.label)}</b>${n.sub ? `<small>${esc(n.sub)}</small>` : ''}</span></a>`;
    return `${topHtml('עוד')}<div class="list list--more">${moreViews().filter(n => n.href !== '#/settings').map(row).join('')}${BP.tables.filter(t => !['orders', 'loads', 'pallets', 'intake', 'payments'].includes(t.id) && !t.hidden).map(t => `<a class="item" href="#/t/${t.id}"><span class="item__av">${icon(t.icon || 'list')}</span><span class="item__main"><b>${esc(t.label)}</b><small>${(DB.rows[t.id] || []).length} ${esc(t.label)}</small></span></a>`).join('')}${moreViews().filter(n => n.href === '#/settings').map(row).join('')}</div>`; // ההגדרות תמיד אחרונות
  };

  // ---------- הרחבות (custom.js) ----------
  // מסך מיוחד: LazyApp.view('report', (params, h) => h.top('דוח') + '<div class="card set">...</div>')
  // ובקובץ המבנה: extraNav: [{ view: 'report', label: 'דוח', icon: 'chart' }]
  const customViews = {};
  const helpers = {
    get rows() { return DB.rows; },
    get settings() { return DB.settings; },
    table: T, field: F, display, money, relDay, esc, icon, itemHtml,
    top: (title, sub, back) => topHtml(title, sub, back),
    save: (tableId, row) => api.save(tableId, row),
    remove: (tableId, id) => api.remove(tableId, id),
    toast: (text, undo) => toast(text, undo),
    erase: (tableId, id) => erase(tableId, id),
    render: () => render(),
    titleOf, intl, digits, statusChip, statusField, optList, optColor, sortRows, fieldHtml, dayDiff,
    saveSettings: p => api.saveSettings(p),
    live: LIVE, preview: PREVIEW,
    get role() { return role; },
    get ws() { return ws; },
    get email() { return session?.user?.email || ''; },
    get sb() { return sb; },
    rpc: async (name, args) => { Object.values(args || {}).forEach(v => typeof v === 'string' && v.length === 36 && App.mine?.(v)); const { data, error } = await sb.rpc(name, args); if (error) throw error; return data; },
    reload: () => refresh(true)
  };
  window.LazyApp = {
    view(name, fn) { customViews[name] = fn; },
    over: {},
    start: () => start(),
    helpers
  };
  const App = window.LazyApp;

  // ---------- ציור ----------
  function render() {
    if (App.derive) App.derive(DB.rows);
    // עובד רואה רק קבלת סחורה, משטחים, אריזה ומשלוח
    if (role === 'packer') {
      const { parts: p } = parseRoute();
      if (!((p[0] === 't' && ['loads', 'pallets'].includes(p[1]) && !(p[1] === 'pallets' && p[3])) || (p[0] === 'x' && ['pack', 'ship', 'ships', 'sort'].includes(p[1])))) history.replaceState(null, '', '#/x/pack');
    }
    const { parts, params } = parseRoute();
    let html = '';
    let active = 'home';
    if (parts[0] === 't' && T(parts[1])) {
      const t = T(parts[1]);
      active = BP.nav.some(n => n.key === t.id) || role === 'packer' ? t.id : t.id === 'pallets' ? 'x-sort' : 'more';
      if (parts[2] === 'new') html = views.form(t, null, params);
      else if (parts[2] && parts[3] === 'edit') html = views.form(t, parts[2], params);
      else if (parts[2]) html = views.detail(t, parts[2]);
      else html = views.list(t);
    } else if (parts[0] === 'x' && customViews[parts[1]]) {
      active = parts[1] === 'ship' ? 'x-ships' : BP.nav.some(n => n.key === 'x-' + parts[1]) || role === 'packer' ? 'x-' + parts[1] : 'more';
      html = customViews[parts[1]](params, helpers);
    } else if (parts[0] === 'settings') { active = 'settings'; html = views.settings(); }
    else if (parts[0] === 'more') { active = 'more'; html = views.more(); }
    else html = views.home();
    const isForm = parts[2] === 'new' || parts[3] === 'edit';
    root.innerHTML = `<div class="app${role === 'packer' ? ' app--team' : ''}">${html}</div>${isForm ? '' : navHtml(active)}<div class="toast" role="status" aria-live="polite"><span></span><button hidden>ביטול</button></div>`;
    if (App.after) App.after(root);
    if (!PREVIEW) window.scrollTo(0, 0);
  }

  // מחיקה, מכל מקום במערכת. go: לחזור לרשימה, כי הכרטיס שהיה פתוח כבר לא קיים
  async function erase(tableId, id, go) {
    const t = T(tableId), r = (DB.rows[t.id] || []).find(x => x.id === id); if (!r) return;
    const used = BP.tables.some(ot => ot.fields.some(f => f.type === 'relation' && f.table === t.id && (DB.rows[ot.id] || []).some(x => x[f.id] === r.id))) || (App.isUsed && App.isUsed(t.id, r));
    if (used) { toast(App.usedText(t.id)); return; }
    try {
      await api.remove(t.id, r.id);
      if (go) location.hash = `#/t/${t.id}`; else render();
      setTimeout(() => toast(`${t.item} ${g(t, 'נמחק', 'נמחקה')}`, async () => { await api.save(t.id, r); render(); }), 30);
    } catch (err) { toast(err.message || 'המחיקה נכשלה'); }
  }

  let toastTimer;
  function toast(text, undo) {
    const el = root.querySelector('.toast');
    if (!el) return;
    el.querySelector('span').textContent = text;
    const b = el.querySelector('button');
    b.hidden = !undo;
    b.onclick = undo ? async () => { el.classList.remove('on'); await undo(); } : null;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 5000 : 2400);
  }

  // ---------- אירועים ----------
  root.addEventListener('input', e => {
    const s = e.target.closest('[data-search]');
    if (s) {
      ui.search[s.dataset.search] = s.value;
      const pos = s.selectionStart;
      render();
      const n = root.querySelector('[data-search]');
      if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    }
  });

  root.addEventListener('click', async e => {
    const el = e.target.closest('button, a');
    if (!el) return;
    const d = el.dataset;
    if (d.filter !== undefined) { ui.filter[d.filter] = d.v; render(); return; }
    if (d.mode) { ui.mode[d.mode] = d.v; render(); return; }
    if (d.setStatus) {
      const t = T(d.t); const r = DB.rows[t.id].find(x => x.id === d.id); const sf = statusField(t);
      const stop = App.beforeStatus && App.beforeStatus(t.id, r, d.setStatus);
      if (stop) { toast(stop); return; }
      try { await api.save(t.id, { ...r, [sf.id]: d.setStatus }); render(); toast(`עודכן: ${d.setStatus}`); } catch (err) { toast(err.message || 'העדכון נכשל'); }
      return;
    }
    if (d.delete) {
      await erase(d.delete, d.id, true);
      return;
    }
    if (d.themePick) { await api.saveSettings({ theme: d.themePick }); applyTheme(); render(); return; }
    if (el.hasAttribute('data-accent-reset')) { await api.saveSettings({ accent: '' }); applyTheme(); render(); return; }
    if (d.export) { exportCsv(T(d.export)); return; }
    if (el.hasAttribute('data-clear-samples')) {
      const need = new Set();
      for (let i = 0; i < 3; i++) for (const t of BP.tables) for (const r of DB.rows[t.id] || []) if (!r._sample || need.has(r.id)) t.fields.forEach(f => { if (f.type === 'relation' && r[f.id]) need.add(r[f.id]); });
      for (const t of BP.tables) DB.rows[t.id] = (DB.rows[t.id] || []).filter(r => !r._sample || need.has(r.id));
      Demo.persist(); render(); toast('נתוני הדוגמה נמחקו. המערכת מוכנה לעבודה.');
      return;
    }
    if (el.hasAttribute('data-logout')) { await sb.auth.signOut({ scope: 'local' }); location.reload(); }
  });

  root.addEventListener('change', async e => {
    const s = e.target.closest('[data-setting]');
    if (s) { await api.saveSettings({ [s.dataset.setting]: s.value.trim() }); toast('נשמר'); return; }
    const a = e.target.closest('[data-accent]');
    if (a) { await api.saveSettings({ accent: a.value }); applyTheme(); return; }
    const p = e.target.closest('[data-photo]');
    if (p && p.files[0]) {
      try {
        toast('מעלה...');
        const url = await api.uploadPhoto(p.files[0]);
        const box = p.closest('.photo-in');
        box.querySelector('input[type=hidden]').value = url;
        let img = box.querySelector('img');
        if (!img) { img = document.createElement('img'); box.prepend(img); }
        img.src = url;
        toast('התמונה נוספה');
      } catch (err) { toast(err.message || 'ההעלאה נכשלה'); }
    }
  });

  root.addEventListener('submit', async e => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const t = T(form.dataset.form);
    const old = form.dataset.id ? DB.rows[t.id].find(x => x.id === form.dataset.id) : null;
    const row = old ? { ...old } : {};
    let firstBad = null;
    for (const f of t.fields) {
      if (f.auto) continue;
      const box = form.querySelector(`[data-f="${f.id}"]`);
      const err = box?.querySelector('.err');
      let v;
      if (f.type === 'checkbox') v = form.querySelector(`[name="${f.id}"]`).checked;
      else if (f.type === 'status' || f.type === 'select') v = form.querySelector(`[name="${f.id}"]:checked`)?.value || '';
      else v = (form.querySelector(`[name="${f.id}"]`)?.value || '').trim();
      if (f.type === 'money' || f.type === 'number') v = v === '' ? '' : Number(String(v).replace(/[^\d.-]/g, ''));
      if (f.type === 'datetime' && v) v = new Date(v).toISOString();
      let bad = '';
      if (f.required && (v === '' || v == null)) bad = 'שדה חובה';
      else if (f.type === 'phone' && v && digits(v).length < 9) bad = 'מספר טלפון לא תקין';
      else if (f.type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) bad = 'כתובת מייל לא תקינה';
      if (box) { box.classList.toggle('bad', Boolean(bad)); if (err) { err.hidden = !bad; err.textContent = bad; } }
      if (bad && !firstBad) firstBad = box;
      row[f.id] = v;
    }
    if (firstBad) { firstBad.scrollIntoView({ block: 'center' }); return; }
    delete row._sample;
    const problem = App.check && App.check(t.id, row);
    if (problem) { toast(problem); return; }
    try {
      const saved = await api.save(t.id, row);
      location.hash = `#/t/${t.id}/${saved.id}`;
      setTimeout(() => toast(old ? 'השינויים נשמרו' : `${t.item} ${g(t, 'נוסף', 'נוספה')}`), 30);
    } catch (err) { toast(err.message || 'השמירה נכשלה'); }
  });

  function exportCsv(t) {
    const cols = t.fields;
    const cell = v => `"${String(v ?? '').replace(/^(?=[=@\t]|[+-](?![\d. ()-]+$))/, "'").replace(/"/g, '""')}"`;
    const rows = (DB.rows[t.id] || []).map(r => cols.map(f => cell(f.type === 'relation' || f.type === 'lines' ? display(t, f, r[f.id]) : f.type === 'datetime' && r[f.id] ? new Date(r[f.id]).toLocaleString('he-IL') : f.type === 'checkbox' ? (r[f.id] ? 'כן' : 'לא') : r[f.id])).join(','));
    const csv = '﻿' + [cols.map(f => cell(f.label)).join(','), ...rows].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${t.label}-${new Date().toLocaleDateString('sv-SE')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('הקובץ ירד');
  }

  // ---------- כניסה לענן ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = reject; document.head.append(s); });
  }
  function renderLogin() {
    // כניסה עם קוד שנשלח למייל, בלי סיסמה (החלטת בני). קישור במייל נשאר רק כגיבוי, אם הקוד לא מגיע
    const K = { mail: STORE_KEY + ':email', phone: STORE_KEY + ':phone', sent: STORE_KEY + ':code' };
    const get = k => localStorage.getItem(k) || '';
    const say = t => { const n = root.querySelector('[data-login-note]'); if (n) n.textContent = t; };
    const slow = e => e.status === 429 || /rate|limit|seconds/i.test(e.message || '');
    const send = async () => {
      const { error } = await sb.rpc('kobin_login_code', { p_mail: get(K.mail), p_phone: get(K.phone) });
      if (!error) localStorage.setItem(K.sent, Date.now());
      return !error;
    };
    const card = body => { root.innerHTML = `<div class="login"><form class="card" data-login><h1>${esc(BP.name)}</h1>${body}</form></div>`; return root.querySelector('form'); };
    function details(text = '') {
      const form = card(`<p class="muted">כניסה לבעלים ולעובדים. נכנסים פעם אחת, והמערכת זוכרת אותך.</p>
      <div class="f"><label for="l-email">המייל שלך</label><input id="l-email" type="email" required dir="ltr" autocomplete="username" value="${esc(get(K.mail))}"></div>
      <div class="f"><label for="l-phone">הטלפון שלך</label><input id="l-phone" type="tel" required dir="ltr" autocomplete="tel" value="${esc(get(K.phone))}"></div>
      <button class="btn btn--primary" type="submit">שלחו לי קוד למייל</button>
      <p data-login-note role="status" style="font-weight:700">${esc(text)}</p>`);
      form.onsubmit = async e => {
        e.preventDefault();
        const phone = form.querySelector('#l-phone').value.trim(), b = form.querySelector('[type=submit]');
        if (phone.replace(/\D/g, '').length < 9) { say('מספר הטלפון לא מלא.'); return; }
        localStorage.setItem(K.mail, form.querySelector('#l-email').value.trim().toLowerCase()); localStorage.setItem(K.phone, phone);
        b.disabled = true; say('שולח...');
        if (await send()) code(); else { b.disabled = false; say('לא הצלחנו לשלוח. בדוק את החיבור לאינטרנט ונסה שוב.'); }
      };
    }
    function code() {
      const form = card(`<p>אם הפרטים נכונים, שלחנו קוד אל<br><b dir="ltr">${esc(get(K.mail))}</b></p>
      <div class="f"><label for="l-code">הקוד מהמייל</label><input id="l-code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required dir="ltr"></div>
      <button class="btn btn--primary" type="submit">כניסה</button>
      <p data-login-note role="status" style="font-weight:700"></p>
      <p class="muted">לא הגיע תוך דקה? בדוק גם בספאם, וודא שהמייל והטלפון נכונים.</p>
      <button class="btn btn--ghost" type="button" data-again>שליחת קוד חדש</button>
      <button class="btn btn--ghost" type="button" data-fix>תיקון המייל או הטלפון</button>
      <button class="lnk" type="button" data-magic>הקוד עדיין לא מגיע? שלחו לי קישור</button>`);
      const again = form.querySelector('[data-again]');
      const left = () => { const s = 45 - Math.floor((Date.now() - get(K.sent)) / 1000); again.disabled = s > 0; again.textContent = s > 0 ? `שליחת קוד חדש בעוד ${s} שניות` : 'שליחת קוד חדש'; if (s > 0 && again.isConnected) setTimeout(left, 1000); };
      left();
      form.onsubmit = async e => {
        e.preventDefault();
        const b = form.querySelector('[type=submit]'), token = form.querySelector('#l-code').value.replace(/\D/g, '');
        if (token.length < 6) { say('הקוד לא מלא.'); return; }
        b.disabled = true; say('נכנס...');
        localStorage.setItem(K.phone + ':new', '1'); // הטלפון נשמר בענן רק אחרי שהקוד התקבל
        const { error } = await sb.auth.verifyOtp({ email: get(K.mail), token, type: 'email' });
        if (!error) { localStorage.removeItem(K.sent); return; } // הכניסה עצמה מרעננת את הדף
        localStorage.removeItem(K.phone + ':new'); b.disabled = false;
        say(slow(error) ? 'היו יותר מדי ניסיונות. חכה כמה דקות ונסה שוב.' : error.status ? 'הקוד לא נכון או שפג תוקפו. רק הקוד האחרון שנשלח עובד.' : 'אין חיבור לאינטרנט. נסה שוב.');
      };
      again.onclick = async () => { again.disabled = true; say('שולח...'); const ok = await send(); form.querySelector('#l-code').value = ''; say(ok ? 'אם הפרטים נכונים, קוד חדש בדרך. הקוד הקודם כבר לא עובד.' : 'לא הצלחנו לשלוח. נסה שוב.'); if (ok) left(); else again.disabled = false; };
      form.querySelector('[data-fix]').onclick = () => { localStorage.removeItem(K.sent); details(); };
      form.querySelector('[data-magic]').onclick = async () => {
        say('שולח...');
        const { error } = await sb.auth.signInWithOtp({ email: get(K.mail), options: { emailRedirectTo: location.href.split('#')[0] } });
        say(!error ? 'שלחנו קישור. פתח את המייל האחרון שהגיע ולחץ על הקישור פעם אחת. הקוד הקודם כבר לא עובד.' : slow(error) ? 'כבר נשלחו כמה קישורים בשעה האחרונה. נסה שוב בעוד כחצי שעה.' : 'לא הצלחנו לשלוח. בדוק את המייל ונסה שוב.');
      };
    }
    // מי שיצא למייל להעתיק את הקוד וחזר, ממשיך מאותו מקום
    if (!LINK_ERR && Date.now() - get(K.sent) < 15 * 60000) code();
    else details(LINK_ERR ? 'הקישור הזה כבר לא עובד. אפשר להיכנס עם קוד.' : '');
  }
  // Supabase מחזיר בכל בקשה מספר מוגבל של שורות (1,000 כברירת מחדל), בלי להודיע שיש עוד. לכן בודקים כמה יש בסך הכל,
  // ואם לא הכל הגיע, מביאים את הרשומות בחלקים לפי המזהה. תקלה באמצע עוצרת את הטעינה: אף פעם לא מציגים רשימה חלקית
  async function loadRecords() {
    const query = opts => sb.from('records').select('id, table_name, data, created_at, updated_at', opts).eq('workspace_id', ws.id);
    const first = await query({ count: 'exact' });
    if (first.error) throw first.error;
    if (first.data.length === first.count) return first.data;
    const size = first.data.length; // כמה שורות השרת נותן בבקשה אחת
    let all = [], page;
    do {
      const q = query().order('id');
      const { data, error } = await (all.length ? q.gt('id', all[all.length - 1].id) : q);
      if (error) throw error;
      page = data;
      all = all.concat(page);
    } while (page.length && page.length >= size);
    return all.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }
  async function loadLive() {
    // באותו חשבון ענן יכולים להיות עוד עסקים, ולכן בוחרים רק עסק שמסומן ככזה של המערכת הזו
    const find = async () => {
      const { data, error } = await sb.from('members').select('role, email, workspace:workspaces(id, name, settings)').eq('email', session.user.email);
      if (error) throw error;
      return (data || []).filter(x => x.workspace && x.workspace.settings?.app === BP.id).sort((a, b) => (a.role === 'owner') - (b.role === 'owner'))[0];
    };
    const mem = await find();
    if (!mem) { const e = new Error('למייל הזה אין הרשאה. בקשו מבעלי העסק להוסיף אותו לצוות.'); e.leave = true; throw e; }
    ws = mem.workspace;
    role = mem.role === 'owner' ? 'owner' : 'packer';
    DB.settings = ws.settings || {};
    await pull();
    if (role === 'owner') await addRealLive();
  }
  async function pull() {
    if (role === 'packer') { const [packlist, flow] = await Promise.all([helpers.rpc('kobin_pack_list', { p_ws: ws.id }), helpers.rpc('kobin_flow_list', { p_ws: ws.id })]); DB.rows = { packlist, ...flow }; return; }
    const recs = await loadRecords();
    DB.rows = {};
    for (const t of BP.tables) DB.rows[t.id] = [];
    for (const r of recs) (DB.rows[r.table_name] || (DB.rows[r.table_name] = [])).push({ ...r.data, id: r.id, created_at: r.created_at, updated_at: r.updated_at });
  }
  // הזמנות של סוחרים נכנסות בזמן שהמערכת פתוחה, ולכן מרעננים. לא באמצע מילוי טופס
  let pulling = false;
  async function refresh(force) {
    const busy = root.querySelector('form.form, .ph .wait, .ph .fail') || document.querySelector('dialog[open]') || document.activeElement?.matches('input:not([type=checkbox]), textarea, select');
    if (!LIVE || pulling || document.hidden || (busy && !force)) return;
    pulling = true;
    try { await pull(); if (role === 'owner') App.changed?.(); const y = scrollY; render(); scrollTo(0, y); } catch { /* ננסה שוב בפעם הבאה */ } finally { pulling = false; }
  }
  // המידע האמיתי מהתוכנית נכנס לענן בכניסה של בעל העסק. אם זה לא הצליח, המערכת נפתחת כרגיל ומנסים שוב בכניסה הבאה
  let liveNote = '';
  async function addRealLive() {
    const before = DB.settings.realLoaded;
    const r = addReal(DB, true);
    if (!r) return;
    const undo = () => {
      for (const { table, row } of r.added) DB.rows[table] = DB.rows[table].filter(x => x !== row);
      DB.settings.realLoaded = before;
    };
    try {
      const { data: role, error: roleError } = await sb.rpc('my_role', { ws: ws.id });
      if (roleError) throw roleError;
      if (role !== 'owner') { undo(); return; }
      if (r.added.length) {
        const records = r.added.map(({ table, row: { id, created_at, ...data } }) => ({ id, workspace_id: ws.id, table_name: table, data, created_at }));
        const { error } = await sb.from('records').upsert(records, { onConflict: 'id', ignoreDuplicates: true });
        if (error) throw error;
      }
      await api.saveSettings({ realLoaded: r.loaded });
    } catch {
      undo();
      liveNote = 'חלק מהמידע שלך עוד לא נטען. רעננו את העמוד כדי לנסות שוב.';
    }
  }

  // ---------- הפעלה ----------
  async function start() {
    if (!LIVE || PREVIEW) {
      DB = Demo.load();
      applyTheme();
      render();
      window.addEventListener('hashchange', render);
      // טופס הסוחרים פתוח בלשונית אחרת: מה שנשלח שם מופיע כאן מיד
      if (!PREVIEW) window.addEventListener('storage', e => { if (e.key !== STORE_KEY || !e.newValue) return; DB = JSON.parse(e.newValue); if (!root.querySelector('form')) render(); });
      return;
    }
    applyTheme();
    root.innerHTML = '<div class="login"><p class="muted">טוען...</p></div>';
    try {
      await loadScript(SUPABASE_JS);
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { storageKey: BP.id + '-auth' } });
      ({ data: { session } } = await sb.auth.getSession());
      if (!session) { renderLogin(); sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_IN' && s) location.reload(); }); return; }
      await loadLive();
      if (role === 'owner') App.changed?.(); // נקודת ההתחלה להתראות
      const nk = STORE_KEY + ':phone';
      if (localStorage.getItem(nk + ':new')) helpers.rpc('kobin_staff_phone', { p_phone: localStorage.getItem(nk) }).then(() => localStorage.removeItem(nk + ':new')).catch(() => {});
      applyTheme();
      render();
      if (liveNote) toast(liveNote);
      setInterval(refresh, 30000);
      document.addEventListener('visibilitychange', () => refresh());
      window.addEventListener('hashchange', render);
    } catch (err) {
      root.innerHTML = `<div class="login"><div class="card"><h1>לא הצלחנו להתחבר</h1><p class="muted">${esc(err.message || 'בדקו את החיבור לאינטרנט ונסו שוב.')}</p>${err.leave ? '<a class="btn btn--primary" href="order.html"><span>אני סוחר, לאזור ההזמנות</span></a><button class="btn btn--ghost" id="swap">כניסה עם מייל אחר</button>' : ''}</div></div>`;
      const b = root.querySelector('#swap');
      if (b) b.onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
    }
  }

  // התקנה כאפליקציה (מסך הבית ועבודה עם קליטה חלשה): רק כשהמערכת באוויר
  if (/^https?:$/.test(location.protocol) && !PREVIEW) {
    const m = document.createElement('link');
    m.rel = 'manifest';
    m.href = 'manifest.webmanifest';
    document.head.append(m);
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
