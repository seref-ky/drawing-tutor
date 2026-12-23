/* node test/reading/score.js <answers dir> <key dir> [photo dir] : how well a model read the sheets, and what the checker made of it. */
"use strict";
const fs = require("fs"), path = require("path"), { check, parse } = require("../../src/check.js"), { hit } = require("../bench.js");
const [ans, key, img] = process.argv.slice(2), size = f => img ? Object.fromEntries(JSON.parse(fs.readFileSync(path.join(img, f))).map(q => [q[0], q.slice(1)])) : null, from = size("sheet_sizes.json"), to = size("sizes.json"); let A = [0, 0], X = 0, tx = [0, 0], E = [];
const ctr = v => { const p = v.lines.filter(l => l.t !== "center").flatMap(l => [l.a, l.b]); return [0, 1].map(i => (Math.min(...p.map(q => q[i])) + Math.max(...p.map(q => q[i]))) / 2); };
for (const f of fs.readdirSync(key).filter(f => f.endsWith(".key.json")).sort()) {
  const n = f.replace(".key.json", ""), k = JSON.parse(fs.readFileSync(path.join(key, f))), raw = fs.readFileSync(path.join(ans, n + ".json"), "utf8");
  let d, r; try { d = parse(raw); r = check(raw); } catch (e) { console.log(n, "FAILED", e.message); A[1] += k.key.length; continue; }
  if (from) {   // photo pixels back to the pixels of the sheet
    const kx = from[n][0] / to[n][0], ky = from[n][1] / to[n][1], P = p => [p[0] * kx, p[1] * ky], f = q => { q.at = P(q.at); if (q.a) { q.a = P(q.a); q.b = P(q.b); } (q.alt || []).forEach(f); }; r.findings.forEach(f);
    for (const v of d.views) { for (const l of v.lines) { l.a = P(l.a); l.b = P(l.b); } for (const c of v.circles) c.c = P(c.c); }
  }
  // reader's view names -> true names, by position
  const map = {}; for (const v of d.views) { const c = ctr(v); map[v.id] = k.sheet.views.map(t => [t.id, Math.hypot(ctr(t)[0] - c[0], ctr(t)[1] - c[1])]).sort((a, b) => a[1] - b[1])[0][0]; }
  const F = r.findings.filter(q => q.level === "error" || q.level === "maybe").map(q => ({ ...q, view: map[q.view], viewOf: v => map[v] })), used = new Set(), miss = [];
  for (const e of k.key) { const i = F.findIndex((q, j) => !used.has(j) && hit(e, q)); if (i >= 0) used.add(i); else miss.push(e.code + "/" + e.view + "/" + (e.expect || "")); }
  const t = k.sheet.dims.map(q => q.text).sort(), g = d.dims.map(q => q.text).sort(), gg = g.slice(); let ok = 0; for (const q of t) { const i = gg.indexOf(q); if (i >= 0) { gg.splice(i, 1); ok++; } }
  tx[0] += ok; tx[1] += t.length;
  for (const v of d.views) { const w = k.sheet.views.find(z => z.id === map[v.id]); for (const l of v.lines) { const e = w.lines.filter(z => z.t === l.t).map(z => Math.min(Math.max(...[0, 1].flatMap(i => [Math.abs(z.a[i] - l.a[i]), Math.abs(z.b[i] - l.b[i])])), Math.max(...[0, 1].flatMap(i => [Math.abs(z.a[i] - l.b[i]), Math.abs(z.b[i] - l.a[i])])))).sort((a, b) => a - b)[0]; if (e !== undefined) E.push(e); } }
  A[0] += k.key.length - miss.length; A[1] += k.key.length; const rest = F.filter((_, j) => !used.has(j)); X += rest.length;
  console.log(n, `found ${k.key.length - miss.length}/${k.key.length}`, "missed", miss.join(" ") || "-", "| false", rest.map(q => q.code + "/" + q.view + "/" + (q.wrote || "") + ">" + (q.expect || "")).join(" ") || "-", `| dims ${ok}/${t.length}`, "fit", r.fit.toFixed(2));
}
E.sort((a, b) => a - b); console.log(`TOTAL found ${A[0]}/${A[1]}, false ${X}, dimension texts ${tx[0]}/${tx[1]}, line error px median ${E[E.length >> 1]?.toFixed(1)} p90 ${E[Math.floor(E.length * .9)]?.toFixed(1)}`);
