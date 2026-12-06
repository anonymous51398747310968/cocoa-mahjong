// シナリオの行の長さを確かめる。1行は全角26文字以内、1メッセージは3行以内。
import { TERMS } from '../src/glossary';
import { CHAPTERS } from '../src/scenario';
import type { Cmd } from '../src/script';

declare const process: { exit(code: number): never };

const MAX = 26;
let bad = 0;
let count = 0;
const plain = (s: string): string =>
  s.replace(/\{n\}/g, 'ＮＮＮＮＮＮちゃん').replace(/\{name\}/g, 'ＮＮＮＮＮＮ').replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/\*/g, '');

function walk(cmds: Cmd[], where: string): void {
  cmds.forEach((c, i) => {
    const at = `${where}[${i}]`;
    if (c.t === 'say') {
      count++;
      const lines = plain(c.text).split('\n');
      if (lines.length > 3) { bad++; console.log(`行数オーバー ${at}: ${c.text}`); }
      for (const l of lines) {
        const len = Array.from(l).length;
        if (len > MAX) { bad++; console.log(`${len}文字 ${at}: ${l}`); }
      }
    } else if (c.t === 'choice') {
      c.options.forEach((o, j) => {
        if (Array.from(o.label).length > 18) { bad++; console.log(`選択肢が長い ${at}: ${o.label}`); }
        walk(o.then, `${at}.${j}`);
      });
    } else if (c.t === 'quiz') {
      if (c.options.filter((o) => o.ok).length !== 1) { bad++; console.log(`正解が1つではない ${at}`); }
      // 問題の選択肢は卓の場面で横に3つ並ぶので、1行に収まる長さにする
      for (const o of c.options) if (Array.from(o.label).length > 13) { bad++; console.log(`問題の選択肢が長い ${at}: ${o.label}`); }
      walk(c.hint, `${at}.hint`);
    } else if (c.t === 'pick') {
      walk(c.hint, `${at}.hint`);
    } else if (c.t === 'term' && !TERMS[c.id]) {
      bad++; console.log(`用語集に無い ${at}: ${c.id}`);
    } else if (c.t === 'scene' && c.setup) {
      walk(c.setup, `${at}.setup`);
    }
  });
}
for (const ch of CHAPTERS) walk(ch.script, ch.id);
console.log(`メッセージ ${count} 件、問題 ${bad} 件`);
process.exit(bad ? 1 : 0);
