/* Rectilinear solids on an uneven grid, and their exact orthographic views (visible / hidden edges). No dependencies. */
(function (G) {
"use strict";
// line types
const NONE = 0, HIDDEN = 1, VISIBLE = 2;
// u: horizontal axis of the view, v: vertical axis (up), w: viewing axis. flip: u runs against the axis. nearHigh: the viewer sits at the large end of w.
const VIEWS = {
  front: { u: 0, v: 2, w: 1, flip: false, nearHigh: false },
  top:   { u: 0, v: 1, w: 2, flip: false, nearHigh: true },
  left:  { u: 1, v: 2, w: 0, flip: true,  nearHigh: false },
  right: { u: 1, v: 2, w: 0, flip: false, nearHigh: true }
};

/** Segments of a view on an nx*ny*nz grid. Each segment lists the cell pairs beside it from near to far. */
function layout(n, view) {
  const o = VIEWS[view], nu = n[o.u], nv = n[o.v], nw = n[o.w], out = [];
  const id = (u, v, w) => {
    if (u < 0 || v < 0 || u >= nu || v >= nv) return -1;
    const c = [0, 0, 0]; c[o.u] = o.flip ? nu - 1 - u : u; c[o.v] = v; c[o.w] = o.nearHigh ? nw - 1 - w : w;
    return c[0] + n[0] * (c[1] + n[1] * c[2]);
  };
  const add = (dir, line, cell, p, q) => { const a = [], b = []; for (let w = 0; w < nw; w++) { a.push(id(...p, w)); b.push(id(...q, w)); } out.push({ dir, line, cell, a, b }); };
  for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) add("v", i, j, [i - 1, j], [i, j]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) add("h", j, i, [i, j - 1], [i, j]);
  return out;
}

/** An edge shows where the material beside the segment changes; it is visible only if nothing covers it. */
function segType(s, F) {
  let covered = false;
  for (let w = 0; w < s.a.length; w++) {
    const a = s.a[w] >= 0 && F[s.a[w]], b = s.b[w] >= 0 && F[s.b[w]];
    if (!!a !== !!b) return covered ? HIDDEN : VISIBLE;
    if (a) covered = true;
  }
  return NONE;
}

const mirror = P => { const L = P[P.length - 1]; return P.map(p => L - p).reverse(); };

/** Joins neighbouring segments of the same type into lines, in view coordinates. */
function merge(segs, types, U, V) {
  const K = new Map(), out = [];
  segs.forEach((s, i) => { const k = s.dir + s.line; if (!K.has(k)) K.set(k, []); K.get(k)[s.cell] = types[i]; });
  for (const [k, T] of K) {
    const dir = k[0], line = +k.slice(1);
    for (let i = 0; i < T.length;) {
      const t = T[i]; let j = i; while (j < T.length && T[j] === t) j++;
      if (t) out.push(dir === "v" ? { a: [U[line], V[i]], b: [U[line], V[j]], t } : { a: [U[i], V[line]], b: [U[j], V[line]], t });
      i = j;
    }
  }
  return out;
}

const size = S => S.P.map(p => p.length - 1);
const cell = (n, x, y, z) => x + n[0] * (y + n[1] * z);

/** Views of a solid {P:[X,Y,Z], F, holes:[{axis, c:[a,b], r}]}; hole centres are given along the two remaining axes in x,y,z order. */
function project(S, view) {
  const n = size(S), o = VIEWS[view], U = o.flip ? mirror(S.P[o.u]) : S.P[o.u], V = S.P[o.v], segs = layout(n, view);
  const lines = merge(segs, segs.map(s => segType(s, S.F)), U, V).map(l => ({ a: l.a, b: l.b, t: l.t === VISIBLE ? "visible" : "hidden" })), circles = [];
  const LU = U[U.length - 1], uu = q => o.flip ? LU - q : q;
  for (const h of S.holes || []) {
    const rest = [0, 1, 2].filter(a => a !== h.axis), at = a => h.c[rest.indexOf(a)], e = Math.max(3, h.r * .5);
    if (o.w === h.axis) {
      const c = [uu(at(o.u)), at(o.v)]; circles.push({ c, r: h.r, t: "visible" });
      lines.push({ a: [c[0] - h.r - e, c[1]], b: [c[0] + h.r + e, c[1]], t: "center" }, { a: [c[0], c[1] - h.r - e], b: [c[0], c[1] + h.r + e], t: "center" });
      continue;
    }
    const [lo, hi] = holeSpan(S, h), vert = o.v === h.axis, k = vert ? uu(at(o.u)) : at(o.v), s = vert ? [lo, hi] : [uu(lo), uu(hi)].sort((a, b) => a - b);
    const L = (q, a, b, t) => vert ? { a: [q, a], b: [q, b], t } : { a: [a, q], b: [b, q], t };
    for (const l of [L(k - h.r, s[0], s[1], "hidden"), L(k + h.r, s[0], s[1], "hidden"), L(k, s[0] - e, s[1] + e, "center")]) {
      const i = vert ? 0 : 1, j = 1 - i, same = lines.find(z => z.hole && z.t === l.t && Math.abs(z.a[i] - l.a[i]) < 1e-6 && Math.abs(z.b[i] - l.b[i]) < 1e-6);   // a hole behind another one
      if (same) { same.a[j] = Math.min(same.a[j], l.a[j]); same.b[j] = Math.max(same.b[j], l.b[j]); } else { l.hole = true; lines.push(l); }
    }
  }
  for (const l of lines) delete l.hole;
  return { lines, circles, w: LU, h: V[V.length - 1] };
}
/** First and last material along the axis of a through hole. */
function holeSpan(S, h) {
  const n = size(S), rest = [0, 1, 2].filter(a => a !== h.axis), at = rest.map((a, i) => S.P[a].findIndex((p, k) => k && h.c[i] < p) - 1), c = [0, 0, 0];
  c[rest[0]] = at[0]; c[rest[1]] = at[1]; let lo = null, hi = null;
  for (let w = 0; w < n[h.axis]; w++) { c[h.axis] = w; if (S.F[cell(n, ...c)]) { if (lo === null) lo = S.P[h.axis][w]; hi = S.P[h.axis][w + 1]; } }
  return [lo, hi];
}

/** One piece, face to face. */
function connected(F, n) {
  const N = F.length, seen = new Uint8Array(N); let start = -1, total = 0;
  for (let i = 0; i < N; i++) if (F[i]) { total++; if (start < 0) start = i; }
  if (!total) return false;
  const st = [start]; seen[start] = 1; let c = 0;
  while (st.length) {
    const i = st.pop(); c++; const x = i % n[0], y = Math.floor(i / n[0]) % n[1], z = Math.floor(i / (n[0] * n[1]));
    for (const [ok, j] of [[x > 0, i - 1], [x < n[0] - 1, i + 1], [y > 0, i - n[0]], [y < n[1] - 1, i + n[0]], [z > 0, i - n[0] * n[1]], [z < n[2] - 1, i + n[0] * n[1]]]) if (ok && F[j] && !seen[j]) { seen[j] = 1; st.push(j); }
  }
  return c === total;
}

/** Grid planes that carry a real face. */
function facePlanes(S) {
  const n = size(S), out = [[], [], []];
  for (let a = 0; a < 3; a++) for (let k = 0; k <= n[a]; k++) {
    const [b, c] = [0, 1, 2].filter(q => q !== a); let hit = false;
    for (let i = 0; i < n[b] && !hit; i++) for (let j = 0; j < n[c] && !hit; j++) {
      const p = [0, 0, 0]; p[b] = i; p[c] = j;
      const g = q => { if (q < 0 || q >= n[a]) return 0; p[a] = q; return S.F[cell(n, ...p)]; };
      if (!!g(k - 1) !== !!g(k)) hit = true;
    }
    if (hit) out[a].push(S.P[a][k]);
  }
  return out;
}

const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const API = { NONE, HIDDEN, VISIBLE, VIEWS, layout, segType, merge, project, holeSpan, connected, facePlanes, size, cell, mirror, rng };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTSolid = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
