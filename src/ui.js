(function () {
"use strict";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lang = /^tr/i.test(navigator.language) ? "tr" : "en"; try { lang = localStorage.getItem("dt-lang") || lang; } catch { }
const t = k => DTWords[lang][k], st = { canvas: null, d: null, r: null, fix: null, drop: new Set(), show: "marks", corners: null, answer: false };
const say = (s, bad) => { const m = $("#msg"); m.textContent = s || ""; m.classList.toggle("bad", !!bad); };
const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// ------------------------------------------------------------ check
function setCanvas(c) {
  st.canvas = c; st.r = st.d = st.corners = null; const v = $("#canvas"); v.width = c.width; v.height = c.height; v.getContext("2d").drawImage(c, 0, 0);
  $("#work").hidden = $("#corner").hidden = false; $("#result").hidden = $("#views").hidden = $("#cornerOk").hidden = true; for (const b of ["#copyImg", "#saveImg", "#copyPrompt"]) $(b).disabled = false; overlay();
}
async function take(file) { if (!file || !/^image\//.test(file.type)) return; const u = URL.createObjectURL(file); try { setCanvas(DTPhoto.toCanvas(await DTPhoto.load(u))); $("#answer").value = ""; say(t("ready")); } finally { URL.revokeObjectURL(u); } }
const blob = c => new Promise(ok => c.toBlob(ok, "image/png"));
/** Readers sometimes answer in the pixels of a resized copy. */
function toImage(d, w, h) {
  const kx = d.width ? w / d.width : 1, ky = d.height ? h / d.height : 1, P = p => [p[0] * kx, p[1] * ky];
  for (const v of d.views) { for (const l of v.lines) { l.a = P(l.a); l.b = P(l.b); } for (const o of v.circles) { o.c = P(o.c); o.r *= (kx + ky) / 2; } }
  for (const q of d.dims) { if (Array.isArray(q.a)) { q.a = P(q.a); if (Array.isArray(q.at)) q.at = P(q.at); } else { const [a, b] = q.kind === "horizontal" ? [kx, ky] : [ky, kx]; q.a *= a; q.b *= a; q.at = +q.at * b; } }
  d.width = w; d.height = h; return d;
}
function run(done) {
  if (!st.canvas) return say(t("needPhoto"), true); if (!$("#answer").value.trim()) return say(t("needAnswer"), true);
  say(t("busy")); setTimeout(() => {
    try {
      const { width: w, height: h } = st.canvas, g = DTPhoto.gray(st.canvas), s = DTInk.snap(g, w, h, toImage(DTCheck.parse($("#answer").value), w, h));
      st.corners = null; $("#cornerOk").hidden = true; $("#corner").hidden = false;
      st.fix = DTInk.compare(g, w, h, s); st.d = DTInk.repair(s, st.fix); st.drop = new Set(); st.show = "marks"; result(); say(done || "");
    } catch (e) { if (!e.code) console.error(e); st.r = null; $("#result").hidden = $("#views").hidden = true; overlay(); say(t(e.code) || t("complex"), true); }
  }, 30);
}
const keyOf = f => [f.code, f.view, Math.round(f.at[0] / 8), Math.round(f.at[1] / 8)].join();
const shown = () => st.r.findings.filter(f => !st.drop.has(keyOf(f)));
function result() { st.r = DTCheck.check(st.d, { scaled: $("#scaled").checked }); draw(); }
function item(f, names, i, drop) {
  const x = DTText.describe(f, names, lang), c = f.code === "missing_line" || f.code === "missing_dim" ? "add" : f.level === "ask" || f.level === "info" ? "ask" : "";
  return `<li class="${c}" data-i="${i}"><span class="n">${i + 1}</span><strong>${f.level === "maybe" ? t("maybe") : ""}${esc(x.title)}</strong><p>${esc(x.body)}${x.alt ? " " + esc(x.alt) : ""}</p>${drop ? `<button class="drop">${t("drop")}</button>` : ""}</li>`;
}
function draw() {
  const F = shown(), n = l => F.filter(f => l.includes(f.level)).length, e = n(["error"]), m = n(["maybe"]), a = n(["ask", "info"]), N = st.fix.unread.length + st.fix.phantom.length + st.fix.moved.length;
  $("#result").hidden = $("#views").hidden = false; $("#count").textContent = e + m ? t("some")(e, m, a) : t("none") + (a ? ` (${t("some")(0, 0, a)})` : "");
  $("#readNote").textContent = [st.r.fit < .72 && t("poor"), N && t("fixed")(N)].filter(Boolean).join(" "); $("#list").innerHTML = F.map((f, i) => item(f, st.r.names, i, true)).join("");
  const name = q => esc(DTText.viewName(q.view, st.r.names, lang));
  $("#dimRows").innerHTML = st.d.dims.map((q, i) => `<tr class="${q.sure < .75 ? "unsure" : ""}"><td>${name(q)}</td><td>${Array.isArray(q.a) ? t("dia") : q.kind === "vertical" ? t("ver") : t("hor")}</td><td><input data-dim="${i}" value="${esc(q.text)}" aria-label="${name(q)} ${i + 1}"></td></tr>`).join(""); overlay();
}
function overlay() {
  const s = $("#over"), c = st.canvas; if (!c) return; s.setAttribute("viewBox", `0 0 ${c.width} ${c.height}`); const k = Math.max(1, c.width / 900); $$("[data-show]").forEach(b => b.setAttribute("aria-pressed", b.dataset.show === st.show));
  if (st.corners) { const g = st.corners; s.innerHTML = `<polygon points="${g.map(p => p.join()).join(" ")}" fill="#235fc022" stroke="#235fc0" stroke-width="${2 * k}"/>` + g.map((p, i) => `<circle class="grip" data-g="${i}" cx="${p[0]}" cy="${p[1]}" r="${16 * k}" fill="#235fc0aa" stroke="#fff" stroke-width="${2 * k}"/>`).join(""); return; }
  if (!st.r || st.show === "none") { s.innerHTML = ""; return; }
  if (st.show === "marks") { s.innerHTML = DTRender.marks(shown(), k); return; }
  const col = { visible: "#0a6bd6", hidden: "#0a6bd6", center: "#00907f" }, line = (l, q, w) => `<line x1="${l.a[0]}" y1="${l.a[1]}" x2="${l.b[0]}" y2="${l.b[1]}" stroke="${q}" stroke-width="${w * k}" ${l.t === "hidden" ? `stroke-dasharray="${8 * k} ${5 * k}"` : ""}/>`;
  const where = q => Array.isArray(q.a) ? (Array.isArray(q.at) ? q.at : q.a) : q.kind === "horizontal" ? [(q.a + q.b) / 2, q.at] : [q.at, (q.a + q.b) / 2];
  s.innerHTML = [...st.fix.unread, ...st.fix.moved].map(l => line({ ...l, t: "" }, "#c77bea", 7)).join("")
    + st.d.views.map(v => v.lines.map(l => line(l, col[l.t], 2.5)).join("") + v.circles.map(o => `<circle cx="${o.c[0]}" cy="${o.c[1]}" r="${o.r}" fill="none" stroke="#0a6bd6" stroke-width="${2.5 * k}"/>`).join("")).join("")
    + st.d.dims.map(q => { const [x, y] = where(q); return `<text x="${x}" y="${y}" font-family="Arial" font-size="${14 * k}" font-weight="700" fill="#0a6bd6" stroke="#fff" stroke-width="${3 * k}" paint-order="stroke" text-anchor="middle">${esc(q.text)}</text>`; }).join("");
}
$("#file").addEventListener("change", e => { take(e.target.files[0]); e.target.value = ""; });
addEventListener("paste", e => { if (!/^(TEXTAREA|INPUT)$/.test(e.target.tagName)) take([...e.clipboardData.files][0]); });
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); take(e.dataTransfer.files[0]); });
$("#sample").addEventListener("click", async () => { setCanvas(DTPhoto.toCanvas(await DTPhoto.load(DTSample.image))); $("#answer").value = JSON.stringify(DTSample.reading); run(t("sampleOk")); });
$("#copyImg").addEventListener("click", async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob(st.canvas) })]); say(t("copied")); } catch { say(t("copyFail"), true); } });
$("#saveImg").addEventListener("click", async () => save(await blob(st.canvas), "drawing.png"));
$("#copyPrompt").addEventListener("click", async () => {
  const p = DTPrompt.prompt(st.canvas.width, st.canvas.height); try { await navigator.clipboard.writeText(p); } catch { const a = document.createElement("textarea"); a.value = p; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } say(t("copied"));
});
$("#go").addEventListener("click", () => run()); $("#scaled").addEventListener("change", () => { if (st.r) result(); });
$("#corner").addEventListener("click", () => { const { width: w, height: h } = st.canvas; st.corners = [[.06, .06], [.94, .06], [.94, .94], [.06, .94]].map(p => [p[0] * w, p[1] * h]); $("#corner").hidden = true; $("#cornerOk").hidden = false; say(t("dragCorner")); overlay(); });
$("#cornerOk").addEventListener("click", () => { setCanvas(DTPhoto.straighten(st.canvas, st.corners)); $("#answer").value = ""; say(t("ready")); });
let grip = -1; const over = $("#over");
over.addEventListener("pointerdown", e => { if (e.target.dataset.g) { grip = +e.target.dataset.g; over.setPointerCapture(e.pointerId); } });
over.addEventListener("pointermove", e => { if (grip < 0) return; const b = over.getBoundingClientRect(), c = st.canvas, f = z => Math.max(0, Math.min(1, z)); st.corners[grip] = [f((e.clientX - b.left) / b.width) * c.width, f((e.clientY - b.top) / b.height) * c.height]; overlay(); });
for (const n of ["pointerup", "pointercancel"]) over.addEventListener(n, () => { grip = -1; });
$$("[data-show]").forEach(b => b.addEventListener("click", () => { st.show = b.dataset.show; overlay(); }));
$("#list").addEventListener("click", e => { if (e.target.className === "drop") { st.drop.add(keyOf(shown()[+e.target.closest("li").dataset.i])); draw(); } });
const dim = i => $$("#over [data-n]").forEach(g => { g.style.opacity = i === null || +g.dataset.n === i + 1 ? 1 : .25; });
$("#list").addEventListener("pointerover", e => { const li = e.target.closest("li"); dim(li ? +li.dataset.i : null); }); $("#list").addEventListener("pointerleave", () => dim(null));
$("#dimRows").addEventListener("change", e => { const q = st.d.dims[+e.target.dataset.dim]; q.text = e.target.value.trim(); q.sure = 1; result(); });
$("#dxf").addEventListener("click", () => save(new Blob([DTRender.dxf(st.r.solid, st.d.system)], { type: "application/dxf" }), "corrected.dxf"));
$("#png").addEventListener("click", async () => {
  const c = document.createElement("canvas"); c.width = st.canvas.width; c.height = st.canvas.height; const x = c.getContext("2d"); x.drawImage(st.canvas, 0, 0);
  x.drawImage(await DTPhoto.load("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${c.width} ${c.height}">${DTRender.marks(shown(), Math.max(1, c.width / 900))}</svg>`)), 0, 0); save(await blob(c), "marked.png");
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
function words() { document.documentElement.lang = lang; document.title = t("title"); $$("[data-t]").forEach(e => { e.textContent = t(e.dataset.t); }); $("#lang").textContent = t("other"); $("#lang").lang = lang === "tr" ? "en" : "tr"; say(""); if (st.r) draw(); hunt(); }
$("#lang").addEventListener("click", () => { lang = lang === "tr" ? "en" : "tr"; try { localStorage.setItem("dt-lang", lang); } catch { } words(); });
words(); tab(location.hash === "#hunt" ? "hunt" : "check");
})();
