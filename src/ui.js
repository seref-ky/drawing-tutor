(function () {
"use strict";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lang = /^tr/i.test(navigator.language) ? "tr" : "en"; try { lang = localStorage.getItem("dt-lang") || lang; } catch { }
const t = k => DTWords[lang][k], st = { canvas: null, d: null, r: null, fix: null, boxes: [], drop: new Set(), show: "marks", corners: null, add: null, pts: [], answer: false };
const say = (s, bad) => { const m = $("#msg"); m.textContent = s || ""; m.classList.toggle("bad", !!bad); };
const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// ------------------------------------------------------------ check
const NONE = { unread: [], phantom: [], moved: [] }, K = () => Math.max(1, st.canvas.width / 900), AI = ["#copyImg", "#saveImg", "#copyPrompt"];
function setCanvas(c) {
  Object.assign(st, { canvas: c, r: null, d: null, corners: null, boxes: [], add: null, pts: [] }); const v = $("#canvas"); v.width = c.width; v.height = c.height; v.getContext("2d").drawImage(c, 0, 0);
  for (const b of AI) $(b).disabled = false; stage();
}
/** Shows the controls that belong to the current step. */
function stage() {
  $("#work").hidden = !st.canvas; $("#side").hidden = !st.d; $("#result").hidden = $("#views").hidden = !st.r; $("#edit").hidden = !st.d; $("#sysBox").hidden = !!st.d;
  $("#corner").hidden = !!st.corners || !!st.d; $("#cornerOk").hidden = !st.corners; $("#read").disabled = st.boxes.length < 2 || !!st.d; $("#again").hidden = !st.boxes.length; $("#go").disabled = !st.d;
  $("#stage").classList.toggle("draw", !!st.canvas && !st.d || !!st.add); for (const n of ["Line", "Dim"]) $("#add" + n).setAttribute("aria-pressed", st.add === n); overlay();
}
async function take(file) { if (!file || !/^image\//.test(file.type)) return; const u = URL.createObjectURL(file); try { setCanvas(DTPhoto.toCanvas(await DTPhoto.load(u))); $("#answer").value = ""; say(t("ready")); } finally { URL.revokeObjectURL(u); } }
const blob = c => new Promise(ok => c.toBlob(ok, "image/png"));
const busy = f => { say(t("busy")); return new Promise(ok => setTimeout(() => { try { f(); } catch (e) { if (!e.code) console.error(e); st.r = null; stage(); say(t(e.code) || t("complex"), true); } ok(); }, 30)); };
function readLines() {
  const { width: w, height: h } = st.canvas, d = DTRead.read(DTPhoto.gray(st.canvas), w, h, st.boxes, +$("#sys").value), n = d.views.reduce((s, v) => s + v.lines.length, 0);
  if (d.views.some(v => v.lines.length < 3)) { say(t("readNone"), true); return; }
  st.d = d; st.fix = NONE; st.drop = new Set(); draw(); say(t("readDone")(n, d.dims.length));
}
/** Readers sometimes answer in the pixels of a resized copy. */
function toImage(d, w, h) {
  const kx = d.width ? w / d.width : 1, ky = d.height ? h / d.height : 1, P = p => [p[0] * kx, p[1] * ky];
  for (const v of d.views) { for (const l of v.lines) { l.a = P(l.a); l.b = P(l.b); } for (const o of v.circles) { o.c = P(o.c); o.r *= (kx + ky) / 2; } }
  for (const q of d.dims) { if (Array.isArray(q.a)) { q.a = P(q.a); if (Array.isArray(q.at)) q.at = P(q.at); } else { const [a, b] = q.kind === "horizontal" ? [kx, ky] : [ky, kx]; q.a *= a; q.b *= a; q.at = +q.at * b; } }
  d.width = w; d.height = h; return d;
}
function readAnswer() {
  const { width: w, height: h } = st.canvas, g = DTPhoto.gray(st.canvas), s = DTInk.snap(g, w, h, toImage(DTCheck.parse($("#answer").value), w, h));
  st.corners = null; st.fix = DTInk.compare(g, w, h, s); st.d = DTInk.repair(s, st.fix); st.drop = new Set(); result(true); say("");
}
/** What the checker gets: removed lines and empty dimensions left out. */
const sheetNow = () => ({ ...st.d, views: st.d.views.map(v => ({ ...v, lines: v.lines.filter(l => l.t !== "off").map(l => ({ ...l })), circles: v.circles.map(o => ({ ...o })) })), dims: st.d.dims.filter(q => q.text) });
const keyOf = f => [f.code, f.view, Math.round(f.at[0] / 8), Math.round(f.at[1] / 8)].join();
const shown = () => st.r.findings.filter(f => !st.drop.has(keyOf(f)));
function result(first) { st.r = DTCheck.check(sheetNow(), { scaled: $("#scaled").checked }); if (first) st.show = "marks"; draw(!first); }
function item(f, names, i, drop) {
  const x = DTText.describe(f, names, lang), c = f.code === "missing_line" || f.code === "missing_dim" ? "add" : f.level === "ask" || f.level === "info" ? "ask" : "";
  return `<li class="${c}" data-i="${i}"><span class="n">${i + 1}</span><strong>${f.level === "maybe" ? t("maybe") : ""}${esc(x.title)}</strong><p>${esc(x.body)}${x.alt ? " " + esc(x.alt) : ""}</p>${drop ? `<button class="drop">${t("drop")}</button>` : ""}</li>`;
}
/** keepRows: the user is typing in the dimension list, so it is not rebuilt. */
function draw(keepRows) {
  if (st.r) {
    const F = shown(), n = l => F.filter(f => l.includes(f.level)).length, e = n(["error"]), m = n(["maybe"]), a = n(["ask", "info"]), N = st.fix.unread.length + st.fix.phantom.length + st.fix.moved.length, none = st.d.dims.filter(q => !q.text && q.kind !== "diameter").length;
    $("#count").textContent = e + m ? t("some")(e, m, a) : t("none") + (a ? ` (${t("some")(0, 0, a)})` : "");
    $("#readNote").textContent = [st.r.fit < .72 && t("poor"), N && t("fixed")(N), none && t("empty")(none)].filter(Boolean).join(" "); $("#list").innerHTML = F.map((f, i) => item(f, st.r.names, i, true)).join("");
  }
  if (!keepRows) rows(); stage();
}
function rows() {
  const box = $("#dimRows"), k = Math.max(1, Math.max(st.canvas.width, st.canvas.height) / 800); box.innerHTML = "";
  st.d.dims.forEach((q, i) => {
    const W = DTRead.window(Array.isArray(q.a) && !q.r ? { ...q, r: 12 * k } : q, k), w = Math.round(W[2] - W[0]), h = Math.round(W[3] - W[1]), e = document.createElement("label"), c = document.createElement("canvas"), n = document.createElement("input");
    e.className = "dim" + (q.sure < .75 ? " unsure" : ""); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
    if (q.kind === "vertical") { c.width = h; c.height = w; x.translate(h, 0); x.rotate(Math.PI / 2); } x.drawImage(st.canvas, W[0], W[1], w, h, 0, 0, w, h);   // upright text turned to read
    n.value = q.text; n.dataset.dim = i; n.autocomplete = "off"; n.placeholder = q.kind === "diameter" ? "Ø" : ""; const s = document.createElement("span"); s.textContent = q.kind === "diameter" ? t("dia") : q.kind === "vertical" ? t("ver") : t("hor"); e.append(s, c, n); box.append(e);
  });
}
const where = q => Array.isArray(q.a) ? (Array.isArray(q.at) ? q.at : q.a) : q.kind === "horizontal" ? [(q.a + q.b) / 2, q.at] : [q.at, (q.a + q.b) / 2];
function overlay() {
  const s = $("#over"), c = st.canvas; if (!c) return; s.setAttribute("viewBox", `0 0 ${c.width} ${c.height}`); const k = K(); $$("[data-show]").forEach(b => b.setAttribute("aria-pressed", b.dataset.show === st.show));
  if (st.corners) { const g = st.corners; s.innerHTML = `<polygon points="${g.map(p => p.join()).join(" ")}" fill="#235fc022" stroke="#235fc0" stroke-width="${2 * k}"/>` + g.map((p, i) => `<circle class="grip" data-g="${i}" cx="${p[0]}" cy="${p[1]}" r="${16 * k}" fill="#235fc0aa" stroke="#fff" stroke-width="${2 * k}"/>`).join(""); return; }
  if (!st.d) { s.innerHTML = st.boxes.map((b, i) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="#235fc018" stroke="#235fc0" stroke-width="${2 * k}"/>`).join(""); return; }
  const dots = st.pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${5 * k}" fill="#d92b1c"/>`).join("");
  if (st.r && st.show === "none") { s.innerHTML = dots; return; }
  if (st.r && st.show === "marks") { s.innerHTML = DTRender.marks(shown(), k) + dots; return; }
  const col = { visible: "#0a6bd6", hidden: "#e07000", center: "#00907f", off: "#999" }, dash = { hidden: `${8 * k} ${5 * k}`, center: `${14 * k} ${4 * k} ${3 * k} ${4 * k}`, off: `${2 * k} ${6 * k}` };
  const line = (l, q, w, x) => `<line x1="${l.a[0]}" y1="${l.a[1]}" x2="${l.b[0]}" y2="${l.b[1]}" stroke="${q}" stroke-width="${w * k}" ${x || ""}/>`;
  s.innerHTML = [...st.fix.unread, ...st.fix.moved].map(l => line(l, "#c77bea", 7)).join("")
    + st.d.views.map((v, i) => v.circles.map(o => `<circle cx="${o.c[0]}" cy="${o.c[1]}" r="${o.r}" fill="none" stroke="#0a6bd6" stroke-width="${2.5 * k}"/>`).join("") + v.lines.map((l, j) => line(l, col[l.t], l.t === "off" ? 1.5 : 2.5, dash[l.t] ? `stroke-dasharray="${dash[l.t]}"` : "") + line(l, "transparent", 13, `class="hit" data-l="${i},${j}"`)).join("")).join("")
    + st.d.dims.map((q, i) => { const [x, y] = where(q), T = (r, a) => `<text ${r} font-family="Arial" font-size="${14 * k}" font-weight="700" fill="${a}" stroke="#fff" stroke-width="${3 * k}" paint-order="stroke" text-anchor="middle">${esc(q.text || "?")}</text>`; return (Array.isArray(q.a) ? "" : line(q.kind === "horizontal" ? { a: [q.a, q.at], b: [q.b, q.at] } : { a: [q.at, q.a], b: [q.at, q.b] }, "#8a4fc9", 2)) + T(`x="${x}" y="${y}"`, q.text ? "#0a6bd6" : "#8a4fc9"); }).join("") + dots;
}
$("#file").addEventListener("change", e => { take(e.target.files[0]); e.target.value = ""; });
addEventListener("paste", e => { if (!/^(TEXTAREA|INPUT)$/.test(e.target.tagName)) take([...e.clipboardData.files][0]); });
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); take(e.dataTransfer.files[0]); });
$("#sample").addEventListener("click", async () => {
  setCanvas(DTPhoto.toCanvas(await DTPhoto.load(DTSample.image))); st.boxes = DTSample.boxes.map(b => b.slice()); await busy(readLines); if (!st.d) return;
  for (const q of st.d.dims) { const [x, y] = where(q), n = DTSample.numbers.filter(z => z.kind === q.kind).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y))[0]; if (n && (q.kind === "diameter" || Math.hypot(n.at[0] - x, n.at[1] - y) < 25)) q.text = n.text; }
  await busy(() => { result(true); rows(); say(t("sampleOk")); });
});
$("#read").addEventListener("click", () => busy(readLines)); $("#again").addEventListener("click", () => { Object.assign(st, { d: null, r: null, boxes: [], add: null, pts: [] }); stage(); say(t("ready")); });
$("#go").addEventListener("click", () => busy(() => { result(true); say(""); })); $("#scaled").addEventListener("change", () => { if (st.r) busy(() => { result(); say(""); }); });
$("#goAi").addEventListener("click", () => { if (!st.canvas) return say(t("needPhoto"), true); if (!$("#answer").value.trim()) return say(t("needAnswer"), true); busy(readAnswer).then(() => { if (st.r) $("#work").scrollIntoView(); }); });
$("#copyImg").addEventListener("click", async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob(st.canvas) })]); say(t("copied")); } catch { say(t("copyFail"), true); } });
$("#saveImg").addEventListener("click", async () => save(await blob(st.canvas), "drawing.png"));
$("#copyPrompt").addEventListener("click", async () => {
  const p = DTPrompt.prompt(st.canvas.width, st.canvas.height); try { await navigator.clipboard.writeText(p); } catch { const a = document.createElement("textarea"); a.value = p; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } say(t("copied"));
});
$("#corner").addEventListener("click", () => { const { width: w, height: h } = st.canvas; st.corners = [[.06, .06], [.94, .06], [.94, .94], [.06, .94]].map(p => [p[0] * w, p[1] * h]); say(t("dragCorner")); stage(); });
$("#cornerOk").addEventListener("click", () => { setCanvas(DTPhoto.straighten(st.canvas, st.corners)); say(t("ready")); });

// pointer work on the photo: corners, frames, line types, added lines and dimensions
let grip = -1, from = null; const over = $("#over"), spot = e => { const b = over.getBoundingClientRect(), c = st.canvas, f = z => Math.max(0, Math.min(1, z)); return [f((e.clientX - b.left) / b.width) * c.width, f((e.clientY - b.top) / b.height) * c.height]; };
over.addEventListener("pointerdown", e => {
  if (e.target.dataset.g) { grip = +e.target.dataset.g; over.setPointerCapture(e.pointerId); return; } if (st.corners) return;
  if (!st.d) { if (st.boxes.length >= 3) return; from = spot(e); st.boxes.push([...from, ...from]); over.setPointerCapture(e.pointerId); }
});
over.addEventListener("pointermove", e => {
  if (grip >= 0) { st.corners[grip] = spot(e); overlay(); } else if (from) { const p = spot(e); st.boxes[st.boxes.length - 1] = [Math.min(from[0], p[0]), Math.min(from[1], p[1]), Math.max(from[0], p[0]), Math.max(from[1], p[1])]; overlay(); }
});
for (const n of ["pointerup", "pointercancel"]) over.addEventListener(n, () => { grip = -1; if (from) { from = null; const b = st.boxes[st.boxes.length - 1]; if (b[2] - b[0] < 25 || b[3] - b[1] < 25) st.boxes.pop(); stage(); } });
over.addEventListener("click", e => {
  if (!st.d) return;
  if (st.add) {
    st.pts.push(spot(e)); if (st.pts.length < 2) return overlay(); const [p, q] = st.pts, hor = Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1]), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const gap = v => { const P = v.lines.flatMap(l => [l.a, l.b]), f = c => Math.max(Math.min(...P.map(z => z[c])) - mid[c], mid[c] - Math.max(...P.map(z => z[c])), 0); return f(0) + f(1); }, v = st.d.views.reduce((a, b) => gap(b) < gap(a) ? b : a);
    if (st.add === "Line") v.lines.push(hor ? { a: [p[0], mid[1]], b: [q[0], mid[1]], t: "visible" } : { a: [mid[0], p[1]], b: [mid[0], q[1]], t: "visible" });
    else st.d.dims.push(hor ? { view: v.id, kind: "horizontal", a: p[0], b: q[0], at: mid[1], text: "", sure: 1 } : { view: v.id, kind: "vertical", a: p[1], b: q[1], at: mid[0], text: "", sure: 1 });
    const dim = st.add === "Dim"; st.add = null; st.pts = []; if (st.r) st.show = "read"; say(""); draw(); if (dim) $("#dimRows label:last-child input").focus(); return;
  }
  if (e.target.dataset.l) { const [i, j] = e.target.dataset.l.split(",").map(Number), l = st.d.views[i].lines[j], N = ["visible", "hidden", "center", "off"]; l.t = N[(N.indexOf(l.t) + 1) % 4]; if (st.r) busy(() => { result(); say(""); }); else overlay(); }
});
for (const n of ["Line", "Dim"]) $("#add" + n).addEventListener("click", () => { st.add = st.add === n ? null : n; st.pts = []; say(st.add ? t(n === "Line" ? "pick2" : "pickDim") : ""); stage(); });
$$("[data-show]").forEach(b => b.addEventListener("click", () => { st.show = b.dataset.show; overlay(); }));
$("#list").addEventListener("click", e => { if (e.target.className === "drop") { st.drop.add(keyOf(shown()[+e.target.closest("li").dataset.i])); draw(true); } });
const dim = i => $$("#over [data-n]").forEach(g => { g.style.opacity = i === null || +g.dataset.n === i + 1 ? 1 : .25; });
$("#list").addEventListener("pointerover", e => { const li = e.target.closest("li"); dim(li ? +li.dataset.i : null); }); $("#list").addEventListener("pointerleave", () => dim(null));
$("#dimRows").addEventListener("change", e => { const q = st.d.dims[+e.target.dataset.dim]; q.text = e.target.value.trim(); q.sure = 1; e.target.closest("label").classList.remove("unsure"); if (st.r) busy(() => { result(); say(""); }); else overlay(); });
$("#dimRows").addEventListener("keydown", e => { if (e.key === "Enter") { const L = $$("#dimRows input"), n = L[L.indexOf(e.target) + 1]; if (n) n.focus(); else $("#go").focus(); } });
$("#dxf").addEventListener("click", () => save(new Blob([DTRender.dxf(st.r.solid, st.d.system)], { type: "application/dxf" }), "corrected.dxf"));
$("#png").addEventListener("click", async () => {
  const c = document.createElement("canvas"); c.width = st.canvas.width; c.height = st.canvas.height; const x = c.getContext("2d"); x.drawImage(st.canvas, 0, 0);
  x.drawImage(await DTPhoto.load("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${c.width} ${c.height}">${DTRender.marks(shown(), K())}</svg>`)), 0, 0); save(await blob(c), "marked.png");
});

// ------------------------------------------------------------ practice sheets
const ID = { front: "front", top: "top", left: "left", right: "right" }, val = (s, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+$(s).value) || lo));
const sheet = seed => DTMake.make({ seed, level: +$("#level").value, errors: +$("#errors").value, system: +$("#system").value });
const view = (m, seed, key) => { const d = lang === "tr" ? { ...m.sheet, dims: m.sheet.dims.map(q => ({ ...q, text: q.text.replace(".", ",") })) } : m.sheet; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.width} ${d.height}" role="img"><rect width="100%" height="100%" fill="#fff"/>${DTRender.svg(d, { hand: $("#hand").checked, seed, bare: true })}${key ? DTRender.marks(m.key, 1) : ""}</svg>`; };
function hunt() { const s = val("#seed", 1, 999999), m = sheet(s); $("#paper").innerHTML = view(m, s, st.answer); $("#key").hidden = !st.answer; $("#key").innerHTML = m.key.map((f, i) => item({ ...f, level: "error" }, ID, i)).join(""); $("#answerBtn").setAttribute("aria-pressed", st.answer); }
function print(key) {
  const s = val("#seed", 1, 999999), n = val("#copies", 1, 40); let h = "";
  for (let i = 0; i < n; i++) {
    const m = sheet(s + i), L = m.key.map(f => { const x = DTText.describe({ ...f, level: "error" }, ID, lang); return `<li><b>${esc(x.title)}.</b> ${esc(x.body)}</li>`; }).join("");
    h += `<div class="page"><p class="head"><span>${key ? t("key") : t("name")}</span><span>${key ? "" : t("no")}</span><span>${t("sheet")} ${s + i}</span></p>${key ? "" : `<p style="margin:0">${t("task")(m.key.length)}</p>`}${view(m, s + i, key)}${key ? `<ol>${L}</ol>` : ""}</div>`;
  }
  $("#printArea").innerHTML = h; window.print();
}
for (const i of ["#level", "#errors", "#system", "#seed", "#hand"]) $(i).addEventListener("change", hunt);
$("#next").addEventListener("click", () => { $("#seed").value = 1 + Math.floor(Math.random() * 999000); st.answer = false; hunt(); }); $("#answerBtn").addEventListener("click", () => { st.answer = !st.answer; hunt(); });
$("#print").addEventListener("click", () => print(false)); $("#printKey").addEventListener("click", () => print(true));

// ------------------------------------------------------------ shell
function tab(id) { for (const n of ["check", "hunt"]) { $("#" + n).hidden = n !== id; $("#tab-" + n).setAttribute("aria-selected", n === id); } }
$$("nav button").forEach(b => b.addEventListener("click", () => { tab(b.dataset.tab); history.replaceState(null, "", "#" + b.dataset.tab); }));
function words() { document.documentElement.lang = lang; document.title = t("title"); $$("[data-t]").forEach(e => { e.textContent = t(e.dataset.t); }); $("#lang").textContent = t("other"); $("#lang").lang = lang === "tr" ? "en" : "tr"; say(""); if (st.d) draw(); hunt(); }
$("#lang").addEventListener("click", () => { lang = lang === "tr" ? "en" : "tr"; try { localStorage.setItem("dt-lang", lang); } catch { } words(); });
words(); tab(location.hash === "#hunt" ? "hunt" : "check");
})();
