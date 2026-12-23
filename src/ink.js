/* Compares a reading with the ink on the photo: strokes nobody read, and lines that were read where there is no ink. Level and upright lines only. */
(function (G) {
"use strict";
/** Dark strokes against their surroundings, so shadows on a photo do not matter. gray: Uint8Array w*h */
function mask(gray, w, h) {
  const I = new Float64Array((w + 1) * (h + 1)), m = new Uint8Array(w * h), r = Math.max(8, Math.round(Math.max(w, h) / 45));
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += gray[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1), mean = (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c));
    m[y * w + x] = gray[y * w + x] < mean - 22 ? 1 : 0;
  }
  return m;
}
const vertical = l => Math.abs(l.a[0] - l.b[0]) < Math.abs(l.a[1] - l.b[1]);
const C = typeof module !== "undefined" && module.exports ? require("./check.js") : G.DTCheck, extent = (v, dims) => { const b = C.box(v, dims); return [0, 1].map(i => [b.a[i], b.b[i]]); };

const near = (q, z, c, e, k) => { const lo = [Math.min(q.a[0], q.at[0] - 45 * k) - 6 * k, Math.min(q.a[1], q.at[1]) - 16 * k], hi = [Math.max(q.a[0], q.at[0]) + 75 * k, Math.max(q.a[1], q.at[1]) + 8 * k], m = (z.lo + z.hi) / 2; return z.p > lo[c] && z.p < hi[c] && m > lo[e] && m < hi[e] && z.hi - z.lo < 90 * k; };

/** compare(gray, w, h, drawing) -> {unread: [{view, a, b, t}], phantom: [{view, line, a, b}], moved: [{view, line, a, b}]} */
function compare(gray, w, h, d) {
  const m = mask(gray, w, h), k = Math.max(1, Math.max(w, h) / 800), half = Math.round(2 * k), gap = 11 * k, unread = [], phantom = [], moved = [];
  const at = (vert, p, q) => { const x = vert ? p : q, y = vert ? q : p; return x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]; };
  const band = (vert, p, q) => { for (let i = -half; i <= half; i++) if (at(vert, p + i, q)) return 1; return 0; };
  for (const v of d.views) {
    const B = extent(v, d.dims);
    v.lines.forEach((l, i) => {
      if (l.t === "center") return; const vert = vertical(l), c = vert ? 0 : 1, e = 1 - c, lo = Math.min(l.a[e], l.b[e]), hi = Math.max(l.a[e], l.b[e]); const P = q => Math.round(l.a[c] + (l.b[c] - l.a[c]) * (q - l.a[e]) / ((l.b[e] - l.a[e]) || 1)), hitAt = q => { for (let j = -2; j <= 2; j++) if (band(vert, P(q) + j * half, q)) return 1; return 0; }; let n = 0, on = 0;
      for (let q = Math.round(lo + 3 * k); q <= hi - 3 * k; q++) { n++; on += hitAt(q); }
      if (n > 8 && on / n < .35) { phantom.push({ view: v.id, line: i, a: l.a, b: l.b }); return; }
      // an end that stops at the wrong corner: no ink just inside it, or ink going on past it
      const ends = [lo, hi].map((z, j) => {
        if (j ? z > B[e][1] + 12 * k : z < B[e][0] - 12 * k) return B[e][j];
        const s = j ? -1 : 1, open = l.t === "hidden" ? 16 * k : 7 * k; let q = z + s * 6 * k, g = 0; while (g < hi - lo && !hitAt(Math.round(q + s * g))) g++;
        if (g > open && g < .8 * (hi - lo)) return q + s * g;
        const other = q => v.lines.some(o => o !== l && o.t !== "center" && vertical(o) === vert && Math.abs((o.a[c] + o.b[c]) / 2 - l.a[c]) < 8 * k && q > Math.min(o.a[e], o.b[e]) - 6 * k && q < Math.max(o.a[e], o.b[e]) + 6 * k);
        let x = z, miss = 0; for (let q = z - s; q > B[e][0] - 2 && q < B[e][1] + 2 && miss < 3 * k && !other(q); q -= s) { if (band(vert, P(z), Math.round(q))) { x = q; miss = 0; } else miss++; }
        return l.t === "visible" && Math.abs(x - z) > 9 * k ? x : z;
      });
      if (ends[0] !== lo || ends[1] !== hi) { const at = q => { const p = l.a.slice(); p[e] = q; return p; }, up = l.a[e] <= l.b[e]; moved.push({ view: v.id, line: i, a: at(ends[up ? 0 : 1]), b: at(ends[up ? 1 : 0]) }); }
    });
    for (const vert of [true, false]) {
      const c = vert ? 0 : 1, e = 1 - c, C = [];
      for (let p = Math.round(B[c][0] - 4 * k); p <= B[c][1] + 4 * k; p++) {
        let start = -1, last = -1, sum = 0; const end = () => { if (start >= 0 && last - start >= Math.max(18 * k, .1 * (B[e][1] - B[e][0])) && sum / (last - start + 1) > .55) C.push({ p, lo: start, hi: last, ink: sum / (last - start + 1), sum }); start = -1; sum = 0; };
        for (let q = Math.round(B[e][0] - 4 * k); q <= B[e][1] + 4 * k; q++) if (band(vert, p, q)) { if (start < 0) start = q; else if (q - last > gap) { end(); start = q; } last = q; sum++; }
        end();
      }
      C.sort((a, b) => b.sum - a.sum); const keep = [];
      for (const z of C) if (!keep.some(o => Math.abs(o.p - z.p) < 9 * k && Math.min(o.hi, z.hi) - Math.max(o.lo, z.lo) > .3 * (z.hi - z.lo))) keep.push(z);
      const L = [...v.lines, ...moved.filter(q => q.view === v.id)].filter(l => vertical(l) === vert);
      for (const z of keep) {
        if (v.circles.some(o => Math.abs(o.c[c] - z.p) < o.r + 5 * k && o.c[e] + o.r + 6 * k > z.lo && o.c[e] - o.r - 6 * k < z.hi && z.hi - z.lo < 3.6 * o.r + 12 * k)) continue;
        // dimension lines, and the leader and text of a diameter, are ink too
        if (d.dims.some(q => !Array.isArray(q.a) && (q.kind === "vertical") === vert && Math.abs(+q.at - z.p) < 9 * k && Math.min(z.hi, Math.max(q.a, q.b)) - Math.max(z.lo, Math.min(q.a, q.b)) > 0)) continue;
        const free = new Uint8Array(z.hi - z.lo + 1).fill(1); for (const l of L) if (Math.abs((l.a[c] + l.b[c]) / 2 - z.p) < 8 * k) for (let q = Math.round(Math.min(l.a[e], l.b[e]) - 6 * k); q <= Math.max(l.a[e], l.b[e]) + 6 * k; q++) if (q >= z.lo && q <= z.hi) free[q - z.lo] = 0;
        let s = -1, bs = 0, be = 0; for (let i = 0; i <= free.length; i++) { if (free[i]) { if (s < 0) s = i; } else { if (s >= 0 && i - s > be - bs) { bs = s; be = i; } s = -1; } }
        if (be - bs < 16 * k) continue; const lo = z.lo + bs, hi = z.lo + be - 1; let on = 0, runs = 0, prev = 0; for (let q = lo; q <= hi; q++) { const b = band(vert, z.p, q); on += b; if (b && !prev) runs++; prev = b; }
        if (on / (hi - lo + 1) < .5 || d.dims.some(q => Array.isArray(q.a) && Array.isArray(q.at) && near(q, { p: z.p, lo, hi }, c, e, k))) continue;
        unread.push({ view: v.id, a: vert ? [z.p, lo] : [lo, z.p], b: vert ? [z.p, hi] : [hi, z.p], t: on / (hi - lo + 1) > .93 || runs < 3 ? "visible" : "hidden" });
      }
    }
  }
  return { unread, phantom, moved };
}
/** Moves lines and circles that were read a few pixels off onto the ink. Returns a copy. */
function snap(gray, w, h, d) {
  const m = mask(gray, w, h), k = Math.max(1, Math.max(w, h) / 800), out = JSON.parse(JSON.stringify(d)), R = Math.round(11 * k), at = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < w && y < h ? m[y * w + x] : 0; };
  const best = (f, r) => { let b = 0, s = -1; for (let i = -r; i <= r; i++) { const q = f(i) - .012 * Math.abs(i) / k; if (q > s) { s = q; b = i; } } return b; };
  for (const v of out.views) {
    const move = [new Map(), new Map()];
    for (const l of v.lines) {
      if (l.t === "center") continue; const c = vertical(l) ? 0 : 1, e = 1 - c, p = (l.a[c] + l.b[c]) / 2, lo = Math.min(l.a[e], l.b[e]) + 8 * k, hi = Math.max(l.a[e], l.b[e]) - 8 * k; if (hi - lo < 6 * k) continue;
      const i = best(i => { let n = 0, s = 0; for (let q = lo; q <= hi; q += 1.5) { n++; for (let j = -1; j <= 1; j++) if (c === 0 ? at(p + i + j, q) : at(q, p + i + j)) { s++; break; } } return s / n; }, R);
      l.p = p + i; move[c].set(p, p + i); l.c = c;
    }
    // ends follow the line they stop on
    for (const l of v.lines) if (l.p !== undefined) { const e = 1 - l.c; for (const end of [l.a, l.b]) { let b = null; for (const [from, to] of move[e]) if (Math.abs(from - end[e]) < 9 * k && (!b || Math.abs(from - end[e]) < Math.abs(b[0] - end[e]))) b = [from, to]; if (b) end[e] = b[1]; end[l.c] = l.p; } }
    for (const l of v.lines) { delete l.p; delete l.c; }
    for (const o of v.circles) {
      const f = (x, y, r) => { let s = 0; for (let i = 0; i < 48; i++) { const t = i / 48 * 2 * Math.PI, u = Math.cos(t), z = Math.sin(t); if (at(x + r * u, y + r * z) || at(x + (r + 1) * u, y + (r + 1) * z) || at(x + (r - 1) * u, y + (r - 1) * z)) s++; } return s / 48; }; let b = [0, 0, 0], s = f(o.c[0], o.c[1], o.r);
      const st = Math.max(1, k); for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) for (let r = -5; r <= 5; r++) { const q = f(o.c[0] + x * st, o.c[1] + y * st, o.r + r * st) - .004 * (Math.abs(x) + Math.abs(y) + Math.abs(r)); if (q > s) { s = q; b = [x, y, r]; } }
      o.c = [o.c[0] + b[0] * st, o.c[1] + b[1] * st]; o.r += b[2] * st;
    }
  }
  return out;
}
/** The reading with the strokes it missed added and the lines without ink taken out. */
function repair(d, r) {
  const out = JSON.parse(JSON.stringify(d));
  for (const v of out.views) { for (const q of r.moved) if (q.view === v.id) Object.assign(v.lines[q.line], { a: q.a.slice(), b: q.b.slice() }); v.lines = v.lines.filter((_, i) => !r.phantom.some(q => q.view === v.id && q.line === i)); for (const q of r.unread) if (q.view === v.id) v.lines.push({ a: q.a.slice(), b: q.b.slice(), t: q.t }); }
  return out;
}
const API = { compare, repair, snap, mask };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTInk = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
