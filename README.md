# drawing-tutor

**Finds the mistakes in a hand-drawn engineering drawing and shows what should be there.** Made for technical drawing classes: free, **no AI needed**, no account, no installation.

**[Open the page](https://seref-ky.github.io/drawing-tutor/)**, or download the repository and open `index.html`; it also runs from disk.

[Türkçe açıklama aşağıda](#türkçe)

![A simulated photo of a drawing with four mistakes marked and explained](docs/check.jpg)

## What it does

**Check a drawing.** Everything happens on the page itself:

1. Choose a photo of a drawing with two or three views, and straighten it if it is at an angle.
2. Drag a frame around each view. The page reads the lines, circles and dimension lines.
3. Type the number you see at each dimension; a cut-out of the photo is shown next to the box. A line that was read wrongly can be changed or removed with a click.

The mistakes are then marked on the paper with the reason and the correction. The corrected views can be saved as DXF.

If you would rather not type the numbers, an AI chat (ChatGPT, Claude, Gemini) can do the reading instead. That is an optional shortcut in a closed section at the bottom of the page; nothing depends on it.

**Find the mistakes.** Prints practice sheets with deliberate mistakes and an answer key, a different part for every student. The whole page also works offline once downloaded.

It reports missing, extra and mistyped lines (solid/dashed), missing centre lines, missing or redundant dimensions, dimensions that contradict each other or the drawn length, a missing Ø, R used for a hole, a wrong hole count, and a view in the wrong place for first or third angle projection.

## How it works

Everything is ordinary geometry, in plain JavaScript:

1. Inside each frame the page looks for level and upright strokes, tells solid, dashed and centre lines apart by the length of their dashes, and finds circles and dimension lines (`src/read.js`).
2. The program searches for the solid that explains all views with the fewest mistakes. Whatever that solid contradicts is marked. If two explanations are equally good, both are shown and the mark says "possible" (`src/check.js`).
3. Dimensions become equations between the faces of that solid. An equation that cannot hold is a contradiction; a face that stays free needs a dimension.

With the optional AI reading, the answer is first compared with the ink in the photo: lines are moved onto the strokes, skipped strokes are added, lines without ink are dropped (`src/ink.js`).

## Measured

| Test | Mistakes found | False marks |
|---|---|---|
| 600 generated sheets, perfect reading | 900 of 900 | 0 |
| **40 simulated photos read by the page itself, no AI**, no line corrected by hand | 100 of 105 | 52, all on 10 of the 40 sheets |
| 8 simulated photos read by an AI (Claude Sonnet), the optional shortcut | 21 of 21 | 0 |

![One of the simulated photos before straightening](docs/photo.jpg)

None of these photos were used during development. In the 40-photo test the numbers were taken as typed correctly. The false marks come from a few strokes, mostly writing across a view, that were taken for part lines; that is why the page asks you to look over the lines it read before checking.

The simulated photos are generated sheets with wobbly lines and a handwriting font, then given an angle, uneven light, a soft shadow, blur, noise and JPEG compression. They are **not pencil on paper**: a test with real student drawings has not been done yet, and results there will be worse. The projection code was compared with OpenCASCADE hidden line removal on 1200 views of 300 parts without a difference.

```
node --test test/check.test.js      # tests
node test/bench.js 600              # generated sheets
py test/hlr.py 300                  # OpenCASCADE comparison (needs cadquery)

# the page's own reader on 40 simulated photos
mkdir img40 key40
node test/reading/make_images.js img40 key40 990100 40
py test/reading/photograph.py img40 57
node test/reading/noai.js img40 key40

# the optional AI reading, with the model's answers kept in test/reading/answers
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

The page has no server and sends nothing; the photo stays on your computer. Only if you choose the AI shortcut do you hand the photo to that service yourself, so cover the student's name and number first.

## Licence

MIT. Made by [Şeref Kaya](https://serefkaya.info), mechanical engineer.

---

## Türkçe

**Elle çizilmiş teknik resimdeki hataları bulur, olması gerekeni gösterir.** Teknik resim dersleri için: ücretsiz, **yapay zekâ gerekmez**, üyelik ve kurulum yok. **[Sayfayı aç](https://seref-ky.github.io/drawing-tutor/)**; Türkçe ve İngilizce çalışır.

**Çizimi kontrol et:** Bütün iş sayfanın içinde yapılır.

1. İki ya da üç görünüşlü çizimin fotoğrafını seç, eğikse düzelt.
2. Her görünüşün etrafına bir çerçeve çiz. Sayfa çizgileri, daireleri ve ölçü çizgilerini kendisi okur.
3. Her ölçünün yanında fotoğraftan kesilmiş görüntüsü çıkar; gördüğün rakamı yaz. Yanlış okunan çizgiyi tıklayarak değiştir ya da sil.

Hatalar kâğıdın üstünde nedeni ve doğrusuyla işaretlenir. Düzeltilmiş görünüşler DXF olarak iner. Rakamları elle yazmak istemeyen, resmi ChatGPT, Claude ya da Gemini'ye de okutabilir; bu yalnız isteğe bağlı bir kısayoldur.

**Hata avı:** Bilerek hata konmuş alıştırma sayfaları ve cevap anahtarı yazdırır, her öğrenciye farklı parça verir. Sayfa indirilirse internetsiz de çalışır.

**Bulduğu hatalar:** eksik, fazla ya da türü yanlış çizgi; eksik eksen; eksik, fazla ya da birbirini tutmayan ölçü; eksik Ø; delikte R kullanımı; yanlış delik adedi; yanlış yere çizilmiş görünüş.

**Sınırlar:** Yalnız dik açılı, boydan boya düz delikli parçalar. Kesit, eğik yüzey, yuvarlatma, vida, tolerans ve yüzey işareti kontrol edilmez. Sayfanın kendi okuması, el çizimi görünümünde üretilmiş 40 fotoğrafta 105 hatanın 100'ünü buldu; 40 sayfanın 10'unda yazıyı çizgi sanıp yanlış işaretler de koydu (toplam 52). Bu yüzden kontrolden önce okunan çizgilere bir göz atın; gerçek öğrenci çizimleriyle deneme henüz yapılmadı. Not vermek için değil, ikinci bir göz olarak kullanın.

**Gizlilik:** Sayfa hiçbir yere veri göndermez, fotoğraf bilgisayarınızda kalır. Yalnız yapay zekâ kısayolunu seçerseniz fotoğrafı o hizmete siz vermiş olursunuz; önce öğrencinin adını ve numarasını kapatın.

![Hata avı sayfası](docs/hunt.png)
