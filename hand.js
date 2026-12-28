// מספרים בכתב יד: מפריד את הדיו הכחול מהטופס המודפס, חותך ספרות וקורא אותן ברשת קטנה (ocr/digits.js). הכל בתוך המכשיר
(function () {
  'use strict';
  let net = null;
  const load = () => net = net || new Promise((ok, no) => { if (window.DIGITS) return ok(); const s = document.createElement('script'); s.src = 'ocr/digits.js'; s.onload = ok; s.onerror = () => no(new Error('engine')); document.head.append(s); }).then(() => { const o = {}; for (const [k, [m, b]] of Object.entries(window.DIGITS)) o[k] = Float32Array.from(atob(b), c => ((c.charCodeAt(0) << 24) >> 24) * m); return o; }).catch(e => { net = null; throw e; });

  // ---------- הרשת ----------
  function conv(x, n, ci, w, b, co) { const m = n - 4, o = new Float32Array(m * m * co); for (let y = 0; y < m; y++) for (let i = 0; i < m; i++) for (let c = 0; c < co; c++) { let s = b[c]; for (let a = 0; a < 5; a++) for (let e = 0; e < 5; e++) for (let k = 0; k < ci; k++) { const v = x[((y + a) * n + i + e) * ci + k]; if (v) s += v * w[((a * 5 + e) * ci + k) * co + c]; } o[(y * m + i) * co + c] = s > 0 ? s : 0; } const h = m / 2, p = new Float32Array(h * h * co); for (let y = 0; y < m; y++) for (let i = 0; i < m; i++) for (let c = 0; c < co; c++) { const q = ((y >> 1) * h + (i >> 1)) * co + c, v = o[(y * m + i) * co + c]; if (v > p[q]) p[q] = v; } return p; }
  const dense = (x, w, b, relu) => { const n = b.length, o = Float32Array.from(b); for (let i = 0; i < x.length; i++) if (x[i]) for (let j = 0; j < n; j++) o[j] += x[i] * w[i * n + j]; if (relu) for (let j = 0; j < n; j++) if (o[j] < 0) o[j] = 0; return o; };
  function classify(P, im) { const h = dense(conv(conv(im, 28, 1, P.a, P.ab, 8), 12, 8, P.b, P.bb, 24), P.c, P.cb, true), o = dense(h, P.d, P.db), m = Math.max(...o), e = [...o].map(v => Math.exp(v - m)), s = e.reduce((a, v) => a + v, 0); return e.map(v => v / s); }

  // ---------- הדיו ----------
  function ink(cv) {
    const w = cv.width, h = cv.height, S = 16, sw = Math.ceil(w / S), sh = Math.ceil(h / S), sm = document.createElement('canvas'); sm.width = sw; sm.height = sh;
    const q = sm.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, sw, sh);
    const lo = q.getImageData(0, 0, sw, sh).data, bg = [0, 1, 2].map(c => { const o = new Float32Array(sw * sh), l = (x, y) => lo[(Math.min(sh - 1, Math.max(0, y)) * sw + Math.min(sw - 1, Math.max(0, x))) * 4 + c]; for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const v = []; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) v.push(l(x + a, y + b)); v.sort((a, b) => a - b); o[y * sw + x] = v[17]; } return o; });
    const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = Math.min(sh - 1, y / S | 0) * sw + Math.min(sw - 1, x / S | 0); let r = 0, g = 0, b = 0; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const k = ((y + a) * w + x + e) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; } r /= 9 * bg[0][p]; g /= 9 * bg[1][p]; b /= 9 * bg[2][p]; if (b - r > 0.055 && Math.min(r, g, b) < 0.88) m[y * w + x] = 1; }
    return { w, h, m };
  }
  function parts({ w, h, m }) { // כתמים. פער של פיקסל או שניים, במקום שקו הטבלה חצה, לא מפריד
    const id = new Int32Array(w * h), out = []; let n = 0; const st = [];
    for (let s = 0; s < w * h; s++) { if (!m[s] || id[s]) continue; const o = { x0: w, x1: 0, y0: h, y1: 0, px: [] }; n++; st.push(s); id[s] = n; while (st.length) { const k = st.pop(), y = k / w | 0, x = k - y * w; o.px.push(k); if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y; for (let a = -3; a < 4; a++) for (let e = -2; e < 3; e++) { const yy = y + a, xx = x + e, q = yy * w + xx; if (yy >= 0 && xx >= 0 && yy < h && xx < w && m[q] && !id[q]) { id[q] = n; st.push(q); } } } if (o.px.length > 14) out.push(o); }
    return out;
  }
  function peel(o, w) { // עיגול שמקיף מספר: מורידים את הקו החיצוני, ומה שבפנים נשאר
    const p = 6, W0 = W(o) + 2 * p, H0 = H(o) + 2 * p, on = new Uint8Array(W0 * H0), fat = new Uint8Array(W0 * H0), D = new Int16Array(W0 * H0).fill(-1), Q = [0]; for (const k of o.px) { const y = (k / w | 0) - o.y0 + p, x = k % w - o.x0 + p; on[y * W0 + x] = 1; for (let a = -4; a < 5; a++) for (let e = -4; e < 5; e++) fat[(y + a) * W0 + x + e] = 1; }
    D[0] = 0; for (let i = 0; i < Q.length; i++) { const k = Q[i], y = k / W0 | 0, x = k % W0; for (const [a, e] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const yy = y + a, xx = x + e, q = yy * W0 + xx; if (yy < 0 || xx < 0 || yy >= H0 || xx >= W0 || D[q] >= 0) continue; const d = fat[q] ? D[k] + 1 : D[k]; if (d > 17 || (fat[k] && !fat[q])) continue; D[q] = d; Q.push(q); } }
    const m = new Uint8Array(W0 * H0); for (let k = 0; k < on.length; k++) if (on[k] && D[k] < 0) m[k] = 1;
    const edge = c => c.px.filter(k => { for (let a = -5; a < 6; a++) for (let e = -5; e < 6; e++) { const q = k + a * W0 + e; if (on[q] && !m[q]) return true; } return false; }).length / c.px.length; // שארית של קו העיגול עצמו
    return parts({ w: W0, h: H0, m }).filter(c => edge(c) < 0.45).map(c => ({ x0: c.x0 + o.x0 - p, x1: c.x1 + o.x0 - p, y0: c.y0 + o.y0 - p, y1: c.y1 + o.y0 - p, px: c.px.map(k => ((k / W0 | 0) + o.y0 - p) * w + k % W0 + o.x0 - p), ring: o }));
  }
  const H = o => o.y1 - o.y0 + 1, W = o => o.x1 - o.x0 + 1, cy = o => (o.y0 + o.y1) / 2, cx = o => (o.x0 + o.x1) / 2;
  const join = (a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), px: a.px.concat(b.px) });
  function image(o, w) { // כמו במאגר שממנו הרשת למדה: 20 פיקסלים, מרכז הכובד באמצע
    const s = 20 / Math.max(H(o), W(o)), f = new Float32Array(784), nw = Math.ceil(W(o) * s) + 1, nh = Math.ceil(H(o) * s) + 1, t = new Float32Array(nw * nh); let sx = 0, sy = 0, n = 0;
    for (const k of o.px) { const y = ((k / w | 0) - o.y0 + 0.5) * s, x = (k % w - o.x0 + 0.5) * s; t[(y | 0) * nw + (x | 0)] += s * s; }
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const v = t[y * nw + x] = Math.min(1, t[y * nw + x] * 1.25); sx += v * x; sy += v * y; n += v; }
    const dx = Math.round(13.5 - sx / n), dy = Math.round(13.5 - sy / n); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const a = y + dy, b = x + dx; if (a >= 0 && b >= 0 && a < 28 && b < 28) f[a * 28 + b] = t[y * nw + x]; }
    return f;
  }

  // ---------- מספרים ----------
  function mend(dg, T) { // ספרה שנשברה לשני חלקים
    for (let i = 0; i < dg.length; i++) for (let j = i + 1; j < dg.length; j++) { const a = dg[i], b = dg[j], v = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), gap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1); if (v > 0.5 * Math.min(W(a), W(b)) && gap < T * 0.2 && Math.min(H(a), H(b)) < T * 0.7 && H(join(a, b)) < T * 1.6) { dg[i] = join(a, b); dg.splice(j, 1); i = -1; break; } }
    return dg;
  }
  function group(list, T) { // ספרות באותו גובה וצמודות: מספר אחד. נקודה קטנה: שבר
    const big = list.filter(o => (H(o) > 14 || W(o) > 14) && !(o.ring && (H(o) > T * 2.1 || o.px.length > W(o) * H(o) * 0.55 && W(o) > T * 0.6)));
    let dg = big.filter(o => H(o) < T * 2.1 && W(o) < T * 3.2 && !(W(o) > H(o) * 2.6)); const dots = list.filter(o => H(o) < T * 0.3 && W(o) < T * 0.35);
    dg = mend(dg, T);
    dg = dg.filter(o => H(o) > T * 0.4).sort((a, b) => a.x0 - b.x0); const rows = [];
    for (const o of dg) { const r = rows.find(r => { const e = r[r.length - 1]; return Math.abs(cy(e) - cy(o)) < Math.max(H(e), H(o)) * 0.6 && o.x0 - e.x1 < T * 1.3; }); r ? r.push(o) : rows.push([o]); }
    return rows.map(r => ({ r, T, dots }));
  }
  function number(P, w, { r, T, dots }) {
    const one = o => { const p = classify(P, image(o, w)), t = p.indexOf(Math.max(...p)); return { o, d: t, p: p[t], can: p.map((v, i) => [i, v]).filter(x => x[0] < 10 && x[1] > 0.06).sort((a, b) => b[1] - a[1]).slice(0, 3) }; };
    const two = (x, n) => { if (n > 2 || W(x.o) < T * 0.75 || (x.d !== 10 && W(x.o) < H(x.o) * 1.25) || (x.d !== 10 && x.p > 0.95 && W(x.o) < H(x.o) * 1.5)) return [x]; const k = split(x.o, w).map(one).sort((a, b) => a.o.x0 - b.o.x0).flatMap(y => two(y, n + 1)); return k.length > 1 && k.every(y => y.d < 10 && y.p > 0.6) ? k : [x]; }; // ספרות שנוגעות זו בזו
    const ds = r.map(one).flatMap(x => two(x, 0)); while (ds.length && ds[0].d === 10) ds.shift(); while (ds.length && ds[ds.length - 1].d === 10) ds.pop(); // כתם בקצה, כמו סימן כפל
    if (!ds.length) return null; let cut = 0; const base = Math.max(...ds.map(x => x.o.y1));
    for (const t of dots) for (let i = 0; i < ds.length - 1; i++) if (cx(t) > ds[i].o.x0 + W(ds[i].o) * 0.5 && cx(t) < cx(ds[i + 1].o) && cy(t) > base - T * 0.6 && cy(t) < base + T * 0.35) cut = i + 1;
    if (!cut && ds.length > 2) { const a = ds[ds.length - 3].o, b = ds.slice(-2).map(x => x.o); if (b.every(o => o.y1 < a.y1 - H(a) * 0.18 && H(o) < H(a) * 0.92)) cut = ds.length - 2; } // אגורות כתובות קטן ולמעלה
    const s = ds.map(x => x.d === 10 ? '?' : x.d), t = cut ? s.slice(0, cut).join('') + '.' + s.slice(cut).join('') : s.join('');
    return { t, v: +t, ok: isFinite(+t) && ds.every(x => x.p > 0.6), p: Math.min(...ds.map(x => x.p)), ds, x0: ds[0].o.x0, x1: ds[ds.length - 1].o.x1, y0: Math.min(...ds.map(x => x.o.y0)), y1: base, y: (Math.min(...ds.map(x => x.o.y0)) + base) / 2, h: T };
  }
  function split(o, w) { // שתי צורות שנוגעות: חותכים במקום הכי דק, גם באלכסון
    let best = null; for (const k of [0, 0.25, 0.5]) { const f = {}; for (const p of o.px) { const u = Math.round(p % w + k * (p / w | 0)); f[u] = (f[u] || 0) + 1; } const u = Object.keys(f).map(Number), a = Math.min(...u), b = Math.max(...u); for (let c = Math.round(a + (b - a) * 0.3); c < a + (b - a) * 0.7; c++) { const v = (f[c - 1] || 0) + (f[c] || 0) + (f[c + 1] || 0); if (!best || v < best.v) best = { v, k, c }; } }
    const out = [[], []]; for (const p of o.px) out[p % w + best.k * (p / w | 0) < best.c ? 0 : 1].push(p);
    return out.filter(a => a.length > 14).map(px => { const xs = px.map(p => p % w), ys = px.map(p => p / w | 0); return { px, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
  }
  function dateOf(P, w, list) { // ספרות, ושני קווים נטויים ביניהן
    const hs = list.map(H).sort((a, b) => a - b), T = hs[hs.length >> 1]; if (list.length < 4 || list.length > 12) return ''; list = mend([...list], T).flatMap(o => W(o) > H(o) * 0.85 && W(o) > T * 0.9 ? split(o, w) : [o]); const c = list.filter(o => H(o) > T * 0.45).sort((a, b) => cx(a) - cx(b)).map(o => ({ o, p: classify(P, image(o, w)) })), now = new Date().getFullYear(); let best = '', top = 0;
    const num = a => { let v = 0, s = 1; for (const x of a) { const q = x.p.slice(0, 10), d = q.indexOf(Math.max(...q)); v = v * 10 + d; s *= q[d] / (1 - Math.min(0.95, x.p[10])); } return a.length > 0 && a.length < 5 ? [v, s] : [0, 0]; };
    for (let i = 1; i < c.length - 2; i++) for (let j = i + 1; j < c.length - 1; j++) { if ([i, j].some(k => W(c[k].o) > H(c[k].o) * 0.75)) continue; const [d, a] = num(c.slice(0, i)), [m, b] = num(c.slice(i + 1, j)), [y0, e] = num(c.slice(j + 1)), y = y0 < 100 ? 2000 + y0 : y0, t = new Date(y, m - 1, d, 12); if (y < now - 2 || y > now + 1 || t.getDate() !== d || t.getMonth() !== m - 1) continue; const s = (a * b * e) ** (1 / (c.length - 2)) * Math.min(1.3, (H(c[i].o) + H(c[j].o)) / 2 / T); if (s > top) { top = s; best = t.toLocaleDateString('sv-SE'); } }
    if (window.HAND.debug) console.log('date', T, list.length, c.map(x => { const p = x.p, d = p.indexOf(Math.max(...p)); return [d, p[d].toFixed(2), x.o.x0, W(x.o), H(x.o)].join(':'); }).join(' '), top, best); return top > 0.5 ? best : '';
  }

  // הטבלה: הכותרות המודפסות אומרות איפה עמודת הכמות ואיפה המחיר
  async function read(lines) {
    const cv = lines.pic; if (!cv) return null;
    const at = re => { for (const l of lines) for (const c of l) if (re.test(c.t) || re.test(c.t.replace(/\s/g, ''))) return [c, l]; return []; };
    const [pr] = at(/מחיר/), [un] = at(/^(ה?כמות|יחידות|יח['׳]?)$/), it = (at(/פריט|תיאור|תאור/)[0]) || null, any = un || pr || it; if (!any) return null;
    let q = un; if (!q && pr && it) { const lo = Math.min(pr.x, it.x), hi = Math.max(pr.x, it.x); q = lines.flat().filter(c => c.x > lo + (hi - lo) * 0.15 && c.x < hi - (hi - lo) * 0.15 && Math.abs(c.y - (pr.y + it.y) / 2) < pr.h * 1.8).sort((a, b) => Math.abs(a.x - pr.x) - Math.abs(b.x - pr.x))[0]; }
    if (!q) return null; const P = await load(), I = ink(cv); let all = parts(I); if (all.length < 3) return { rows: [], blue: false };
    const hs = all.map(H).filter(v => v > 20).sort((a, b) => a - b), T = hs[hs.length >> 1] || 40;
    const near = Math.min(...[pr, it].filter(Boolean).map(c => Math.abs(c.x - q.x))) / 2, half = isFinite(near) ? near : cv.width * 0.08, end = (at(/נהג|חתימ|הרכב/)[0]?.y || cv.height) - q.h * 2.2, top = q.y + q.h * 0.7;
    all = all.flatMap(o => H(o) > T * 2.4 && Math.abs(cx(o) - q.x) < half && cy(o) > top && cy(o) < end ? [o, ...peel(o, I.w)] : [o]);
    const col = (x, e) => all.filter(o => cx(o) > x - e && cx(o) < x + e && cy(o) > top && cy(o) < end), nums = l => group(l, T).map(g => number(P, I.w, g)).filter(Boolean).map(n => { // דיו צמוד שלא נכנס למספר: כנראה ספרה שהתפספסה
      if (all.some(o => H(o) > T * 0.45 && H(o) < T * 2.1 && W(o) < T * 3 && !n.ds.some(x => x.o === o || (x.o.x0 <= cx(o) && x.o.x1 >= cx(o))) && Math.abs(cy(o) - n.y) < T * 0.6 && Math.max(o.x0 - n.x1, n.x0 - o.x1) < T * 0.45)) n.near = true; return n; });
    let Q = nums(col(q.x, half)); const R = pr ? nums(col(pr.x, half * 1.05)) : [], rows = []; const used = new Set(), ring = Q.filter(n => n.ds[0].o.ring && n.ok).sort((a, b) => b.p - a.p)[0]; if (ring) Q = Q.filter(n => n === ring || !n.ds[0].o.ring); // המספר שבתוך העיגול, לא הקשקוש שלידו
   
    for (const n of Q) { const p = R.find(r => Math.abs(r.y - n.y) < n.h * 0.9); if (p) used.add(p); const weak = n.ds.filter(x => x.p <= 0.6); if (!n.near && n.v > 0 && n.v < 1e5 && Number.isInteger(n.v) && (n.ok || (weak.length === 1 && weak[0].d < 10 && weak[0].can.reduce((a, x) => a + x[1], 0) > 0.6 && n.ds.every(x => x.d < 10)))) rows.push({ q: n, p: p?.ok && p.v > 0 ? p : null, raw: p?.t || '', opts: n.ok ? null : weak[0].can.map(([v]) => +n.ds.map(x => x === weak[0] ? v : x.d).join('')) }); else if (p?.ok) used.delete(p); }
    if (rows.length > 1) { const l = rows[rows.length - 1], s = rows.slice(0, -1); const x = l.p && s.length === 1 ? l.p.v / s[0].q.v : 0, pt = s[0].raw; if ((x >= 0.3 && x < 200 && Math.abs(x * 100 - Math.round(x * 100)) < 0.001 && pt[0] === String(x)[0] && !(pt.includes('.') && +pt !== x)) || l.p && s.every(x => x.p) && [1, 10, 100].some(k => Math.abs(s.reduce((a, x) => a + x.q.v * x.p.v / k, 0) - l.p.v) < 0.02 * l.p.v)) { rows.pop(); used.delete(l.p); } }
    const tot = R.filter(r => r.ok && !used.has(r)), crop = n => { const g = Math.round(n.h * 0.5), x = Math.max(0, n.x0 - g), y = Math.max(0, n.y0 - g), w = Math.min(cv.width - x, n.x1 - n.x0 + 2 * g), h = Math.min(cv.height - y, n.y1 - n.y0 + 2 * g), c = document.createElement('canvas'), k = Math.min(1, 90 / h); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); };
    for (const r of rows) { const ps = r.p ? [r.p.v, r.p.v / 100, r.p.v / 10] : []; r.price = r.p?.v || ''; const f = rows.length === 1 && ps.find(p => tot.some(t => Math.abs(t.v - r.q.v * p) < 0.02 * t.v)); if (f) { r.price = f; r.sure = true; } else if (rows.length === 1 && tot.length === 1) { const x = tot[0].v / r.q.v; if (x >= 0.3 && x < 200 && Math.abs(x * 100 - Math.round(x * 100)) < 0.001 && (!r.raw || r.raw[0] === String(x)[0])) { r.price = +x.toFixed(2); r.sure = !!r.raw; } }
      if (!r.sure && r.price >= 100) r.price = r.price < 1000 && !r.p.t.includes('.') ? r.price / 100 : ''; r.img = crop(r.q); }
    const [da] = at(/תאר[יו]?[ךדכר]/); let date = ''; if (da) { date = dateOf(P, I.w, all.filter(o => !o.ring && Math.abs(cy(o) - da.y) < T * 1.1 && o.px.length > 40)); }
    return { rows, date, blue: true, dbg: { Q, R, half, q, pr, top, end, all, I } };
  }
  window.HAND = { read, load, classify };
})();
