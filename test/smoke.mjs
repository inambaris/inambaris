/**
 * NEON DRIFT — otomatik duman testi
 *
 *   npm i -D playwright && node test/smoke.mjs
 *
 * Headless Chromium'da oyunu açar, tüm alt sistemleri tetikler ve
 * konsol/sayfa hatası ile beklenmedik durumları raporlar.
 * Not: headless Chromium GPU'suz (CPU raster) çizim yapar; buradaki FPS
 * gerçek bir tarayıcıdaki değerin oldukça altındadır.
 */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'file://' + join(ROOT, 'index.html');

const errors = [];
let failed = 0;

function check(name, ok, detail = '') {
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failed++;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto(URL);
await page.waitForTimeout(400);

/* --- 1. menü --- */
check('menü açılıyor', await page.evaluate(() => __nd.G.state === 'menu'));

/* --- 2. oyun başlıyor --- */
await page.evaluate(() => __nd.startGame());
await page.waitForTimeout(300);
check('oyun başlıyor', await page.evaluate(() => __nd.G.state === 'play'));

/* --- 3. hareket girdisi --- */
const x0 = await page.evaluate(() => __nd.P.x);
await page.keyboard.down('d');
await page.waitForTimeout(700);
await page.keyboard.up('d');
const x1 = await page.evaluate(() => __nd.P.x);
check('hareket girdisi', x1 > x0 + 20, `Δx=${Math.round(x1 - x0)}`);

/* --- 4. dövüş: ateş → hasar → ölüm → küre → xp --- */
await page.evaluate(() => {
  for (let i = 0; i < 40; i++) {
    const e = __nd.spawnRing('drone');
    const a = (i / 40) * Math.PI * 2;
    e.x = __nd.P.x + Math.cos(a) * 140;
    e.y = __nd.P.y + Math.sin(a) * 140;
  }
});
await page.waitForTimeout(2500);
const combat = await page.evaluate(() => ({ kills: __nd.G.kills, score: __nd.G.score }));
check('dövüş döngüsü (öldürme + skor)', combat.kills > 0 && combat.score > 0, JSON.stringify(combat));

/* --- 5. seviye atlama ve yükseltme uygulanması --- */
await page.evaluate(() => __nd.addXp(400));
await page.waitForTimeout(250);
const cards = await page.$$eval('.card h3', els => els.map(e => e.textContent));
check('seviye atlama 3 kart sunuyor', cards.length === 3, cards.join(' | '));
await page.keyboard.press('1');
await page.waitForTimeout(200);
check('yükseltme seçimi oyuna dönüyor', await page.evaluate(() => __nd.G.state === 'play'));

/* --- 6. 14 yükseltmenin tamamı çalışıyor --- */
for (let i = 0; i < 70; i++) {
  await page.evaluate(() => __nd.addXp(600));
  await page.waitForTimeout(20);
  await page.keyboard.press(String(1 + (i % 3)));
  await page.waitForTimeout(20);
}
const taken = await page.evaluate(() => Object.keys(__nd.P.taken).length);
check('tüm yükseltme tipleri uygulanabiliyor', taken >= 12, `${taken}/14 tip alındı`);

/* --- 7. duraklat --- */
await page.keyboard.press('p');
await page.waitForTimeout(150);
const paused = await page.evaluate(() => __nd.G.state === 'pause');
await page.keyboard.press('p');
await page.waitForTimeout(150);
check('duraklat/devam', paused && await page.evaluate(() => __nd.G.state === 'play'));

/* --- 8. yoğun yük: boss + kalabalık --- */
await page.evaluate(() => {
  __nd.G.wave = 20;
  for (let i = 0; i < 150; i++) {
    const t = ['drone', 'wisp', 'spitter', 'splitter', 'brute'][i % 5];
    const e = __nd.spawnRing(t);
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 500;
    e.x = __nd.P.x + Math.cos(a) * r;
    e.y = __nd.P.y + Math.sin(a) * r;
  }
  __nd.G.boss = __nd.spawnRing('boss');
  __nd.G.bossAlive = true;
  __nd.P.hp = __nd.P.maxHp = 1e6;   // ölmeden yükü ölç
});
await page.waitForTimeout(6000);
const load = await page.evaluate(() => ({
  enemies: __nd.enemies.length, kills: __nd.G.kills,
  fps: Math.round(__nd.G.fps), state: __nd.G.state
}));
check('yoğun yük altında ayakta', load.state === 'play' && load.kills > 100, JSON.stringify(load));

/* --- 9. ölüm akışı --- */
await page.evaluate(() => {
  __nd.P.maxHp = 100; __nd.P.hp = 1; __nd.P.iframe = 0; __nd.P.regen = 0;
  __nd.hurtPlayer(999, __nd.P.x + 10, __nd.P.y);
});
await page.waitForTimeout(2000);
check('ölüm ekranı', await page.evaluate(() => __nd.G.state === 'dead'));

/* --- 10. yeniden başlatma --- */
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const restart = await page.evaluate(() => ({ s: __nd.G.state, w: __nd.G.wave, sc: __nd.G.score }));
check('yeniden başlatma durumu sıfırlıyor', restart.s === 'play' && restart.w === 1 && restart.sc === 0);

/* --- 11. yeniden boyutlandırma --- */
await page.setViewportSize({ width: 480, height: 900 });
await page.waitForTimeout(500);
check('mobil boyuta uyum', await page.evaluate(() => __nd.G.state === 'play'));

check('konsol/sayfa hatası yok', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(failed ? `\n${failed} test BAŞARISIZ` : '\nTüm testler geçti ✓');
process.exit(failed ? 1 : 0);
