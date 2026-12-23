/* Findings in words: what is wrong, why, and what should be there. Turkish and English. */
(function (G) {
"use strict";
const V = {
  tr: { front: ["ön görünüş", "ön görünüşte"], top: ["üst görünüş", "üst görünüşte"], left: ["yan görünüş", "yan görünüşte"], right: ["yan görünüş", "yan görünüşte"] },
  en: { front: ["front view", "in the front view"], top: ["top view", "in the top view"], left: ["side view", "in the side view"], right: ["side view", "in the side view"] }
};
const up = s => s.replace(/^./, c => c === "i" ? "İ" : c.toUpperCase());
const TR = {
  missing_line: (f, v) => f.expect === "hidden" ? [f.why === "hole" ? "Deliğin kesik çizgisi eksik" : "Kesik çizgi eksik", f.why === "hole" ? `Delik ${v} görünmez, ama kenarları kesik çizgiyle gösterilir. İşaretli yere kesik çizgi çiz.` : `Diğer görünüşlere göre burada arkada kalan bir kenar var. ${up(v)} işaretli yere kesik çizgi çiz.`] : ["Çizgi eksik", `Diğer görünüşlere göre burada görünen bir kenar var. ${up(v)} işaretli yere sürekli çizgi çiz.`],
  extra_line: (f, v) => ["Fazla çizgi", `${up(v)} bu çizginin karşılığı olan bir kenar yok. Diğer görünüşler bunu doğrulamıyor; çizgiyi sil.`],
  wrong_type: (f, v) => f.expect === "hidden" ? ["Kesik olması gereken çizgi sürekli çizilmiş", `Bu kenar ${v} malzemenin arkasında kalıyor. Kesik çizgi olmalı.`] : ["Sürekli olması gereken çizgi kesik çizilmiş", `Bu kenar ${v} doğrudan görünüyor. Sürekli kalın çizgi olmalı.`],
  missing_dim: (f, v, n) => ["Ölçü eksik", (f.hole ? "Deliğin yeri diğer ölçülerden bulunamıyor. " : "Bu uzaklık diğer ölçülerden bulunamıyor. ") + `${up(v)} işaretli iki nokta arasına ${f.kind === "vertical" ? "düşey" : "yatay"} ölçü yaz` + (f.why === "key" ? `: ${n(f.expect)}.` : f.expect ? ` (çizimin ölçeğine göre yaklaşık ${n(f.expect)}).` : ".")],
  wrong_value: (f, v, n) => f.why === "key" ? ["Ölçü yanlış", `Burada ${f.wrote} yazıyor. Doğrusu: ${n(f.expect)}.`] : f.why === "sum" ? ["Ölçüler birbirini tutmuyor", `Burada ${f.wrote} yazıyor, ama diğer ölçülerden ${n(f.expect)} çıkıyor. İkisinden biri yanlış; önce bunu kontrol et.`] : ["Ölçü çizimle uyuşmuyor", `Burada ${f.wrote} yazıyor, ama aynı ölçekte çizilen boy yaklaşık ${n(f.expect)}. Rakam ya da çizim yanlış.`],
  extra_dim: f => ["Fazladan ölçü", `${f.wrote} diğer ölçülerden zaten çıkıyor. Sil ya da bilgi amaçlıysa parantez içine al: (${f.wrote}).`],
  repeated_dim: f => ["Ölçü iki kez yazılmış", `${f.wrote} başka bir yerde de verilmiş. Birini sil.`],
  missing_diameter: (f, v, n) => ["Çap ölçüsü yok", `${up(v)} bu deliğin çapı yazılmamış. Yaz: ${n(f.expect)}${f.why === "key" ? "" : " (sayı çizimin ölçeğinden, yaklaşık)"}.`],
  missing_symbol: (f, v, n) => ["Ø işareti eksik", `“${f.wrote}” çap mı uzunluk mu belli değil. Doğrusu: ${n(f.expect)}.`],
  radius_for_hole: (f, v, n) => ["Delik için R kullanılmış", `Tam daireye çap yazılır, yarıçap yazılmaz. Doğrusu: ${n(f.expect)}.`],
  wrong_count: (f, v, n) => ["Delik adedi yanlış", `Resimde bu ölçüde ${f.n || ""} delik var, yazıda “${f.wrote}” deniyor. Doğrusu: ${n(f.expect)}.`.replace("  ", " ")],
  missing_center: (f, v) => ["Eksen çizgisi eksik", `${up(v)} bu deliğin merkezinden geçen iki ince kesik noktalı çizgi (eksen) çizilmeli.`],
  view_place: f => ["Görünüş yanlış yerde", f.system === 1 ? "Birinci açı yönteminde (ISO E) üst görünüş ön görünüşün altına çizilir." : "Üçüncü açı yönteminde (ISO A) üst görünüş ön görünüşün üstüne çizilir."],
  side_mirrored: f => ["Yan görünüş ters bakıştan çizilmiş", f.expect === "left" ? "Birinci açı yönteminde sağa çizilen görünüş, parçaya soldan bakılınca görünendir." : "Bu yerdeki görünüş parçaya karşı taraftan bakılarak çizilmeliydi."],
  unread: f => ["Yazı okunamadı", `“${f.wrote || "?"}” sayıya çevrilemedi. Doğrusunu ölçü tablosuna yaz.`],
  unsure: f => ["Okumadan emin değil", `“${f.wrote}” diye okundu. Kâğıtta başka yazıyorsa ölçü tablosunda düzelt.`],
  slanted: () => ["Eğik çizgi var", "Eğik yüzeyler kontrol edilmiyor. O bölgedeki sonuçlara güvenme."]
};
const EN = {
  missing_line: (f, v) => f.expect === "hidden" ? [f.why === "hole" ? "Hidden line of the hole is missing" : "Hidden line missing", f.why === "hole" ? `The hole cannot be seen ${v}, so its sides are drawn dashed. Add a dashed line at the mark.` : `The other views show an edge behind the material here. Add a dashed line ${v} at the mark.`] : ["Line missing", `The other views show a visible edge here. Add a solid line ${v} at the mark.`],
  extra_line: (f, v) => ["Extra line", `There is no edge that matches this line ${v}. The other views do not support it; remove it.`],
  wrong_type: (f, v) => f.expect === "hidden" ? ["Solid line should be dashed", `This edge lies behind the material ${v}. Draw it dashed.`] : ["Dashed line should be solid", `This edge can be seen directly ${v}. Draw it as a thick solid line.`],
  missing_dim: (f, v, n) => ["Dimension missing", (f.hole ? "The position of the hole does not follow from the other dimensions. " : "This distance does not follow from the other dimensions. ") + `Add a ${f.kind} dimension between the two marked points ${v}` + (f.why === "key" ? `: ${n(f.expect)}.` : f.expect ? ` (about ${n(f.expect)} at the scale of the drawing).` : ".")],
  wrong_value: (f, v, n) => f.why === "key" ? ["Wrong dimension", `It says ${f.wrote}. It should be ${n(f.expect)}.`] : f.why === "sum" ? ["Dimensions contradict each other", `It says ${f.wrote}, but the other dimensions give ${n(f.expect)}. One of them is wrong; check this one first.`] : ["Dimension does not match the drawing", `It says ${f.wrote}, but the length drawn is about ${n(f.expect)} at the same scale. Either the number or the drawing is wrong.`],
  extra_dim: f => ["Redundant dimension", `${f.wrote} already follows from the others. Remove it, or put it in brackets if it is for information: (${f.wrote}).`],
  repeated_dim: f => ["Dimension given twice", `${f.wrote} is also given elsewhere. Remove one.`],
  missing_diameter: (f, v, n) => ["No diameter", `The diameter of this hole is not given ${v}. Write ${n(f.expect)}${f.why === "key" ? "" : " (number estimated from the scale)"}.`],
  missing_symbol: (f, v, n) => ["Ø sign missing", `“${f.wrote}” could be a length or a diameter. It should be ${n(f.expect)}.`],
  radius_for_hole: (f, v, n) => ["R used for a hole", `A full circle gets a diameter, not a radius. It should be ${n(f.expect)}.`],
  wrong_count: (f, v, n) => ["Wrong number of holes", `The drawing has ${f.n || "a different number of"} holes of this size, the note says “${f.wrote}”. It should be ${n(f.expect)}.`],
  missing_center: (f, v) => ["Centre lines missing", `Two thin dash-dot lines should cross at the middle of this hole ${v}.`],
  view_place: f => ["View in the wrong place", f.system === 1 ? "In first angle projection the top view goes below the front view." : "In third angle projection the top view goes above the front view."],
  side_mirrored: f => ["Side view seen from the wrong side", f.expect === "left" ? "In first angle projection the view on the right shows the part seen from the left." : "The view in this place should show the part from the opposite side."],
  unread: f => ["Text not readable", `“${f.wrote || "?"}” is not a number. Write the right value in the dimension table.`],
  unsure: f => ["Not sure about the reading", `Read as “${f.wrote}”. If the paper says something else, correct it in the dimension table.`],
  slanted: () => ["Sloping line found", "Sloping faces are not checked. Do not rely on the results in that area."]
};
/** describe(finding, names, lang) -> {title, body, level} ; names maps view ids to front, top, left, right */
function describe(f, names, lang) {
  const L = lang === "en" ? EN : TR, W = V[lang === "en" ? "en" : "tr"], v = (W[names[f.view] || f.view] || [f.view, f.view])[1], n = s => lang === "en" ? String(s) : String(s).replace(/(\d)\.(\d)/g, "$1,$2"), g = lang === "en" ? f : { ...f, wrote: f.wrote && n(f.wrote) };
  const [title, body] = (L[f.code] || (() => [f.code, ""]))(g, v, n); let alt = "";
  if (f.level === "maybe" && f.alt && f.alt.length) alt = (lang === "en" ? "Or the mistake is here instead: " : "Ya da hata şurada: ") + f.alt.map(q => { const d = describe({ ...q, level: "error", alt: undefined }, names, lang); return d.title.replace(/^./, c => c === "I" && lang !== "en" ? "ı" : c.toLowerCase()) + " (" + (W[names[q.view] || q.view] || [q.view])[0] + ")"; }).join(lang === "en" ? " or " : " veya ") + ".";
  return { title, body, alt };
}
const viewName = (id, names, lang) => (V[lang === "en" ? "en" : "tr"][names[id] || id] || [id])[0];
const API = { describe, viewName };
if (typeof module !== "undefined" && module.exports) module.exports = API; else G.DTText = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
