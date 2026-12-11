import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 2つ作る。
//   dist/      … 作者に渡す本番用。index.html をダブルクリックで遊べる(フォント同梱、オフライン)
//   dist-web/  … ブラウザで開く確認版(掲載先の共有範囲は docs/HANDOFF.md を参照)。フォントは CDN から読む
const root = path.dirname(fileURLToPath(import.meta.url)); // Windows でも正しいパスになるようにする
const dist = path.join(root, 'dist');
const web = path.join(root, 'dist-web');
for (const d of [dist, web]) fs.rmSync(d, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

// スマホ向けの小さい絵(static/lite/<もとと同じ道>.webp)の一覧。あるものだけを小さい絵で読ませる(src/chars.ts の probe)
const liteDir = path.join(root, 'static/lite');
const liteFiles = [];
const walkLite = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkLite(p);
    else if (e.name.endsWith('.webp')) liteFiles.push(path.relative(liteDir, p).split(path.sep).join('/').slice(0, -5));
  }
};
if (fs.existsSync(liteDir)) walkLite(liteDir);
liteFiles.sort();
// もとの絵を差し替えたのに、小さい絵を作り直していないものを知らせる(スマホだけ前の絵のままになる)
{
  const file = path.join(root, 'scripts/lite-manifest.json');
  const noted = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const stale = [];
  const walkSrc = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walkSrc(p);
      else if (e.name.endsWith('.png')) {
        const rel = path.relative(path.join(root, 'static'), p).split(path.sep).join('/').slice(0, -4);
        const h = createHash('sha256').update(fs.readFileSync(p)).digest('hex');
        if (noted[rel] !== h || !liteFiles.includes(rel)) stale.push(rel);
      }
    }
  };
  for (const top of ['assets/characters', 'assets/bg', 'props']) walkSrc(path.join(root, 'static', top));
  if (stale.length) console.warn(`\n★ スマホ向けの小さい絵が、もとの絵と合っていない(${stale.length} 枚): ${stale.join(', ')}\n  python3 scripts/make-lite.py で作り直す\n`);
}

await build({
  // 1つの文字列で渡す(配列で渡すと、esbuild が遅れて作る別の部品にして、使う前に空のことがある)
  define: { __LITE_FILES__: JSON.stringify(liteFiles.join('|')) },
  entryPoints: [path.join(root, 'src/main.ts')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  outfile: path.join(dist, 'game.js'),
  legalComments: 'none',
});

// 版の印(8文字)。スクリプトとスタイルの中身から決めるので、同じ中身なら同じ印になる。
// 読み直されたページが、前と同じ版かどうかを見分けるのに使う(src/runlog.ts)
{
  const file = path.join(dist, 'game.js');
  const js = fs.readFileSync(file, 'utf8');
  if (js.split('%%BUILD_ID%%').length !== 2) throw new Error('版の印を入れる場所(%%BUILD_ID%%)が、ちょうど1つではない');
  const id = createHash('sha256').update(js).update(fs.readFileSync(path.join(dist, 'game.css'))).digest('hex').slice(0, 8);
  fs.writeFileSync(file, js.replace('%%BUILD_ID%%', id));
}

// フォント: woff2 だけを同梱する
//   本文 M PLUS 1(500/800)、文字のかざり Mochiy Pop One(400)、点数の数字 Fredoka(600)
const FONTS = [
  { pkg: 'm-plus-1', name: 'M PLUS 1', weights: ['500', '800'] },
  { pkg: 'mochiy-pop-one', name: 'Mochiy Pop One', weights: ['400'] },
  { pkg: 'fredoka', name: 'Fredoka', weights: ['600'] },
].map((f) => {
  const dir = path.join(root, 'node_modules/@fontsource', f.pkg);
  return { ...f, dir, ver: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version };
});
let css = '';
for (const f of FONTS) {
  for (const w of f.weights) {
    let c = fs.readFileSync(path.join(f.dir, `${w}.css`), 'utf8');
    c = c.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '');
    c = c.replace(/url\(\.\/files\/([^)]+)\)/g, (_, file) => {
      fs.copyFileSync(path.join(f.dir, 'files', file), path.join(dist, 'fonts', file));
      return `url(fonts/${file})`;
    });
    css += c + '\n';
  }
}
fs.writeFileSync(path.join(dist, 'fonts.css'), css);
fs.writeFileSync(
  path.join(dist, 'fonts', 'LICENSE.txt'),
  FONTS.map((f) => `■ ${f.name}\n\n${fs.readFileSync(path.join(f.dir, 'LICENSE'), 'utf8').trim()}\n`).join('\n------------------------------------------------------------\n\n'),
);

// 使っている部品の使用許諾(minify で消えるため、別のファイルにまとめる)
const licenses = [
  ['three.js', 'node_modules/three/LICENSE'],
  ['@kobalab/majiang-core', 'node_modules/@kobalab/majiang-core/LICENSE'],
  ...FONTS.map((f) => [`${f.name} (@fontsource/${f.pkg})`, `node_modules/@fontsource/${f.pkg}/LICENSE`]),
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
// 小物の絵(作者の依頼で画像生成したもの。作者の素材 assets/ とは分けて置く)
if (fs.existsSync(path.join(root, 'static/props'))) fs.cpSync(path.join(root, 'static/props'), path.join(web, 'props'), { recursive: true });
if (fs.existsSync(liteDir)) fs.cpSync(liteDir, path.join(web, 'lite'), { recursive: true });
const links = FONTS.flatMap((f) => f.weights.map((w) => `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/${f.pkg}@${f.ver}/${w}.css">`));
const html = fs
  .readFileSync(path.join(root, 'static/index.html'), 'utf8')
  .replace('<link rel="stylesheet" href="fonts.css">', links.join('\n'))
  .replace('<html lang="ja">', '<html lang="ja" data-build="web">'); // 確認版の印(フォントを CDN から読む)
if (!html.includes(links[0]) || !html.includes('data-build="web"')) throw new Error('index.html のフォント指定か html タグが見つからない');
fs.writeFileSync(path.join(web, 'index.html'), html);

console.log('build ok');
