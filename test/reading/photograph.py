"""py photograph.py <dir with sN.svg and sizes.json> : turns the sheets into phone-like photos (angle, shadow, blur, noise, JPEG), then straightens
them with the page's own code from corners marked a few pixels off. Writes sN.jpg, sN.png, sN.gray, sizes.json and corners.json. Needs Playwright, Pillow, NumPy."""
import json, pathlib, random, sys, io, base64
import numpy as np
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright
D = pathlib.Path(sys.argv[1]); PAGE = (pathlib.Path(__file__).parents[2] / "index.html").resolve().as_uri(); K = int(sys.argv[2]) if len(sys.argv) > 2 else 5; R = random.Random(K); N = np.random.default_rng(K)
def coeffs(dst, src):
    A = []
    for (x, y), (u, v) in zip(dst, src): A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]
    return np.linalg.solve(np.array(A, float), np.array(src, float).reshape(8))
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge"); app = b.new_page(); app.goto(PAGE); sizes = []; C = {}; S = json.loads((D/"sizes.json").read_text())
    for n, w, h in S:
        g = b.new_page(viewport=dict(width=w, height=h), device_scale_factor=2); g.set_content("<style>body{margin:0}svg{display:block}</style>" + (D/f"{n}.svg").read_text(encoding="utf-8")); im = Image.open(io.BytesIO(g.screenshot())).convert("RGB"); g.close()
        W, H = im.size; m = 160; j = lambda: R.uniform(-.045, .045) * W
        q = [(m+j(), m+j()), (m+W+j(), m+j()), (m+W+j(), m+H+j()), (m+j(), m+H+j())]; size = (W+2*m, H+2*m)
        c = coeffs(q, [(0, 0), (W, 0), (W, H), (0, H)]); paper = im.transform(size, Image.PERSPECTIVE, c, Image.BICUBIC, fillcolor=(1, 2, 3)); a = np.asarray(paper).astype(float); desk = (a == (1, 2, 3)).all(2)
        y, x = np.mgrid[0:size[1], 0:size[0]]; light = 225 - 70*(x/size[0]) + 20*(y/size[1]) - 45/(1+np.exp((x+.6*y-.5*size[0])/40))*R.random()   # uneven light and one soft shadow
        a = a/255*light[..., None]*np.array([1, .98, .92]); a[desk] = (96, 74, 58); a += N.normal(0, 5, a.shape)
        f = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.1)); f.save(D/f"{n}.jpg", quality=80)
        k = [[u+R.uniform(-6, 6), v+R.uniform(-6, 6)] for u, v in q]
        out = app.evaluate("""async ([src, q]) => { const i = await DTPhoto.load(src), c0 = DTPhoto.toCanvas(i), s = c0.width / i.naturalWidth, c = DTPhoto.straighten(c0, q.map(p => p.map(z => z * s))); return [c.width, c.height, c.toDataURL("image/png")]; }""", ["data:image/jpeg;base64," + base64.b64encode((D/f"{n}.jpg").read_bytes()).decode(), k])
        png = base64.b64decode(out[2].split(",")[1]); (D/f"{n}.png").write_bytes(png); G = np.asarray(Image.open(io.BytesIO(png)).convert("RGB")).astype(float); (D/f"{n}.gray").write_bytes((G@[.3, .59, .11]).astype("uint8").tobytes()); sizes.append([n, out[0], out[1]]); print(n, w, h, "->", out[0], out[1])
    (D/"sheet_sizes.json").write_text(json.dumps(S)); (D/"sizes.json").write_text(json.dumps(sizes)); b.close()
