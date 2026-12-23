/* node test/reading/shake.js <image dir> <key dir> <px> : true sheets with coordinate noise, with and without snapping to the ink. */
"use strict";
const fs = require("fs"), path = require("path"), { check, parse } = require("../../src/check.js"), { hit, jitter } = require("../bench.js"), I = require("../../src/ink.js"), { rng } = require("../../src/solid.js");
const [img, key, px] = process.argv.slice(2), res = { plain: [0, 0, 0], snapped: [0, 0, 0] };
for (const [n, w, h] of JSON.parse(fs.readFileSync(path.join(img, "sizes.json")))) for (let s = 0; s < 5; s++) {
  const k = JSON.parse(fs.readFileSync(path.join(key, n + ".key.json"))), g = fs.readFileSync(path.join(img, n + ".gray")), d = parse(jitter(k.sheet, +px, rng(s + 1))), t = I.snap(g, w, h, d);
  for (const [name, q] of [["plain", d], ["snapped", I.repair(t, I.compare(g, w, h, t))]]) { let F = []; try { F = check(q).findings.filter(f => f.level === "error" || f.level === "maybe"); } catch { } const used = new Set(); for (const e of k.key) { const i = F.findIndex((f, j) => !used.has(j) && hit(e, f)); if (i >= 0) { used.add(i); res[name][0]++; } res[name][1]++; } res[name][2] += F.length - used.size; }
}
console.log(px + " px", Object.entries(res).map(([n, r]) => `${n}: ${r[0]}/${r[1]} found, ${(r[2] / 40).toFixed(2)} false per sheet`).join(" | "));
