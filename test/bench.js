/* node test/bench.js [count] [noise px] : recall and false alarms on generated drawings read without mistakes (or with coordinate noise). */
"use strict";
const { make } = require("../src/make.js"), { check } = require("../src/check.js"), { rng } = require("../src/solid.js");
/** Same mistake: same code, same view, same place. */
function hit(e, f) { return hit1(e, f) || (f.alt || []).some(q => hit1(e, { ...q, view: f.viewOf ? f.viewOf(q.view) : q.view })); }
function hit1(e, f) {
  if (e.view !== f.view) return false;
  const near = Math.hypot(e.at[0] - f.at[0], e.at[1] - f.at[1]);
  if (e.code === "missing_symbol" || e.code === "wrong_count") return f.code === e.code && f.expect === e.expect;   // readers place the text differently
  if (e.code === "wrong_value") return f.code === e.code && near < 30;
  if (e.code === "missing_diameter") return f.code === e.code;
  if (e.code === "missing_dim") return f.code === e.code && f.kind === e.kind && Math.abs(+f.expect - +e.expect) <= .08 * e.expect + 1;
  if (e.a && f.a && f.code === e.code) { const v = Math.abs(e.a[0] - e.b[0]) < 1, i = v ? 0 : 1, j = 1 - i; return Math.abs(e.a[i] - f.a[i]) < 12 && Math.min(Math.max(e.a[j], e.b[j]), Math.max(f.a[j], f.b[j])) - Math.max(Math.min(e.a[j], e.b[j]), Math.min(f.a[j], f.b[j])) > 0; }
  return f.code === e.code && near < 40;
}
function jitter(d, s, R) {
  const g = () => (R() + R() + R() - 1.5) * s * 1.3; d = JSON.parse(JSON.stringify(d));
  for (const v of d.views) { for (const l of v.lines) { l.a = l.a.map(q => q + g()); l.b = l.b.map(q => q + g()); } for (const c of v.circles) { c.c = c.c.map(q => q + g()); c.r += g() / 2; } }
  for (const q of d.dims) if (Array.isArray(q.a)) q.a = q.a.map(z => z + g()); else { q.a += g(); q.b += g(); }
  return d;
}
function bench(count, noise, opt) {
  const by = {}, bad = {}; let clean = 0, cleanBad = 0, extra = 0, n = 0; const t = Date.now(), miss = [], wrong = [];
  for (let i = 0; i < count; i++) {
    const o = { seed: (opt && opt.from || 1000) + i, level: 1 + i % 3, errors: i % 4, system: i % 2 ? 3 : 1, ...opt }, m = make(o), r = check(noise ? jitter(m.sheet, noise, rng(i)) : m.sheet), F = r.findings.filter(f => f.level === "error" || f.level === "maybe"), used = new Set();
    for (const e of m.key) { const b = by[e.code] = by[e.code] || [0, 0]; b[1]++; const k = F.findIndex((f, j) => !used.has(j) && hit(e, f)); if (k >= 0) { b[0]++; used.add(k); } else miss.push([o.seed, e.code, e.view, e.expect]); }
    const rest = F.filter((f, j) => !used.has(j)); extra += rest.length; n++; for (const f of rest) { bad[f.code] = (bad[f.code] || 0) + 1; wrong.push([o.seed, f.code, f.level, f.view, f.expect, f.wrote]); }
    if (!m.key.length) { clean++; if (F.length) cleanBad++; }
  }
  const a = Object.values(by).reduce((x, y) => [x[0] + y[0], x[1] + y[1]], [0, 0]);
  return { drawings: n, found: a[0], errors: a[1], recall: a[0] / a[1], false_per_drawing: extra / n, clean, clean_flagged: cleanBad, by, bad, ms: Math.round((Date.now() - t) / n), miss, wrong };
}
module.exports = { bench, hit, jitter };
if (require.main === module) { const r = bench(+process.argv[2] || 200, +process.argv[3] || 0); const { miss, wrong, ...s } = r; console.log(s); console.log("missed", miss.slice(0, 14)); console.log("false", wrong.slice(0, 14)); }
