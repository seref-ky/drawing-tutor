/* Reads the lines, circles and dimension lines of a straightened photo without any AI. The user frames the views and types the numbers. */
(function (G) {
"use strict";
const node = typeof module !== "undefined" && module.exports, I = node ? require("./ink.js") : G.DTInk;

/** Level or upright strokes inside a box [x0, y0, x1, y1]: {vert, p, lo, hi, t} */
function strokes(m, w, h, box, k, min) {
  const out = [], half = Math.max(1, Math.round(1.6 * k)), gap = 9 * k;
  for (const vert of [true, false]) {
    const c = vert ? 0 : 1, e = 1 - c, P0 = Math.max(half, Math.round(box[c])), P1 = Math.min((vert ? w : h) - 1 - half, Math.round(box[c + 2])), Q0 = Math.max(0, Math.round(box[e])), Q1 = Math.min((vert ? h : w) - 1, Math.round(box[e + 2])), C = [];
    const hit = (p, q) => { for (let i = -half; i <= half; i++) if (m[vert ? q * w + p + i : (p + i) * w + q]) return 1; return 0; };
    for (let p = P0; p <= P1; p++) {
      let start = -1, last = -1, sum = 0; const end = () => { if (start >= 0 && last - start >= min && sum / (last - start + 1) > .5) C.push({ p, lo: start, hi: last, sum }); start = -1; sum = 0; };
      for (let q = Q0; q <= Q1; q++) if (hit(p, q)) { if (start < 0) start = q; else if (q - last > gap) { end(); start = q; } last = q; sum++; } end();
    }
    C.sort((a, b) => b.sum - a.sum); const keep = [];
    for (const z of C) if (!keep.some(o => Math.abs(o.p - z.p) < 7 * k && Math.min(o.hi, z.hi) - Math.max(o.lo, z.lo) > .3 * (z.hi - z.lo))) { const near = C.filter(o => Math.abs(o.p - z.p) <= 4 * k && o.sum > .985 * z.sum && Math.abs(o.lo - z.lo) < 6 * k && Math.abs(o.hi - z.hi) < 6 * k).map(o => o.p); z.at = near.reduce((a, b) => a + b, 0) / near.length; keep.push(z); }
    for (const z of keep) {
      const R = []; let s = -1; for (let q = z.lo; q <= z.hi + 1; q++) { const b = q <= z.hi && hit(z.p, q); if (b && s < 0) s = q; if (!b && s >= 0) { R.push([s, q - 1]); s = -1; } }
      for (let i = R.length - 1; i > 0; i--) if (R[i][0] - R[i - 1][1] <= 1.3 * k) { R[i - 1][1] = R[i][1]; R.splice(i, 1); }
      // one long run is a solid line, several short ones are dashes; both can follow each other on one straight line
      const parts = []; for (const r of R) { const solid = r[1] - r[0] > 26 * k, l = parts[parts.length - 1]; if (!solid && l && !l.solid) l.R.push(r); else parts.push({ solid, R: [r] }); }
      for (let i = parts.length - 1; i >= 0; i--) if (!parts[i].solid && parts[i].R.length < 3 && parts.length > 1) { const L = parts[i - 1], N = parts[i + 1], t = L || N; if (t.solid) { t.R = [[Math.min(t.R[0][0], parts[i].R[0][0]), Math.max(t.R[t.R.length - 1][1], parts[i].R[parts[i].R.length - 1][1])]]; parts.splice(i, 1); } }
      for (const g of parts) {
        const lo = g.R[0][0], hi = g.R[g.R.length - 1][1]; if (hi - lo < min) continue; const len = g.R.map(r => r[1] - r[0] + 1).sort((a, b) => a - b), ink = len.reduce((a, b) => a + b, 0) / (hi - lo + 1);
        const dots = len.filter(q => q < 6.2 * k).length, t = g.solid || ink > .95 ? "visible" : g.R.length < 2 ? "visible" : dots >= Math.max(1, .28 * len.length) && len[len.length - 1] > 10 * k ? "center" : "hidden";
        out.push({ vert, p: z.at, lo, hi, t });
      }
    }
  }
  return out;
}

function circles(m, w, h, box, k) {
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < w && y < h ? m[y * w + x] : 0; }, T = Array.from({ length: 32 }, (_, i) => [Math.cos(i * Math.PI / 16 + .05), Math.sin(i * Math.PI / 16 + .05)]);
  const ring = (x, y, r, b) => { let s = 0; for (const [u, v] of T) { let q = 0; for (let j = -b; j <= b && !q; j++) q = at(x + (r + j) * u, y + (r + j) * v); s += q; } return s / 32; }, C = [], max = Math.min(box[2] - box[0], box[3] - box[1]) * .42, st = Math.max(2, Math.round(1.4 * k));
  for (let r = 7 * k; r < max; r += st) for (let y = box[1] + r; y < box[3] - r; y += st) for (let x = box[0] + r; x < box[2] - r; x += st) { const q = T[0], z = T[8]; if (!at(x + (r - 1) * q[0], y) && !at(x + r * q[0], y) && !at(x + (r + 1) * q[0], y) && !at(x + (r + 2) * q[0], y) && !at(x, y + r * z[1])) continue; const s = ring(x, y, r, 1); if (s > .72) C.push({ x, y, r, s }); }
  C.sort((a, b) => b.s - a.s); const out = [];
  for (const c of C) {
    if (out.some(o => Math.hypot(o.x - c.x, o.y - c.y) < Math.max(o.r, c.r))) continue; let b = { ...c, s: 0 };
    for (let x = -4 * k; x <= 4 * k; x += .5 * k) for (let y = -4 * k; y <= 4 * k; y += .5 * k) for (let r = -4 * k; r <= 4 * k; r += .5 * k) { const s = ring(c.x + x, c.y + y, c.r + r, 0) + ring(c.x + x, c.y + y, c.r + r, 1); if (s > b.s) b = { x: c.x + x, y: c.y + y, r: c.r + r, s }; }
    if (b.r > 8.5 * k && ring(b.x, b.y, b.r, 2) > .9 && ring(b.x, b.y, b.r - 5 * k, 0) < .45 && ring(b.x, b.y, b.r + 5 * k, 0) < .45) out.push(b);
  }
  return out.map(o => ({ c: [o.x, o.y], r: o.r, t: "visible" }));
}

/** read(gray, w, h, boxes, system) : boxes [[x0, y0, x1, y1], ...] around the views, dimensions left out -> drawing with empty dimension texts */
function read(gray, w, h, boxes, system) {
  const m = I.mask(gray, w, h), k = Math.max(1, Math.max(w, h) / 800), views = [], dims = [];
  boxes.forEach((b, n) => {
    const O = circles(m, w, h, b, k), S = strokes(m, w, h, b, k, 15 * k).filter(s => !O.some(o => { const c = s.vert ? 0 : 1, d = Math.abs(o.c[c] - s.p), q = o.c[1 - c]; return d > 4 * k && d < o.r + 5 * k && q + o.r + 6 * k > s.lo && q - o.r - 6 * k < s.hi && s.hi - s.lo < 2.4 * o.r + 4 * k; }));
    for (const s of S) if (O.some(o => Math.abs(o.c[s.vert ? 0 : 1] - s.p) < 4 * k && s.lo < o.c[s.vert ? 1 : 0] && s.hi > o.c[s.vert ? 1 : 0] && s.hi - s.lo < 6 * o.r)) s.t = "center";
    // the outline: outermost solid lines; whatever sticks out of it belongs to dimensions
    const V = S.filter(s => s.t !== "center"), ends = (a, q) => V.filter(s => s.vert === a).flatMap(s => [s.lo, s.hi].filter(z => z > b[a ? 1 : 0] + 2 * k && z < b[a ? 3 : 2] - 2 * k)).sort((x, y) => q ? y - x : x - y);
    const edge = (vert, hi) => {        // a stroke that runs on into the frame is an extension line, a short one may be writing
      const c = vert ? 0 : 1, L = V.filter(s => s.vert === vert), far = L.filter(s => L.filter(o => Math.abs(o.p - s.p) < 5 * k).reduce((q, o) => q + o.hi - o.lo, 0) > .22 * (b[3 - c] - b[1 - c])).map(s => s.p), a = far.length ? (hi ? Math.max(...far) : Math.min(...far)) : null, E = ends(!vert, hi), e = E.find(q => E.filter(z => Math.abs(z - q) < 6 * k).length > 1);
      return a === null ? e === undefined ? b[hi ? c + 2 : c] : e : e === undefined || Math.abs(a - e) < 12 * k ? a : hi ? Math.max(a, e) : Math.min(a, e);
    };
    const B = [edge(true, false), edge(false, false), edge(true, true), edge(false, true)];
    const lines = []; for (const s of S) {
      const e = s.vert ? 1 : 0, c = 1 - e; let { lo, hi, t } = s; if (t !== "center") { if (s.p < B[c] - 6 * k || s.p > B[c + 2] + 6 * k) continue; lo = Math.max(lo, B[e]); hi = Math.min(hi, B[e + 2]); if (hi - lo < 9 * k) continue; }
      if (t !== "center") { const J = [B[e], B[e + 2], ...V.filter(o => o.vert !== s.vert && o.lo - 9 * k < s.p && o.hi + 9 * k > s.p).map(o => o.p)], f = q => { const z = J.reduce((a, b) => Math.abs(b - q) < Math.abs(a - q) ? b : a); if (Math.abs(z - q) < 9 * k) { held++; return z; } return q; }; let held = 0; lo = f(lo); hi = f(hi); if (hi - lo < 9 * k || !held || t === "hidden" && held < 2 && hi - lo < 70 * k) continue; }   // a short dashed stroke with a loose end is writing
      lines.push(s.vert ? { a: [s.p, lo], b: [s.p, hi], t } : { a: [lo, s.p], b: [hi, s.p], t });
    }
    // writing inside a view forms an island; part lines hang together with the outline
    const on = new Set(lines.filter(l => l.t !== "center" && (() => { const v = l.a[0] === l.b[0], c = v ? 0 : 1; return [B[c], B[c + 2]].some(q => Math.abs(q - l.a[c]) < 5 * k) || [B[1 - c], B[3 - c]].some(q => Math.abs(q - l.a[1 - c]) < 2 || Math.abs(q - l.b[1 - c]) < 2); })()));
    const meet = (l, o) => { const v = l.a[0] === l.b[0], c = v ? 0 : 1, e = 1 - c; return (o.a[0] === o.b[0]) !== v && [l.a, l.b].some(p => Math.abs(p[e] - o.a[e]) < 3 * k) && l.a[c] > Math.min(o.a[c], o.b[c]) - 6 * k && l.a[c] < Math.max(o.a[c], o.b[c]) + 6 * k; };
    for (let go = true; go;) { go = false; for (const l of lines) if (l.t !== "center" && !on.has(l) && [...on].some(o => meet(l, o) || meet(o, l))) { on.add(l); go = true; } }
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].t !== "center" && !on.has(lines[i])) lines.splice(i, 1);
    views.push({ id: "ABC"[n], lines, circles: O, box: B });
  });
  // dimension lines run beside a view and end at positions the view has
  views.forEach((v, n) => {
    const B = v.box, P = [0, 1].map(c => [B[c], B[c + 2], ...v.lines.filter(l => l.t !== "center" && Math.abs(l.a[c] - l.b[c]) < 1).map(l => l.a[c]), ...v.circles.map(o => o.c[c])]);
    for (const vert of [false, true]) {
      const c = vert ? 1 : 0, o = 1 - c, reach = 170 * k, D = [];
      for (const side of [0, 1]) {
        const z = [0, 0, 0, 0]; z[c] = B[c] - 14 * k; z[c + 2] = B[c + 2] + 14 * k; z[o] = side ? B[o + 2] + 8 * k : B[o] - reach; z[o + 2] = side ? B[o + 2] + reach : B[o] - 8 * k;
        views.forEach((u, j) => { if (j === n) return; const q = u.box, over = Math.min(q[c + 2], z[c + 2]) - Math.max(q[c], z[c]) > 0; if (!over) return; if (side && q[o] > B[o + 2]) z[o + 2] = Math.min(z[o + 2], q[o] - 5 * k); if (!side && q[o + 2] < B[o]) z[o] = Math.max(z[o], q[o + 2] + 5 * k); });
        if (z[o + 2] - z[o] < 6 * k) continue;
        for (const s of strokes(m, w, h, z, k, 14 * k)) {
          if (s.vert !== vert || s.t === "center" && s.hi - s.lo < 30 * k) continue; const f = q => P[c].reduce((a, b) => Math.abs(b - q) < Math.abs(a - q) ? b : a), near = (q, z) => Math.abs(q - z) <= 9 * k, A = near(f(s.lo), s.lo), Z = near(f(s.hi), s.hi); if (!A && !Z) continue;
          const a = A ? f(s.lo) : s.lo, b = Z ? f(s.hi) : s.hi; if (Math.abs(a - b) < 12 * k) continue;      // one end may be free: the edge it belongs to can be the one the student forgot
          // extension lines tie it to one view
          const y0 = side ? B[o + 2] : s.p, y1 = side ? s.p : B[o], tie = [a, b].map(q => { let n = 0, i = 0; for (let y = Math.ceil(y0 + 2 * k); y < y1 - 2 * k; y++) { n++; for (let j = -Math.round(3 * k); j <= 3 * k; j++) { const u = Math.round(q) + j; if (m[vert ? u * w + y : y * w + u]) { i++; break; } } } return n ? i / n : 1; }), ink = (tie[0] + tie[1]) / 2;
          if (A && Z ? ink > .45 : Math.min(...tie) > .8 && y1 - y0 > 10 * k) D.push({ view: v.id, kind: vert ? "vertical" : "horizontal", a, b, at: s.p, text: "", sure: 1, ink });
        }
      }
      dims.push(...D);
    }
    // of equal holes the one with a leader comes first: ink on a slanted ray just outside the circle
    const lead = o => { let best = 0; for (let i = 0; i < 72; i++) { const t = i * Math.PI / 36; if (Math.min(Math.abs(Math.sin(t)), Math.abs(Math.cos(t))) < .2) continue; let n = 0; for (let r = o.r + 4 * k; r < o.r + 16 * k; r += k) if (m[Math.round(o.c[1] + r * Math.sin(t)) * w + Math.round(o.c[0] + r * Math.cos(t))]) n++; best = Math.max(best, n); } return best; };
    for (const o of v.circles.map(o => [lead(o), o]).sort((a, b) => b[0] - a[0]).map(q => q[1])) if (!dims.some(q => q.kind === "diameter" && q.view === v.id && Math.abs(q.r - o.r) < .16 * o.r)) dims.push({ view: v.id, kind: "diameter", a: o.c.slice(), at: o.c.slice(), r: o.r, text: "", sure: 1 });
  });
  const twin = (p, q) => p !== q && p.kind === q.kind && p.kind !== "diameter" && Math.abs(p.at - q.at) < 5 * k && Math.min(Math.max(p.a, p.b), Math.max(q.a, q.b)) - Math.max(Math.min(p.a, p.b), Math.min(q.a, q.b)) > 8 * k;
  const one = dims.filter((q, i) => !dims.some((p, j) => twin(p, q) && (p.ink > q.ink + 1e-6 || Math.abs(p.ink - q.ink) <= 1e-6 && j < i)));
  return { width: w, height: h, system: system || 1, views, dims: one };
}
/** Where to look for the number of a dimension, for a cut-out of the photo. */
function window(q, k) {
  if (q.kind === "diameter") return [q.a[0] - 3 * q.r - 20 * k, q.a[1] - 3 * q.r - 30 * k, q.a[0] + 3 * q.r + 70 * k, q.a[1] + 3 * q.r + 20 * k];
  const c = (q.a + q.b) / 2; return q.kind === "horizontal" ? [c - 42 * k, q.at - 21 * k, c + 42 * k, q.at + 8 * k] : [q.at - 24 * k, c - 34 * k, q.at + 8 * k, c + 34 * k];
}
const API = { read, strokes, circles, window };
if (node) module.exports = API; else G.DTRead = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
