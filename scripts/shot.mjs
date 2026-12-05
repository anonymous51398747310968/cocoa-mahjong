// ブラウザで実際に開いて操作し、スクリーンショットを撮る動作確認の土台。
// 使い方: node scripts/shot.mjs <index.html のパス> <ラベル> <flow のファイル>
//   例:   node scripts/shot.mjs dist/index.html x ./flow-full.mjs
// 必要なもの: playwright (npm i -D playwright) と Chrome。Chrome の場所は CHROME_PATH で指定できる。
// スクリーンショットの保存先は SHOT_DIR (既定は OS の一時フォルダ内の shots)。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  const require = createRequire('/opt/npm-tools/node_modules/');
  ({ chromium } = require('playwright'));
}
const shotDir = process.env.SHOT_DIR ?? path.join(os.tmpdir(), 'shots');
fs.mkdirSync(shotDir, { recursive: true });
const url = pathToFileURL(path.resolve(process.argv[2])).href;
const launch = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
else if (fs.existsSync('/usr/bin/google-chrome')) launch.executablePath = '/usr/bin/google-chrome';
else launch.channel = 'chrome';
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
// 画像やBGMが置かれていないときの「ファイルが無い」は想定どおりなので数えない
const expected = (t) => t.includes('ERR_FILE_NOT_FOUND') || t.includes('ReadPixels');
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !expected(m.text())) errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(url);
await page.waitForSelector('#title.on', { timeout: 15000 });
await page.waitForTimeout(800);
const shot = (n) => page.screenshot({ path: path.join(shotDir, `${n}.png`) });
const mod = await import(process.argv[4] ?? './flow-title.mjs');
await mod.default(page, shot);
console.log('errors:', errors.length ? errors.join('\n') : 'none');
console.log('screenshots:', shotDir);
await browser.close();
