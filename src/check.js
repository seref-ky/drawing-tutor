/* Checks one drawing without knowing the part. The views are explained by the solid that fits them best; whatever that solid
   contradicts is a missing, extra or mistyped line. Dimensions are treated as equations between the faces of that solid. */
(function (G) {
"use strict";
const S = typeof module !== "undefined" && module.exports ? require("./solid.js") : G.DTSolid;
const TOLS = [.022, .034, .048, .012];   // of the longest side: closer coordinates are the same edge; the one that explains the views best is used
const NAME = ["x", "y", "z"], T = { hidden: S.HIDDEN, visible: S.VISIBLE };
const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
class DrawingError extends Error { constructor(code) { super(code); this.code = code; } }

/** Accepts a reader's answer (object or text that contains JSON) and keeps only well-formed parts. */
function parse(input) {
  let d = input;
  if (typeof d === "string") { const a = d.indexOf("{"), b = d.lastIndexOf("}"); if (a < 0 || b <= a) throw new DrawingError("json"); try { d = JSON.parse(d.slice(a, b + 1)); } catch { throw new DrawingError("json"); } }
  const pt = p => Array.isArray(p) && p.length >= 2 && p.every(q => Number.isFinite(+q)) ? [+p[0], +p[1]] : null, t = q => /^(hidden|center|visible)$/.test(q) ? q : "visible";
  const views = (Array.isArray(d && d.views) ? d.views : []).slice(0, 3).map((v, i) => ({
    id: String(v.id || i), lines: (v.lines || []).map(l => ({ a: pt(l.a), b: pt(l.b), t: t(l.t) })).filter(l => l.a && l.b), circles: (v.circles || []).map(c => ({ c: pt(c.c), r: +c.r, t: t(c.t) })).filter(c => c.c && c.r > 0)
  })).filter(v => v.lines.filter(l => l.t !== "center").length >= 3);
  if (views.length < 2) throw new DrawingError("views");
  const dims = (Array.isArray(d.dims) ? d.dims : []).map((q, i) => ({ i, view: String(q.view), kind: q.kind, a: q.kind === "horizontal" || q.kind === "vertical" ? +q.a : pt(q.a), b: +q.b, at: q.at, text: String(q.text === undefined ? "" : q.text).trim(), sure: Number.isFinite(+q.sure) ? +q.sure : 1 }))
    .filter(q => /^(horizontal|vertical|diameter|radius)$/.test(q.kind) && views.some(v => v.id === q.view) && (Array.isArray(q.a) || Number.isFinite(q.a) && Number.isFinite(q.b)));
  return { width: +d.width || 0, height: +d.height || 0, system: +d.system === 3 ? 3 : 1, views, dims };
}
const number = t => { const m = /(\d+(?:[.,]\d+)?)\s*(?:$|[^\dxX×.,])/.exec(t.replace(/^\s*\d+\s*[xX×]\s*/, "").replace(/[ØøΦφ⌀R]/g, " ").trim()); return m ? parseFloat(m[1].replace(",", ".")) : NaN; };

/** Outline of a view: where at least two line ends agree and half of them lie, not the single furthest point (an extension line read as an edge).
    A dimension that starts there counts as agreement. */
function box(v, dims) {
  const P = v.lines.filter(l => l.t !== "center").flatMap(l => [l.a, l.b]), a = [], b = [];
  for (let i = 0; i < 2; i++) {
    const Q = P.map(p => p[i]).sort((x, y) => x - y), s = .025 * Math.max(...[0, 1].map(j => Math.max(...P.map(p => p[j])) - Math.min(...P.map(p => p[j])))), D = (dims || []).filter(q => q.view === v.id && q.kind === (i ? "vertical" : "horizontal")).flatMap(q => [q.a, q.b]), end = L => { for (const q of L) { const n = L.filter(z => Math.abs(z - q) < s && (L[0] <= L[L.length - 1] ? z >= q : z <= q)); if (n.length > 1 || D.some(z => Math.abs(z - q) < s)) return med(n); } return L[0]; };
    a[i] = end(Q); b[i] = end(Q.slice().reverse());
  }
  return { a, b, w: b[0] - a[0], h: b[1] - a[1], c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
}
/** Front view is the one the other two line up with. */
function arrange(d, F) {
  const B = d.views.map(v => box(v, d.dims)), rel = (i, j) => Math.abs(B[j].c[0] - B[i].c[0]) < Math.abs(B[j].c[1] - B[i].c[1]) ? "v" : "h", n = B.length; let f = 0;
  if (n === 3) { const k = [0, 1, 2].findIndex(i => { const r = [0, 1, 2].filter(j => j !== i).map(j => rel(i, j)); return r[0] !== r[1]; }); f = Math.max(0, k); }
  else f = rel(0, 1) === "h" ? (B[0].c[0] < B[1].c[0] ? 0 : 1) : (B[0].c[1] < B[1].c[1]) === (d.system === 1) ? 0 : 1;
  const out = [{ name: "front", v: d.views[f], b: B[f] }];
  for (let j = 0; j < n; j++) if (j !== f) {
    if (rel(f, j) === "v") { const below = B[j].c[1] > B[f].c[1]; out.push({ name: "top", v: d.views[j], b: B[j] }); if (below !== (d.system === 1)) F.push({ code: "view_place", level: "error", view: d.views[j].id, at: B[j].c, system: d.system }); }
    else { const onRight = B[j].c[0] > B[f].c[0]; out.push({ name: onRight === (d.system === 1) ? "left" : "right", v: d.views[j], b: B[j] }); }
  }
  return out;
}

function solve(n, W, seed) {           // W: [{segs, want}], returns best solids
  const N = n[0] * n[1] * n[2], R = S.rng(seed || 7), F0 = new Uint8Array(N).fill(1);
  const cost = F => { let c = 0; for (const w of W) for (let i = 0; i < w.segs.length; i++) { const t = S.segType(w.segs[i], F), q = w.want[i]; if (t !== q) c += t && q ? .7 : 1; } return c; };
  const B = []; for (let a = 0; a < n[0]; a++) for (let b = a; b < n[0]; b++) for (let c = 0; c < n[1]; c++) for (let d = c; d < n[1]; d++) for (let e = 0; e < n[2]; e++) for (let f = e; f < n[2]; f++) {
    const I = []; for (let z = e; z <= f; z++) for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) I.push(S.cell(n, x, y, z)); B.push(I);
  }
  let best = Infinity, set = new Map(), evals = 0; const pool = new Map(), SLACK = 2.6;
  const note = (F, c) => { if (c > best + SLACK || !S.connected(F, n)) return; const key = F.join(""); if (pool.size < 4000) pool.set(key, { F: F.slice(), c }); if (c > best + 1e-9) return; if (c < best - 1e-9) { best = c; set = new Map(); } if (set.size < 80) set.set(key, F.slice()); };
  const put = (F, I, v) => { const old = I.map(i => F[i]); for (const i of I) F[i] = v; return old; }, back = (F, I, old) => I.forEach((i, k) => { F[i] = old[k]; });
  const LIMIT = 250000;                // enough for a clean reading; stops a hopeless one
  const down = F => {
    let c = cost(F); note(F, c);
    for (let go = true; go && evals < LIMIT;) {
      go = false; let m = null;
      const L = B.length > 700 ? Array.from({ length: 700 }, () => B[Math.floor(R() * B.length)]) : B;
      for (const I of L) for (const v of [0, 1]) { if (I.every(i => F[i] === v)) continue; const old = put(F, I, v), q = cost(F); evals++; if (q <= best + SLACK) note(F, q); if (q < c - 1e-9 && (!m || q < m.q)) m = { I, v, q }; back(F, I, old); }
      if (m) { put(F, m.I, m.v); c = m.q; go = true; }
    }
    return c;
  };
  down(F0);
  const tries = B.length > 700 ? 14 : 24;
  for (let k = 0; k < tries && evals < LIMIT; k++) {    // restart from the best so far with two random boxes changed
    const src = set.size && k % 4 ? [...set.values()][Math.floor(R() * set.size)] : null, F = src ? src.slice() : new Uint8Array(N).fill(1);
    for (let j = 0; j < 2; j++) put(F, B[Math.floor(R() * B.length)], R() < .6 ? 0 : 1);
    down(F); if (best < 1e-9 && set.size && k > 6) break;
  }
  return { best, solids: [...set.values()], pool: [...pool.values()].filter(q => q.c <= best + SLACK), evals };
}

/** Views -> shared axes, grid, solid. */
function model(d, A, tolerance) {
  const ext = [[], [], []]; for (const q of A) { const o = S.VIEWS[q.name]; ext[o.u].push(q.b.w); ext[o.v].push(q.b.h); }
  const L = ext.map(e => e.length ? e.reduce((a, b) => a + b, 0) / e.length : 0), tol = tolerance * Math.max(...L);
  for (const q of A) {
    const o = S.VIEWS[q.name]; q.o = o;
    q.U = x => { const t = (x - q.b.a[0]) / q.b.w * L[o.u]; return o.flip ? L[o.u] - t : t; };
    q.V = y => (q.b.b[1] - y) / q.b.h * L[o.v];
    q.px = (u, v) => [q.b.a[0] + (o.flip ? L[o.u] - u : u) / L[o.u] * q.b.w, q.b.b[1] - v / L[o.v] * q.b.h];
  }
  return { L, tol, ext };
}

const edgeAt = (w, l, axis, at, near) => { if (l.t === "center") return false; const vert = Math.abs(l.a[0] - l.b[0]) < Math.abs(l.a[1] - l.b[1]); return vert ? w.o.u === axis && Math.abs(w.U(l.a[0]) - at) < near : w.o.v === axis && Math.abs(w.V(l.a[1]) - at) < near; };
function holes(A, M, F) {              // circles against the lines they must cause in the other views; those lines are set aside
  const H = [];
  for (const q of A) for (const c of q.v.circles) {
    const o = q.o, rest = [0, 1, 2].filter(a => a !== o.w), C = { [o.u]: q.U(c.c[0]), [o.v]: q.V(c.c[1]) }, r = c.r / q.b.w * M.L[o.u];
    H.push({ axis: o.w, c: rest.map(a => C[a]), C, r, view: q, circle: c });
  }
  const near = 1.5 * M.tol;
  for (const h of H) for (const q of A) {
    const o = q.o; if (o.w === h.axis) continue;
    const vert = o.v === h.axis, axis = vert ? o.u : o.v, across = l => vert ? Math.abs(l.a[0] - l.b[0]) < Math.abs(l.a[1] - l.b[1]) : Math.abs(l.a[1] - l.b[1]) < Math.abs(l.a[0] - l.b[0]);
    const pos = l => vert ? q.U((l.a[0] + l.b[0]) / 2) : q.V((l.a[1] + l.b[1]) / 2);
    for (const sgn of [-1, 1]) {
      const want = h.C[axis] + sgn * h.r, L = q.v.lines.filter(l => l.t !== "center" && across(l) && !l.grid && Math.abs(pos(l) - want) < near).sort((a, b) => (a.t !== "hidden") - (b.t !== "hidden") || Math.abs(pos(a) - want) - Math.abs(pos(b) - want));
      // a visible line counts as the hole only if no other view has an edge there
      const l = L.find(z => z.t === "hidden") || (want > M.tol && want < M.L[axis] - M.tol && !A.some(w => w !== q && w.v.lines.some(z => edgeAt(w, z, axis, want, near))) ? L.find(z => !z.hole) : null);
      if (l) { l.hole = true; for (const z of L) if (z.t === "hidden") z.hole = true; if (l.t === "visible" && !h.same) F.push({ code: "wrong_type", level: "error", view: q.v.id, a: l.a, b: l.b, at: [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2], expect: "hidden", why: "hole" }); }
      else (h.missing = h.missing || []).push({ q, vert, axis, want });
    }
  }
  return H;
}

function gridFrom(A, M) {
  const pts = [[], [], []];
  for (const q of A) for (const l of q.v.lines) {
    if (l.t === "center" || l.hole) continue; const dx = Math.abs(l.a[0] - l.b[0]), dy = Math.abs(l.a[1] - l.b[1]);
    if (Math.min(dx, dy) > .12 * Math.max(dx, dy)) { l.slant = true; continue; }
    if (dx < dy) pts[q.o.u].push(q.U((l.a[0] + l.b[0]) / 2)); else pts[q.o.v].push(q.V((l.a[1] + l.b[1]) / 2));
  }
  return pts.map((p, a) => {
    const C = [[0], [M.L[a]]]; p.sort((x, y) => x - y);
    const mid = []; for (const q of p) { if (q < M.tol || q > M.L[a] - M.tol) continue; const z = mid[mid.length - 1]; if (z && q - z[z.length - 1] < M.tol) z.push(q); else mid.push([q]); }
    return [0, ...mid.map(med), M.L[a]];
  });
}
function wanted(A, P) {
  const n = P.map(p => p.length - 1), nearest = (p, q) => p.reduce((m, x, i) => Math.abs(x - q) < Math.abs(p[m] - q) ? i : m, 0);
  return A.map(q => {
    const o = q.o, U = o.flip ? S.mirror(P[o.u]) : P[o.u], V = P[o.v], segs = S.layout(n, q.name), want = new Uint8Array(segs.length), src = [];
    const uv = x => o.flip ? U[U.length - 1] - q.U(x) : q.U(x);
    for (const l of q.v.lines) {
      if (l.t === "center" || l.hole || l.slant) continue; const vert = Math.abs(l.a[0] - l.b[0]) < Math.abs(l.a[1] - l.b[1]);
      const line = vert ? nearest(U, uv((l.a[0] + l.b[0]) / 2)) : nearest(V, q.V((l.a[1] + l.b[1]) / 2)), s = (vert ? [q.V(l.a[1]), q.V(l.b[1])] : [uv(l.a[0]), uv(l.b[0])]).sort((a, b) => a - b), W = vert ? V : U;
      segs.forEach((g, i) => { if (g.dir !== (vert ? "v" : "h") || g.line !== line) return; const a = W[g.cell], b = W[g.cell + 1], c = Math.min(b, s[1]) - Math.max(a, s[0]); if (c > .5 * (b - a)) { want[i] = Math.max(want[i], T[l.t]); src[i] = l; } });
    }
    return { q, segs, want, src, U, V };
  });
}

function mismatch(W, solid) {           // where one solid and the drawing disagree, as whole lines
  const out = [];
  W.forEach((w, wi) => {
    const K = new Map(), o = w.q.o, LU = w.U[w.U.length - 1];
    w.segs.forEach((s, i) => {
      const e = S.segType(s, solid), g = w.want[i]; if (e === g) return;
      const k = [!g ? "missing_line" : !e ? "extra_line" : "wrong_type", s.dir, s.line, e].join(); if (!K.has(k)) K.set(k, []); K.get(k).push(s.cell);
    });
    for (const [k, L] of K) {
      const [code, dir, line, e] = k.split(","); L.sort((a, b) => a - b);
      for (let i = 0; i < L.length;) {
        let j = i + 1; while (j < L.length && L[j] === L[j - 1] + 1) j++;
        const lo = L[i], hi = L[j - 1] + 1, uv = dir === "v" ? [[w.U[line], w.V[lo]], [w.U[line], w.V[hi]]] : [[w.U[lo], w.V[line]], [w.U[hi], w.V[line]]];
        const [a, b] = uv.map(([u, v]) => w.q.px(o.flip ? LU - u : u, v));
        out.push({ key: [wi, k, lo, hi].join(), code, view: w.q.v.id, a, b, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], expect: +e === S.VISIBLE ? "visible" : +e === S.HIDDEN ? "hidden" : undefined }); i = j;
      }
    }
  });
  return out;
}
/** The fewest mistakes that explain the drawing. If two explanations need equally many, the second one is reported as the alternative. */
function lineFindings(W, r, F) {
  let min = Infinity; const E = new Map();
  for (const p of r.pool.sort((a, b) => a.c - b.c).slice(0, 1500)) { const m = mismatch(W, p.F); if (m.length > min) continue; if (m.length < min) { min = m.length; E.clear(); } const k = m.map(q => q.key).sort().join("|"); if (!E.has(k)) E.set(k, { m, F: p.F }); }
  const L = [...E.values()], all = L.map(e => new Set(e.m.map(q => q.key))), alt = new Map();
  for (const e of L.slice(1, 6)) for (const q of e.m) if (!all[0].has(q.key)) alt.set(q.key, q);
  for (const q of L[0].m) { const sure = all.every(s => s.has(q.key)); F.push({ ...q, level: sure ? "error" : "maybe", alt: sure ? undefined : [...alt.values()].slice(0, 3) }); }
  return L[0].F;
}

// ---------------------------------------------------------------- dimensions as linear equations
class Eq {
  constructor(n) { this.n = n; this.rows = []; }
  reduce(r) { r = r.slice(); for (const q of this.rows) if (Math.abs(r[q.p]) > 1e-9) { const k = r[q.p]; for (let i = 0; i <= this.n; i++) r[i] -= k * q.r[i]; } return r; }
  add(r) { r = this.reduce(r); const p = r.slice(0, this.n).findIndex(q => Math.abs(q) > 1e-9); if (p < 0) return { dep: true, gap: r[this.n] }; const k = r[p]; r = r.map(q => q / k); for (const q of this.rows) if (Math.abs(q.r[p]) > 1e-9) { const m = q.r[p]; q.r = q.r.map((z, i) => z - m * r[i]); } this.rows.push({ r, p }); return { dep: false }; }
  value(i, j) { const r = Array(this.n + 1).fill(0); r[i] += 1; r[j] -= 1; const q = this.reduce(r); return q.slice(0, this.n).every(z => Math.abs(z) < 1e-9) ? -q[this.n] : null; }
}

function dimFindings(d, A, M, planes, H, F, opt) {
  const byId = new Map(A.map(q => [q.v.id, q])), nodes = planes.map((p, a) => { const L = p.map(v => ({ v, face: true })); for (const h of H) if (h.axis !== a) { const c = h.C[a]; if (!L.some(q => !q.face && Math.abs(q.v - c) < .6 * M.tol)) L.push({ v: c, hole: h }); } return L.sort((x, y) => x.v - y.v); });
  const lin = [], ratio = [];
  for (const q of d.dims) {
    const w = byId.get(q.view); if (!w || Array.isArray(q.a)) continue; const hor = q.kind === "horizontal", a = hor ? w.o.u : w.o.v, f = hor ? w.U : w.V, val = number(q.text);
    const snap = z => { const N = nodes[a]; let m = 0; N.forEach((k, i) => { if (Math.abs(k.v - z) < Math.abs(N[m].v - z)) m = i; }); return Math.abs(N[m].v - z) < 2 * M.tol ? m : -1; };
    const e = { q, a, i: snap(f(q.a)), j: snap(f(q.b)), val, span: Math.abs(f(q.a) - f(q.b)) }; lin.push(e);
    if (val > 0 && e.span > M.tol) ratio.push(val / e.span);
  }
  const k = ratio.length ? med(ratio) : null, at = q => q.kind === "horizontal" ? [(q.a + q.b) / 2, Number.isFinite(+q.at) ? +q.at : box(byId.get(q.view).v).b[1] + 20] : [Number.isFinite(+q.at) ? +q.at : box(byId.get(q.view).v).a[0] - 20, (q.a + q.b) / 2];
  const round = z => { const r = Math.round(z), f = 5 * Math.round(z / 5), g = Math.round(2 * z) / 2; return Math.abs(f - z) < .015 * z + .4 ? f : Math.abs(r - z) < .2 ? r : g; };
  for (let a = 0; a < 3; a++) {
    const N = nodes[a]; if (!N.length || !A.some(q => q.o.u === a || q.o.v === a)) continue; const E = new Eq(N.length + 1), z = N.length, last = N.length - 1;
    // a centre line right through the middle of the part makes it symmetric; the short cross of a hole does not
    const c = (N[0].v + N[last].v) / 2, own = H.filter(h => h.axis !== a && Math.abs(h.C[a] - c) < M.tol), sym = A.some(w => (w.o.u === a || w.o.v === a) && (!own.length || own.some(h => h.axis === w.o.w)) && w.v.lines.some(l => { if (l.t !== "center") return false; const vert = Math.abs(l.a[0] - l.b[0]) < Math.abs(l.a[1] - l.b[1]); if (Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]) < .9 * (vert ? w.b.h : w.b.w)) return false; return vert ? w.o.u === a && Math.abs(w.U(l.a[0]) - c) < .5 * M.tol : w.o.v === a && Math.abs(w.V(l.a[1]) - c) < .5 * M.tol; }));
    const L = lin.filter(e => e.a === a && e.val > 0 && e.i >= 0 && e.j >= 0 && e.i !== e.j).map(e => ({ ...e, off: k ? Math.abs(e.val / (k * e.span) - 1) : 0 })).sort((x, y) => x.off - y.off), seen = new Map();
    for (const e of L) {
      const lo = Math.min(e.i, e.j), hi = Math.max(e.i, e.j), r = Array(z + 2).fill(0); r[hi] = 1; r[lo] = -1; r[z + 1] = e.val;
      const est = k ? round(k * e.span) : null, known = E.value(hi, lo), far = opt.scaled !== false && k && e.off > .1 && Math.abs(e.val - k * e.span) > 1.5;
      if (known !== null) {
        const same = seen.get(lo + "," + hi);
        if (Math.abs(known - e.val) > .051) F.push({ code: "wrong_value", level: "error", view: e.q.view, dim: e.q.i, at: at(e.q), wrote: e.q.text, expect: String(+known.toFixed(2)), why: "sum" });
        else if (!/^\(.*\)$/.test(e.q.text)) F.push({ code: same ? "repeated_dim" : "extra_dim", level: "info", view: e.q.view, dim: e.q.i, at: at(e.q), wrote: e.q.text });
        continue;
      }
      if (far) { F.push({ code: "wrong_value", level: "maybe", view: e.q.view, dim: e.q.i, at: at(e.q), wrote: e.q.text, expect: String(est), why: "scale" }); r[z + 1] = est; }
      E.add(r); seen.set(lo + "," + hi, e);
    }
    // whatever is still free needs a dimension
    const order = [last, ...N.map((_, i) => i).filter(i => i && i !== last)];
    for (const i of order) {
      if (i !== last && !E.sym) { E.sym = true; if (sym) for (let i = 0; i < N.length; i++) for (let j = i; j < N.length; j++) if (Math.abs(N[i].v + N[j].v - 2 * c) < .7 * M.tol) { const r = Array(z + 2).fill(0); r[i] += 1; r[j] += 1; r[z] -= 2; E.add(r); } }
      if (E.value(i, 0) !== null) continue;
      const known = N.map((_, j) => j).filter(j => j !== i && (j === 0 || E.value(j, 0) !== null)), from = i === last ? 0 : known.sort((p, q) => (p === 0 ? -1 : 0) - (q === 0 ? -1 : 0) || Math.abs(N[p].v - N[i].v) - Math.abs(N[q].v - N[i].v))[0];
      const w = A.find(q => N[i].hole ? q === N[i].hole.view : q.name !== "top" && (q.o.u === a || q.o.v === a)) || A.find(q => q.o.u === a || q.o.v === a), hor = w.o.u === a, B = w.b;
      const p = hor ? w.px(N[from].v, 0)[0] : w.px(0, N[from].v)[1], q = hor ? w.px(N[i].v, 0)[0] : w.px(0, N[i].v)[1], span = Math.abs(N[i].v - N[from].v);
      F.push({ code: "missing_dim", level: "error", view: w.v.id, kind: hor ? "horizontal" : "vertical", hole: !!N[i].hole, a: hor ? [p, B.b[1]] : [B.a[0], p], b: hor ? [q, B.b[1]] : [B.a[0], q], at: hor ? [(p + q) / 2, B.b[1] + 20] : [B.a[0] - 20, (p + q) / 2], expect: k ? String(round(k * span)) : undefined, why: "scale" });
      const r = Array(z + 2).fill(0); r[i] = 1; r[from] = -1; r[z + 1] = k ? round(k * span) : span; E.add(r);
    }
  }
  for (const e of lin) if (!(e.val > 0)) F.push({ code: "unread", level: "ask", view: e.q.view, dim: e.q.i, at: at(e.q), wrote: e.q.text });
  return k;
}

function holeFindings(d, A, M, H, F, k) {
  const by = new Map();
  for (const h of H) {
    const v = h.view.v; if (!v.lines.some(l => l.t === "center" && Math.min(l.a[0], l.b[0]) - 3 <= h.circle.c[0] && Math.max(l.a[0], l.b[0]) + 3 >= h.circle.c[0] && Math.min(l.a[1], l.b[1]) - 3 <= h.circle.c[1] && Math.max(l.a[1], l.b[1]) + 3 >= h.circle.c[1] || l.t === "center" && dist(l, h.circle.c) < .35 * h.circle.r)) F.push({ code: "missing_center", level: "error", view: v.id, at: h.circle.c, r: h.circle.r });
    const g = [...by.values()].find(L => L[0].view === h.view && Math.abs(L[0].r - h.r) < .16 * h.r); if (g) g.push(h); else by.set(h, [h]);
    const sides = new Map(); for (const m of h.missing || []) { if (!sides.has(m.q)) sides.set(m.q, []); sides.get(m.q).push(m); }
    for (const [q, L] of sides) for (const m of L) {
      if (H.some(z => z !== h && z.axis === h.axis && !(z.missing || []).some(y => y.q === q) && Math.abs(z.C[m.axis] - h.C[m.axis]) < M.tol)) continue;
      const s = holeRange(h, q, M), a = m.vert ? q.px(m.want, s[0]) : q.px(s[0], m.want), b = m.vert ? q.px(m.want, s[1]) : q.px(s[1], m.want);
      const f = { code: "missing_line", level: "error", view: q.v.id, a, b, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], expect: "hidden", why: "hole" }, c = m.vert ? 0 : 1, n = z => Math.abs(z.a[1 - c] - z.b[1 - c]);
      const i = F.findIndex(z => z.why === "hole" && z.code === f.code && z.view === f.view && Math.abs(z.a[c] - a[c]) < 6 && Math.abs(z.b[c] - b[c]) < 6);   // two holes behind each other share the line
      if (i < 0) F.push(f); else if (n(f) > n(F[i])) F[i] = f;
    }
  }
  const D = d.dims.filter(q => Array.isArray(q.a));
  for (const L of by.values()) {
    const v = L[0].view.v, mine = D.filter(q => q.view === v.id && L.some(h => Math.hypot(q.a[0] - h.circle.c[0], q.a[1] - h.circle.c[1]) < Math.max(12, 1.6 * h.circle.r))), est = k ? 2 * L.reduce((s, h) => s + h.r, 0) / L.length * k : null, nice = est ? Math.round(est) : null, want = (L.length > 1 ? L.length + "X " : "") + "Ø" + (nice || "?");
    if (!mine.length) { F.push({ code: "missing_diameter", level: "error", view: v.id, at: L[0].circle.c, r: L[0].circle.r, expect: want, why: "scale" }); continue; }
    for (const q of mine) {
      const at = Array.isArray(q.at) ? q.at : q.a, val = number(q.text), pre = (/^\s*(\d+)\s*[xX×]/.exec(q.text) || [])[1];
      if (!(val > 0)) { F.push({ code: "unread", level: "ask", view: v.id, dim: q.i, at, wrote: q.text }); continue; }
      const right = (pre || L.length > 1 && mine.length === 1 ? (mine.length === 1 ? L.length : pre) + "X " : "") + "Ø" + String(val);
      if (/R/.test(q.text)) F.push({ code: "radius_for_hole", level: "error", view: v.id, dim: q.i, at, wrote: q.text, expect: right.replace(/Ø.*/, "Ø" + (est && Math.abs(est - val) < Math.abs(est - 2 * val) ? val : 2 * val)) });
      else if (!/[ØøΦφ⌀]/.test(q.text)) F.push({ code: "missing_symbol", level: "error", view: v.id, dim: q.i, at, wrote: q.text, expect: right });
      else if (est && Math.abs(val / est - 1) > .28 && Math.abs(val - est) > 2) F.push({ code: "wrong_value", level: "maybe", view: v.id, dim: q.i, at, wrote: q.text, expect: want, why: "scale" });
      if (mine.length === 1 && (pre || L.length > 1) && +(pre || 1) !== L.length) F.push({ code: "wrong_count", level: "error", view: v.id, dim: q.i, at, wrote: q.text, expect: right, n: L.length });
    }
  }
}
const dist = (l, p) => { const x = l.b[0] - l.a[0], y = l.b[1] - l.a[1], n = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((p[0] - l.a[0]) * x + (p[1] - l.a[1]) * y) / n)); return Math.hypot(l.a[0] + t * x - p[0], l.a[1] + t * y - p[1]); };
function holeRange(h, q, M) { const s = M.solid && S.holeSpan(M.solid, { axis: h.axis, c: h.c, r: h.r }); return s && s[0] !== null ? s : [0, M.L[h.axis]]; }

/** A photo taken at an angle comes out stretched; the dimensions tell by how much. */
function stretch(d) {
  const r = kind => { const L = d.dims.filter(q => q.kind === kind && number(q.text) > 0 && Math.abs(q.a - q.b) > 5).map(q => number(q.text) / Math.abs(q.a - q.b)).sort((a, b) => a - b); if (L.length < 2) return null; const m = L.length % 2 ? med(L) : (L[L.length / 2] + L[L.length / 2 - 1]) / 2; return L.filter(q => Math.abs(q / m - 1) < .035).length * 2 > L.length ? m : null; };
  const h = r("horizontal"), v = r("vertical"), k = h && v ? v / h : 1; return k > .75 && k < 1.33 && Math.abs(k - 1) > .02 ? k : 1;
}
const tall = (d, k) => { const P = p => [p[0], p[1] * k]; return { ...d, views: d.views.map(v => ({ ...v, lines: v.lines.map(l => ({ ...l, a: P(l.a), b: P(l.b) })), circles: v.circles.map(o => ({ ...o, c: P(o.c) })) })), dims: d.dims.map(q => Array.isArray(q.a) ? { ...q, a: P(q.a), at: Array.isArray(q.at) ? P(q.at) : q.at } : q.kind === "vertical" ? { ...q, a: q.a * k, b: q.b * k } : { ...q, at: +q.at * k }) }; };
function check(input, opt) {
  const d = parse(input), k = stretch(d); if (k === 1) return check1(d, opt);
  const r = check1(tall(d, k), opt), U = p => [p[0], p[1] / k], un = f => ({ ...f, at: U(f.at), a: f.a && U(f.a), b: f.b && U(f.b), alt: f.alt && f.alt.map(un) }); return { ...r, drawing: d, findings: r.findings.map(un), stretch: k };
}
/** check(drawing, {scaled}) -> {findings, views, fit} ; coordinates of findings are image pixels. */
function check1(d, opt) {
  opt = opt || {}; const F = []; let A = arrange(d, F);
  const one = (A, t) => {
    const F = []; for (const q of A) for (const l of q.v.lines) { delete l.hole; delete l.slant; }
    const M = model(d, A, t), H = holes(A, M, F), P = gridFrom(A, M), n = P.map(p => p.length - 1);
    if (n[0] * n[1] * n[2] > 400) throw new DrawingError("complex");
    const W = wanted(A, P), r = solve(n, W); if (!r.solids.length) throw new DrawingError("complex");
    return { F, M, H, P, W, r, A, t };
  };
  // two dimensions with different numbers between the same two faces: the tolerance was too wide and joined two edges
  const clash = q => {
    const seen = new Map(); let n = 0;
    for (const m of d.dims) { const w = q.A.find(z => z.v.id === m.view), v = number(m.text); if (!w || Array.isArray(m.a) || !(v > 0)) continue; const hor = m.kind === "horizontal", a = hor ? w.o.u : w.o.v, N = [...q.P[a], ...q.H.filter(h => h.axis !== a).map(h => h.C[a])], f = hor ? w.U : w.V, s = z => N.reduce((p, c, i) => Math.abs(c - f(z)) < Math.abs(N[p] - f(z)) ? i : p, 0), k = [a, ...[s(m.a), s(m.b)].sort()].join(), o = seen.get(k); if (o && o.v !== v && Math.abs(Math.abs(m.a - m.b) - o.len) > 6) n++; else seen.set(k, { v, len: Math.abs(m.a - m.b) }); }
    return n;
  };
  const run = A => {
    let b = null, err = null;
    for (const t of TOLS) { let q; try { q = one(A.map(z => ({ ...z })), t); } catch (e) { err = e; continue; } q.score = clash(q) + q.r.best + .5 * q.F.length + .7 * q.H.reduce((s, h) => s + (h.missing || []).length, 0); if (!b || q.score < b.score - 1e-9) b = q; if (b.score < 1e-9) break; }
    if (!b) throw err;
    const q = one(b.A, b.t); q.score = b.score; return q;   // line marks belong to the last run
  };
  let best = run(A); const s = A.findIndex(q => q.name === "left" || q.name === "right");
  if (s >= 0 && best.r.best >= 2) {    // does the side view fit better when seen from the other side?
    const B = A.map((q, i) => i === s ? { ...q, name: q.name === "left" ? "right" : "left" } : { ...q }), alt = run(B);
    if (alt.r.best < .35 * best.r.best) { best = alt; F.push({ code: "side_mirrored", level: "error", view: A[s].v.id, at: A[s].b.c, expect: A[s].name }); }
    else best = run(A);
  }
  const { M, H, P, W, r } = best; F.push(...best.F);
  M.solid = { P, F: lineFindings(W, r, F), holes: [] };
  const planes = S.facePlanes(M.solid), k = dimFindings(d, best.A, M, planes, H, F, opt); holeFindings(d, best.A, M, H, F, k);
  for (const q of d.dims) if (q.sure < .75 && !F.some(f => f.dim === q.i && f.code === "unread")) F.push({ code: "unsure", level: "ask", view: q.view, dim: q.i, at: Array.isArray(q.at) ? q.at : q.kind === "horizontal" ? [(q.a + q.b) / 2, +q.at] : [+q.at, (q.a + q.b) / 2], wrote: q.text });
  if (best.A.some(q => q.v.lines.some(l => l.slant))) F.push({ code: "slanted", level: "info", view: best.A[0].v.id, at: best.A[0].b.c });
  const total = W.reduce((a, w) => a + w.want.reduce((x, y) => x + (y > 0), 0), 0);
  const rank = { error: 0, maybe: 1, ask: 2, info: 3 }; F.sort((a, b) => rank[a.level] - rank[b.level]);
  return { drawing: d, findings: F, names: Object.fromEntries(best.A.map(q => [q.v.id, q.name])), scale: k, fit: total ? 1 - r.best / total : 0, solids: r.solids.length, solid: { P: P.map(p => p.map(q => q * (k || 1))), F: M.solid.F, holes: H.map(h => ({ axis: h.axis, c: h.c.map(q => q * (k || 1)), r: h.r * (k || 1) })) } };
}
const API = { check, parse, number, box, DrawingError };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTCheck = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
