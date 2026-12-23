/* Makes practice drawings: a random machined block, its views and dimensions, and a chosen number of deliberate mistakes with an answer key.
   A sheet uses the same format a reader returns for a photo (see prompt.js), so it can be checked directly. */
(function (G) {
"use strict";
const S = typeof module !== "undefined" && module.exports ? require("./solid.js") : G.DTSolid;
const K = 3.2, GAP = 118, M = 96;   // px per mm, space between views, margin

function part(R, level) {
  const pick = a => a[Math.floor(R() * a.length)], r5 = (a, b) => 5 * Math.round((a + R() * (b - a)) / 5);
  const D = [r5(70, 110), r5(40, 60), r5(35, 60)], cuts = [];
  const step = () => { const w = r5(.25 * D[0], .5 * D[0]), h = r5(.35 * D[2], .65 * D[2]); return R() < .5 ? [[D[0] - w, 0, h], D] : [[0, 0, h], [w, D[1], D[2]]]; };
  const slot = () => { const a = r5(.3 * D[0], .45 * D[0]), w = r5(15, 25), h = r5(.4 * D[2], .7 * D[2]); return [[a, 0, h], [a + w, D[1], D[2]]]; };
  const front = () => { const y = r5(.3 * D[1], .5 * D[1]), h = r5(.35 * D[2], .65 * D[2]); return [[0, 0, h], [D[0], y, D[2]]]; };
  const corner = () => { const w = r5(.2 * D[0], .35 * D[0]), y = r5(.3 * D[1], .5 * D[1]); return R() < .5 ? [[D[0] - w, 0, 0], [D[0], y, D[2]]] : [[0, D[1] - y, 0], [w, D[1], D[2]]]; };
  const under = () => { const a = r5(.3 * D[0], .4 * D[0]), w = r5(20, 30), h = r5(8, .3 * D[2]); return [[a, 0, 0], [a + w, D[1], h]]; };
  const kinds = [step, slot, front, corner, under], used = new Set();
  while (cuts.length < level) { const k = pick(kinds); if (used.has(k)) continue; used.add(k); cuts.push(k()); }
  const P = [0, 1, 2].map(a => [...new Set([0, D[a], ...cuts.flatMap(c => [c[0][a], c[1][a]])])].sort((x, y) => x - y)), n = P.map(p => p.length - 1);
  const F = new Uint8Array(n[0] * n[1] * n[2]).fill(1), mid = (a, i) => (P[a][i] + P[a][i + 1]) / 2;
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) {
    const c = [mid(0, x), mid(1, y), mid(2, z)]; if (cuts.some(([a, b]) => c.every((q, i) => q > a[i] && q < b[i]))) F[S.cell(n, x, y, z)] = 0;
  }
  const s = { P, F, holes: [] };
  if (P.some(p => p.some((q, i) => i && q - p[i - 1] < 5)) || !S.connected(F, n)) return part(R, level);
  if (S.facePlanes(s).some((p, a) => p.length !== P[a].length)) return part(R, level);
  // vertical holes in the largest clear footprint
  const cand = []; for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) { let full = true; for (let z = 0; z < n[2]; z++) if (z === 0 && !F[S.cell(n, x, y, z)]) full = false; if (full) cand.push([x, y, Math.min(P[0][x + 1] - P[0][x], P[1][y + 1] - P[1][y])]); }
  cand.sort((a, b) => b[2] - a[2]);
  const d = pick([8, 10, 12]);
  for (const [x, y, w] of cand.slice(0, R() < .5 ? 2 : 1)) if (w >= d + 8) s.holes.push({ axis: 2, c: [mid(0, x), mid(1, y)], r: d / 2 });
  return s;
}

/** A correct sheet for a solid. sys: 1 first angle, 3 third angle. */
function sheet(s, sys, R) {
  const side = sys === 1 ? "left" : "right", V = {}; for (const v of ["front", "top", side]) V[v] = S.project(s, v);
  const O = { front: [M, M], top: [M, M] }; const f = V.front, t = V.top, below = sys === 1 ? S.facePlanes(s)[0].length - 1 : s.holes.length, gap = Math.max(GAP, 22 * below + 44);
  if (sys === 1) O.top = [M, M + f.h * K + gap]; else O.front = [M, M + t.h * K + gap];
  O[side] = [M + f.w * K + GAP, O.front[1]];
  const px = (v, p) => [O[v][0] + p[0] * K, O[v][1] + (V[v].h - p[1]) * K], views = [], dims = [];
  for (const v of ["front", "top", side]) views.push({ id: v, lines: V[v].lines.map(l => ({ a: px(v, l.a), b: px(v, l.b), t: l.t })), circles: V[v].circles.map(c => ({ c: px(v, c.c), r: c.r * K, t: c.t })) });
  const num = q => String(Math.round(q * 100) / 100), P = S.facePlanes(s), H = s.holes;
  // plan of linear dimensions: [view, direction, from, to], each axis from its zero edge
  const plan = []; const base = (v, dir, L, list) => { for (const q of list) if (q > 0 && q < L) plan.push([v, dir, 0, q]); if (L) plan.push([v, dir, 0, L]); };
  const Lx = f.w, Lz = f.h, Ly = t.h, uniq = a => [...new Set(a)].sort((x, y) => x - y);
  base("front", "h", Lx, P[0]); base("front", "v", Lz, P[2]); base(side, "h", Ly, P[1]);
  for (const q of uniq(H.map(h => h.c[0]))) if (!P[0].includes(q)) plan.push(["top", "h", 0, q]);
  for (const q of uniq(H.map(h => h.c[1]))) if (!P[1].includes(q)) plan.push(["top", "v", 0, q]);
  const level = {};
  for (const [v, dir, a, b] of plan) {
    const k = v + dir, n = level[k] = (level[k] || 0) + 1, off = 20 + 22 * (n - 1);
    const flip = S.VIEWS[v].flip && dir === "h", A = flip ? V[v].w - a : a, B = flip ? V[v].w - b : b;
    const p = dir === "h" ? [px(v, [A, 0]), px(v, [B, 0])] : [px(v, [0, A]), px(v, [0, B])];
    const line = dir === "h" ? O[v][1] + V[v].h * K + off : O[v][0] - off;
    dims.push({ view: v, kind: dir === "h" ? "horizontal" : "vertical", a: dir === "h" ? p[0][0] : p[0][1], b: dir === "h" ? p[1][0] : p[1][1], at: line, text: num(b - a), sure: 1 });
  }
  const byR = new Map(); for (const c of views[1].circles) { const k = Math.round(c.r * 100); byR.has(k) ? byR.get(k).push(c) : byR.set(k, [c]); }
  for (const L of byR.values()) dims.push({ view: "top", kind: "diameter", a: L[0].c.slice(), at: [L[0].c[0] + L[0].r + 26, L[0].c[1] - L[0].r - 22], text: (L.length > 1 ? L.length + "X " : "") + "Ø" + num(2 * L[0].r / K), sure: 1 });
  const w = O[side][0] + V[side].w * K + M, h = Math.max(O.top[1] + t.h * K, O.front[1] + f.h * K + (sys === 1 ? 0 : 22 * (S.facePlanes(s)[0].length - 1))) + M;
  return { width: Math.round(w), height: Math.round(h), system: sys, views, dims };
}

// ---------------------------------------------------------------- deliberate mistakes; each returns what was done, or null if it does not fit
const len = l => Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]), mid = l => [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
const solidLines = (d, f) => d.views.flatMap(v => v.lines.filter(l => l.t !== "center" && f(l)).map(l => [v, l]));
const BREAK = {
  missing_line(d, R) {
    const L = solidLines(d, l => !l.used && len(l) > 20); if (!L.length) return null; const [v, l] = L[Math.floor(R() * L.length)];
    v.lines = v.lines.filter(q => q !== l); return { code: "missing_line", view: v.id, at: mid(l), a: l.a, b: l.b, expect: l.t };
  },
  wrong_type(d, R) {
    const L = solidLines(d, l => !l.used && len(l) > 20); if (!L.length) return null; const [v, l] = L[Math.floor(R() * L.length)];
    const was = l.t; l.t = was === "visible" ? "hidden" : "visible"; l.used = 1; return { code: "wrong_type", view: v.id, at: mid(l), a: l.a, b: l.b, expect: was };
  },
  extra_line(d, R) {
    const v = d.views[Math.floor(R() * d.views.length)], L = v.lines.filter(l => l.t !== "center"), vert = l => Math.abs(l.a[0] - l.b[0]) < 1;
    const X = [...new Set(L.filter(vert).map(l => l.a[0]))].sort((a, b) => a - b), Y = [...new Set(L.filter(l => !vert(l)).map(l => l.a[1]))].sort((a, b) => a - b), C = [];
    for (let i = 1; i < X.length - 1; i++) for (let j = 1; j < Y.length; j++) { const y = (Y[j] + Y[j - 1]) / 2; if (Y[j] - Y[j - 1] > 20 && !L.some(l => vert(l) && Math.abs(l.a[0] - X[i]) < 8 && Math.min(l.a[1], l.b[1]) < y && Math.max(l.a[1], l.b[1]) > y) && !v.circles.some(c => Math.abs(c.c[0] - X[i]) < c.r + 8)) C.push({ a: [X[i], Y[j]], b: [X[i], Y[j - 1]], t: "visible", used: 1 }); }
    if (!C.length) return null; const l = C[Math.floor(R() * C.length)]; v.lines.push(l); return { code: "extra_line", view: v.id, at: mid(l), a: l.a, b: l.b };
  },
  missing_dim(d, R) {
    const L = d.dims.filter(q => q.kind !== "diameter" && !q.used); if (!L.length) return null; const q = L[Math.floor(R() * L.length)];
    d.dims = d.dims.filter(z => z !== q); return { code: "missing_dim", view: q.view, kind: q.kind, at: dimPoint(d, q), expect: q.text };
  },
  wrong_value(d, R) {
    const L = d.dims.filter(q => q.kind !== "diameter" && !q.used); if (!L.length) return null; const q = L[Math.floor(R() * L.length)], v = +q.text;
    const was = q.text, k = Math.max(5, 5 * Math.round(v * .06) + 5); q.text = String(R() < .5 || v - k < 5 ? v + k : v - k); q.used = 1;
    return { code: "wrong_value", view: q.view, kind: q.kind, at: dimPoint(d, q), expect: was, wrote: q.text };
  },
  missing_symbol(d) {
    const q = d.dims.find(z => z.kind === "diameter" && !z.used); if (!q) return null; const was = q.text; q.text = was.replace("Ø", ""); q.used = 1; return { code: "missing_symbol", view: q.view, at: q.at, expect: was, wrote: q.text };
  },
  missing_diameter(d) {
    const q = d.dims.find(z => z.kind === "diameter" && !z.used); if (!q) return null; d.dims = d.dims.filter(z => z !== q); return { code: "missing_diameter", view: q.view, at: q.a, expect: q.text };
  },
  wrong_count(d) {
    const q = d.dims.find(z => z.kind === "diameter" && !z.used && /^\d+X/.test(z.text)); if (!q) return null; const was = q.text; const n = parseInt(was, 10); q.text = was.replace(/^\d+/, n + 1); q.used = 1; return { code: "wrong_count", view: q.view, at: q.at, expect: was, wrote: q.text, n };
  },
  missing_center(d, R) {
    const v = d.views.find(z => z.circles.length); if (!v) return null; const c = v.circles[Math.floor(R() * v.circles.length)], on = l => l.t === "center" && Math.hypot(mid(l)[0] - c.c[0], mid(l)[1] - c.c[1]) < 3;
    if (!v.lines.some(on)) return null; v.lines = v.lines.filter(l => !on(l)); return { code: "missing_center", view: v.id, at: c.c };
  }
};
const dimPoint = (d, q) => q.kind === "horizontal" ? [(q.a + q.b) / 2, q.at] : q.kind === "vertical" ? [q.at, (q.a + q.b) / 2] : q.at;

/** make({seed, level 1-3, errors 0-5, system 1|3, kinds}) -> {solid, right, sheet, key} */
function make(o) {
  const R = S.rng(o.seed), solid = part(R, o.level || 2), right = sheet(solid, o.system || 1, R), d = JSON.parse(JSON.stringify(right)), key = [];
  const kinds = o.kinds || Object.keys(BREAK); let guard = 0;
  while (key.length < (o.errors === undefined ? 3 : o.errors) && guard++ < 60) {
    const k = kinds[Math.floor(R() * kinds.length)]; if (key.filter(e => e.code === k).length >= 2) continue;
    // two mistakes on the same spot would hide each other
    const copy = JSON.parse(JSON.stringify(d)), e = BREAK[k](copy, R); if (!e || key.some(q => q.view === e.view && Math.hypot(q.at[0] - e.at[0], q.at[1] - e.at[1]) < 40)) continue;
    Object.assign(d, copy); key.push({ ...e, why: "key" });
  }
  for (const v of d.views) for (const l of v.lines) delete l.used; for (const q of d.dims) delete q.used;
  return { solid, right, sheet: d, key };
}
const API = { make, part, sheet, dimPoint, BREAK, K };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTMake = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
