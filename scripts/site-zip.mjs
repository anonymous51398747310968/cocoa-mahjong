// 公開用の zip を作る(Netlify の画面にドラッグして置くためのもの)。
//   npm run zip:site  →  cocoa-mahjong-netlify.zip(リポジトリの一番上。git には入れない)
// 中身は dist/ から、遊ぶのに要らないもの(README.txt)を除いたもの。zip の一番上に index.html が来る。
// ライセンスの文(LICENSES.txt、fonts/LICENSE.txt)は、同梱しているフォントとライブラリの決まりなので残す。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const out = path.join(root, 'cocoa-mahjong-netlify.zip');
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('dist/ が無い。先に npm run build');

const skip = (rel) => path.basename(rel) === 'README.txt';
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (!skip(p)) files.push(path.relative(dist, p).split(path.sep).join('/'));
  }
};
walk(dist);

// zip を自分で書く(道具を増やさないため)。絵とフォントは縮まないので、そのまま入れる
const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 中身が同じなら zip も同じになるように、日付は固定
const parts = [];
const central = [];
let offset = 0;
for (const rel of files) {
  const data = fs.readFileSync(path.join(dist, rel));
  const stored = /\.(png|woff2)$/.test(rel);
  const body = stored ? data : zlib.deflateRawSync(data, { level: 9 });
  const name = Buffer.from(rel, 'utf8');
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(20, 4);
  head.writeUInt16LE(0x0800, 6); // 名前は UTF-8
  head.writeUInt16LE(stored ? 0 : 8, 8);
  head.writeUInt16LE(DOS_TIME, 10);
  head.writeUInt16LE(DOS_DATE, 12);
  head.writeUInt32LE(zlib.crc32(data), 14);
  head.writeUInt32LE(body.length, 18);
  head.writeUInt32LE(data.length, 22);
  head.writeUInt16LE(name.length, 26);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(20, 4);
  head.copy(cen, 6, 4, 30); // 版、印、縮め方、日時、CRC、大きさ、名前の長さは、前の見出しと同じ並び
  cen.writeUInt32LE(offset, 42);
  parts.push(head, name, body);
  central.push(cen, name);
  offset += 30 + name.length + body.length;
}
const cenSize = central.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cenSize, 12);
end.writeUInt32LE(offset, 16);
fs.writeFileSync(out, Buffer.concat([...parts, ...central, end]));
console.log(`${path.basename(out)}: ${files.length} ファイル、${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
