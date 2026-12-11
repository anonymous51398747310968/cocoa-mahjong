// シナリオの行の長さを確かめる。1行は全角26文字以内、1メッセージは3行以内。
import { TERMS } from '../src/glossary';
import { CHAPTERS } from '../src/scenario';
import { THREE_HIDDEN_OK, type Cmd } from '../src/script';
import { BANTER_TABLE, LINE_TABLE } from '../src/match/lines';
import { KEYS } from './shot-keys.mjs';

declare const process: { exit(code: number): never };

const MAX = 26;
// 1行26字×3行、3行目は24字まで(右下の、送り待ちのうさぎと重ならないようにするため)。
const MAX_LAST = 24;
let bad = 0;
let count = 0;
const plain = (s: string): string =>
  s.replace(/\{n\}/g, 'ＮＮＮＮＮＮちゃん').replace(/\{name\}/g, 'ＮＮＮＮＮＮ').replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/\*/g, '');
// 選択肢・クイズの選択肢・牌選択の文は、textContent でそのまま表示される(novel.ts の choose と pick)。
// {n}、[字|よみ]、*強調* を書くと、記号のまま画面に出る
const MARKUP = /\{n\}|\{name\}|\[[^|\]]+\|[^\]]+\]|\*/;
function raw(text: string, kind: string, at: string): void {
  if (MARKUP.test(text) || text.includes('\n')) { bad++; console.log(`${kind}に、変換されない記法か改行がある ${at}: ${text}`); }
}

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
      if (last > MAX_LAST) { bad++; console.log(`3行目が長い(${last}文字。上限${MAX_LAST}文字) ${at}: ${lines[2]}`); }
    } else if (c.t === 'choice') {
      c.options.forEach((o, j) => {
        if (Array.from(o.label).length > 18) { bad++; console.log(`選択肢が長い ${at}: ${o.label}`); }
        raw(o.label, '選択肢', at);
        walk(o.then, `${at}.${j}`);
      });
    } else if (c.t === 'quiz') {
      if (c.options.filter((o) => o.ok).length !== 1) { bad++; console.log(`正解が1つではない ${at}`); }
      // 問題の選択肢は卓の場面で横に3つ並ぶので、1行に収まる長さにする
      for (const o of c.options) if (Array.from(o.label).length > 13) { bad++; console.log(`問題の選択肢が長い ${at}: ${o.label}`); }
      for (const o of c.options) raw(o.label, '問題の選択肢', at);
      walk(c.hint, `${at}.hint`);
    } else if (c.t === 'pick') {
      raw(c.prompt, '牌選択の文', at);
      walk(c.hint, `${at}.hint`);
    } else if (c.t === 'term' && !TERMS[c.id]) {
      bad++; console.log(`用語集に無い ${at}: ${c.id}`);
    } else if (c.t === 'scene' && c.setup) {
      walk(c.setup, `${at}.setup`);
    }
  });
}
for (const ch of CHAPTERS) {
  walk(ch.script, ch.id);
  for (const id of ch.extraTerms ?? []) {
    if (!TERMS[id]) { bad++; console.log(`用語集に無い(extraTerms) ${ch.id}: ${id}`); }
  }
}

// 卓を隠したまま(mode3d が off のあいだ)の演出。動きのある演出は、卓が隠れているあいだ進まないので、
// 終わるのを待つと先へ進めなくなる(速い進行の自動操作では、動きを飛ばすので気づけない)。
// 章の頭は off。選択肢の先や、まちがえたときのヒントは、その問いの時点の状態から読む
function hidden3d(cmds: Cmd[], where: string, on: boolean): boolean {
  cmds.forEach((c, i) => {
    const at = `${where}[${i}]`;
    if (c.t === 'mode3d') on = c.on;
    else if (c.t === 'three' && !on && !c.nowait && !THREE_HIDDEN_OK.includes(c.act)) {
      bad++; console.log(`卓を隠したままの演出 ${at}: three('${c.act}') の前に mode3d を on にする`);
    } else if (c.t === 'choice') {
      // どの選択肢を通っても同じ状態で戻る書き方だけを認める
      const ends = c.options.map((o, j) => hidden3d(o.then, `${at}.${j}`, on));
      if (ends.some((e) => e !== ends[0])) { bad++; console.log(`選択肢で卓の出し入れがそろっていない ${at}`); }
      on = ends[0] ?? on;
    } else if (c.t === 'quiz' || c.t === 'pick') {
      if (hidden3d(c.hint, `${at}.hint`, on) !== on) { bad++; console.log(`ヒントの中で卓の出し入れが変わる ${at}`); }
    }
  });
  return on;
}
for (const ch of CHAPTERS) hidden3d(ch.script, ch.id, false);

// 通しの自動操作(scripts/flow-full.mjs)が撮る目印の文が、その章の本文にあるか。
// セリフを書きかえて目印が古くなったのを、ブラウザを動かさずに見つける。
// 通しは選択肢の1つめだけを選ぶので、1つめの先のメッセージだけを見る。画面に出る形(ふりがなは本文のあとに続く)で比べる
const shown = (s: string): string => s.replace(/\[([^|\]]+)\|([^\]]+)\]/g, '$1$2').replace(/\*/g, '').replace(/\n/g, '');
const firstPath = (cmds: Cmd[]): string[] =>
  cmds.flatMap((c) => (c.t === 'say' ? [shown(c.text)] : c.t === 'choice' ? firstPath(c.options[0]?.then ?? []) : []));
for (const [id, keys] of Object.entries(KEYS)) {
  const ch = CHAPTERS.find((c) => c.id === id);
  if (!ch) { bad++; console.log(`目印の章が無い: ${id}`); continue; }
  const says = firstPath(ch.script);
  for (const [k, name] of keys) {
    if (!says.some((t) => t.includes(k))) { bad++; console.log(`目印の文が本文に無い ${id} ${name}: ${k}(scripts/shot-keys.mjs を直す)`); }
  }
}
for (const ch of CHAPTERS) if (!KEYS[ch.id]) { bad++; console.log(`目印が無い章: ${ch.id}(scripts/shot-keys.mjs に足す)`); }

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
