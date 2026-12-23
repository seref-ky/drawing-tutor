/* node test/reading/noai.js <image dir> <key dir> : the page's own reader. Frames are the true views widened by an uneven margin, as a person would
   drag them; the numbers are the ones on the sheet, typed at the dimension lines the reader found. */
"use strict";
const fs = require("fs"), path = require("path"), { read } = require("../../src/read.js"), { check } = require("../../src/check.js"), { hit } = require("../bench.js"), { rng } = require("../../src/solid.js");
const [img, key, verbose] = process.argv.slice(2), load = f => JSON.parse(fs.readFileSync(path.join(img, f))), to = load("sizes.json"), from = Object.fromEntries((fs.existsSync(path.join(img, "sheet_sizes.json")) ? load("sheet_sizes.json") : to).map(q => [q[0], q.slice(1)]));
let F0 = 0, K0 = 0, X0 = 0, D0 = 0, DT = 0, DX = 0, C0 = 0, CT = 0, L0 = 0, LT = 0, LX = 0, bad = 0;
for (const [n, w, h] of to) {
  const k = JSON.parse(fs.readFileSync(path.join(key, n + ".key.json"))), sx = w / from[n][0], sy = h / from[n][1], R = rng(w * 7 + h + n.length), T = k.sheet, g = fs.readFileSync(path.join(img, n + ".gray"));
  const boxes = T.views.map(v => { const P = v.lines.filter(l => l.t !== "center").flatMap(l => [l.a, l.b]), j = () => 5 + 7 * R(); return [(Math.min(...P.map(p => p[0])) - j()) * sx, (Math.min(...P.map(p => p[1])) - j()) * sy, (Math.max(...P.map(p => p[0])) + j()) * sx, (Math.max(...P.map(p => p[1])) + j()) * sy]; });
  const d = read(g, w, h, boxes, T.system), id = Object.fromEntries(d.views.map((v, i) => [v.id, T.views[i].id])), miss = [];
  // typing the numbers
  const left = T.dims.filter(q => !Array.isArray(q.a)); DT += left.length; CT += T.views.reduce((s, v) => s + v.circles.length, 0); C0 += d.views.reduce((s, v) => s + v.circles.length, 0);
  d.dims = d.dims.filter(q => {
    if (q.kind === "diameter") { const t = T.dims.find(z => z.kind === "diameter" && z.view === id[q.view]); if (!t) return false; q.text = t.text; return true; }
    const s = q.kind === "horizontal" ? [sx, sy] : [sy, sx], i = left.findIndex(z => z.view === id[q.view] && z.kind === q.kind && Math.abs(z.at * s[1] - q.at) < 14 && Math.abs(Math.min(z.a, z.b) * s[0] - Math.min(q.a, q.b)) < 16 && Math.abs(Math.max(z.a, z.b) * s[0] - Math.max(q.a, q.b)) < 16);
    if (i < 0) { DX++; return false; } q.text = left.splice(i, 1)[0].text; D0++; return true;
  }); left.forEach(q => miss.push("dim " + q.view + " " + q.kind[0] + q.text));
  for (const v of d.views) { const t = T.views.find(z => z.id === id[v.id]), U = t.lines.filter(l => l.t !== "center").slice(); LT += U.length; for (const l of v.lines.filter(l => l.t !== "center")) { const i = U.findIndex(z => z.t === l.t && [0, 1].every(c => { const s = [sx, sy][c], f = q => [Math.min(q.a[c], q.b[c]), Math.max(q.a[c], q.b[c])], A = f(z), B = f(l); return Math.abs(A[0] * s - B[0]) < 14 && Math.abs(A[1] * s - B[1]) < 14; })); if (i >= 0) { U.splice(i, 1); L0++; } else { LX++; miss.push(`+line ${t.id} ${l.t} ${l.a.map((q, c) => Math.round(q / [sx, sy][c]))}>${l.b.map((q, c) => Math.round(q / [sx, sy][c]))}`); } } U.forEach(l => miss.push(`-line ${t.id} ${l.t} ${l.a.map(Math.round)}>${l.b.map(Math.round)}`)); }
  let r; try { r = check(d); } catch (e) { bad++; K0 += k.key.length; console.log(n, "FAILED", e.message, miss.join(" | ")); continue; }
  const P = p => [p[0] / sx, p[1] / sy], fix = f => ({ ...f, view: id[f.view], at: P(f.at), a: f.a && P(f.a), b: f.b && P(f.b), alt: f.alt && f.alt.map(fix) }), F = r.findings.filter(f => f.level === "error" || f.level === "maybe").map(fix).map(f => ({ ...f, viewOf: q => q })), used = new Set(), lost = [];
  for (const e of k.key) { const i = F.findIndex((f, j) => !used.has(j) && hit(e, f)); if (i >= 0) used.add(i); else lost.push(e.code + "/" + e.view); }
  F0 += k.key.length - lost.length; K0 += k.key.length; X0 += F.length - used.size;
  if (verbose || lost.length || F.length > used.size) console.log(n, `${k.key.length - lost.length}/${k.key.length}`, "lost", lost.join(" ") || "-", "false", F.filter((_, j) => !used.has(j)).map(f => f.code + "/" + f.view).join(" ") || "-", "|", miss.join(" | "));
}
console.log(`mistakes ${F0}/${K0}, false marks ${X0}, sheets ${to.length} (${bad} unreadable) | lines ${L0}/${LT} +${LX}, circles ${C0}/${CT}, dimension lines ${D0}/${DT} +${DX}`);
