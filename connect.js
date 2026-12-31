// חיבור המייל והוואטסאפ לסוכן: מכין את מה שמדביקים פעם אחת בחשבון גוגל, ואת הקבצים ל-MacroDroid בטלפון. שניהם רק קוראים.
// הקליטה בענן: mail_feed ו-wa_note (משותפות לכל המערכות בפרויקט, כל עסק מזוהה לפי הקוד הסודי שלו)
(function () {
  'use strict';
  const App = window.LazyApp, h = App.helpers, { esc, icon } = h, C = window.APP_CONFIG || {}, root = document.getElementById('app');
  const base = () => String(C.supabaseUrl || '').replace(/\/$/, ''), first = t => (h.rows[t] || [])[0];
  let pkg = 'w4b', busy = false;
  const ago = at => { const m = Math.max(0, Math.round((Date.now() - new Date(at)) / 60000)); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דקות` : m < 1440 ? `לפני ${Math.round(m / 60)} שעות` : `לפני ${Math.round(m / 1440)} ימים`; };
  async function token(key) { // הקוד הסודי נוצר פעם אחת. קוראים קודם מהענן, כדי ששני בעלים לא ידרסו זה את זה
    const get = async () => { const { data, error } = await h.sb.from('workspaces').select('settings').eq('id', h.ws.id).single(); if (error) throw error; return data.settings || {}; };
    const old = (await get())[key]; if (old) return (h.settings[key] = old);
    const tok = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
    await h.saveSettings({ [key]: tok });
    if ((await get())[key] !== tok) { delete h.settings[key]; throw new Error('owner'); }
    return tok;
  }
  async function script() {
    const r = await fetch('mail-script.txt'); if (!r.ok) throw new Error('no script');
    const t = await r.text(), tok = await token('mailToken');
    return t.replace('__URL__', base).replace('__KEY__', () => C.supabaseKey || '').replace('__TOKEN__', () => tok);
  }
  // קובץ מוכן ל-MacroDroid, באותו מבנה שהאפליקציה עצמה מייצאת. off = התראה שנסגרה, כלומר השיחה נפתחה
  async function macro(off) {
    const tok = await token('waToken'), id = () => '-' + (1 + Math.floor(Math.random() * 8)) + Array.from({ length: 18 }, () => Math.floor(Math.random() * 10)).join('');
    const common = { disableLogging: false, m_comment: '', m_constraintList: [], m_isDisabled: false, m_isOrCondition: false };
    const trigger = { enableRegex: false, ignoreCase: true, m_applicationNameList: [pkg ? 'WhatsApp Business' : 'WhatsApp'], m_exactMatch: false, m_excludeApps: false, m_excludes: false, m_ignoreOngoing: true, m_option: off ? 1 : 0, m_packageNameList: [pkg ? 'com.whatsapp.w4b' : 'com.whatsapp'], m_soundOption: 0, m_supressMultiples: true, m_textContent: '', matchOptionMessage: 0, matchOptionTitle: 0, separateTitleAndMessage: false, m_SIGUID: '#ID#', m_classType: 'NotificationTrigger', ...common };
    const requestConfig = { allFilesAccessPath: '', allowAnyCertificate: false, basicAuthEnabled: false, basicAuthPassword: '', basicAuthUsername: '', blockNextAction: false, clientCertEnabled: false, clientCertKeyStoreDisplayName: '', clientCertKeyStoreUri: '', clientCertPassword: '', contentBodyDynamicFileName: '', contentBodyFileDisplayName: '', contentBodyFileUri: '', contentBodyFolderDisplayName: '', contentBodyFolderUri: '', contentBodySource: 0, contentBodyText: off ? `${tok} -\n{not_title}` : `${tok} +\n{not_title}\n{notification}`, contentType: 'text/plain', followRedirects: true, headerParams: [], localFileUri: '', maxTotalDurationSeconds: 120, prettifyJson: false, proxyEnabled: false, proxyHost: '', proxyPort: 8080, proxyType: 0, queryParams: [], requestTimeOutSeconds: 30, requestType: 1, saveResponseAllFilesAccessPath: '', saveResponseFileName: '', saveResponseFolderPathDisplayName: '', saveResponseFolderPathUri: '', saveResponseType: 0, saveResponseUseAllFilesAccess: false, saveReturnCodeToVariable: false, saveReturnHeadersToVariable: false, urlToOpen: `${base()}/rest/v1/rpc/wa_note?apikey=${C.supabaseKey || ''}`, useAllFilesAccess: false, useLocalFileUri: false, useStaticContentBodyFile: true };
    const m = { aiGenerated: 0, breakpoints: [], disabledTimestamp: 0, exportedActionBlocks: [], forceEvenIfNotEnabledTimestamp: 0, isActionBlock: false, isExtra: false, isFavourite: false, lastEditedTimestamp: Date.now(), localVariables: [], localVarsAlphabetical: true, m_GUID: '#ID#', m_actionList: [{ requestConfig, m_SIGUID: '#ID#', m_classType: 'HttpRequestAction', ...common }], m_category: 'Uncategorized', m_completed: true, m_constraintList: [], m_description: '', m_descriptionOpen: false, m_enabled: true, m_excludeLog: false, m_headingColor: 0, m_isOrCondition: false, m_name: off ? 'לולבי קובין 2: הודעה שנפתחה' : 'לולבי קובין 1: הודעה חדשה', m_triggerList: [trigger] };
    return JSON.stringify({ globalVariables: [], macro: m, macroExportVersion: 1 }).replace(/"#ID#"/g, id); // מספרים ארוכים מדי ל-JavaScript, לכן נכנסים כטקסט
  }
  const state = (ok, text) => `<p><b class="con__${ok ? 'on' : 'off'}">${text}</b></p>`;
  App.view('connect', () => {
    if (h.role === 'packer') return h.top('חיבור למייל ולוואטסאפ');
    const m = first('agent_mail'), w = first('agent_wa_state'), fresh = m && Date.now() - new Date(m.at) < 108e5;
    return `${h.top('חיבור למייל ולוואטסאפ', '', '#/x/agent')}<div class="con"><p class="con__lead">אחרי החיבור הסוכן מזכיר לך מי כתב ועוד לא קיבל תשובה. הוא רק קורא. לא שולח, לא מוחק ולא משנה.</p>
      <section class="card set"><h3>המייל של העסק</h3>${m ? `${state(fresh, fresh ? 'מחובר' : 'החיבור נעצר')}<p class="muted"><bdi dir="ltr">${esc(m.account)}</bdi> · נבדק ${esc(ago(m.at))} · ${(m.items || []).length} מיילים מחכים לתשובה</p>` : state(0, 'עוד לא מחובר')}
        <details><summary>איך מחברים, פעם אחת מהמחשב</summary><ol>
          <li>לוחצים כאן:<br><button type="button" class="btn btn--primary btn--sm" data-con="mail">${icon('file')}<span>העתקת הקוד</span></button></li>
          <li>פותחים את <a href="https://script.google.com/create" target="_blank" rel="noopener">הדף הזה של גוגל</a>, ובודקים למעלה שזה החשבון של המייל של העסק.</li>
          <li>מוחקים את מה שכתוב שם, מדביקים, ולוחצים על סמל השמירה.</li>
          <li>למעלה בוחרים <b class="ltr">connect</b> ולוחצים "הפעלה".</li>
          <li>גוגל מבקש אישור. אם כתוב שהאפליקציה לא אומתה, זה כי הקוד פרטי שלך: לוחצים <b class="ltr">Advanced</b>, אחר כך <b class="ltr">Go to</b>, ומאשרים.</li></ol>
          <p class="muted">גוגל מציג הרשאה רחבה למייל, כי אין לו הרשאה קטנה יותר לקוד כזה. הקוד סודי, לא שולחים אותו לאף אחד.</p></details></section>
      <section class="card set"><h3>הוואטסאפ של העסק</h3>${w ? `${state(1, 'מחובר')}<p class="muted">הטלפון דיווח ${esc(ago(w.at))} · ${(h.rows.agent_wa || []).length} הודעות שעוד לא נפתחו</p>` : state(0, 'עוד לא מחובר')}
        <details><summary>איך מחברים, פעם אחת מהטלפון</summary><p class="muted">רק בטלפון אנדרואיד, בטלפון שבו נמצא הוואטסאפ של העסק. באייפון זה לא אפשרי.</p><ol>
          <li>מתקינים מחנות גוגל את <a href="https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid" target="_blank" rel="noopener">MacroDroid</a>, ופותחים אותה פעם אחת.</li>
          <li>איזה וואטסאפ יש בטלפון הזה?<div class="con__pick"><button type="button" class="chip-btn" data-con="w4b" aria-pressed="${pkg === 'w4b'}">וואטסאפ עסקי</button><button type="button" class="chip-btn" data-con="reg" aria-pressed="${!pkg}">וואטסאפ רגיל</button></div></li>
          <li>מורידים שני קבצים מוכנים:<div class="con__pick"><button type="button" class="btn btn--primary btn--sm" data-con="f1">${icon('file')}<span>קובץ 1: הודעה חדשה</span></button><button type="button" class="btn btn--primary btn--sm" data-con="f2">${icon('file')}<span>קובץ 2: הודעה שנפתחה</span></button></div></li>
          <li>ב-MacroDroid לוחצים על "ייצוא/ייבוא", בוחרים בייבוא, ובוחרים קובץ מההורדות. כך עם כל אחד משני הקבצים.</li>
          <li>שומרים, ומאשרים ל-MacroDroid גישה להתראות.</li>
          <li>מוחקים את שני הקבצים מההורדות. יש בהם קוד סודי.</li></ol>
          <p class="muted">MacroDroid בחינם מבקשת כל כמה ימים ללחוץ על "ימים חינם", אחרת היא נעצרת. אם זה קורה, הסוכן יזכיר לך.</p>
          <p class="muted">נשמרים שם השולח ותחילת ההודעה האחרונה, ל-14 יום. קבוצות לא נשמרות. כל מי שהוא בעלים במערכת רואה אותן. אם יש בטלפון וואטסאפ רגיל, גם הודעות פרטיות ייכנסו.</p></details></section></div>`;
  });
  App.copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.focus({ preventScroll: true }); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; }
  };
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-con]'); if (!b || busy) return; const k = b.dataset.con;
    if (k === 'w4b' || k === 'reg') { pkg = k === 'w4b' ? 'w4b' : ''; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (!h.live) return h.toast('זה עובד רק במערכת האמיתית, לא בדוגמה');
    busy = true; b.disabled = true;
    try {
      if (k === 'mail') h.toast(await App.copy(await script()) ? 'הקוד הועתק. עכשיו פותחים את הדף של גוגל' : 'ההעתקה נכשלה. לחץ שוב');
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await macro(k === 'f2')], { type: 'application/octet-stream' })); a.download = `kobin-whatsapp-${k[1]}.macro`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); h.toast('הקובץ ירד. עכשיו מייבאים אותו ב-MacroDroid'); }
    } catch (x) { h.toast(x?.message === 'owner' ? 'רק בעלים יכול לחבר' : 'זה לא הצליח. בדוק שיש קליטה ונסה שוב'); }
    finally { busy = false; b.disabled = false; }
  });
})();
