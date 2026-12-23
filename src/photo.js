/* Browser only: photo -> canvas, straightening by the four corners of the sheet, grey values. */
(function (G) {
"use strict";
const MAX = 1400;
function load(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
function toCanvas(img) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height); return c; }
/** Solves the 8 numbers that send the corners of a w x h rectangle to the points q. */
function homography(w, h, q) {
  const A = []; [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j]; } }
  return A.map((r, i) => r[8] / r[i]);
}
/** corners: top left, top right, bottom right, bottom left in canvas pixels */
function straighten(c, q) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let w = Math.max(d(q[0], q[1]), d(q[3], q[2])), h = Math.max(d(q[0], q[3]), d(q[1], q[2])); const r = Math.max(w, h) / Math.min(w, h); if (Math.abs(r / Math.SQRT2 - 1) < .09) { if (w > h) h = w / Math.SQRT2; else w = h / Math.SQRT2; }   // A4, A3
  const k = Math.min(MAX / Math.max(w, h), 1.5); w = Math.round(w * k); h = Math.round(h * k);
  const H = homography(w, h, q), S = c.getContext("2d").getImageData(0, 0, c.width, c.height), o = document.createElement("canvas"); o.width = w; o.height = h; const X = o.getContext("2d", { willReadFrequently: true }), D = X.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = H[6] * x + H[7] * y + 1, u = (H[0] * x + H[1] * y + H[2]) / z, v = (H[3] * x + H[4] * y + H[5]) / z, a = Math.floor(u), b = Math.floor(v), i = 4 * (y * w + x); D.data[i + 3] = 255;
    if (a < 0 || b < 0 || a >= c.width - 1 || b >= c.height - 1) { D.data[i] = D.data[i + 1] = D.data[i + 2] = 255; continue; }
    const s = u - a, t = v - b, j = 4 * (b * c.width + a), r = 4 * c.width; for (let m = 0; m < 3; m++) D.data[i + m] = (S.data[j + m] * (1 - s) + S.data[j + 4 + m] * s) * (1 - t) + (S.data[j + r + m] * (1 - s) + S.data[j + r + 4 + m] * s) * t;
  }
  X.putImageData(D, 0, 0); return o;
}
function gray(c) { const D = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height); for (let i = 0; i < g.length; i++) g[i] = .3 * D[4 * i] + .59 * D[4 * i + 1] + .11 * D[4 * i + 2]; return g; }
G.DTPhoto = { load, toCanvas, straighten, gray, homography };
})(globalThis);
