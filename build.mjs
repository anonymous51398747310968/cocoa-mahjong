import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url)); // Windows でも正しいパスになるようにする
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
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
const fontDir = path.join(root, 'node_modules/@fontsource/m-plus-1p');
let css = '';
for (const w of ['500', '800']) {
  let c = fs.readFileSync(path.join(fontDir, `${w}.css`), 'utf8');
  c = c.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '');
  c = c.replace(/url\(\.\/files\/([^)]+)\)/g, (_, f) => {
    fs.copyFileSync(path.join(fontDir, 'files', f), path.join(dist, 'fonts', f));
    return `url(fonts/${f})`;
  });
  css += c + '\n';
}
fs.writeFileSync(path.join(dist, 'fonts.css'), css);
fs.copyFileSync(path.join(fontDir, 'LICENSE'), path.join(dist, 'fonts', 'LICENSE.txt'));

fs.cpSync(path.join(root, 'static'), dist, { recursive: true });
console.log('build ok');
