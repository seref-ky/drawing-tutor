/* Drawing -> SVG (clean or hand-drawn look), marks for findings, and a corrected DXF. */
(function (G) {
"use strict";
const S = typeof module !== "undefined" && module.exports ? require("./solid.js") : G.DTSolid;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), f = x => (Math.round(x * 10) / 10).toString();

/** opts: {hand, seed, bare} ; bare returns the inner markup only */
function svg(d, opts) {
  const o = opts || {}, R = S.rng(o.seed || 1), H = !!o.hand, w = H ? 1.5 : 0, out = [], ink = H ? "#33363c" : "#111", g = s => (R() + R() - 1) * s;
  const path = (a, b, st) => {
    if (!w) return out.push(`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" ${st}/>`);
    const n = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.max(1, Math.round(n / 60)), P = [];
    for (let i = 0; i <= k; i++) P.push([a[0] + (b[0] - a[0]) * i / k + g(w), a[1] + (b[1] - a[1]) * i / k + g(w)]);
    let s = `M${f(P[0][0])} ${f(P[0][1])}`; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; s += `Q${f((p[0] + q[0]) / 2 + g(w))} ${f((p[1] + q[1]) / 2 + g(w))} ${f(q[0])} ${f(q[1])}`; }
    out.push(`<path d="${s}" ${st}/>`);
  };
  const ST = { visible: `stroke="${ink}" stroke-width="${H ? 2.6 : 2.4}"`, hidden: `stroke="${ink}" stroke-width="1.3" stroke-dasharray="7 4"`, center: `stroke="${ink}" stroke-width=".9" stroke-dasharray="14 3 3 3"` }, thin = `stroke="${ink}" stroke-width=".9"`;
  for (const v of d.views) {
    for (const l of v.lines) path(l.a, l.b, ST[l.t]);
    for (const c of v.circles) {
      if (!w) { out.push(`<circle cx="${f(c.c[0])}" cy="${f(c.c[1])}" r="${f(c.r)}" ${ST.visible}/>`); continue; }
      let s = ""; for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.3 + 1, r = c.r + g(.7); s += (i ? "L" : "M") + f(c.c[0] + r * Math.cos(t)) + " " + f(c.c[1] + r * Math.sin(t)); } out.push(`<path d="${s}" ${ST.visible}/>`);
    }
  }
  const font = H ? "'Segoe Print','Bradley Hand','Comic Sans MS',cursive" : "Arial,Helvetica,sans-serif", fs = H ? 14 : 13;
  const text = (x, y, t, rot, anchor) => out.push(`<text x="${f(x)}" y="${f(y)}" font-family="${font}" font-size="${fs}" fill="${ink}" stroke="none" text-anchor="${anchor || "middle"}"${rot ? ` transform="rotate(-90 ${f(x)} ${f(y)})"` : ""}>${esc(t)}</text>`);
  const arrow = (p, u) => { const n = [-u[1], u[0]], L = 8, q = s => [p[0] + u[0] * L + n[0] * s, p[1] + u[1] * L + n[1] * s]; out.push(`<path d="M${f(q(2.4)[0])} ${f(q(2.4)[1])}L${f(p[0])} ${f(p[1])}L${f(q(-2.4)[0])} ${f(q(-2.4)[1])}Z" fill="${ink}" stroke="none"/>`); };
  for (const q of d.dims) {
    const v = d.views.find(z => z.id === q.view), ys = v.lines.filter(l => l.t !== "center").flatMap(l => [l.a, l.b]), bottom = Math.max(...ys.map(p => p[1])), left = Math.min(...ys.map(p => p[0]));
    if (q.kind === "horizontal") {
      const [a, b] = [Math.min(q.a, q.b), Math.max(q.a, q.b)], y = q.at; for (const x of [a, b]) path([x, bottom + 3], [x, y + 4], thin); path([a, y], [b, y], thin); arrow([a, y], [1, 0]); arrow([b, y], [-1, 0]); text((a + b) / 2 + g(2 * w), y - 4, q.text);
    } else if (q.kind === "vertical") {
      const [a, b] = [Math.min(q.a, q.b), Math.max(q.a, q.b)], x = q.at; for (const y of [a, b]) path([left - 3, y], [x - 4, y], thin); path([x, a], [x, b], thin); arrow([x, a], [0, 1]); arrow([x, b], [0, -1]); text(x - 4, (a + b) / 2 + g(2 * w), q.text, true);
    } else {
      const c = v.circles.reduce((m, z) => Math.hypot(z.c[0] - q.a[0], z.c[1] - q.a[1]) < Math.hypot(m.c[0] - q.a[0], m.c[1] - q.a[1]) ? z : m), u = [q.at[0] - c.c[0], q.at[1] - c.c[1]], n = Math.hypot(...u), e = [c.c[0] + u[0] / n * c.r, c.c[1] + u[1] / n * c.r];
      path(e, q.at, thin); path(q.at, [q.at[0] + 12, q.at[1]], thin); arrow(e, [u[0] / n, u[1] / n]); text(q.at[0] + 15, q.at[1] + 5, q.text, false, "start");
    }
  }
  const body = `<g fill="none" stroke-linecap="round">${out.join("")}</g>`;
  return o.bare ? body : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.width} ${d.height}" width="${d.width}" height="${d.height}"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
}

/** Numbered marks. Missing lines are drawn in green where they belong, wrong ones in red. */
function marks(F, scale) {
  const k = scale || 1, out = [], dash = { hidden: `stroke-dasharray="${7 * k} ${4 * k}"`, visible: "" };
  F.forEach((q, i) => {
    const add = q.code === "missing_line" || q.code === "missing_dim", c = add ? "#0a8f4f" : q.level === "ask" || q.level === "info" ? "#2f6fd6" : "#d92b1c", [x, y] = q.at;
    if (q.a && q.b) out.push(`<line x1="${f(q.a[0])}" y1="${f(q.a[1])}" x2="${f(q.b[0])}" y2="${f(q.b[1])}" stroke="${c}" stroke-width="${4 * k}" stroke-opacity=".75" ${dash[q.expect] || ""}/>`);
    if (q.r) out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(q.r + 6 * k)}" fill="none" stroke="${c}" stroke-width="${2.5 * k}"/>`);
    const p = [x + 15 * k, y - 15 * k]; if (!q.a && !q.r) out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${15 * k}" fill="none" stroke="${c}" stroke-width="${2.5 * k}"/>`);
    out.push(`<g data-n="${i + 1}"><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${10 * k}" fill="${c}"/><text x="${f(p[0])}" y="${f(p[1] + 4.5 * k)}" font-family="Arial" font-size="${13 * k}" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text></g>`);
  });
  return out.join("");
}

/** Views of the solid that explains the drawing, as an R12 DXF in millimetres (layers VISIBLE, HIDDEN, CENTER). */
function dxf(solid, system) {
  const side = system === 3 ? "right" : "left", V = {}; for (const v of ["front", "top", side]) V[v] = S.project(solid, v);
  const gap = 35, O = { front: [0, 0], top: [0, system === 3 ? V.front.h + gap : -V.top.h - gap], [side]: [V.front.w + gap, 0] }, o = [], n = x => (Math.round(x * 1e4) / 1e4).toString();
  o.push("0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n3\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid\n72\n65\n73\n0\n40\n0\n0\nLTYPE\n2\nHIDDEN\n70\n0\n3\nHidden\n72\n65\n73\n2\n40\n4.5\n49\n3\n49\n-1.5\n0\nLTYPE\n2\nCENTER\n70\n0\n3\nCenter\n72\n65\n73\n4\n40\n14\n49\n9\n49\n-1.5\n49\n2\n49\n-1.5\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n3\n0\nLAYER\n2\nVISIBLE\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nLAYER\n2\nHIDDEN\n70\n0\n62\n3\n6\nHIDDEN\n0\nLAYER\n2\nCENTER\n70\n0\n62\n1\n6\nCENTER\n0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES");
  for (const v of ["front", "top", side]) {
    const [x, y] = O[v];
    for (const l of V[v].lines) o.push(`0\nLINE\n8\n${l.t.toUpperCase()}\n10\n${n(x + l.a[0])}\n20\n${n(y + l.a[1])}\n30\n0\n11\n${n(x + l.b[0])}\n21\n${n(y + l.b[1])}\n31\n0`);
    for (const c of V[v].circles) o.push(`0\nCIRCLE\n8\nVISIBLE\n10\n${n(x + c.c[0])}\n20\n${n(y + c.c[1])}\n30\n0\n40\n${n(c.r)}`);
  }
  o.push("0\nENDSEC\n0\nEOF\n"); return o.join("\n");
}
const API = { svg, marks, dxf };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTRender = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
