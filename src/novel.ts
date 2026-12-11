// ノベルパートの進行役。シナリオの命令を順に実行し、画面に反映する。
import { muteSfx, playBgm, sfx } from './audio';
import { CAFE_BACK, CAFE_FRONT, FESTIVAL_BACK, FESTIVAL_FRONT, svgUrl } from './art';
import { winVars } from './deco';
import { fastTest } from './testmode';
import { localOf } from './stage';
import { CHARS, LITE, bgImage, callName, charIcon, charImage, heldImage, iconHtml, placeholderSvg, propImage } from './chars';
import { warmGlyphs, waitGlyphs } from './fonts';
import { storyIndex } from './progress';
import { TERMS } from './glossary';
import type { Chapter, Cmd, Emote, Face, Pos, Who } from './script';
import { persist, playerName, save, saveError } from './state';
import { mark } from './runlog';
import type { Table, TileSel } from './table';
import type { TileObj } from './tiles';

class Abort extends Error {}

/** 漫符から決まる顔。表情の指定(face)が無いセリフに使う。指定の無い漫符(？や…)は、ふつうの顔 */
const EMOTE_FACE: Partial<Record<Emote, Face>> = { heart: 'smile', note: 'smile', sparkle: 'smile', sweat: 'trouble', bang: 'surprise' };

/**
 * セリフの顔は、そのセリフだけのもの。表情の指定 → 漫符から決まる顔 → ふつうの顔 の順に選ぶ。
 * 前のセリフの顔は引きつがない(困った顔のまま何十行も続くのを防ぐ。2026-12-07 作者の指摘)
 */
export function lineFace(c: { face?: Face; emote?: Emote }): Face {
  return c.face ?? (c.emote ? EMOTE_FACE[c.emote] : undefined) ?? 'normal';
}

/** 章で使う字を、本文の字(body)と、かざりの字(deco)に分けて集める。先読みに使う */
function chapterGlyphs(script: Cmd[]): { body: string; deco: string; speakers: Set<Who> } {
  const speakers = new Set<Who>();
  let body = '';
  let deco = '用語集に「」を追加';
  const walk = (list: Cmd[]): void => {
    for (const c of list) {
      switch (c.t) {
        case 'say': body += c.text; if (c.who !== 'narr') { deco += CHARS[c.who].name; speakers.add(c.who); } break;
        case 'show': if (c.who !== 'narr') speakers.add(c.who); break;
        case 'seats': if (c.members) c.members.forEach((w) => { if (w !== 'narr') { deco += CHARS[w].name; speakers.add(w); } }); break;
        case 'choice': c.options.forEach((o) => { body += o.label; walk(o.then); }); break;
        case 'quiz': c.options.forEach((o) => { body += o.label; }); walk(c.hint); break;
        case 'pick': deco += c.prompt; walk(c.hint); break;
        case 'three': if (c.act === 'label') deco += ((c.args as { items?: { text: string }[] })?.items ?? []).map((i) => i.text).join(''); break;
        case 'card': deco += c.main + (c.sub ?? ''); break;
        case 'term': deco += TERMS[c.id]?.word ?? ''; break;
        case 'scene': if (c.setup) walk(c.setup); break;
      }
    }
  };
  walk(script);
  return { body: body + Object.values(CHARS).map((ch) => ch.name).join(''), deco, speakers };
}

const FACES: Face[] = ['normal', 'smile', 'surprise', 'trouble', 'proud'];

/** 章で使う小物の種類 */
function chapterProps(script: Cmd[]): Set<string> {
  const out = new Set<string>();
  const walk = (list: Cmd[]): void => {
    for (const c of list) {
      if (c.t === 'prop' && c.kind) out.add(c.kind);
      else if (c.t === 'choice') c.options.forEach((o) => walk(o.then));
      else if (c.t === 'quiz') walk(c.hint);
      else if (c.t === 'scene' && c.setup) walk(c.setup);
    }
  };
  walk(script);
  return out;
}

/** 章で使う背景の名前 */
function chapterBgs(script: Cmd[]): Set<string> {
  const out = new Set<string>();
  const walk = (list: Cmd[]): void => {
    for (const c of list) {
      if (c.t === 'bg') out.add(c.name);
      else if (c.t === 'choice') c.options.forEach((o) => walk(o.then));
      else if (c.t === 'quiz') walk(c.hint);
      else if (c.t === 'scene' && c.setup) walk(c.setup);
    }
  };
  walk(script);
  return out;
}

/** 小物の中身。生成した絵(props/)があれば img、無ければ付属の SVG */
async function propHtml(kind: string): Promise<string> {
  const url = await propImage(kind);
  return url ? `<img class="prop-img ${kind}" src="${url}" alt="">` : PROP_HTML[kind] ?? '';
}

/**
 * 章で使う絵(背景と、出てくるキャラの立ち絵・顔枠のすべての表情)を読んで、ほどき終えるまで待つ。
 * 読みかけの絵があとから出てくる(背景が遅れる、立ち絵が初めの1回だけ遅れる)のを防ぐ。
 * 同じ絵は一度しか読まない(chars.ts の probe が覚えている)ので、タイトルの裏で先に呼んでおいてもよい
 */
export function preloadChapter(ch: Chapter): Promise<void> {
  const cast = chapterGlyphs(ch.script).speakers;
  const jobs: Promise<unknown>[] = [bgImage('rabbithouse'), bgImage('rabbithouse_front'), bgImage('table')];
  for (const name of chapterBgs(ch.script)) jobs.push(bgImage(name), bgImage(`${name}_front`));
  for (const who of cast) for (const f of FACES) jobs.push(charImage(who, f), charIcon(who, f));
  for (const kind of chapterProps(ch.script)) jobs.push(propImage(kind));
  return Promise.all(jobs).then(() => undefined);
}

const SPEED = [58, 32, 15, 0];
/** 2コマ待つ(描かれたあとまで) */
const nextFrames = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
/** 操作を待つ命令(続きからは、ここから始める) */
const WAITS = new Set<string>(['say', 'choice', 'quiz', 'pick']);
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface Slot {
  el: HTMLElement;
  body: HTMLElement;
  face: Face;
  pos: Pos;
}

export interface LogEntry {
  who: string;
  color: string;
  text: string;
}

/**
 * 漫符の絵。どれも 48×48 の真ん中に描く(字を使うと、書体によって上下左右にずれるため)。
 * 大きさと位置は style.css の .emote-pop が決める
 */
const EMOTE_SVG = (body: string): string => `<svg viewBox="0 0 48 48">${body}</svg>`;
const EMOTE_HTML: Record<Emote, string> = {
  sweat: EMOTE_SVG('<path d="M24 4C16 18 11 25 11 32a13 13 0 0026 0c0-7-5-14-13-28z" fill="#8ec9f2" stroke="#4f8fc4" stroke-width="3.5" stroke-linejoin="round"/>'),
  bang: EMOTE_SVG('<rect x="18.5" y="3" width="11" height="29" rx="5.5" fill="#e2574c"/><circle cx="24" cy="40" r="5.5" fill="#e2574c"/>'),
  question: EMOTE_SVG('<path d="M14.5 15.5a9.5 9.5 0 1119 0c0 6.5-9.5 8-9.5 14.5" fill="none" stroke="#4f8fc4" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="40.5" r="4.8" fill="#4f8fc4"/>'),
  note: EMOTE_SVG('<ellipse cx="18" cy="36" rx="8.5" ry="6.5" transform="rotate(-22 18 36)" fill="#e58aa6"/><path d="M25.5 35V5.5c3 6.5 13 7.5 11.5 18" fill="none" stroke="#e58aa6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  heart: EMOTE_SVG('<path d="M24 43C7 31 3 23 3 15.5A10.5 10.5 0 0124 11a10.5 10.5 0 0121 4.5C45 23 41 31 24 43z" fill="#f48aa8" stroke="#d9607f" stroke-width="3" stroke-linejoin="round"/>'),
  sparkle: EMOTE_SVG('<path d="M24 3C25.8 17 31 22.2 45 24 31 25.8 25.8 31 24 45 22.2 31 17 25.8 3 24 17 22.2 22.2 17 24 3z" fill="#f0b429" stroke="#d99a12" stroke-width="2" stroke-linejoin="round"/>'),
  dots: EMOTE_SVG('<circle cx="10" cy="25" r="4.6" fill="#8a6a55"/><circle cx="24" cy="25" r="4.6" fill="#8a6a55"/><circle cx="38" cy="25" r="4.6" fill="#8a6a55"/>'),
};

/** 立ち位置ごとの横の位置(style.css の .chr.pos-* と同じ) */
const POS_X: Record<Pos, string> = { left: '24%', center: '50%', right: '76%' };

const PROP_HTML: Record<string, string> = {
  cookie: `<svg viewBox="0 0 360 220" width="420"><ellipse cx="180" cy="196" rx="160" ry="18" fill="rgba(90,60,40,.2)"/>
    <ellipse cx="180" cy="160" rx="160" ry="38" fill="#fffaf0" stroke="#7a5136" stroke-width="8"/>
    <ellipse cx="180" cy="156" rx="118" ry="22" fill="none" stroke="#e8d9c4" stroke-width="5"/>
    <g stroke="#7a5136" stroke-width="7"><circle cx="120" cy="128" r="42" fill="#e0a86a"/><circle cx="236" cy="128" r="42" fill="#d79a5c"/><circle cx="178" cy="98" r="42" fill="#e8b777"/></g>
    <g fill="#6b4434"><circle cx="106" cy="120" r="6"/><circle cx="132" cy="138" r="5"/><circle cx="226" cy="118" r="6"/><circle cx="248" cy="138" r="5"/><circle cx="166" cy="90" r="6"/><circle cx="190" cy="106" r="5"/></g></svg>`,
  box: `<svg viewBox="0 0 420 300" width="520"><ellipse cx="210" cy="270" rx="190" ry="20" fill="rgba(90,60,40,.2)"/>
    <rect x="40" y="110" width="340" height="150" rx="22" fill="#b98258" stroke="#7a5136" stroke-width="8"/>
    <rect x="28" y="70" width="364" height="64" rx="22" fill="#cf9a6c" stroke="#7a5136" stroke-width="8"/>
    <rect x="186" y="120" width="48" height="40" rx="10" fill="#f1cfa6" stroke="#7a5136" stroke-width="6"/>
    <path d="M70 170h280M70 215h280" stroke="#a06f49" stroke-width="5" stroke-linecap="round" opacity=".6"/></svg>`,
  coffee: `<svg viewBox="0 0 300 260" width="340"><ellipse cx="140" cy="236" rx="120" ry="14" fill="rgba(90,60,40,.2)"/>
    <path d="M120 40q-14-18 0-34M160 40q-14-18 0-34" fill="none" stroke="#c9b29c" stroke-width="7" stroke-linecap="round"/>
    <path d="M230 100h20a36 36 0 010 72h-24" fill="none" stroke="#7a5136" stroke-width="12"/>
    <path d="M40 70h200v70a100 86 0 01-200 0z" fill="#fffaf0" stroke="#7a5136" stroke-width="8" stroke-linejoin="round"/>
    <ellipse cx="140" cy="72" rx="96" ry="18" fill="#8a5a3c" stroke="#7a5136" stroke-width="6"/>
    <rect x="20" y="214" width="240" height="18" rx="9" fill="#fffaf0" stroke="#7a5136" stroke-width="7"/></svg>`,
};

// ラテ(ラテアート)の絵が無いときは、コーヒーの簡単な絵で代える
PROP_HTML.latte = PROP_HTML.coffee;
// ココアのラテアート(オープニング。うさぎのつもりが、どこかの星の生き物に見える)。絵が無ければ、コーヒーの簡単な絵
PROP_HTML.latteart = PROP_HTML.coffee;
// 点棒(上から1万点・5000点・1000点・100点。絵は自前)
PROP_HTML.tenbou = `<svg class="wide" viewBox="0 0 460 250" width="520"><ellipse cx="230" cy="232" rx="196" ry="14" fill="rgba(90,60,40,.2)"/><g transform="rotate(-5 230 46)"><rect x="40" y="30" width="380" height="32" rx="11" fill="#fffaf0" stroke="#7a5136" stroke-width="6"/><circle cx="230" cy="46" r="8.5" fill="#d9344f"/><circle cx="200" cy="39.5" r="4.2" fill="#3a3038"/><circle cx="174" cy="39.5" r="4.2" fill="#d9344f"/><circle cx="200" cy="52.5" r="4.2" fill="#3a3038"/><circle cx="174" cy="52.5" r="4.2" fill="#d9344f"/><circle cx="260" cy="39.5" r="4.2" fill="#3a3038"/><circle cx="286" cy="39.5" r="4.2" fill="#d9344f"/><circle cx="260" cy="52.5" r="4.2" fill="#3a3038"/><circle cx="286" cy="52.5" r="4.2" fill="#d9344f"/></g><g transform="rotate(-2 230 96)"><rect x="40" y="80" width="380" height="32" rx="11" fill="#fffaf0" stroke="#7a5136" stroke-width="6"/><circle cx="186" cy="96" r="6" fill="#d9344f"/><circle cx="208" cy="96" r="6" fill="#d9344f"/><circle cx="230" cy="96" r="6" fill="#d9344f"/><circle cx="252" cy="96" r="6" fill="#d9344f"/><circle cx="274" cy="96" r="6" fill="#d9344f"/></g><g transform="rotate(2 230 146)"><rect x="40" y="130" width="380" height="32" rx="11" fill="#fffaf0" stroke="#7a5136" stroke-width="6"/><circle cx="230" cy="146" r="8" fill="#d9344f"/></g><g transform="rotate(5 230 196)"><rect x="40" y="180" width="380" height="32" rx="11" fill="#fffaf0" stroke="#7a5136" stroke-width="6"/><circle cx="210" cy="189.5" r="4.2" fill="#3a3038"/><circle cx="210" cy="202.5" r="4.2" fill="#3a3038"/><circle cx="188" cy="189.5" r="4.2" fill="#3a3038"/><circle cx="188" cy="202.5" r="4.2" fill="#3a3038"/><circle cx="250" cy="189.5" r="4.2" fill="#3a3038"/><circle cx="250" cy="202.5" r="4.2" fill="#3a3038"/><circle cx="272" cy="189.5" r="4.2" fill="#3a3038"/><circle cx="272" cy="202.5" r="4.2" fill="#3a3038"/></g></svg>`;
// 仮の絵(static/props/notebook.png、wagashi.png、flyer.png、diploma.png を置いたらそちらに切り替わる)
PROP_HTML.notebook = `<svg viewBox="0 0 360 280" width="380"><ellipse cx="180" cy="252" rx="145" ry="16" fill="rgba(90,60,40,.2)"/>
  <path d="M40 62q70-18 140 8 70-26 140-8v162q-70-18-140 8-70-26-140-8z" fill="#f7df94" stroke="#7a5136" stroke-width="8" stroke-linejoin="round"/>
  <path d="M54 54q63-16 126 10 63-26 126-10v154q-63-16-126 10-63-26-126-10z" fill="#fffdf6" stroke="#7a5136" stroke-width="6" stroke-linejoin="round"/>
  <path d="M180 64v154" stroke="#d4b898" stroke-width="4"/>
  <path d="M74 92h84M74 118h84M74 144h70M74 170h80M202 92h84M202 118h84M202 144h76M202 170h64" stroke="#d9c6b0" stroke-width="5" stroke-linecap="round"/>
  <path d="M174 62h12v72l-6-10-6 10z" fill="#f48aa8" stroke="#7a5136" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
PROP_HTML.wagashi = `<svg viewBox="0 0 380 230" width="420"><ellipse cx="190" cy="204" rx="164" ry="18" fill="rgba(90,60,40,.2)"/>
  <ellipse cx="190" cy="168" rx="162" ry="38" fill="#6b4a38" stroke="#4a3124" stroke-width="7"/>
  <ellipse cx="190" cy="164" rx="136" ry="26" fill="#845c46" stroke="#5b3d2d" stroke-width="4"/>
  <path d="M84 156l148-68" stroke="#c89a66" stroke-width="7" stroke-linecap="round"/>
  <g stroke="#7a5136" stroke-width="6"><circle cx="118" cy="140" r="24" fill="#9fdcb4"/><circle cx="158" cy="122" r="24" fill="#fffaf0"/><circle cx="198" cy="104" r="24" fill="#f7b2c4"/></g>
  <path d="M222 152q36-40 72 0-36 32-72 0z" fill="#6ba568" stroke="#466e44" stroke-width="6" stroke-linejoin="round"/>
  <ellipse cx="256" cy="144" rx="34" ry="22" fill="#f7b2c4" stroke="#7a5136" stroke-width="6"/>
  <path d="M226 154q30-16 62-2" fill="none" stroke="#466e44" stroke-width="5" stroke-linecap="round"/></svg>`;
PROP_HTML.flyer = `<svg viewBox="0 0 320 300" width="340"><ellipse cx="160" cy="274" rx="124" ry="15" fill="rgba(90,60,40,.2)"/>
  <g transform="rotate(-4 160 148)">
    <rect x="64" y="26" width="192" height="240" rx="14" fill="#fffaf0" stroke="#7a5136" stroke-width="8"/>
    <rect x="82" y="44" width="156" height="36" rx="10" fill="#f7b2c4" stroke="#7a5136" stroke-width="5"/>
    <path d="M104 62h112" stroke="#fffaf0" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="144" cy="116" rx="9" ry="22" fill="#f7df94" stroke="#7a5136" stroke-width="5"/>
    <ellipse cx="176" cy="116" rx="9" ry="22" fill="#f7df94" stroke="#7a5136" stroke-width="5"/>
    <circle cx="160" cy="146" r="26" fill="#f7df94" stroke="#7a5136" stroke-width="5"/>
    <path d="M148 172h24v16h14v12h-52v-12h14z" fill="#e8b75c" stroke="#7a5136" stroke-width="5" stroke-linejoin="round"/>
    <path d="M94 222h132M108 242h104" stroke="#c9b29c" stroke-width="6" stroke-linecap="round"/>
  </g></svg>`;
PROP_HTML.diploma = `<svg viewBox="0 0 380 260" width="400"><ellipse cx="190" cy="236" rx="156" ry="15" fill="rgba(90,60,40,.2)"/>
  <g transform="rotate(-2 190 126)">
    <rect x="38" y="28" width="304" height="196" rx="16" fill="#fffaf0" stroke="#7a5136" stroke-width="8"/>
    <rect x="54" y="44" width="272" height="164" rx="10" fill="none" stroke="#e8b75c" stroke-width="5"/>
    <path d="M120 78h140M88 110h204M98 136h184M114 162h120" stroke="#c9b29c" stroke-width="6" stroke-linecap="round"/>
    <path d="M266 176l-10 38 14-10 14 10-10-38z" fill="#f48aa8" stroke="#7a5136" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="270" cy="166" r="24" fill="#f7df94" stroke="#7a5136" stroke-width="5"/>
    <ellipse cx="263" cy="155" rx="4" ry="9" fill="#fffaf0" stroke="#7a5136" stroke-width="3"/>
    <ellipse cx="277" cy="155" rx="4" ry="9" fill="#fffaf0" stroke="#7a5136" stroke-width="3"/>
    <circle cx="270" cy="169" r="9" fill="#fffaf0" stroke="#7a5136" stroke-width="3"/>
  </g></svg>`;
PROP_HTML.trophy = `<svg viewBox="0 0 280 300" width="300"><ellipse cx="140" cy="274" rx="96" ry="15" fill="rgba(90,60,40,.2)"/>
  <g stroke="#7a5136" stroke-width="7" stroke-linejoin="round">
    <rect x="74" y="232" width="132" height="34" rx="10" fill="#a8724a"/>
    <rect x="92" y="210" width="96" height="26" rx="8" fill="#e8b75c"/>
    <path d="M120 172h40v40h-40z" fill="#f0c869"/>
    <ellipse cx="110" cy="72" rx="18" ry="44" transform="rotate(-10 110 72)" fill="#f7df94"/>
    <ellipse cx="170" cy="72" rx="18" ry="44" transform="rotate(10 170 72)" fill="#f7df94"/>
    <ellipse cx="112" cy="74" rx="8" ry="26" transform="rotate(-10 112 74)" fill="#fcecc0" stroke="none"/>
    <ellipse cx="168" cy="74" rx="8" ry="26" transform="rotate(10 168 74)" fill="#fcecc0" stroke="none"/>
    <circle cx="140" cy="134" r="50" fill="#f7df94"/>
    <circle cx="122" cy="128" r="5" fill="#7a5136" stroke="none"/>
    <circle cx="158" cy="128" r="5" fill="#7a5136" stroke="none"/>
    <path d="M132 142q8 8 16 0" fill="none" stroke="#7a5136" stroke-width="4" stroke-linecap="round"/>
  </g>
  <path d="M56 54l6 14 14 6-14 6-6 14-6-14-14-6 14-6zM228 84l5 11 11 5-11 5-5 11-5-11-11-5 11-5z" fill="#fff3b0" stroke="#e0a84a" stroke-width="3" stroke-linejoin="round"/></svg>`;
// まっさらなノート(応用1。絵が無ければ、ノートの簡単な絵)
PROP_HTML.notebook2 = PROP_HTML.notebook;
// 応用編の新小物(仮の絵。static/props/<名前>.png を置いたらそちらに切り替わる)
PROP_HTML.tippybread = `<svg viewBox="0 0 360 250" width="400"><ellipse cx="180" cy="224" rx="150" ry="16" fill="rgba(90,60,40,.2)"/>
  <ellipse cx="180" cy="186" rx="150" ry="34" fill="#fffaf0" stroke="#7a5136" stroke-width="8"/>
  <ellipse cx="180" cy="182" rx="112" ry="18" fill="none" stroke="#e8d9c4" stroke-width="4"/>
  <g stroke="#7a5136" stroke-width="7" stroke-linejoin="round">
    <ellipse cx="96" cy="156" rx="34" ry="20" transform="rotate(-16 96 156)" fill="#f8ecd4"/>
    <ellipse cx="264" cy="156" rx="34" ry="20" transform="rotate(16 264 156)" fill="#f8ecd4"/>
    <ellipse cx="180" cy="126" rx="88" ry="66" fill="#fff6e3"/>
    <ellipse cx="180" cy="96" rx="64" ry="28" fill="#f3d6a4" stroke="none" opacity=".65"/>
  </g>
  <circle cx="152" cy="126" r="7" fill="#5c3d28"/><circle cx="208" cy="126" r="7" fill="#5c3d28"/>
  <path d="M174 134q6 6 12 0" fill="none" stroke="#5c3d28" stroke-width="4.5" stroke-linecap="round"/>
  <ellipse cx="136" cy="140" rx="10" ry="6" fill="#f6a5b8" opacity=".6"/><ellipse cx="224" cy="140" rx="10" ry="6" fill="#f6a5b8" opacity=".6"/></svg>`;
PROP_HTML.herbtea = `<svg viewBox="0 0 380 260" width="400"><ellipse cx="190" cy="234" rx="160" ry="16" fill="rgba(90,60,40,.2)"/>
  <path d="M110 42q-10-16 0-30M262 76q-10-14 0-26" fill="none" stroke="#c9b29c" stroke-width="6" stroke-linecap="round"/>
  <g stroke="#7a5136" stroke-width="7" stroke-linejoin="round">
    <path d="M168 112h22a28 28 0 010 56h-20" fill="none" stroke-width="9"/>
    <path d="M62 138l-28-14 14 34z" fill="#fffaf0"/>
    <ellipse cx="118" cy="154" rx="60" ry="52" fill="#fffaf0"/>
    <ellipse cx="118" cy="108" rx="40" ry="14" fill="#f3d878"/>
    <circle cx="118" cy="90" r="10" fill="#f3d878"/>
    <path d="M298 144h16a20 20 0 010 40h-16" fill="none" stroke-width="8"/>
    <path d="M214 130h86v34a43 40 0 01-86 0z" fill="#fffaf0"/>
    <ellipse cx="257" cy="132" rx="41" ry="11" fill="#e9c866"/>
    <ellipse cx="257" cy="208" rx="62" ry="12" fill="#fffaf0"/>
  </g>
  <circle cx="118" cy="156" r="14" fill="#f7df94" stroke="#c79a1e" stroke-width="4"/>
  <circle cx="118" cy="156" r="5" fill="#fff"/></svg>`;
PROP_HTML.chess = `<svg viewBox="0 0 380 250" width="400"><ellipse cx="190" cy="226" rx="164" ry="15" fill="rgba(90,60,40,.2)"/>
  <polygon points="56,144 324,144 358,214 22,214" fill="#b98258" stroke="#7a5136" stroke-width="7" stroke-linejoin="round"/>
  <polygon points="74,152 306,152 332,202 48,202" fill="#fff6e3" stroke="#7a5136" stroke-width="4"/>
  <g fill="#8a6a55" opacity=".75">
    <polygon points="74,152 132,152 126,176 62,176"/><polygon points="190,152 248,152 254,176 190,176"/>
    <polygon points="126,176 190,176 190,202 120,202"/><polygon points="254,176 318,176 332,202 260,202"/>
  </g>
  <g stroke="#5c3d28" stroke-width="6" stroke-linejoin="round">
    <path d="M132 174h44l-8-22h-28z" fill="#fffaf0"/><path d="M144 152l4-46h12l4 46z" fill="#fffaf0"/>
    <circle cx="154" cy="96" r="14" fill="#fffaf0"/><path d="M154 70v16M146 78h16" stroke-linecap="round"/>
    <path d="M214 178h42l-7-20h-28z" fill="#6b5142"/><path d="M225 158l5-40h10l5 40z" fill="#6b5142"/>
    <circle cx="235" cy="108" r="13" fill="#6b5142"/>
  </g></svg>`;
PROP_HTML.anmitsu = `<svg viewBox="0 0 360 260" width="380"><ellipse cx="180" cy="232" rx="136" ry="15" fill="rgba(90,60,40,.2)"/>
  <g stroke="#5c3d28" stroke-width="7" stroke-linejoin="round">
    <path d="M56 126h248l-28 84a104 34 0 01-192 0z" fill="#5d4234"/>
    <ellipse cx="180" cy="126" rx="124" ry="30" fill="#7a5640"/>
    <rect x="92" y="106" width="34" height="28" rx="6" fill="#9fdcb4"/>
    <rect x="226" y="104" width="34" height="28" rx="6" fill="#9fdcb4"/>
    <ellipse cx="176" cy="112" rx="44" ry="28" fill="#6b3e30"/>
    <circle cx="136" cy="126" r="20" fill="#fffaf0"/><circle cx="218" cy="126" r="20" fill="#fffaf0"/>
    <path d="M196 92a22 22 0 0134 18z" fill="#f7b25c"/>
    <circle cx="176" cy="80" r="16" fill="#e2576b"/>
    <path d="M178 64q12-22 28-24" fill="none" stroke="#5b8a4a" stroke-width="5" stroke-linecap="round"/>
  </g></svg>`;
PROP_HTML.cake = `<svg viewBox="0 0 360 250" width="380"><ellipse cx="180" cy="224" rx="148" ry="15" fill="rgba(90,60,40,.2)"/>
  <ellipse cx="180" cy="190" rx="146" ry="32" fill="#fffaf0" stroke="#7a5136" stroke-width="7"/>
  <ellipse cx="180" cy="186" rx="108" ry="18" fill="none" stroke="#e8b75c" stroke-width="4"/>
  <g stroke="#7a5136" stroke-width="7" stroke-linejoin="round">
    <polygon points="86,120 264,120 264,182 86,182" fill="#fffdf8"/>
    <rect x="86" y="146" width="178" height="16" fill="#f6a5b8" stroke="none"/>
    <polygon points="86,120 264,120 212,86 112,86" fill="#fff8ec"/>
    <path d="M148 94c0-26 36-26 36 0 0 14-18 22-18 22s-18-8-18-22z" fill="#e2576b"/>
    <path d="M158 72l8 8 8-8" fill="none" stroke="#5b8a4a" stroke-width="5" stroke-linecap="round"/>
  </g></svg>`;

export function formatText(raw: string, who: Who): { html: string; plain: string } {
  const src = raw.replace(/\{n\}/g, callName(who)).replace(/\{name\}/g, playerName());
  let html = '';
  let plain = '';
  const re = /\[([^|\]]+)\|([^\]]+)\]|\*([^*]+)\*|\n|[\s\S]/g;
  let m: RegExpExecArray | null;
  const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const chars = (s: string, cls = ''): string => Array.from(s).map((c) => `<span class="ch ${cls}">${esc(c)}</span>`).join('');
  while ((m = re.exec(src))) {
    if (m[1] !== undefined) {
      const base = Array.from(m[1]);
      const spans = base.map((c, i) => `<span class="ch${i === base.length - 1 ? ' rb-last' : ''}">${esc(c)}</span>`).join('');
      // <ruby> は使わない(style.css の .rb に理由)。読みは、親の字の上に重ねて置く
      html += `<span class="rb" style="--rb-n:${base.length};--rt-n:${Array.from(m[2]).length}">${spans}<span class="rt">${esc(m[2])}</span></span>`;
      plain += m[1];
    } else if (m[3] !== undefined) {
      html += chars(m[3], 'em');
      plain += m[3];
    } else if (m[0] === '\n') {
      html += '<br>';
      plain += '\n';
    } else {
      html += chars(m[0]);
      plain += m[0];
    }
  }
  return { html, plain };
}

export class Novel {
  private runId = 0;
  private slots = new Map<Who, Slot>();
  /** キャラの今の顔。立ち絵が出ていない(卓の場面)ときも覚えておき、顔枠のアイコンに使う */
  private faces = new Map<Who, Face>();
  /** 卓のまわりの顔枠に、いま出している顔 */
  private seatFaces = new Map<Who, Face>();
  /** 顔を変えたときのメッセージの番号。話していない人の顔は、次のメッセージまでで、ふつうに戻す */
  private faceAt = new Map<Who, number>();
  private msgCount = 0;
  /** 最後に顔を決めたメッセージ(続きからで、同じメッセージを二度数えないため) */
  private faceKey = '';
  private advance: (() => void) | null = null;
  private finishTyping: (() => void) | null = null;
  private curRead = false;
  private curLen = 0;
  private autoTimer = 0;
  auto = false;
  skip = false;
  /** いま出している問題の答え(動作確認用。自動で遊ばせるときに使う) */
  answer: { quiz: string } | { pick: TileSel } | null = null;
  hidden = false;
  /** 指で画面にさわった、いちばん最近の時刻(長押しで来る contextmenu を見分ける) */
  private touchAt = -1e9;
  /** 長押しで隠したところ(指を離したあとの click を捨てるための印) */
  private holdFired = false;
  log: LogEntry[] = [];
  chapterId = '';
  /** 他の画面(設定など)が開いている間は送りを止める */
  blocked: () => boolean = () => false;
  /** いまの場面(自動セーブに書く) */
  private sceneId = 'start';
  private anchors = new Map<string, string>();
  private warnedSaveError: typeof saveError = null;
  /** いまの背景の名前(貼っている途中のものも含む。同じ背景を二度貼り直さないため) */
  private curBg = '';
  /** 背景を貼り終える約束 */
  private bgJob: Promise<void> = Promise.resolve();
  /** 続きからの舞台づくり中。演出(動き、音、待ち)を飛ばし、状態だけを作る */
  private restoring = false;
  /** 次のメッセージを、演出なしで一度に出す(続きからの最初のメッセージ) */
  private plainNext = false;
  /** 続きからで、選択肢や牌えらびの札を出しきってから舞台を見せる */
  private revealOnAsk = false;
  /** 続きからの舞台づくりで、最後に通ったメッセージ(問題や選択肢から始めるとき、その問いかけを出しておく) */
  private lastSay: { c: Extract<Cmd, { t: 'say' }>; key: string } | null = null;
  /** 舞台ができて、見せてよくなったとき(続きからは、作り終えてから)。見せる演出(章の切り替えの幕)が終わる約束を返してよい */
  onStageReady: (() => void | Promise<void>) | null = null;
  /** 舞台を見せる演出(幕が開ききる)が終わる約束。章の札と、章の最初のメッセージは、これを待ってから出す */
  private stageShown: Promise<void> = Promise.resolve();
  /** 章を最後まで進めたとき、舞台を片づける前に待つもの(章の切り替えの幕) */
  onChapterEnd: (() => Promise<void>) | null = null;

  constructor(private table: Table) {
    const world = $('world');
    world.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('button, .overlay, .title, .choices, .topbar')) return;
      this.userAdvance();
    });
    // 右クリックでメッセージ枠・上のボタン・選択肢の表示を切り替える(もう一度右クリックか左クリックで戻る)
    world.addEventListener('contextmenu', (e) => {
      if (!this.running() || this.blocked()) return;
      e.preventDefault();
      // 指の長押しでも contextmenu が来る端末がある(Android)。長押しは下で扱うので、ここでは切り替えない
      if (performance.now() - this.touchAt < 1500) return;
      this.setHidden(!this.hidden);
    });
    // スマホ: 画面を長押しすると隠す(右クリックも H キーも無いため。2026-12-09 作者の指示)。戻すのは、画面を押す
    const HOLD_MS = 550;
    const HOLD_MOVE = 14;
    let holdTimer = 0;
    let holdResetTimer = 0;
    let holdX = 0;
    let holdY = 0;
    const holdCancel = (): void => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; } };
    const holdClearReset = (): void => { if (holdResetTimer) { clearTimeout(holdResetTimer); holdResetTimer = 0; } };
    world.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      this.touchAt = performance.now();
      holdCancel();
      holdClearReset();
      this.holdFired = false;
      if (!e.isPrimary || !this.running() || this.blocked() || this.hidden) return;
      // 牌を選んでいるあいだは、押した時点で牌が選ばれるので、長押しは扱わない
      if (this.table.pickable) return;
      if ((e.target as HTMLElement).closest('button, .overlay, .title, .choices, .topbar')) return;
      holdX = e.clientX;
      holdY = e.clientY;
      holdTimer = window.setTimeout(() => {
        holdTimer = 0;
        if (!this.running() || this.blocked() || this.hidden) return;
        this.holdFired = true;
        this.setHidden(true);
      }, HOLD_MS);
    });
    world.addEventListener('pointermove', (e) => {
      if (holdTimer && Math.hypot(e.clientX - holdX, e.clientY - holdY) > HOLD_MOVE) holdCancel();
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      world.addEventListener(ev, (e) => {
        if ((e as PointerEvent).pointerType !== 'touch') return;
        this.touchAt = performance.now();
        holdCancel();
        // 指を離したあとの click は、長押しの続き。少し待っても来なければ、印を下ろす
        if (this.holdFired) {
          holdClearReset();
          holdResetTimer = window.setTimeout(() => {
            holdResetTimer = 0;
            this.holdFired = false;
          }, 400);
        }
      });
    }
    // 長押しで隠した直後の click は捨てる(そのまま通すと、隠した枠がすぐ戻る)
    world.addEventListener('click', (e) => {
      if (!this.holdFired) return;
      holdClearReset();
      this.holdFired = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
    window.addEventListener('keydown', (e) => {
      if (this.blocked()) return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && this.running()) {
        e.preventDefault();
        this.setHidden(!this.hidden);
        return;
      }
      if (e.key === 'Escape' && this.hidden) {
        e.preventDefault();
        this.setHidden(false);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (el && el.tagName === 'BUTTON') return;
        e.preventDefault();
        this.userAdvance();
      }
    });
    world.addEventListener('wheel', (e) => {
      if (e.deltaY < 0 && this.running() && !this.blocked()) this.onOpenLog?.();
    }, { passive: true });
  }

  onOpenLog: (() => void) | null = null;
  onStateChange: (() => void) | null = null;

  running(): boolean {
    return this.chapterId !== '';
  }

  private userAdvance(): void {
    if (!this.running() || this.blocked()) return;
    if (this.hidden) {
      this.setHidden(false);
      return;
    }
    if (this.skip) {
      this.setSkip(false);
      return;
    }
    if (this.finishTyping) this.finishTyping();
    else if (this.advance) this.advance();
  }

  setAuto(on: boolean): void {
    this.auto = on;
    if (on) this.skip = false;
    this.kick();
    this.onStateChange?.();
  }

  setSkip(on: boolean): void {
    this.skip = on;
    if (on) this.auto = false;
    this.kick();
    this.onStateChange?.();
  }

  setHidden(on: boolean): void {
    this.hidden = on;
    $('world').classList.toggle('ui-hidden', on);
  }

  /** オートやスキップの切り替えを、待機中のメッセージに反映する */
  private kick(): void {
    clearTimeout(this.autoTimer);
    if (!this.advance || this.finishTyping) return;
    if (this.skip && !this.curRead) {
      // スキップは既読のみ。未読のメッセージでは止めて、スキップを切る
      this.skip = false;
      this.onStateChange?.();
    }
    if (this.skip && this.curRead) {
      const a = this.advance;
      this.autoTimer = window.setTimeout(() => a(), 40);
    } else if (this.auto) {
      const a = this.advance;
      this.autoTimer = window.setTimeout(() => a(), 900 + this.curLen * 75);
    }
  }

  abort(): void {
    this.runId++;
    clearTimeout(this.autoTimer);
    this.advance = null;
    this.finishTyping = null;
    this.chapterId = '';
    this.auto = false;
    this.skip = false;
    this.table.finishAll();
    this.table.pickable = false;
    this.resetStage();
  }

  private resetStage(): void {
    this.slots.forEach((s) => s.el.remove());
    this.slots.clear();
    this.faces.clear();
    this.seatFaces.clear();
    this.faceAt.clear();
    this.msgCount = 0;
    this.faceKey = '';
    this.curBg = '';
    this.seatMembers = ['rize', 'cocoa', 'chino'];
    $('prop').innerHTML = '';
    $('choices').innerHTML = '';
    $('toasts').innerHTML = '';
    $('fx').innerHTML = '';
    this.table.onPick = null;
    $('pickBanner').classList.remove('on');
    $('seats').classList.remove('on');
    $('msg').classList.remove('on');
    $('fade').classList.remove('on');
    $('card').classList.remove('on');
    this.setMode3d(false);
    this.setHidden(false);
    this.table.setAssist(save.settings.tileAssist);
    this.log = [];
  }

  private check(id: number): void {
    if (id !== this.runId) throw new Abort();
  }

  /**
   * 章を再生する。最後まで進んだら true、途中でやめたら false。
   * fromScene から始めるときは、舞台を演出なしで作ってから見せる。at があれば、その場面の中の
   * その命令(操作を待っているメッセージや問題)まで、状態だけを作って進める
   */
  async play(ch: Chapter, fromScene?: string, at?: number): Promise<boolean> {
    this.abort();
    const id = ++this.runId;
    this.chapterId = ch.id;
    this.anchors = storyIndex(ch);
    this.sceneId = fromScene ?? 'start';
    this.plainNext = false;
    this.revealOnAsk = false;
    this.stageShown = Promise.resolve();
    // 前に遊んでいた章の文や選択肢が残らないように
    this.clearMsg();
    $('choices').innerHTML = '';
    $('pickBanner').classList.remove('on');
    $('world').classList.remove('restoring');
    $('world').classList.add('playing');
    const initBg = ch.script.slice(0, 6).find((c): c is Extract<Cmd, { t: 'bg' }> => c.t === 'bg')?.name ?? 'rabbithouse';
    const bg = this.setBg(initBg);
    // 章で使う字を先に読ませておく(文を出すたびの待ちを減らす)
    const g = chapterGlyphs(ch.script);
    warmGlyphs(g.body, g.deco);
    // 背景・立ち絵・顔枠の絵を読み終えるまで待ってから見せる(待つあいだは、タイトルか章の切り替えの幕の裏)。
    // 通信が遅くて読み終わらないときも、12秒で先へ進む
    await Promise.race([Promise.all([bg, preloadChapter(ch)]), sleep(12000)]);
    this.check(id);
    let start = 0;
    let setup: Cmd[] = [];
    let upto = -1;
    let restore = false;
    if (fromScene) {
      const i = ch.script.findIndex((c) => c.t === 'scene' && c.id === fromScene);
      const sc = ch.script[i];
      if (i >= 0 && sc.t === 'scene') {
        restore = true;
        start = i;
        setup = sc.setup ?? [];
        // 書き直しで番号がずれていたら(待つ命令でない、次の場面を越えている)、場面の頭から
        const next = ch.script.findIndex((c, k) => k > i && c.t === 'scene');
        if (at !== undefined && at > i && (next < 0 || at < next) && WAITS.has(ch.script[at]?.t)) upto = at;
      }
    }
    try {
      if (restore) await this.restore(ch, setup, start, upto, bg, id);
      if (upto >= 0 && ch.script[upto].t === 'say') {
        // 続きからの最初がメッセージなら、それを出しきってから見せる(say の中で)
        this.plainNext = true;
      } else {
        // 問題・選択肢・牌えらびから始めるときは、その前の問いかけを出し、選択肢や札も出しきってから見せる
        if (upto >= 0 && this.lastSay) {
          this.plainNext = true;
          await this.showSay(this.lastSay.c, this.lastSay.key, id);
        }
        if (upto >= 0) this.revealOnAsk = true;
        else this.revealStage(true);
      }
      this.lastSay = null;
      await this.runBlock(ch.script, `${ch.id}:`, id, upto >= 0 ? upto : start, true);
      this.check(id);
      // 章の終わりの演出(切り替えの幕を閉じる)。舞台を片づけるのは、そのあと
      if (this.onChapterEnd) await this.onChapterEnd();
      this.check(id);
      this.chapterId = '';
      this.resetStage();
      $('world').classList.remove('playing');
      return true;
    } catch (e) {
      if (e instanceof Abort) return false;
      throw e;
    }
  }

  private setBg(name: string): Promise<void> {
    if (this.curBg !== name) {
      this.curBg = name;
      this.bgJob = this.pasteBg(name);
    }
    return this.bgJob;
  }

  private async pasteBg(name: string): Promise<void> {
    const url = await bgImage(name);
    const front = url ? await bgImage(`${name}_front`) : null;
    const table = await bgImage('table');
    // 読み終えてから貼る(続きからは、これを待ってから見せる)
    await Promise.all([url, front, table].filter((u): u is string => !!u).map((u) => {
      const im = new Image();
      im.src = u;
      return im.decode().catch(() => undefined);
    }));
    // 読んでいるあいだに別の背景へ替わっていたら、貼らない(あとから頼まれたほうを残す)
    if (this.curBg !== name) return;
    const backSvg = name === 'festival' ? FESTIVAL_BACK : CAFE_BACK;
    const frontSvg = name === 'festival' ? FESTIVAL_FRONT : CAFE_FRONT;
    $('bg').style.backgroundImage = `url("${url ?? svgUrl(backSvg)}")`;
    // 手前の層は、付属の絵を使うときか、専用の画像があるときだけ重ねる
    $('front').style.backgroundImage = url ? (front ? `url("${front}")` : 'none') : `url("${svgUrl(frontSvg)}")`;
    $('bg3d').style.backgroundImage = table ? `url("${table}")` : '';
    $('bg3d').classList.toggle('has-image', !!table);
  }

  /**
   * 命令を順に実行する。top は章の一番外側の並び(操作を待つたびに、続きからの場所を書く)。
   * end を渡すと、その手前で止める
   */
  private async runBlock(cmds: Cmd[], path: string, id: number, start = 0, top = false, end = cmds.length): Promise<void> {
    for (let i = start; i < end; i++) {
      this.check(id);
      const c = cmds[i];
      if (top && !this.restoring && WAITS.has(c.t)) {
        const anchor = this.anchors.get(path + i);
        save.progress = { chapter: this.chapterId, scene: this.sceneId, ...(anchor ? { at: i, anchor } : {}) };
        persist();
        if (saveError && saveError !== this.warnedSaveError) {
          this.toast(saveError === 'conflict' ? '別のタブで更新されたため、保存を止めました' : '進行を保存できません。メニューを確認してください');
        }
        this.warnedSaveError = saveError;
        mark('novel');
      }
      await this.exec(c, `${path}${i}`, id);
    }
  }

  /**
   * 続きからの舞台づくり。タイトルの裏で、背景・立ち絵・卓・小物を演出なしで作り、絵を読み終えるまで待つ。
   * 場面の準備(setup)のあと、場面の頭から upto の手前まで、状態を変える命令だけを実行する
   */
  private async restore(ch: Chapter, setup: Cmd[], start: number, upto: number, bg: Promise<void>, id: number): Promise<void> {
    const world = $('world');
    world.classList.add('restoring');
    this.restoring = true;
    this.lastSay = null;
    muteSfx(true);
    try {
      await bg;
      await this.runBlock(setup, `${ch.id}:setup.`, id);
      if (upto >= 0) await this.runBlock(ch.script, `${ch.id}:`, id, start + 1, false, upto);
      this.check(id);
      // 絵を読み終えるまで待つ(見せてから絵が出ると、ちらつく)
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('#chars img, #seats img'));
      await Promise.all(imgs.map((im) => im.decode().catch(() => undefined)));
      // 3D の卓が1コマ描かれるまで
      await nextFrames();
      this.check(id);
    } catch (e) {
      world.classList.remove('restoring');
      throw e;
    } finally {
      this.restoring = false;
      muteSfx(false);
    }
  }

  /** 顔枠の絵を読み終え、画面に描かれるまで待つ(続きからで、見せる直前) */
  private async settle(id: number): Promise<void> {
    await Promise.all(Array.from($('msgIcon').querySelectorAll('img')).map((im) => im.decode().catch(() => undefined)));
    await nextFrames();
    this.check(id);
  }

  /** 舞台を見せる。続きからの舞台づくりで止めていた動きを、組み終えた形を一度計算させてから戻す */
  private revealStage(head = false): void {
    const world = $('world');
    if (world.classList.contains('restoring')) {
      void world.offsetWidth;
      world.classList.remove('restoring');
    }
    const shown = Promise.resolve(this.onStageReady?.()).catch(() => undefined);
    // 場面の頭から始めるときだけ、幕が開ききるのを待たせる(続きからは、止めたところをすぐ送れるように待たせない)
    if (head) this.stageShown = shown;
  }

  private async exec(c: Cmd, key: string, id: number): Promise<void> {
    if (this.restoring) return this.restoreExec(c, key, id);
    switch (c.t) {
      case 'say': return this.say(c, key, id);
      case 'choice': {
        const i = await this.choose(c.options.map((o) => ({ label: o.label })), id);
        this.log.push({ who: '', color: '#b08968', text: '▶ ' + c.options[i].label });
        return this.runBlock(c.options[i].then, `${key}.${i}.`, id);
      }
      case 'quiz': return this.quiz(c, key, id);
      case 'show': return this.showChar(c.who, c.pos, c.face ?? 'normal', c.from);
      case 'hide': {
        const s = this.slots.get(c.who);
        if (s) {
          s.el.classList.add('leave');
          this.slots.delete(c.who);
          setTimeout(() => s.el.remove(), 350);
        }
        return;
      }
      case 'clearChars':
        this.slots.forEach((s) => s.el.remove());
        this.slots.clear();
        return;
      case 'sfx': sfx(c.name); return;
      case 'shake': this.shake(); return;
      case 'prop': {
        // 顔に重ならないように置く。持っている人がいればその人の胸の前、いなければ目の前(下の中央)
        const p = $('prop');
        if (!c.kind) {
          p.classList.remove('on');
          return;
        }
        const holder = c.held ? this.slots.get(c.held) : undefined;
        p.innerHTML = await propHtml(c.kind);
        // 'front' は手前の景色の層(#front)の名前なので使わない
        p.classList.toggle('at-held', !!holder);
        p.classList.toggle('at-front', !holder);
        p.style.left = holder ? POS_X[holder.pos] : '50%';
        p.classList.add('on');
        sfx('pop');
        return;
      }
      case 'fade':
        $('fade').classList.toggle('on', c.dir === 'out');
        await this.pause(this.skip ? 60 : 550, id);
        return;
      case 'wait':
        await this.pause(this.skip ? 30 : c.ms, id);
        return;
      case 'mode3d': this.setMode3d(c.on); return;
      case 'seats': await this.setSeats(c.on, c.winds, c.turn, c.members); return;
      case 'assist':
        this.table.setAssist(c.mode === 'hide' ? false : save.settings.tileAssist);
        return;
      case 'three': {
        const p = this.table.act(c.act, c.args);
        if (c.nowait) return;
        let done = false;
        void p.then(() => { done = true; });
        while (!done) {
          if (this.skip || fastTest()) this.table.finishAll();
          await sleep(fastTest() ? 0 : 30);
          this.check(id);
        }
        return;
      }
      case 'pick': return this.pick(c, key, id);
      case 'term': {
        if (!save.terms.includes(c.id)) {
          save.terms.push(c.id);
          persist();
        }
        const t = TERMS[c.id];
        if (t && !this.skip) this.toast(`用語集に「${t.word}」を追加`);
        return;
      }
      case 'scene':
        this.sceneId = c.id;
        save.progress = { chapter: this.chapterId, scene: c.id };
        persist();
        return;
      case 'card': {
        // 章の切り替えの幕が開ききってから出す(開いていく途中の幕に重ねない)
        await Promise.all([waitGlyphs('', c.main + (c.sub ?? '')), this.stageShown]);
        this.check(id);
        const el = $('card');
        el.innerHTML = `<div class="card-sub">${c.sub ?? ''}</div><div class="card-main">${c.main}</div>`;
        el.classList.add('on');
        sfx('sparkle');
        await this.pause(this.skip ? 300 : 2400, id);
        el.classList.remove('on');
        await this.pause(this.skip ? 60 : 400, id);
        return;
      }
      case 'bg': await this.setBg(c.name); return;
      case 'bgm': playBgm(c.name); return;
    }
  }

  /**
   * 続きからの舞台づくりでの命令。状態(背景、立ち絵と表情、卓、小物、暗転、顔枠、BGM)だけを作る。
   * セリフはログに入れるだけ。選択肢・問題・牌えらび・音・待ち・章の札は飛ばす
   */
  private async restoreExec(c: Cmd, key: string, id: number): Promise<void> {
    switch (c.t) {
      case 'say': {
        await this.lineFaces(c, key);
        this.lastSay = { c, key };
        const { plain } = formatText(c.text, c.who);
        this.log.push({ who: c.who === 'narr' ? '' : CHARS[c.who].name, color: c.who === 'narr' ? '#8a6a55' : CHARS[c.who].dark, text: plain });
        return;
      }
      case 'show': return this.showChar(c.who, c.pos, c.face ?? 'normal', c.from);
      case 'hide': {
        this.slots.get(c.who)?.el.remove();
        this.slots.delete(c.who);
        return;
      }
      case 'mode3d':
        // 切り替えるとメッセージ欄は空になる
        this.lastSay = null;
        return this.execState(c, key, id);
      case 'clearChars':
      case 'seats':
      case 'assist':
      case 'bg':
      case 'bgm':
        return this.execState(c, key, id);
      case 'prop': {
        const p = $('prop');
        if (!c.kind) { p.classList.remove('on'); return; }
        const holder = c.held ? this.slots.get(c.held) : undefined;
        p.innerHTML = await propHtml(c.kind);
        p.classList.toggle('at-held', !!holder);
        p.classList.toggle('at-front', !holder);
        p.style.left = holder ? POS_X[holder.pos] : '50%';
        p.classList.add('on');
        return;
      }
      case 'fade': $('fade').classList.toggle('on', c.dir === 'out'); return;
      case 'three': {
        const p = this.table.act(c.act, c.args);
        let done = false;
        void p.then(() => { done = true; });
        while (!done) {
          this.table.finishAll();
          await sleep(10);
          this.check(id);
        }
        return;
      }
      default:
        return;
    }
  }

  /** 状態だけを変える命令(続きからの舞台づくりでも、ふつうと同じに実行する) */
  private async execState(c: Cmd, _key: string, _id: number): Promise<void> {
    switch (c.t) {
      case 'clearChars':
        this.slots.forEach((s) => s.el.remove());
        this.slots.clear();
        return;
      case 'mode3d': this.setMode3d(c.on); return;
      case 'seats': await this.setSeats(c.on, c.winds, c.turn, c.members); return;
      case 'assist':
        this.table.setAssist(c.mode === 'hide' ? false : save.settings.tileAssist);
        return;
      case 'bg': await this.setBg(c.name); return;
      case 'bgm': playBgm(c.name); return;
    }
  }

  private async pause(ms: number, id: number): Promise<void> {
    await sleep(fastTest() ? 0 : ms);
    this.check(id);
  }

  private toast(text: string): void {
    void waitGlyphs('', text).then(() => {
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = text;
      $('toasts').appendChild(el);
      setTimeout(() => el.remove(), 2600);
    });
  }

  /**
   * 画面上の位置(ブラウザの座標)から、正解のお祝いとしてうさぎ型のシンプルな波紋を広げる。
   * 波紋は1つだけ、細い線で、押したところから(2026-12-09 作者の指示)
   */
  burst(clientX: number, clientY: number): void {
    const at = localOf($('stage'), clientX, clientY);
    const x = at.u * 1920;
    const y = at.v * 1080;
    const host = $('fx');
    const bunnyPath =
      'M60 54C56 30 47 10 37 12 26 14 25 37 36 58 22 66 15 80 19 95 24 111 41 120 60 120 79 120 96 111 101 95 105 80 98 66 84 58 95 37 94 14 83 12 73 10 64 30 60 54Z';
    const el = document.createElement('span');
    el.className = 'bunny-ripple';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.innerHTML = `<svg viewBox="0 0 120 130"><path d="${bunnyPath}" fill="none" stroke="#f48aa8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
    host.appendChild(el);
    setTimeout(() => el.remove(), 960);
  }


  private shake(): void {
    const w = $('shaker');
    w.classList.remove('shake');
    void w.offsetWidth;
    w.classList.add('shake');
  }

  /** メッセージ欄を閉じて空にする(次に開いたとき、前の文と顔枠が一瞬見えないように中身も消す) */
  private clearMsg(): void {
    $('msg').classList.remove('on');
    $('msgEmote').innerHTML = '';
    $('msgText').innerHTML = '';
    $('msgIcon').innerHTML = '';
    $('msgNext').classList.remove('on');
    delete $('msgIcon').dataset.who;
  }

  setMode3d(on: boolean): void {
    const world = $('world');
    // 舞台が切り替わるときは、前の文をいったん閉じる。
    // 出したままだと、文に顔枠が後から足されたり、文の位置がずれたりして見える
    if (world.classList.contains('mode3d') !== on) this.clearMsg();
    world.classList.toggle('mode3d', on);
    this.table.active = on;
    if (!on) return;
    // 卓に移ったら、顔はふつうに戻す(途中の場面から再開したときと同じ顔で始まるように)。
    // 立ち絵の絵を替えるのは、消えきってから(.chr の opacity .3s)。消える途中で顔が変わって見えないように
    const id = this.runId;
    const who = [...new Set([...this.faces.keys(), ...this.slots.keys()])];
    for (const w of who) this.faces.set(w, 'normal');
    window.setTimeout(() => {
      if (id !== this.runId || !world.classList.contains('mode3d')) return;
      // そのあいだに別の顔を指定されていたら、そちらを残す
      for (const w of who) if (this.faces.get(w) === 'normal' && this.slots.get(w)?.face !== 'normal') void this.setFace(w, 'normal');
    }, 380);
  }

  /** 顔枠に出している席の風・番の人・座っているキャラ([右, 向かい, 左])(続きからでも同じに出せるよう、覚えておく) */
  private seatWinds: number[] | null = null;
  private seatTurn: number | null = null;
  private seatMembers: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];

  private async setSeats(on: boolean, winds?: number[] | null, turn?: number | null, members?: [Who, Who, Who]): Promise<void> {
    const el = $('seats');
    if (!on) {
      el.classList.remove('on');
      this.seatWinds = null;
      this.seatTurn = null;
      this.seatMembers = ['rize', 'cocoa', 'chino'];
      return;
    }
    if (winds !== undefined) this.seatWinds = winds;
    if (turn !== undefined) this.seatTurn = turn;
    const changed = !!members && members.some((m, i) => m !== this.seatMembers[i]);
    if (members) this.seatMembers = [...members] as [Who, Who, Who];
    // もう出ていて顔ぶれも同じなら、印だけを書き替える
    if (el.classList.contains('on') && el.querySelector('.seat') && !changed) {
      this.applySeatMarks();
      return;
    }
    const [right, top, left] = this.seatMembers;
    const nameOf = (w: Who): string => (w === 'narr' ? '' : CHARS[w].name);
    const seat = async (cls: string, who: Who | null, name: string): Promise<string> => {
      const face = who ? this.faces.get(who) ?? 'normal' : 'normal';
      if (who) this.seatFaces.set(who, face);
      const icon = who ? await iconHtml(who, face) : `<div class="icon you">${Array.from(name)[0] ?? '★'}</div>`;
      // 名前の色は、その人のメッセージ枠の名札と同じ(主人公は --tab-you)
      return `<div class="seat ${cls}" ${who ? `data-who="${who}" style="--seat-tab:var(--tab-${who})"` : ''}>${icon}<div class="seat-name">${name}</div></div>`;
    };
    // 名札は飾りの字なので、席の名前の字を読み終えてから出す
    await waitGlyphs('', playerName() + nameOf(right) + nameOf(top) + nameOf(left));
    el.innerHTML =
      (await seat('top', top, nameOf(top))) +
      (await seat('left', left, nameOf(left))) +
      (await seat('right', right, nameOf(right))) +
      (await seat('self', null, playerName()));
    this.applySeatMarks();
    el.classList.add('on');
  }

  /** 顔枠の風の印(東は親の色)と、番の人の光 */
  private applySeatMarks(): void {
    const WIND = ['東', '南', '西', '北'];
    const cls = ['self', 'right', 'top', 'left'];
    cls.forEach((c, i) => {
      const s = document.querySelector<HTMLElement>(`#seats .seat.${c}`);
      if (!s) return;
      let w = s.querySelector<HTMLElement>('.seat-wind');
      const wind = this.seatWinds?.[i];
      if (wind === undefined) w?.remove();
      else {
        if (!w) {
          w = document.createElement('div');
          s.appendChild(w);
        }
        w.className = `seat-wind${wind === 0 ? ' oya' : ''}`;
        w.textContent = WIND[wind];
      }
      s.classList.toggle('turn', this.seatTurn === i);
    });
  }

  /** 卓のまわりの顔枠を、話している人は face に、ほかの人は今の顔にそろえる */
  private async updateSeatFaces(speaker: Who, face: Face): Promise<void> {
    const host = $('seats');
    if (!host.classList.contains('on')) return;
    for (const el of host.querySelectorAll<HTMLElement>('.seat[data-who]')) {
      const who = el.dataset.who as Who;
      const want = who === speaker ? face : this.faces.get(who) ?? 'normal';
      if (this.seatFaces.get(who) === want) continue;
      this.seatFaces.set(who, want);
      const html = await iconHtml(who, want);
      if (this.seatFaces.get(who) !== want) continue;
      el.querySelector('.icon')?.remove();
      el.insertAdjacentHTML('afterbegin', html);
    }
  }

  // ---- キャラクター ----

  private async showChar(who: Who, pos: Pos, face: Face, from?: 'left' | 'right'): Promise<void> {
    this.faceAt.set(who, this.msgCount);
    let s = this.slots.get(who);
    if (!s) {
      const el = document.createElement('div');
      el.className = `chr pos-${pos} enter-${from ?? (pos === 'left' ? 'left' : 'right')}`;
      el.innerHTML = '<div class="chr-body"></div><div class="emote"></div>';
      $('chars').appendChild(el);
      s = { el, body: el.querySelector('.chr-body') as HTMLElement, face, pos };
      this.slots.set(who, s);
      await this.setFace(who, face, true);
      void el.offsetWidth;
      el.classList.add('in');
    } else {
      s.el.classList.remove('pos-left', 'pos-center', 'pos-right');
      s.el.classList.add(`pos-${pos}`);
      s.pos = pos;
      await this.setFace(who, face);
    }
  }

  /**
   * メッセージごとの顔。話す人はそのセリフの顔(lineFace)に。話していない人は、顔を変えたメッセージの次まで
   * その顔(相手のセリフへの反応)で、そのあとは、ふつうの顔に戻す
   */
  private async lineFaces(c: Extract<Cmd, { t: 'say' }>, key: string): Promise<void> {
    if (key === this.faceKey) return;
    this.faceKey = key;
    this.msgCount++;
    const jobs: Promise<void>[] = [];
    for (const [w, f] of this.faces) {
      if (w !== c.who && f !== 'normal' && this.msgCount - (this.faceAt.get(w) ?? 0) >= 2) jobs.push(this.setFace(w, 'normal'));
    }
    if (c.who !== 'narr') {
      this.faceAt.set(c.who, this.msgCount);
      jobs.push(this.setFace(c.who, lineFace(c)));
    }
    await Promise.all(jobs);
  }

  private async setFace(who: Who, face: Face, force = false): Promise<void> {
    this.faces.set(who, face);
    const s = this.slots.get(who);
    if (!s || (!force && s.face === face)) return;
    s.face = face;
    const url = await charImage(who, face);
    if (url && LITE) {
      // 軽い読み方では、先読みで絵をほどいていない。出す直前にほどく(ほどく前に貼ると、差し替えで一瞬空になる)
      let im = heldImage(url);
      if (!im) {
        im = new Image();
        im.src = url;
      }
      await im.decode().catch(() => undefined);
      // ほどいているあいだに別の顔へ替わっていたら、貼らない
      if (s.face !== face) return;
    }
    if (this.slots.get(who) !== s) return;
    s.body.innerHTML = url ? `<img src="${url}" alt="">` : placeholderSvg(who, face);
  }

  private emote(who: Who, kind: Emote): void {
    const s = this.slots.get(who);
    const host = s && !$('world').classList.contains('mode3d') ? (s.el.querySelector('.emote') as HTMLElement) : $('msgEmote');
    host.innerHTML = `<div class="emote-pop">${EMOTE_HTML[kind]}</div>`;
    sfx('pop');
    const node = host.firstElementChild;
    setTimeout(() => { if (host.firstElementChild === node) host.innerHTML = ''; }, 1500);
  }

  // ---- メッセージ ----

  private async say(c: Extract<Cmd, { t: 'say' }>, key: string, id: number): Promise<void> {
    const anchor = this.anchors.get(key);
    const read = !!anchor && !!save.read[anchor];
    const plainShow = this.plainNext;
    if (!plainShow) {
      // 章の頭では、切り替えの幕が開ききってから出す(オープニングのように、札なしで始まる章のため)
      await this.stageShown;
      this.check(id);
    }
    const { plain } = await this.showSay(c, key, id);
    const who = c.who;
    this.log.push({ who: who === 'narr' ? '' : CHARS[who].name, color: who === 'narr' ? '#8a6a55' : CHARS[who].dark, text: plain });
    if (this.log.length > 300) this.log.shift();
    $('msgNext').classList.add('on');
    if (plainShow) {
      // 続きから: 顔枠の絵を読み終え、メッセージが描かれてから見せる
      await this.settle(id);
      this.revealStage();
    }
    await new Promise<void>((resolve) => {
      this.advance = () => {
        clearTimeout(this.autoTimer);
        this.advance = null;
        resolve();
      };
      this.kick();
    });
    this.check(id);
    $('msgNext').classList.remove('on');
    if (anchor && !read) save.read[anchor] = 1;
  }

  /**
   * メッセージを出す(文字送りが終わるまで)。送りの待ちとログは say が受け持つ
   */
  private async showSay(c: Extract<Cmd, { t: 'say' }>, key: string, id: number): Promise<{ plain: string }> {
    const anchor = this.anchors.get(key);
    const read = !!anchor && !!save.read[anchor];
    if (this.skip && !read) this.setSkip(false);
    const who = c.who;
    // 続きからの最初のメッセージは、演出(音、揺れ、跳ねる、漫符、文字送り)なしで一度に出す
    const plainShow = this.plainNext;
    this.plainNext = false;
    // 前のメッセージの漫符が残らないよう、ここで消す
    $('msgEmote').innerHTML = '';
    this.slots.forEach((s) => { (s.el.querySelector('.emote') as HTMLElement).innerHTML = ''; });
    if (c.sfx && !plainShow) sfx(c.sfx);
    if (c.shake && !plainShow) this.shake();
    await this.lineFaces(c, key);
    this.check(id);
    // 字を読み終えてから出す(読み終わる前に出すと、細い代わりの字から太い字に入れ替わって見える)
    const { html, plain } = formatText(c.text, who);
    await waitGlyphs(plain + c.text, who === 'narr' ? '' : CHARS[who].name);
    this.check(id);

    const msg = $('msg');
    const name = $('msgName');
    msg.classList.add('on');
    msg.classList.toggle('narr', who === 'narr');
    // 枠の色を、話す人の色に
    const vars = winVars(who);
    for (const [k, v] of Object.entries(vars)) msg.style.setProperty(k, v);
    $('choices').style.setProperty('--win-tab', vars['--win-tab']);
    if (who === 'narr') {
      name.style.display = 'none';
      $('msgIcon').innerHTML = '';
    } else {
      // 話す人が替わったら(地の文のあとも)、名札に光を走らせる
      const fresh = !plainShow && (name.textContent !== CHARS[who].name || name.style.display === 'none');
      name.style.display = '';
      if (fresh) {
        name.classList.remove('shine');
        void name.offsetWidth;
        name.classList.add('shine');
      }
      (name.querySelector('span') as HTMLElement).textContent = CHARS[who].name;
      name.style.setProperty('--c1', CHARS[who].color);
      name.style.setProperty('--c2', CHARS[who].dark);
      // 顔枠は、表情の指定 → 漫符から決まる顔 → ふつうの顔 の順に選ぶ(lineFace)
      const face = lineFace(c);
      const html = await iconHtml(who, face);
      this.check(id);
      // 同じ人の顔が変わったときだけ、顔枠を弾ませる
      const box = $('msgIcon');
      const pop = box.dataset.who === who && box.dataset.face !== face;
      box.innerHTML = pop ? html.replace('class="icon', 'class="icon pop') : html;
      box.dataset.who = who;
      box.dataset.face = face;
      void this.updateSeatFaces(who, face);
    }
    this.slots.forEach((s, w) => {
      s.el.classList.toggle('speaking', w === who);
      s.el.classList.toggle('dim', who !== 'narr' && w !== who);
    });
    if (c.jump && !plainShow) {
      const s = this.slots.get(who);
      if (s) {
        s.el.classList.remove('jump');
        void s.el.offsetWidth;
        s.el.classList.add('jump');
      }
    }
    if (c.emote && !plainShow) this.emote(who, c.emote);

    const box = $('msgText');
    box.innerHTML = html;
    $('msgNext').classList.remove('on');
    this.curRead = read;
    this.curLen = plain.length;

    const units = Array.from(box.querySelectorAll<HTMLElement>('.ch'));
    const reveal = (u: HTMLElement): void => {
      u.classList.add('v');
      if (u.classList.contains('rb-last')) u.parentElement?.querySelector('.rt')?.classList.add('v');
    };
    const speed = this.skip || plainShow ? 0 : SPEED[save.settings.textSpeed] ?? 32;
    if (speed > 0) {
      await new Promise<void>((resolve) => {
        let i = 0;
        let timer = 0;
        const done = (): void => {
          clearInterval(timer);
          units.forEach(reveal);
          this.finishTyping = null;
          resolve();
        };
        this.finishTyping = done;
        timer = window.setInterval(() => {
          if (id !== this.runId) { clearInterval(timer); this.finishTyping = null; resolve(); return; }
          if (i >= units.length) { done(); return; }
          reveal(units[i++]);
        }, speed);
      });
    } else {
      units.forEach(reveal);
    }
    this.check(id);
    return { plain };
  }

  /** いちばん最近、選択肢を押した位置(ブラウザの座標) */
  private chosenAt = { x: 0, y: 0 };

  private async choose(options: { label: string; glow?: boolean }[], id: number): Promise<number> {
    if (this.skip) this.setSkip(false);
    await waitGlyphs(options.map((o) => o.label).join(''));
    this.check(id);
    const host = $('choices');
    host.innerHTML = '';
    return new Promise((resolve, reject) => {
      options.forEach((o, i) => {
        const b = document.createElement('button');
        b.className = 'choice' + (o.glow ? ' glow' : '');
        b.textContent = o.label;
        b.addEventListener('click', (e) => {
          if (id !== this.runId) { reject(new Abort()); return; }
          sfx('select');
          // 押したところ(正解の波紋を、そこから広げる)。キーボードで選んだときは座標が無いので、ボタンの真ん中
          const r = b.getBoundingClientRect();
          const keyed = e.detail === 0 || (e.clientX === 0 && e.clientY === 0);
          this.chosenAt = keyed ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: e.clientX, y: e.clientY };
          host.innerHTML = '';
          resolve(i);
        });
        host.appendChild(b);
      });
      // 続きから: 選択肢は出きった形で見せる
      if (this.revealOnAsk) {
        this.revealOnAsk = false;
        host.querySelectorAll('.choice').forEach((b) => b.classList.add('instant'));
        void this.settle(id).then(() => this.revealStage(), () => undefined);
      }
      const watch = window.setInterval(() => {
        if (id !== this.runId) { clearInterval(watch); host.innerHTML = ''; reject(new Abort()); }
        else if (!host.firstChild) clearInterval(watch);
      }, 200);
    });
  }

  private async quiz(c: Extract<Cmd, { t: 'quiz' }>, key: string, id: number): Promise<void> {
    let wrong = 0;
    this.answer = { quiz: c.options.find((o) => o.ok)?.label ?? '' };
    for (;;) {
      const i = await this.choose(c.options.map((o) => ({ label: o.label, glow: wrong >= 2 && !!o.ok })), id);
      this.log.push({ who: '', color: '#b08968', text: '▶ ' + c.options[i].label });
      if (c.options[i].ok) {
        this.answer = null;
        sfx('ok');
        this.burst(this.chosenAt.x, this.chosenAt.y);
        return;
      }
      wrong++;
      sfx('ng');
      if (wrong === 1) await this.runBlock(c.hint, `${key}.h.`, id);
    }
  }

  private async pick(c: Extract<Cmd, { t: 'pick' }>, key: string, id: number): Promise<void> {
    if (this.skip) this.setSkip(false);
    await waitGlyphs('', c.prompt);
    this.check(id);
    const banner = $('pickBanner');
    banner.textContent = c.prompt;
    // 場所(at)で書いた問題は、その場所の牌ならどれでも正解。組なら組ごと光る
    const sel = c.at ? { at: c.at } : { codes: c.target };
    this.answer = { pick: sel };
    let wrong = 0;
    for (;;) {
      banner.classList.add('on');
      // 続きから: 札は出きった形で見せる
      if (this.revealOnAsk) {
        this.revealOnAsk = false;
        await this.settle(id);
        this.revealStage();
      }
      const hit = await new Promise<TileObj>((resolve, reject) => {
        this.table.pickable = true;
        this.table.onPick = (t) => {
          this.table.pickable = false;
          this.table.onPick = null;
          resolve(t);
        };
        const watch = window.setInterval(() => {
          if (id !== this.runId) { clearInterval(watch); reject(new Abort()); }
          else if (!this.table.pickable) clearInterval(watch);
        }, 200);
      });
      this.check(id);
      if (c.at ? this.table.matches(hit, c.at) : c.target.includes(hit.code)) {
        sfx('ok');
        const p = this.table.screenOfTile(hit);
        this.burst(p.x, p.y);
        banner.classList.remove('on');
        this.answer = null;
        await this.table.glow(c.at ? this.table.groupOf(hit, c.at) : [hit]);
        await this.pause(650, id);
        await this.table.glow([]);
        return;
      }
      wrong++;
      sfx('ng');
      banner.classList.remove('on');
      if (wrong === 1) await this.runBlock(c.hint, `${key}.h.`, id);
      if (wrong >= 2) await this.table.glow(this.table.select(sel));
    }
  }
}
