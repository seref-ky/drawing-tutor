# drawing-tutor

**Finds the mistakes in a hand-drawn engineering drawing and shows what should be there.** Made for technical drawing classes: free, no account, no installation.

**[Open the page](https://seref-ky.github.io/drawing-tutor/)**, or download the repository and open `index.html`; it also runs from disk.

[Türkçe açıklama aşağıda](#türkçe)

![A simulated photo of a drawing with four mistakes marked and explained](docs/check.jpg)

## What it does

**Check a drawing.** Choose a photo of a drawing with two or three views. The page straightens it, an AI chat you already use (ChatGPT, Claude, Gemini) reads the lines and numbers, and the page finds the mistakes itself and marks them on the paper with the reason and the correction. The corrected views can be saved as DXF.

**Find the mistakes.** Prints practice sheets with deliberate mistakes and an answer key, a different part for every student. This half uses no AI at all and works offline.

It reports missing, extra and mistyped lines (solid/dashed), missing centre lines, missing or redundant dimensions, dimensions that contradict each other or the drawn length, a missing Ø, R used for a hole, a wrong hole count, and a view in the wrong place for first or third angle projection.

## How it works

The AI only copies what is on the paper; it is told not to judge. Vision models are poor at noticing that a line is absent, so that part is ordinary geometry:

1. The reading is compared with the ink in the photo. Lines are moved onto the strokes, strokes the reader skipped are added, lines without ink are dropped (`src/ink.js`).
2. The program searches for the solid that explains all views with the fewest mistakes. Whatever that solid contradicts is marked. If two explanations are equally good, both are shown and the mark says "possible" (`src/check.js`).
3. Dimensions become equations between the faces of that solid. An equation that cannot hold is a contradiction; a face that stays free needs a dimension.

## Measured

| Test | Mistakes found | False marks |
|---|---|---|
| 600 generated sheets, perfect reading | 900 of 900 | 0 |
| 8 simulated photos read blind by a vision model (Claude Sonnet), not used during development | 21 of 21 | 0 |

![One of the simulated photos before straightening](docs/photo.jpg)

The simulated photos are generated sheets with wobbly lines and a handwriting font, then given an angle, uneven light, a soft shadow, blur, noise and JPEG compression. They are **not pencil on paper**: a test with real student drawings has not been done yet, and results there will be worse. Eight sheets is also a small number. The projection code was compared with OpenCASCADE hidden line removal on 1200 views of 300 parts without a difference.

```
node --test test/check.test.js      # tests
node test/bench.js 600              # generated sheets
py test/hlr.py 300                  # OpenCASCADE comparison (needs cadquery)

# the blind reading test, with the model's answers kept in test/reading/answers
mkdir img key out
node test/reading/make_images.js img key 81800
py test/reading/photograph.py img 23
cp test/reading/answers/*.json img
node test/reading/repair.js img out
node test/reading/score.js out key img
```

## Help it improve

Real drawings are what this needs most. If you teach the subject, send a photo of a drawing the page got wrong, or the mistake you see most often, through [Issues](https://github.com/seref-ky/drawing-tutor/issues). Cover names and numbers first; anything posted there is public.

## Limits

- Parts with square faces and plain through holes only. Sections, sloping faces, fillets, threads, tolerances and surface symbols are not checked.
- At least two views. The drawing must be roughly to scale, or untick "Drawn to scale".
- It is a second pair of eyes, not a grade. Every mark can be removed, every dimension that was read can be corrected.

## Privacy

The page has no server and sends nothing. You hand the photo to the AI service yourself, so cover the student's name and number first.

## Licence

MIT. Made by [Şeref Kaya](https://serefkaya.info), mechanical engineer.

---

## Türkçe

**Elle çizilmiş teknik resimdeki hataları bulur, olması gerekeni gösterir.** Teknik resim dersleri için: ücretsiz, üyelik ve kurulum yok. **[Sayfayı aç](https://seref-ky.github.io/drawing-tutor/)**; Türkçe ve İngilizce çalışır.

**Çizimi kontrol et:** İki ya da üç görünüşlü çizimin fotoğrafını seç. Sayfa fotoğrafı düzeltir; ChatGPT, Claude ya da Gemini çizgileri ve ölçüleri okur; hataları sayfanın kendisi bulur, kâğıdın üstünde nedeni ve doğrusuyla işaretler. Düzeltilmiş görünüşler DXF olarak iner.

**Hata avı:** Bilerek hata konmuş alıştırma sayfaları ve cevap anahtarı yazdırır, her öğrenciye farklı parça verir. Bu bölümde yapay zekâ yoktur, internetsiz çalışır.

**Bulduğu hatalar:** eksik, fazla ya da türü yanlış çizgi; eksik eksen; eksik, fazla ya da birbirini tutmayan ölçü; eksik Ø; delikte R kullanımı; yanlış delik adedi; yanlış yere çizilmiş görünüş.

**Sınırlar:** Yalnız dik açılı, boydan boya düz delikli parçalar. Kesit, eğik yüzey, yuvarlatma, vida, tolerans ve yüzey işareti kontrol edilmez. Yukarıdaki sonuçlar el çizimi görünümünde üretilmiş resimlerle alındı; gerçek öğrenci çizimleriyle deneme henüz yapılmadı. Not vermek için değil, ikinci bir göz olarak kullanın.

**Gizlilik:** Sayfa hiçbir yere veri göndermez. Fotoğrafı yapay zekâya siz verirsiniz; önce öğrencinin adını ve numarasını kapatın.

![Hata avı sayfası](docs/hunt.png)
