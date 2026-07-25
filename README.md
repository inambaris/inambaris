# NEON DRIFT — Survivor

Tek dosyalık, sıfır bağımlılıklı bir tarayıcı oyunu. Vampire Survivors tarzı bir
"hayatta kalma + yükseltme" döngüsü; saf Canvas 2D ve WebAudio ile yazıldı.
Derleme adımı, paket yöneticisi, sunucu gerekmiyor.

**Oynamak için:** `index.html` dosyasını tarayıcıda açın.

```
git clone <repo> && cd inambaris
# çift tıklayın ya da:
python3 -m http.server 8000   # sonra http://localhost:8000
```

## Kontroller

| Girdi | İşlev |
|---|---|
| `WASD` / ok tuşları | Hareket |
| — | **Ateş otomatiktir** (en yakın hedefe kilitlenir) |
| Fare (basılı tut) | Otomatik nişanı geçersiz kılıp imlece ateş et |
| `1` `2` `3` | Seviye atlarken yükseltme seç |
| `P` / `Esc` | Duraklat |
| `M` | Sesi kapat |
| Dokunmatik | Ekranda sürükle (sanal analog) |

## Oynanış

Dalgalar 28 saniyede bir yükselir; her dalga düşman sayısını, canını ve çeşidini
artırır. Her 5. dalgada **ana gemi** (boss) doğar. Öldürdüğünüz düşmanlar XP
küresi bırakır; seviye atladığınızda üç rastgele yükseltmeden birini seçersiniz.

7 düşman tipi, her biri farklı davranışla:

| Tip | Davranış |
|---|---|
| **Drone** | Doğrudan üstünüze gelir |
| **Wisp** | Hızlı, sinüs salınımıyla zikzak çizer |
| **Spitter** | Mesafesini korur, uzaktan mermi atar |
| **Splitter** | Ölünce iki küçük parçaya bölünür |
| **Brute** | Yavaş ama yüksek canlı |
| **Shard** | Splitter'dan çıkan hızlı küçük parça |
| **Ana Gemi** | Halka şeklinde mermi yağmuru + drone çağırır |

14 yükseltme, her biri kendi tavanına kadar üst üste binebilir: hızlı ateş, ağır
mermi, çoklu atış, delici çekirdek, itici, mıknatıs alanı, zırh, nanobot yenilenmesi,
yörünge dronu, zincir şimşek, patlayıcı başlık, kritik modülü, vampir devre,
manyetik namlu.

## Teknik notlar

Oyunun tamamı `index.html` içinde (~950 satır). İlgi çekici kısımlar:

- **Sabit adımlı simülasyon** — fizik 120 Hz'de biriktirici (accumulator) ile
  koşar, çizim serbest kare hızında. Kare hızı ne olursa olsun oynanış aynı;
  sekme arka plana atıldığında oluşan dev `dt` sıçraması kırpılır.
- **Uzamsal ızgara (broad-phase)** — çarpışma sorguları her kare yeniden kurulan
  72 piksellik hücre tablosundan geçer. Mermi–düşman ve düşman–düşman itişmesi
  O(n²) yerine yerel komşulukla çözülür; 200 düşman rahatça taşınır.
- **İki geçişli olmayan ucuz bloom** — sahne 1/4 çözünürlüğe indirilip
  `ctx.filter = blur()` ile bulanıklaştırılır, sonra `lighter` kompozisyonuyla
  geri bindirilir. Tüm neon parlaması buradan gelir; nesneler düz renk çizilir.
  Kare hızı bir süre 42'nin altında kalırsa bloom otomatik kapanır.
- **Prosedürel ses** — tek bir ses dosyası yok. Bütün efektler WebAudio
  osilatörleri ve filtrelenmiş gürültü tamponundan üretilir; aynı efektin üst
  üste binip kulak tırmalamaması için çağrı başına kısma (throttle) var.
- **Kare süresi güvenlik tavanları** — parçacık (900) ve uçuşan hasar yazısı (46)
  sayıları sınırlıdır; yoğun dalgalarda en eskiler düşer.
- **His detayları** — vuruş donması (hit-stop), ekran sarsıntısı, geri tepme,
  hasar sonrası dokunulmazlık, düşük canda nabız gibi atan vinyet, ekran dışı
  boss göstergesi, mini harita.

## Test

Headless Chromium'da 13 maddelik otomatik duman testi:

```bash
npm i -D playwright && npx playwright install chromium
node test/smoke.mjs
```

Menüden ölüm ekranına kadar tüm akışı yürütür: hareket girdisi, ateş→hasar→
öldürme→XP zinciri, seviye atlama kartları, 14 yükseltmenin uygulanması,
duraklatma, boss dahil 150+ düşmanla yoğun yük, ölüm ve yeniden başlatma,
mobil boyuta uyum — ve tek bir konsol hatası olmadığını doğrular.

> Not: headless Chromium GPU olmadan (CPU raster) çizim yapar, dolayısıyla
> testin bildirdiği FPS gerçek tarayıcıdaki değerin belirgin biçimde altındadır.

## Tarayıcı desteği

Chrome / Edge / Firefox / Safari 16+. Tek özel gereksinim canvas `ctx.filter`
desteğidir; olmadığı yerde bloom sessizce devre dışı kalır, oyun çalışmaya
devam eder.
