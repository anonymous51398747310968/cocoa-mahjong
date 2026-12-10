// シナリオの本文を、スマホで読むための1枚の HTML にする(npm run text)。
// 作者が本文を読んで確かめるためのもの。ゲームには入らない。できた HTML は .tmp/scenario-text/index.html。
// 出すもの: セリフと地の文、選択肢とその先、問題の選択肢(正解に印)とヒント、牌えらびの文と答えとヒント、
// 章のカード、牌の上の札、捨て牌の札、卓の真ん中の局の字、用語集に入る言葉、卓に並べた牌(lay だけ)。
// 行を押すと、その下に書く欄が開いて、直しの指示を書ける(scripts/text-page.js。指示は、コメントの「Claude に送る」か、コピーで出す)。
// 出さないもの: 場面の準備(scene() の2つめ。続きから戻るときだけ動く)、立ち絵・小物・背景・音、場(field/deal)の牌。
import { TERMS } from '../src/glossary';
import { CHAPTERS } from '../src/scenario';
import type { Cmd, Who } from '../src/script';

declare const require: (name: string) => any;
declare const process: { exit(code: number): never };

// 名前と色は src/chars.ts の CHARS と同じ(chars.ts はブラウザの物を読むので、ここでは読めない)
const NAMES: Record<Exclude<Who, 'narr'>, string> = {
  cocoa: 'ココア', chino: 'チノ', rize: 'リゼ', chiya: '千夜', sharo: 'シャロ', tippy: 'ティッピー',
};
/** 主人公の名前。ゲームで名前を決めていないときと同じ(state.ts の DEFAULT_NAME) */
const PLAYER = '俺';
/** そのキャラが主人公を呼ぶときの言い方(chars.ts の callName と同じ。ココアは設定の初期値の「ちゃん」) */
function callName(who: Who): string {
  const nm = `<span class="pn">${PLAYER}</span>`;
  if (who === 'cocoa') return nm + 'ちゃん';
  if (who === 'rize' || who === 'tippy') return nm;
  return nm + 'さん';
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** もとの文(書式つき)を、属性に入れる形にする。直しの指示を書く欄が、これを入れる */
const src = (s: string): string => ` data-src="${esc(s).replace(/\n/g, '&#10;')}"`;

/** 本文の書き方を HTML にする(novel.ts の formatText と同じ決まり: [字|よみ]、*強調*、改行、{n}、{name}) */
function fmt(raw: string, who: Who): string {
  const re = /\[([^|\]]+)\|([^\]]+)\]|\*([^*]+)\*|\{n\}|\{name\}|\n|[\s\S]/g;
  let html = '';
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    if (m[1] !== undefined) html += `<ruby>${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>`;
    else if (m[3] !== undefined) html += `<em>${esc(m[3])}</em>`;
    else if (m[0] === '{n}') html += callName(who);
    else if (m[0] === '{name}') html += `<span class="pn">${PLAYER}</span>`;
    // ゲームの改行の所。ここでは画面の幅で折り返すので、すき間だけ残す
    else if (m[0] === '\n') html += '<span class="lb"> </span>';
    else html += esc(m[0]);
  }
  return html;
}

const HONORS = ['東', '南', '西', '北', '白', '發', '中'];
const SUITS: Record<string, string> = { m: 'マンズ', p: 'ピンズ', s: 'ソーズ' };
const isCode = (c: unknown): c is string => typeof c === 'string' && /^(?:[mps][0-9]|z[1-7]|_)$/.test(c);

/** 牌の並びを字にする。同じ種類が続く所はまとめる(234マンズ)。'_' はすき間、0 は赤い5 */
function tilesHtml(row: string[]): string {
  const out: string[] = [];
  let suit = '';
  let nums = '';
  const flush = (): void => {
    if (nums) out.push(`<span class="tl ${suit}">${nums}<small>${SUITS[suit]}</small></span>`);
    suit = '';
    nums = '';
  };
  for (const c of row) {
    if (c === '_') { flush(); out.push('<span class="gap"></span>'); continue; }
    if (c[0] === 'z') { flush(); out.push(`<span class="tl z">${HONORS[Number(c[1]) - 1]}</span>`); continue; }
    if (c[0] !== suit) flush();
    suit = c[0];
    nums += c[1] === '0' ? '<i>赤5</i>' : c[1];
  }
  flush();
  return out.join('');
}

const fs = require('fs');

interface Count { say: number; scene: number }

function render(cmds: Cmd[], n: Count): string {
  let html = '';
  for (const c of cmds) {
    switch (c.t) {
      case 'say': {
        n.say++;
        const who = c.who === 'narr' ? '' : `<span class="who">${NAMES[c.who]}</span>`;
        html += `<div class="msg ${c.who}" id="m${n.say}" data-n="${n.say}" data-who="${c.who}"${src(c.text)}><span class="no">${n.say}</span>${who}<p>${fmt(c.text, c.who)}</p></div>\n`;
        break;
      }
      case 'choice': {
        // どの選択肢も「この行のあと」と言えるように、選択肢の前の行の番号を控える(先の行を数えると番号が進むため)
        const near = n.say;
        html += '<div class="box"><div class="bh">選択肢</div>'
          + c.options.map((o) => `<div class="opt"><div class="ol" data-t="choice" data-near="${near}"${src(o.label)}>${fmt(o.label, 'narr')}</div><div class="ob">${render(o.then, n)}</div></div>`).join('')
          + '</div>\n';
        break;
      }
      case 'quiz':
        html += '<div class="box"><div class="bh">問題</div><ul class="qo">'
          + c.options.map((o) => `<li${o.ok ? ' class="ok"' : ''} data-t="quiz" data-near="${n.say}"${src(o.label)}>${o.ok ? '<b>正解</b>' : ''}${fmt(o.label, 'narr')}</li>`).join('')
          + '</ul>' + hintHtml(c.hint, n) + '</div>\n';
        break;
      case 'pick': {
        let ans = '';
        if (c.at) {
          const places = c.at.map((a) => /^(\d+)\/(\d+)$/.exec(a)).map((m) => (m ? `${Number(m[1]) + 1}列目の${Number(m[2]) + 1}組目` : ''));
          if (places.every(Boolean)) ans = places.join('、');
        } else if (c.target.every(isCode)) {
          ans = c.target.map((t) => tilesHtml([t])).join('');
        }
        html += `<div class="box"><div class="bh">牌えらび</div><p class="pp" data-t="pick" data-near="${n.say}"${src(c.prompt)}>${fmt(c.prompt, 'narr')}</p>`
          + (ans ? `<div class="ans"><b>正解</b>${ans}</div>` : '') + hintHtml(c.hint, n) + '</div>\n';
        break;
      }
      case 'scene':
        n.scene++;
        // 準備(c.setup)は出さない。続きから戻るときだけ動き、本文には出てこない
        html += `<h3 class="scene">場面 ${esc(c.id)}</h3>\n`;
        break;
      case 'card':
        html += `<div class="card">${c.sub ? `<small>${fmt(c.sub, 'narr')}</small>` : ''}<b>${fmt(c.main, 'narr')}</b></div>\n`;
        break;
      case 'term': {
        const t = TERMS[c.id];
        if (t) html += `<div class="note">用語集に「${esc(t.word)}」を追加</div>\n`;
        break;
      }
      case 'three': {
        const a = (c.args ?? {}) as { rows?: unknown; items?: unknown; text?: unknown; round?: unknown; label?: unknown; honba?: unknown; kyotaku?: unknown };
        if (c.act === 'lay' && Array.isArray(a.rows) && a.rows.length && a.rows.every((r) => Array.isArray(r) && r.every(isCode))) {
          html += `<div class="note tiles"><span class="nl">卓</span>${(a.rows as string[][]).map((r) => `<span class="row">${tilesHtml(r)}</span>`).join('')}</div>\n`;
        } else if (c.act === 'label' && Array.isArray(a.items)) {
          const texts = (a.items as { text?: unknown }[]).map((i) => (typeof i.text === 'string' ? i.text : '')).filter(Boolean);
          if (texts.length) html += `<div class="note"><span class="nl">札</span>${texts.map((t) => fmt(t, 'narr')).join(' / ')}</div>\n`;
        } else if ((c.act === 'round' && typeof a.text === 'string') || (c.act === 'field' && typeof a.round === 'string')) {
          // 真ん中の局の字。場を作るとき(field)は round、途中で変えるとき(round)は text に書いてある
          const text = String(c.act === 'round' ? a.text : a.round);
          const more = [typeof a.honba === 'number' ? `${a.honba}本場` : '', typeof a.kyotaku === 'number' ? `リーチ棒${a.kyotaku}本` : ''].filter(Boolean).join('、');
          html += `<div class="note"><span class="nl">卓の真ん中</span>${esc(text)}${more ? `(${more})` : ''}</div>\n`;
        } else if (c.act === 'pondHl' && typeof a.label === 'string' && a.label) {
          html += `<div class="note"><span class="nl">捨て牌の札</span>${fmt(a.label, 'narr')}</div>\n`;
        }
        break;
      }
      default:
        break;
    }
  }
  return html;
}

const hintHtml = (hint: Cmd[], n: Count): string =>
  (hint.length ? `<div class="hint"><div class="hh">まちがえたときのヒント</div>${render(hint, n)}</div>` : '');

/** 場面の準備の中のセリフ(出さないもの)を数える。check:text の件数と比べるため */
function setupSays(cmds: Cmd[]): number {
  let k = 0;
  const all = (cs: Cmd[]): void => cs.forEach((c) => {
    if (c.t === 'say') k++;
    else if (c.t === 'choice') c.options.forEach((o) => all(o.then));
    else if (c.t === 'quiz' || c.t === 'pick') all(c.hint);
    else if (c.t === 'scene' && c.setup) all(c.setup);
  });
  const top = (cs: Cmd[]): void => cs.forEach((c) => {
    if (c.t === 'choice') c.options.forEach((o) => top(o.then));
    else if (c.t === 'quiz' || c.t === 'pick') top(c.hint);
    else if (c.t === 'scene' && c.setup) all(c.setup);
  });
  top(cmds);
  return k;
}

const git = (args: string): string => {
  try { return String(require('child_process').execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })).trim(); } catch { return ''; }
};
// 版の印は、コミットの日付と番号(同じコミットなら、いつ作っても同じ HTML になる)
const stamp = [git('log -1 --format=%cs'), git('rev-parse --short HEAD')].filter(Boolean).join(' / ');

let total = 0;
let hidden = 0;
const sections: string[] = [];
const options: string[] = [];
CHAPTERS.forEach((ch, i) => {
  const n: Count = { say: 0, scene: 0 };
  const body = render(ch.script, n);
  total += n.say;
  hidden += setupSays(ch.script);
  const group = ch.group === 'adv' ? '応用編' : '本編';
  options.push(`<option value="${esc(ch.id)}">${esc(ch.title)}</option>`);
  const prev = CHAPTERS[i - 1];
  const next = CHAPTERS[i + 1];
  sections.push(`<section class="chapter" id="${esc(ch.id)}" data-title="${esc(ch.title)}">
<header class="chead"><div class="grp">${group}</div><h2>${esc(ch.title)}</h2><div class="meta">メッセージ ${n.say} 件・場面 ${n.scene}</div></header>
${body}<nav class="pager">${prev ? `<a class="pg" href="#${esc(prev.id)}"><small>前の章</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="pg next" href="#${esc(next.id)}"><small>次の章</small>${esc(next.title)}</a>` : '<span></span>'}</nav>
</section>`);
});

// 見た目と動きは、別のファイルに書いてある(scripts/text-page.css、scripts/text-page.js)。ここで読んで、1枚の HTML に入れる
const CSS: string = fs.readFileSync('scripts/text-page.css', 'utf8');

const JS: string = fs.readFileSync('scripts/text-page.js', 'utf8').replace(/<\/script/g, '<\\/script');

const TITLE = 'ココア先生のまーじゃん教室(シナリオテキスト)';
const html = `<!DOCTYPE html>
<html lang="ja" data-commit="${esc(git('rev-parse --short HEAD'))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="claude:search" content="ノベルゲーム「ココア先生のまーじゃん教室」のシナリオの本文を、スマホで読んで直すためのページ。上の選び口で章を切り替え、セリフ、選択肢、問題とヒントを縦に読み進める。行を押すと、書きかえる・消す・足す・メモの指示を書けて、たまった指示を Claude に送るかコピーできる。話す人の名前が色つきで並ぶ、文字だけの台本。台詞集、校正用の読み物。">
<style>${CSS}</style>
</head>
<body>
<div class="bar"><button type="button" id="prev" aria-label="前の章">‹</button><select id="chSel" aria-label="章をえらぶ">${options.join('')}</select><button type="button" id="next" aria-label="次の章">›</button><button type="button" id="reqBtn" class="reqbtn" aria-label="直しの指示の一覧">指示<b id="reqN">0</b></button></div>
<main>
<div class="intro">
<h1>シナリオテキスト</h1>
<div class="ver">本編と応用編の ${CHAPTERS.length} 章、メッセージ ${total} 件${stamp ? `。${esc(stamp)} の版` : ''}</div>
<ul>
<li class="jsonly">行を押すと、その下に書く欄が開いて、直しの指示を書ける(書きかえる・消す・後に足す・メモ)。もう一度押すと、とじる。たまった指示は、右上の「指示」から Claude に送る。</li>
<li>右の小さい数字は、章の中の通し番号。</li>
<li>灰色の小さい字は、画面に出る物のメモ(卓の牌、牌や捨て牌の上の札、用語集に入る言葉)。</li>
<li>点線の下線は主人公の名前(ここでは「${PLAYER}」)。行は画面の幅で折り返す。ゲームで改行している所は、少しすき間を空けてある。</li>
</ul>
</div>
${sections.join('\n')}
</main>
<script>${JS}</script>
</body>
</html>
`;

fs.mkdirSync('.tmp/scenario-text', { recursive: true });
fs.writeFileSync('.tmp/scenario-text/index.html', html);
console.log(`シナリオテキスト: ${CHAPTERS.length} 章、メッセージ ${total} 件(ほかに、場面の準備の中に ${hidden} 件。出していない)、${Math.round(html.length / 1024)} KB → .tmp/scenario-text/index.html`);
process.exit(0);
