/* node test/reading/make_images.js <image dir> <key dir> [first seed] [count] : hand-drawn looking sheets as SVG and their answer keys, kept apart so a reader cannot see them. */
"use strict";
const fs = require("fs"), path = require("path"), { make } = require("../../src/make.js"), { svg } = require("../../src/render.js"), { prompt } = require("../../src/prompt.js");
const [img, key, from, count] = process.argv.slice(2), L = [];
for (let i = 0; i < (+count || 8); i++) {
  const seed = (+from || 9101) + 7 * i, m = make({ seed, level: 1 + i % 3, errors: [2, 3, 0, 4, 3, 2, 4, 3][i % 8], system: 1 }), n = "s" + (i + 1);
  fs.writeFileSync(path.join(img, n + ".svg"), svg(m.sheet, { hand: true, seed })); fs.writeFileSync(path.join(key, n + ".key.json"), JSON.stringify({ seed, key: m.key, sheet: m.sheet, solid: { P: m.solid.P, F: [...m.solid.F], holes: m.solid.holes } }));
  L.push([n, m.sheet.width, m.sheet.height]);
}
fs.writeFileSync(path.join(img, "sizes.json"), JSON.stringify(L)); fs.writeFileSync(path.join(img, "prompt.txt"), prompt());
