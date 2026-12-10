// シナリオの本文を、スマホで読むための1枚の HTML にする(npm run text)。
// 作者が本文を読んで確かめるためのもの。ゲームには入らない。できた HTML は .tmp/scenario-text/index.html。
// 出すもの: セリフと地の文、選択肢とその先、問題の選択肢(正解に印)とヒント、牌えらびの文と答えとヒント、
// 章のカード、牌の上の札、捨て牌の札、卓の真ん中の局の字、用語集に入る言葉、卓に並べた牌(lay だけ)。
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

interface Count { say: number; scene: number }

function render(cmds: Cmd[], n: Count): string {
  let html = '';
  for (const c of cmds) {
    switch (c.t) {
      case 'say': {
        n.say++;
        const who = c.who === 'narr' ? '' : `<span class="who">${NAMES[c.who]}</span>`;
        html += `<div class="msg ${c.who}" id="m${n.say}" data-n="${n.say}"><span class="no">${n.say}</span>${who}<p>${fmt(c.text, c.who)}</p></div>\n`;
        break;
      }
      case 'choice':
        html += '<div class="box"><div class="bh">選択肢</div>'
          + c.options.map((o) => `<div class="opt"><div class="ol">${fmt(o.label, 'narr')}</div><div class="ob">${render(o.then, n)}</div></div>`).join('')
          + '</div>\n';
        break;
      case 'quiz':
        html += '<div class="box"><div class="bh">問題</div><ul class="qo">'
          + c.options.map((o) => `<li${o.ok ? ' class="ok"' : ''}>${o.ok ? '<b>正解</b>' : ''}${fmt(o.label, 'narr')}</li>`).join('')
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
        html += `<div class="box"><div class="bh">牌えらび</div><p class="pp">${fmt(c.prompt, 'narr')}</p>`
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

const fs = require('fs');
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

const CSS = `
:root{
  /* 配色: ラベンダー寄りの白地に、こげ茶がかった紫の字。話す人の色を名前と左の線に使う。1段組、本文は約34字幅まで */
  --bg:#fbf8fc; --paper:#ffffff; --ink:#3b3140; --soft:#6f6276; --muted:#8d8094; --line:#e7deec; --accent:#8a5fa6; --ok:#2f8a57;
  --cocoa:#c9486c; --chino:#3b7bb3; --rize:#6f52b5; --chiya:#3f8a4e; --sharo:#8f6a00; --tippy:#7d6e55;
  --tm:#b0503f; --tp:#2f6fa8; --ts:#3a8348;
  --body:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif;
  color-scheme:light;
}
@media (prefers-color-scheme:dark){
  :root:not([data-theme="light"]){
    --bg:#1c181f; --paper:#262029; --ink:#ece4ee; --soft:#c5b9c9; --muted:#a093a5; --line:#3b313f; --accent:#c9a5dc; --ok:#7fd3a0;
    --cocoa:#f6a5b8; --chino:#9dcdf0; --rize:#bba6e6; --chiya:#9ed6a6; --sharo:#f3d878; --tippy:#e6dccb;
    --tm:#f0a091; --tp:#9cc8ee; --ts:#9bd5a5;
    color-scheme:dark;
  }
}
:root[data-theme="dark"]{
  --bg:#1c181f; --paper:#262029; --ink:#ece4ee; --soft:#c5b9c9; --muted:#a093a5; --line:#3b313f; --accent:#c9a5dc; --ok:#7fd3a0;
  --cocoa:#f6a5b8; --chino:#9dcdf0; --rize:#bba6e6; --chiya:#9ed6a6; --sharo:#f3d878; --tippy:#e6dccb;
  --tm:#f0a091; --tp:#9cc8ee; --ts:#9bd5a5;
  color-scheme:dark;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.9;overflow-wrap:anywhere}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;padding:8px 12px;background:var(--bg);border-bottom:1px solid var(--line)}
.bar select{flex:1;min-width:0;height:44px;padding:0 12px;font:inherit;font-size:16px;font-weight:700;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:10px}
.bar button{flex:none;width:44px;height:44px;font:inherit;font-size:22px;line-height:1;color:var(--accent);background:var(--paper);border:1px solid var(--line);border-radius:10px}
.bar button:disabled{opacity:.35}
.bar select:focus-visible,.bar button:focus-visible,.pg:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
html:not(.js) .bar{display:none}
main{max-width:36em;margin:0 auto;padding:0 16px 48px}
.intro{margin:20px 0 4px;padding:14px 16px;background:var(--paper);border:1px solid var(--line);border-radius:12px;font-size:14px;line-height:1.75;color:var(--soft)}
.intro h1{margin:0 0 6px;font-size:18px;line-height:1.4;color:var(--ink);text-wrap:balance}
.intro ul{margin:8px 0 0;padding-left:1.2em}
.intro .ver{color:var(--muted);font-variant-numeric:tabular-nums}
.js .chapter:not(.on){display:none}
.chapter{scroll-margin-top:96px}
.chead{margin:28px 0 20px;padding-bottom:14px;border-bottom:2px solid var(--line)}
.chead .grp{font-size:13px;font-weight:700;color:var(--accent);letter-spacing:.08em}
.chead h2{margin:2px 0 4px;font-size:25px;line-height:1.35;text-wrap:balance}
.chead .meta{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
.scene{margin:34px 0 14px;font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--muted);display:flex;align-items:center;gap:10px}
.scene::after{content:"";flex:1;height:1px;background:var(--line)}
.msg{margin:0 0 16px;padding-left:12px;border-left:3px solid var(--c,var(--line));scroll-margin-top:72px}
.msg p{margin:0}
.msg .who{display:block;font-size:13px;font-weight:700;line-height:1.5;color:var(--c)}
.msg .no{float:right;margin-left:10px;font-size:11px;line-height:19.5px;color:var(--muted);font-variant-numeric:tabular-nums}
.msg.cocoa{--c:var(--cocoa)} .msg.chino{--c:var(--chino)} .msg.rize{--c:var(--rize)} .msg.chiya{--c:var(--chiya)} .msg.sharo{--c:var(--sharo)} .msg.tippy{--c:var(--tippy)}
.msg.narr{border-left-style:dotted;color:var(--soft)}
.msg.narr .no{line-height:32px}
em{font-style:normal;font-weight:700;color:var(--accent)}
rt{font-size:.5em;color:var(--soft)}
.pn{text-decoration:underline dotted;text-underline-offset:4px}
.note{margin:0 0 16px;padding-left:15px;font-size:13px;line-height:1.7;color:var(--muted)}
.note .nl{margin-right:8px;padding:1px 6px;font-size:11px;font-weight:700;border:1px solid var(--line);border-radius:5px}
.note.tiles .row{display:inline-block;margin-right:10px}
.tl{margin-right:5px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.tl small{margin-left:1px;font-size:.78em;font-weight:400}
.tl i{font-style:normal;font-size:.85em}
.tl.m{color:var(--tm)} .tl.p{color:var(--tp)} .tl.s{color:var(--ts)} .tl.z{color:var(--soft)}
.gap{display:inline-block;width:6px}
.card{margin:26px 0;padding:14px 16px;text-align:center;background:var(--paper);border:1px solid var(--line);border-radius:12px;line-height:1.5}
.card small{display:block;font-size:12px;font-weight:700;color:var(--accent);letter-spacing:.08em}
.card b{font-size:19px}
.box{margin:6px 0 20px;padding:12px 12px 2px;background:var(--paper);border:1px solid var(--line);border-radius:12px}
.bh{margin-bottom:8px;font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--accent)}
.opt+.opt{margin-top:4px;padding-top:12px;border-top:1px dashed var(--line)}
.ol{margin-bottom:10px;font-weight:700;line-height:1.6}
.ol::before{content:"▸ ";color:var(--accent)}
.ob:empty{height:2px}
.qo{margin:0 0 12px;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px}
.qo li{padding:3px 12px;line-height:1.6;border:1px solid var(--line);border-radius:999px}
.qo li.ok{border-color:var(--ok);font-weight:700}
.qo b,.ans b{margin-right:8px;font-size:11px;color:var(--ok)}
.pp{margin:0 0 8px;font-weight:700;line-height:1.6}
.ans{margin:0 0 12px;font-size:14px}
.hh{margin:0 0 8px;font-size:12px;font-weight:700;color:var(--muted)}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:40px}
.pg{display:block;min-height:56px;padding:9px 14px;font-weight:700;line-height:1.45;color:var(--ink);text-decoration:none;background:var(--paper);border:1px solid var(--line);border-radius:12px}
.pg small{display:block;font-size:11px;color:var(--accent);letter-spacing:.06em}
.pg.next{text-align:right}
`;

// 章の切り替え(上の選び口、前後のボタン、#章ID)と、読んでいた所を覚えること。
// スクリプトが動かないときは、全部の章が縦に並ぶ
const JS = `
(function(){
  var root=document.documentElement; root.classList.add('js');
  var secs=[].slice.call(document.querySelectorAll('.chapter'));
  var sel=document.getElementById('chSel'), prev=document.getElementById('prev'), next=document.getElementById('next');
  var intro=document.querySelector('.intro'), KEY='cocoa-text-pos-v1', cur=-1;
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY)||'null'); }catch(e){ return null; } }
  function keep(o){ try{ localStorage.setItem(KEY, JSON.stringify(o)); }catch(e){} }
  function indexOf(id){ for(var i=0;i<secs.length;i++) if(secs[i].id===id) return i; return -1; }
  function show(i, n){
    if(i<0||i>=secs.length) i=0;
    if(i!==cur){
      secs.forEach(function(s,k){ s.classList.toggle('on', k===i); });
      cur=i; sel.value=secs[i].id; prev.disabled=i===0; next.disabled=i===secs.length-1; intro.hidden=i!==0;
      document.title=secs[i].getAttribute('data-title')+' | シナリオテキスト';
    }
    var m=n?secs[i].querySelector('[data-n="'+n+'"]'):null;
    if(m) m.scrollIntoView({block:'start'}); else window.scrollTo(0,0);
  }
  function go(i){ if(i<0||i>=secs.length) return; show(i,0); keep({ch:secs[i].id,n:0}); try{ location.hash=secs[i].id; }catch(e){} window.scrollTo(0,0); }
  sel.addEventListener('change', function(){ go(indexOf(sel.value)); });
  prev.addEventListener('click', function(){ go(cur-1); });
  next.addEventListener('click', function(){ go(cur+1); });
  document.addEventListener('click', function(e){
    var a=e.target.closest?e.target.closest('a.pg'):null; if(!a) return;
    e.preventDefault(); go(indexOf(a.getAttribute('href').slice(1)));
  });
  window.addEventListener('hashchange', function(){ var i=indexOf(location.hash.slice(1)); if(i>=0&&i!==cur) show(i,0); });
  var t=0;
  window.addEventListener('scroll', function(){
    clearTimeout(t);
    t=setTimeout(function(){
      var ms=secs[cur].querySelectorAll('.msg'), n=0;
      for(var k=0;k<ms.length;k++){ if(ms[k].getBoundingClientRect().bottom>70){ n=+ms[k].getAttribute('data-n'); break; } }
      keep({ch:secs[cur].id,n:n});
    },300);
  }, {passive:true});
  var saved=load(), h=indexOf(location.hash.slice(1));
  if(h>=0) show(h, saved&&saved.ch===secs[h].id?saved.n:0);
  else if(saved&&indexOf(saved.ch)>=0) show(indexOf(saved.ch), saved.n);
  else show(0,0);
})();
`;

const TITLE = 'ココア先生のまーじゃん教室(シナリオテキスト)';
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="claude:search" content="ノベルゲーム「ココア先生のまーじゃん教室」のシナリオの本文を、スマホで読むためのページ。上の選び口で章を切り替え、セリフ、選択肢、問題とヒントを縦に読み進める。話す人の名前が色つきで並ぶ、文字だけの台本。台詞集、スクリプトの読み物。">
<style>${CSS}</style>
</head>
<body>
<div class="bar"><button type="button" id="prev" aria-label="前の章">‹</button><select id="chSel" aria-label="章をえらぶ">${options.join('')}</select><button type="button" id="next" aria-label="次の章">›</button></div>
<main>
<div class="intro">
<h1>シナリオテキスト</h1>
<div class="ver">本編と応用編の ${CHAPTERS.length} 章、メッセージ ${total} 件${stamp ? `。${esc(stamp)} の版` : ''}</div>
<ul>
<li>右の小さい数字は、章の中の通し番号。直したい所は「章の名前と番号」で伝えられる。</li>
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
