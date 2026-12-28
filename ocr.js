// קריאת טקסט ומספרים מצילום, בתוך המכשיר בלבד. התמונה לא נשלחת לשום מקום. המנוע: Tesseract (קוד פתוח), בתיקייה ocr
(function () {
  'use strict';
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('engine')); document.head.append(s); });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let ready = null;
  // שני קוראים: עברית, ומספרים בלבד. נטענים רק בפעם הראשונה שסורקים, ונשמרים במכשיר
  const LIMIT = 90000; // אם הקורא לא נטען, אומרים את זה ולא נשארים תקועים
  const engine = () => ready = ready || Promise.race([new Promise((ok, no) => setTimeout(() => no(new Error('engine')), window.OCR.limit || LIMIT)), (async () => {
    if (!window.Tesseract) await load('ocr/tesseract.min.js');
    const at = p => new URL(p, document.baseURI).href, o = { workerPath: at('ocr/worker.min.js'), corePath: at('ocr/'), langPath: at('ocr'), workerBlobURL: false };
    const [heb, dig] = await Promise.all([Tesseract.createWorker('heb', 1, o), Tesseract.createWorker('eng', 1, o)]);
    await Promise.all([heb.setParameters({ tessedit_pageseg_mode: '7' }), dig.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789.,/-:' })]);
    return { heb, dig };
  })()]).catch(e => { ready = null; throw e; });

  function turn(src, deg) { if (!deg) return src; const a = deg * Math.PI / 180, w = src.width, h = src.height, c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.translate(w / 2, h / 2); x.rotate(a); x.drawImage(src, -w / 2, -h / 2); return c; }
  // אפור עם תאורה אחידה, ושחור-לבן בלי קווי טבלה
  function clean(src) {
    const w = src.width, h = src.height, x = src.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), d = im.data, n = w * h, g = new Uint8Array(n);
    for (let i = 0; i < n; i++) g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
    const W = w + 1, S = new Float64Array(W * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let i = 0; i < w; i++) { r += g[y * w + i]; S[(y + 1) * W + i + 1] = S[y * W + i + 1] + r; } }
    const b = new Uint8Array(n), even = new Uint8Array(n), R = Math.round(w / 45);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const a = Math.max(0, i - R), e = Math.min(w, i + R), t = Math.max(0, y - R), f = Math.min(h, y + R), m = (S[f * W + e] - S[t * W + e] - S[f * W + a] + S[t * W + a]) / ((e - a) * (f - t)), v = g[y * w + i] / m; b[y * w + i] = v < 0.84 ? 1 : 0; even[y * w + i] = v > 0.97 ? 255 : v < 0.45 ? 0 : Math.round((v - 0.45) / 0.52 * 255); }
    const kill = new Uint8Array(n), L = Math.round(w / 22), T = 3;
    const run = (N, M, at) => { for (let q = 0; q < M; q++) for (let p = 0; p < N; p++) { if (!b[at(p, q)] || (p && b[at(p - 1, q)])) continue; let a = p, u = q, gap = 0; const path = []; while (a < N) { let hit = -1; for (const o of [0, 1, -1]) if (u + o >= 0 && u + o < M && b[at(a, u + o)]) { hit = u + o; break; } if (hit < 0) { if (++gap > 4) break; } else { u = hit; gap = 0; path.push(at(a, u)); } a++; } if (path.length > L) path.forEach(i => { kill[i] = 1; }); } };
    run(w, h, (p, q) => q * w + p); run(h, w, (p, q) => p * w + q);
    for (let y = T; y < h - T; y++) for (let i = T; i < w - T; i++) if (kill[y * w + i]) for (let o = -T; o <= T; o++) for (const k of [(y + o) * w + i, y * w + i + o]) { b[k] = 0; even[k] = 255; }
    return { w, h, b, even };
  }
  function tilt(z) { // זווית שבה השורות הכי חדות
    const pts = []; for (let y = 0; y < z.h; y += 2) for (let i = 0; i < z.w; i += 2) if (z.b[y * z.w + i]) pts.push(i, y);
    let best = 0, top = -1; const score = a => { const t = Math.tan(a * Math.PI / 180), H = new Float64Array(Math.ceil(z.h / 3) + 400); for (let k = 0; k < pts.length; k += 2) { const q = Math.round((pts[k + 1] - pts[k] * t) / 3) + 200; if (q >= 0 && q < H.length) H[q]++; } let s = 0; for (let k = 1; k < H.length; k++) s += (H[k] - H[k - 1]) ** 2; return s; };
    for (let a = -10; a <= 10; a += 0.5) { const s = score(a); if (s > top) { top = s; best = a; } }
    return best;
  }
  function boxes(z) { // כתמים, אחר כך מילים, אחר כך תאים
    const { w, h, b } = z, seen = new Uint8Array(w * h), out = [], st = [];
    for (let s = 0; s < w * h; s++) { if (!b[s] || seen[s]) continue; let x0 = w, x1 = 0, y0 = h, y1 = 0, c = 0; st.push(s); seen[s] = 1; while (st.length) { const k = st.pop(), y = k / w | 0, x = k - y * w; c++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const xx = x + dx, yy = y + dy, q = yy * w + xx; if (xx >= 0 && yy >= 0 && xx < w && yy < h && b[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } out.push({ x0, x1, y0, y1, c }); }
    const big = out.filter(o => o.y1 - o.y0 > 9 && o.y1 - o.y0 < h / 5 && o.x1 - o.x0 < w / 3 && o.c > 25 && (o.y1 - o.y0) < 14 * (o.x1 - o.x0 + 1)).sort((a, c) => (a.y1 - a.y0) - (c.y1 - c.y0)); if (!big.length) return [];
    const med = big[big.length >> 1], H0 = med.y1 - med.y0, parts = out.filter(o => o.c > 5 && (big.includes(o) || (o.y1 - o.y0 <= H0 && o.x1 - o.x0 <= H0))).sort((a, c) => a.x0 - c.x0), lines = [];
    const cells = []; // תא: כתמים סמוכים באותו גובה. רווח גדול פותח תא חדש
    for (const o of parts) { const H = o.y1 - o.y0, cy = (o.y0 + o.y1) / 2; let to = null, near = 1e9; for (const c of cells) { const ch = Math.max(c.H, H, H0 * 0.7), gap = o.x0 - c.x1; if (gap < ch * 1.15 && gap > -ch * 3 && cy > c.y0 - ch * 0.35 && cy < c.y1 + ch * 0.35 && gap < near) { to = c; near = gap; } } if (to) { to.x1 = Math.max(to.x1, o.x1); to.y0 = Math.min(to.y0, o.y0); to.y1 = Math.max(to.y1, o.y1); to.H = Math.max(to.H, H); to.p.push(o); } else cells.push({ ...o, H, p: [o] }); }
    return cells.filter(c => c.H > H0 * 0.45 && c.p.some(o => o.c > 25) && c.x1 - c.x0 > 6);
  }
  function crop(z, c, high = 44) { const p = Math.round(c.H * 0.35) + 3, x0 = Math.max(0, c.x0 - p), y0 = Math.max(0, c.y0 - p), x1 = Math.min(z.w, c.x1 + p), y1 = Math.min(z.h, c.y1 + p), a = canvas(x1 - x0, y1 - y0), im = new ImageData(a.width, a.height); for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { const k = (y * a.width + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = z.even[(y0 + y) * z.w + x0 + x]; im.data[k + 3] = 255; } a.getContext('2d').putImageData(im, 0, 0); const s = Math.min(3, Math.max(0.3, high / c.H)), o = canvas(a.width * s, a.height * s), q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, o.width, o.height); return o; }
  const words = c => { const p = [...c.p].sort((a, b) => a.x0 - b.x0), out = []; for (const o of p) { const l = out[out.length - 1]; if (l && o.x0 - l.x1 < c.H * 0.3) { l.x1 = Math.max(l.x1, o.x1); l.y0 = Math.min(l.y0, o.y0); l.y1 = Math.max(l.y1, o.y1); l.p.push(o); } else out.push({ ...o, H: c.H, p: [o] }); } return out.reverse(); }; // מימין לשמאל
  const tidy = s => s.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[|_[\]{}]/g, ' ').replace(/\s+/g, ' ').trim(), heb = /[\u05d0-\u05ea]/;

  async function scan(src, tell = () => {}) {
    const { heb: A, dig: D } = await engine(), k = Math.min(2.5, 2200 / Math.max(src.width, src.height)); let c = canvas(src.width * k, src.height * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    let z = clean(c); const a = tilt(z); if (Math.abs(a) >= 0.5) { c = turn(c, -a); z = clean(c); }
    const cells = boxes(z).slice(0, 220), say = async (w, c, high) => { const { data } = await w.recognize(crop(z, c, high)); return { t: tidy(data.text), s: data.confidence }; };
    // תא של מספר: אם נקראו פחות ספרות ממה שרואים, קוראים שוב בגודל אחר. נקודה עשרונית שנמחקה בצילום מזוהה לפי הרווח שהשאירה
    async function number(c) {
      const g = c.p.filter(o => o.y1 - o.y0 > c.H * 0.6).sort((a, b) => a.x0 - b.x0), size = t => t.replace(/\D/g, '').length; let best = null;
      for (const high of [44, 60, 34]) { const n = await say(D, c, high), off = Math.abs(size(n.t) - g.length); if (size(n.t) && (!best || off < best.off || (off === best.off && n.s > best.s + 5))) best = { ...n, off }; if (best && best.off === 0 && best.s > 70) break; }
      if (!best || (best.s <= 40 && best.off > 1 && /\d/.test(c.t))) return;
      let t = best.t;
      if (/^\d{3,}$/.test(t) && g.length === t.length) { const gaps = g.slice(1).map((o, i) => o.x0 - g[i].x1), mid = [...gaps].sort((a, b) => a - b)[(gaps.length - 1) >> 1], k = t.length - 3; if (gaps[k] > mid + c.H * 0.17 && gaps[k] > mid * 1.5 && gaps[k] === Math.max(...gaps)) t = t.slice(0, -2) + '.' + t.slice(-2); }
      c.t = t; c.s = best.s;
    }
    let done = 0, weak = 0;
    for (const c of cells) {
      let r = await say(A, c); if (r.s < 60) { const again = await say(A, c, 62); if (again.s > r.s) r = again; }
      c.t = r.t; c.s = r.s;
      if (heb.test(c.t) && c.s < 86) { // מספר שנקרא בטעות כאותיות
        const n = await say(D, c), seen = c.p.filter(o => o.y1 - o.y0 > c.H * 0.6).length, d = n.t.replace(/\D/g, '').length;
        if (d && n.s > 68 && n.s > c.s - 8 && d >= seen * 0.75 && d <= seen + 1) { c.t = n.t; c.s = n.s; }
      }
      if (!heb.test(c.t)) await number(c);
      else if (/\d/.test(c.t) || c.s < 80) { // מילים ומספרים ביחד: כל מילה לחוד
        const ws = words(c), tk = c.t.split(' ');
        if (ws.length === tk.length && c.s >= 80) { for (let i = 0; i < tk.length; i++) if (/\d/.test(tk[i]) && !heb.test(tk[i])) { const n = { ...ws[i], t: tk[i], s: c.s }; await number(n); if (n.s > 60) tk[i] = n.t.replace(/ /g, ''); } c.t = tk.join(' '); }
        else if (ws.length > 1 && ws.length < 12) { const got = []; for (const o of ws) { const a = await say(A, o), n = { ...o, t: a.t, s: a.s }; if (!heb.test(a.t) || a.s < 60) { const d = await say(D, o); if (/\d/.test(d.t) && d.s > 60 && d.s > a.s - 25) { n.t = d.t; n.s = d.s; } } got.push(n); } const s = got.reduce((a, g) => a + g.s, 0) / got.length; if (s > c.s) { c.t = got.map(g => g.t).filter(Boolean).join(' '); c.s = s; } }
      }
      if (c.t.length && (!heb.test(c.t) || c.s < 75) && c.s < 86 && (weak += 1) <= 60) c.again = 1;
      tell(++done / cells.length);
    }
    const latin = cells.filter(c => c.again || !c.t); // אנגלית וקודים כמו K28: קריאה נוספת רק למה שלא נקרא טוב
    if (latin.length) {
      await D.setParameters({ tessedit_char_whitelist: '' });
      const abc = /[A-Za-z]{2}|[A-Z]-?\d/;
      try {
        for (const c of latin.slice(0, 60)) {
          let n = await say(D, c); if (n.s < 75) { const m = await say(D, c, 62); if (m.s > n.s) n = m; }
          if (window.OCR.debug) console.log(c.t, c.s, '->', n.t, n.s, c.p.length);
          if (/^\d{1,4} \d{2}$/.test(n.t) && n.s > 80) { c.t = n.t.replace(' ', '.'); c.s = n.s; continue; }
          if (abc.test(n.t) && (n.s > 60 || (n.s > 50 && n.s > c.s + 15 && (n.t.match(/[A-Za-z]{3,}/g) || []).length > 1)) && n.s > (heb.test(c.t) ? c.s + 8 : 0)) { c.t = n.t; c.s = n.s; continue; }
          const ws = words(c); if (ws.length < 2 || ws.length > 12 || c.s > 85) continue; // עברית ואנגלית באותה שורה
          const got = []; for (const o of ws) { const a = await say(A, o), d = await say(D, o), l = /[A-Za-z]{2}|\d/.test(d.t) && d.s > 55 && d.s > (heb.test(a.t) ? a.s : 0); got.push(l ? { ...d, l } : a); }
          const m = got.reduce((a, g) => a + g.s, 0) / got.length; if (m <= c.s && !got.some(g => g.l && /[A-Za-z]{3}/.test(g.t))) continue;
          const out = []; for (let i = 0; i < got.length; i++) { let k = i; while (k + 1 < got.length && got[k + 1].l) k++; if (got[i].l) { out.push(...got.slice(i, k + 1).reverse()); i = k; } else out.push(got[i]); }
          c.t = out.map(g => g.t).filter(Boolean).join(' '); c.s = m;
        }
      } finally { await D.setParameters({ tessedit_char_whitelist: '0123456789.,/-:' }); }
    }
    // שורות: כל תא מצטרף לשורה של השכן הקרוב בגובה שלו, מימין לשמאל
    const mid = c => [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2], tilts = []; // השיפוע שנשאר בכל אזור, כי בצילום מהצד השורות לא מקבילות
    for (const c of cells) { let n = null, gap = z.w * 0.55; for (const e of cells) { const d = c.x0 - e.x1; if (e !== c && d > -5 && d < gap && Math.abs(mid(c)[1] - mid(e)[1]) < Math.max(c.H, e.H) * 1.1) { n = e; gap = d; } } if (n) { const [x1, y1] = mid(c), [x2, y2] = mid(n); if (x1 - x2 > c.H * 3) tilts.push([y1, (y1 - y2) / (x1 - x2)]); } }
    const slope = y => { const v = [...tilts].sort((p, q) => Math.abs(p[0] - y) - Math.abs(q[0] - y)).slice(0, 7).map(t => t[1]).sort((p, q) => p - q); return v.length > 2 ? v[v.length >> 1] : 0; };
    const lines = [], live = cells.filter(c => c.t && (c.s > 25 || /\d/.test(c.t))).sort((p, q) => q.x1 - p.x1);
    for (const c of live) { const cy = (c.y0 + c.y1) / 2; let to = null, near = 1e9; for (const l of lines) { const e = l[l.length - 1], [ex, ey] = mid(e), d = Math.abs(cy - ey - slope(cy) * (mid(c)[0] - ex)); if (d < Math.max(e.H, c.H) * 0.75 && d < near) { to = l; near = d; } } to ? to.push(c) : lines.push([c]); }
    const abc = live.filter(c => /[A-Za-z]{2}/.test(c.t)).length; if (abc > live.filter(c => heb.test(c.t)).length) lines.forEach(l => l.reverse()); // מסמך באנגלית נקרא משמאל לימין
    const out = lines.sort((p, q) => p[0].y0 - q[0].y0).map(l => l.map(c => ({ t: c.t, s: Math.round(c.s), x: Math.round((c.x0 + c.x1) / 2), y: Math.round((c.y0 + c.y1) / 2), h: c.H })));
    out.pic = c; return out; // הצילום הישר, בשביל כתב היד
  }
  // משטח: פעמיים בגודל קטן בשביל הדף הגדול, ואחר כך חלק אחרי חלק בהגדלה בשביל המדבקות
  async function pallet(src, tell = () => {}) {
    const { heb: A, dig: D } = await engine(), W = src.width, H = src.height;
    const cut = (y, h, k, f) => { const c = canvas(W * k, h * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = f; x.drawImage(src, 0, y, W, h, 0, 0, c.width, c.height); return c; };
    const run = async (w, c, y, k) => { const { data } = await w.recognize(c, {}, { blocks: true }); return (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ t: tidy(l.text), y: y + (l.bbox.y0 + l.bbox.y1) / 2 / k })); };
    const big = [], small = [];
    try {
      await Promise.all([A.setParameters({ tessedit_pageseg_mode: '11' }), D.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' })]);
      for (const px of [500, 800]) big.push(...await run(D, cut(0, H, px / W, 'grayscale(1)'), 0, px / W));
      const z = Math.max(1, Math.min(4, 2400 / W)), n = Math.ceil(H * z / 1300);
      for (let i = 0; i < n; i++) { tell((i + 1) / (n + 1)); const y = Math.max(0, i * H / n - 40 / z), h = Math.min(H - y, H / n + 80 / z), c = cut(y, h, z, 'grayscale(1) contrast(1.3)'); small.push(...await run(A, c, y, z)); }
    } finally { await Promise.all([A.setParameters({ tessedit_pageseg_mode: '7' }), D.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789.,/-:' })]); }
    return { big, small };
  }
  window.OCR = { scan, pallet };
})();
