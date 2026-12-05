import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 2つ作る。
//   dist/      … 作者に渡す本番用。index.html をダブルクリックで遊べる(フォント同梱、オフライン)
//   dist-web/  … ブラウザで開く確認版(claude.ai の非公開ページに載せる)。フォントは CDN から読む
const root = path.dirname(fileURLToPath(import.meta.url)); // Windows でも正しいパスになるようにする
const dist = path.join(root, 'dist');
const web = path.join(root, 'dist-web');
for (const d of [dist, web]) fs.rmSync(d, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/main.ts')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  outfile: path.join(dist, 'game.js'),
  legalComments: 'none',
});

// フォント: woff2 だけを同梱する
const fontPkg = path.join(root, 'node_modules/@fontsource/m-plus-1p');
const fontVer = JSON.parse(fs.readFileSync(path.join(fontPkg, 'package.json'), 'utf8')).version;
let css = '';
for (const w of ['500', '800']) {
  let c = fs.readFileSync(path.join(fontPkg, `${w}.css`), 'utf8');
  c = c.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '');
  c = c.replace(/url\(\.\/files\/([^)]+)\)/g, (_, f) => {
    fs.copyFileSync(path.join(fontPkg, 'files', f), path.join(dist, 'fonts', f));
    return `url(fonts/${f})`;
  });
  css += c + '\n';
}
fs.writeFileSync(path.join(dist, 'fonts.css'), css);
fs.copyFileSync(path.join(fontPkg, 'LICENSE'), path.join(dist, 'fonts', 'LICENSE.txt'));

// 使っている部品の使用許諾(minify で消えるため、別のファイルにまとめる)
const licenses = [
  ['three.js', 'node_modules/three/LICENSE'],
  ['@kobalab/majiang-core', 'node_modules/@kobalab/majiang-core/LICENSE'],
  ['M PLUS 1p (@fontsource/m-plus-1p)', 'node_modules/@fontsource/m-plus-1p/LICENSE'],
]
  .filter(([, f]) => fs.existsSync(path.join(root, f)))
  .map(([name, f]) => `■ ${name}\n\n${fs.readFileSync(path.join(root, f), 'utf8').trim()}\n`)
  .join('\n------------------------------------------------------------\n\n');
const licenseText = `このゲームが使っている部品の使用許諾\n\n${licenses}`;
fs.writeFileSync(path.join(dist, 'LICENSES.txt'), licenseText);

fs.cpSync(path.join(root, 'static'), dist, { recursive: true });

// 確認版: フォント以外は本番用と同じ。index.html だけ、フォントの読み先を CDN に替える
fs.mkdirSync(web, { recursive: true });
for (const f of ['game.js', 'game.css', 'LICENSES.txt']) fs.copyFileSync(path.join(dist, f), path.join(web, f));
fs.cpSync(path.join(root, 'static/assets'), path.join(web, 'assets'), { recursive: true });
const cdn = `https://cdn.jsdelivr.net/npm/@fontsource/m-plus-1p@${fontVer}`;
const html = fs
  .readFileSync(path.join(root, 'static/index.html'), 'utf8')
  .replace('<link rel="stylesheet" href="fonts.css">', `<link rel="stylesheet" href="${cdn}/500.css">\n<link rel="stylesheet" href="${cdn}/800.css">`)
  .replace('<html lang="ja">', '<html lang="ja" data-build="web">'); // 確認版だけのお試し(文字のかざり)を出す印
if (!html.includes(cdn) || !html.includes('data-build="web"')) throw new Error('index.html のフォント指定か html タグが見つからない');
fs.writeFileSync(path.join(web, 'index.html'), html);

console.log('build ok');
