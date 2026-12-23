/* node test/reading/repair.js <dir with sN.gray, sN.json, sizes.json> <out dir> [truth dir] : corrects each reading against the ink on its image. */
"use strict";
const fs = require("fs"), path = require("path"), { compare, repair, snap } = require("../../src/ink.js"), { parse } = require("../../src/check.js");
const [dir, out, truth] = process.argv.slice(2), show = r => ["unread", "phantom", "moved"].map(k => r[k].map(z => `${k} ${z.view} ${z.a.map(Math.round)}>${z.b.map(Math.round)}`)).flat().join(" | ") || "-";
for (const [n, w, h] of JSON.parse(fs.readFileSync(path.join(dir, "sizes.json")))) {
  const g = fs.readFileSync(path.join(dir, n + ".gray")), d = snap(g, w, h, parse(fs.readFileSync(path.join(dir, n + ".json"), "utf8"))), r = compare(g, w, h, d);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, n + ".json"), JSON.stringify(repair(d, r))); console.log(n, show(r));
  if (truth) console.log("   true sheet:", show(compare(g, w, h, parse(JSON.parse(fs.readFileSync(path.join(truth, n + ".key.json"))).sheet))));
}
