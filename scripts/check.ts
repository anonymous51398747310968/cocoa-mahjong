// シナリオの行の長さを確かめる。1行は全角26文字以内、1メッセージは3行以内。
import { TERMS } from '../src/glossary';
import { CHAPTERS } from '../src/scenario';
import type { Cmd } from '../src/script';
import { BANTER_TABLE, LINE_TABLE } from '../src/match/lines';

declare const process: { exit(code: number): never };

const MAX = 26;
// 卓の場面では、文の書き出しが顔枠の右になる。3行目がこれより長いと、右下の ▼ と重なる。
// 計算: 文は枠の左から 270px、1字 44.88px(44px と字の間 .02em)。▼ の左端は 1600 - 150 - 44 = 1406px。
// (1406 - 270) / 44.88 = 25.3 なので25字まで(window-design.ts の text-left3d、next、next-right、rim を変えたら計算し直す)
const MAX_LAST_3D = 25;
let mode3d = false;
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
      const last = Array.from(lines[2] ?? '').length;
      if (mode3d && c.who !== 'narr' && last > MAX_LAST_3D) { bad++; console.log(`卓の場面で3行目が長い(${last}文字。▼と重なる) ${at}: ${lines[2]}`); }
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
    } else if (c.t === 'mode3d') {
      mode3d = c.on;
    } else if (c.t === 'term' && !TERMS[c.id]) {
      bad++; console.log(`用語集に無い ${at}: ${c.id}`);
    } else if (c.t === 'scene' && c.setup) {
      walk(c.setup, `${at}.setup`);
    }
  });
}
for (const ch of CHAPTERS) {
  mode3d = false;
  walk(ch.script, ch.id);
}

// 章の終わりの「まとめ」(scene 'matome' から章の終わりまで)に、その章で習った用語がすべて出てくるか
const sayText = (cmds: Cmd[]): string =>
  cmds.map((c) => (c.t === 'say' ? plain(c.text) : c.t === 'choice' ? c.options.map((o) => sayText(o.then)).join('') : '')).join('\n');
const termIds = (cmds: Cmd[]): string[] =>
  cmds.flatMap((c) => (c.t === 'term' ? [c.id] : c.t === 'choice' ? c.options.flatMap((o) => termIds(o.then)) : []));
for (const ch of CHAPTERS) {
  const ids = termIds(ch.script);
  if (!ids.length) continue;
  const at = ch.script.findIndex((c) => c.t === 'scene' && c.id === 'matome');
  if (at < 0) { bad++; console.log(`まとめが無い ${ch.id}`); continue; }
  const text = sayText(ch.script.slice(at));
  for (const id of ids) {
    const w = TERMS[id]?.word;
    if (w && !text.includes(w)) { bad++; console.log(`まとめに無い用語 ${ch.id}: ${w}`); }
  }
}

// フリー対局の一言: どのキャラのどの場面にもセリフがあり、同じ場面に同じセリフが無く、
// 吹き出しで2行に収まる長さ(呼び名は最長の「6文字+ちゃん」で数える)
const BUBBLE = 20;
let lineCount = 0;
const scenes = new Set(Object.values(LINE_TABLE).flatMap((t) => Object.keys(t)));
for (const [who, table] of Object.entries(LINE_TABLE)) {
  for (const sc of scenes) {
    const list = (table as Record<string, string[]>)[sc] ?? [];
    if (!list.length) { bad++; console.log(`一言が無い ${who}/${sc}`); }
    if (new Set(list).size !== list.length) { bad++; console.log(`一言が重複 ${who}/${sc}`); }
    for (const t of list) {
      lineCount++;
      const len = Array.from(plain(t)).length;
      if (len > BUBBLE) { bad++; console.log(`一言が長い(${len}文字) ${who}/${sc}: ${t}`); }
    }
  }
}
for (const b of BANTER_TABLE) {
  for (const t of [...b.lines, ...(b.dealin ?? []), ...(b.reply ?? []), ...(b.dealinReply ?? [])]) {
    lineCount++;
    const len = Array.from(plain(t)).length;
    if (len > BUBBLE) { bad++; console.log(`掛け合いが長い(${len}文字) ${b.winner}/${b.by}: ${t}`); }
  }
}
console.log(`対局の一言 ${lineCount} 件(${scenes.size} 場面)`);
console.log(`メッセージ ${count} 件、問題 ${bad} 件`);
process.exit(bad ? 1 : 0);
