// ブラウザで実際に開いて操作し、スクリーンショットを撮る動作確認の土台。
// 使い方: node scripts/shot.mjs <index.html のパス> <ラベル> <flow のファイル>
//   例:   node scripts/shot.mjs dist/index.html x ./flow-full.mjs
// 必要なもの: playwright (npm i -D playwright) と Chrome。Chrome の場所は CHROME_PATH で指定できる。
// スクリーンショットの保存先は SHOT_DIR (既定は OS の一時フォルダ内の shots)。
// 画面の大きさは VIEWPORT=844x390、スマホと同じ開き方(タッチ、倍率3)は PHONE=1。
// ふだんは速い進行で動かす(window.__fastTest。演出の待ちをなくし、3Dは撮るときだけ描く)。
// 間や動きの長さそのものを確かめたいときだけ SLOW=1 で、遊ぶときと同じ速さにする。
// 流れが失敗したとき(投げたとき)と、ページでエラーや警告が出たときは、終了コード 1 で終わる。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  const require = createRequire('/opt/npm-tools/node_modules/');
  ({ chromium } = require('playwright'));
}
const shotDir = process.env.SHOT_DIR ?? path.join(os.tmpdir(), 'shots');
fs.mkdirSync(shotDir, { recursive: true });
// URL_SUFFIX='#lite1' のように、URL のうしろに付けるものを渡せる(スマホ向けの軽い読み方を、PC の開き方で確かめるとき)
const entry = fs.realpathSync(process.argv[2]);
const fixture = process.env.SHOT_HTTP === '1';
const url = (fixture ? 'http://127.0.0.1/' + encodeURIComponent(path.basename(entry)) : pathToFileURL(entry).href)
  + (process.env.URL_SUFFIX ?? '');
const launch = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
else if (fs.existsSync('/usr/bin/google-chrome')) launch.executablePath = '/usr/bin/google-chrome';
else launch.channel = 'chrome';
const browser = await chromium.launch(launch);
// 画面の大きさ。VIEWPORT=844x390 で変えられる。PHONE=1 を付けると、スマホと同じに、タッチで操作する画面(倍率3)として開く
const [vw, vh] = (process.env.VIEWPORT ?? '1920x1080').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: vw, height: vh }, ...(process.env.PHONE ? { hasTouch: true, isMobile: true, deviceScaleFactor: 3 } : {}) });
const fast = !process.env.SLOW;
if (fast) await page.addInitScript(() => { window.__fastTest = true; });
const errors = [];
const missingAssets = new Set();
// 画像やBGMが置かれていないときの「ファイルが無い」は想定どおりなので数えない
// 「does not belong to this context」は、WebGL を止めて戻す確かめ(flow-gpu.mjs)で、three.js が消えたものを捨てようとして出る(害はない)
const expected = (t) => t.includes('ERR_FILE_NOT_FOUND') || t.includes('ReadPixels') || t.includes('does not belong to this context');
page.on('console', m => {
  if (m.type() !== 'error' && m.type() !== 'warning') return;
  if (m.text().includes('404 (Not Found)') && missingAssets.has(m.location().url)) return;
  if (!expected(m.text())) errors.push(m.type() + ': ' + m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
// 確認版(dist-web)はフォントを CDN から読む。こちらの環境からは届かないので、手元の @fontsource から返す
// (どのフォルダから動かしても見つかるよう、このファイルの場所から node_modules を探す)
const fontsource = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules/@fontsource');
await page.route('https://cdn.jsdelivr.net/npm/@fontsource/**', async (route) => {
  const m = new URL(route.request().url()).pathname.match(/^\/npm\/@fontsource\/([^@/]+)@[^/]+\/(.+)$/);
  const file = m && path.join(fontsource, m[1], m[2]);
  if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
  const type = file.endsWith('.css') ? 'text/css' : file.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
  await route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
});
// ファイルの直接表示ができない環境向け。サーバーを起動せず、ビルド済みの同じフォルダだけを返す。
if (fixture) {
  const root = path.dirname(entry) + path.sep;
  await page.route('http://127.0.0.1/**', route => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root) || !fs.existsSync(file) || !fs.realpathSync(file).startsWith(root) || !fs.statSync(file).isFile()) {
      if (/^\/(assets|props|lite)\//.test(name)) missingAssets.add(route.request().url());
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({ path: file });
  });
}
await page.goto(url);
await page.waitForSelector('#title.on', { timeout: 15000 });
await page.waitForTimeout(fast ? 100 : 800);
// 2コマ待つ(速い進行では、その前に3Dを描かせる)
const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const shot = async (n) => {
  if (fast) {
    await page.evaluate(() => window.__game?.table.drawNext());
    await frames();
  }
  await page.screenshot({ path: path.join(shotDir, `${n}.png`) });
};
// 流れの中の「少し待つ」。速い進行では2コマだけ待つ
const settle = (ms) => (fast ? frames() : page.waitForTimeout(ms));
const mod = await import(process.argv[4] ?? './flow-title.mjs');
const t0 = Date.now();
// 流れが途中で失敗した(投げた)とき、ページでエラーや警告が出たときは、失敗で終わる(終了コード 1)。
// 「通った」と読みまちがえないように、最後の行に結果を書く
let failed = null;
try {
  await mod.default(page, shot, { fast, settle });
} catch (e) {
  failed = e;
  await page.screenshot({ path: path.join(shotDir, 'failed.png') }).catch(() => {});
}
console.log(`time: ${((Date.now() - t0) / 1000).toFixed(1)}s${fast ? '' : ' (SLOW)'}`);
console.log('errors:', errors.length ? errors.join('\n') : 'none');
console.log('screenshots:', shotDir);
await browser.close();
if (failed) console.log('FAILED:', failed?.message ?? String(failed));
if (failed || errors.length) {
  console.log(`result: NG (${failed ? '流れが失敗' : ''}${failed && errors.length ? '、' : ''}${errors.length ? 'ページのエラー ' + errors.length + ' 件' : ''})`);
  process.exitCode = 1;
} else {
  console.log('result: OK');
}
