// キャラクターの定義と画像の読み込み。
// 画像は assets/characters/ に置かれたものを使い、無ければ仮表示にする。
import { DEFAULT_CROP, cropOf, type Crop } from './icon-crops';
import type { Face, Who } from './script';
import { playerName, save } from './state';

export interface CharDef {
  name: string;
  color: string;
  dark: string;
}

export const CHARS: Record<Exclude<Who, 'narr'>, CharDef> = {
  cocoa: { name: 'ココア', color: '#f6a5b8', dark: '#d9607f' },
  chino: { name: 'チノ', color: '#9dcdf0', dark: '#4f8fc4' },
  rize: { name: 'リゼ', color: '#bba6e6', dark: '#7c5fc0' },
  chiya: { name: '千夜', color: '#9ed6a6', dark: '#4e9a5c' },
  sharo: { name: 'シャロ', color: '#f3d878', dark: '#c79a1e' },
  tippy: { name: 'ティッピー', color: '#e6dccb', dark: '#9a8a70' },
};

/** ココアが、ほかのキャラを呼ぶときの名前(チノちゃん、リゼちゃんなど)。自分のことは「私」 */
export function cocoaCalls(who: Exclude<Who, 'narr'>): string {
  if (who === 'cocoa') return '私';
  if (who === 'tippy') return 'ティッピー';
  return CHARS[who].name + 'ちゃん';
}

/** そのキャラが主人公を呼ぶときの名前 */
export function callName(who: Who): string {
  const nm = playerName();
  switch (who) {
    case 'cocoa':
      return nm + save.settings.cocoaCall;
    case 'rize':
      return nm;
    case 'tippy':
      return nm;
    default:
      return nm + 'さん';
  }
}

const cache = new Map<string, Promise<string | null>>();
/**
 * 読んだ絵を持っておく。手放すと、ブラウザが読んだ中身を捨て、あとで <img> や背景に使うときに
 * もう一度読みに行くことがある(先読みしたのに、初めて出る立ち絵が遅れる)
 */
const held = new Map<string, HTMLImageElement>();

/**
 * スマホ向けの軽い読み方をするか(2026-12-09 作者が別のセッションで入れたものを、ソースに入れ直した。iPhone で落ちるため)。
 * 指で操作する端末で、画面の短い辺が 1024 以下のとき(タブレットも入る)。URL に ?lite=1 か #lite1 を付けると PC でも入り、
 * ?lite=0 か #lite0 を付けるとスマホでも切れる(確かめるとき用)。
 * 入っているあいだは、(1) 小さい絵(lite/<同じ道>.webp)があればそれを読み、(2) 先読みでは絵をほどかない
 * (ほどいた絵は1枚で数 MB のメモリを使う。立ち絵 25 枚ぶんを持つと、iPhone ではページが落ちる)。
 */
export const LITE: boolean = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lite');
    const h = location.hash;
    if (q === '1' || /lite1/.test(h)) return true;
    if (q === '0' || /lite0/.test(h)) return false;
    const touch = navigator.maxTouchPoints > 0 || (!!window.matchMedia && matchMedia('(pointer:coarse)').matches);
    return touch && Math.min(screen.width, screen.height) <= 1024;
  } catch {
    return false; // 画面の無いところ(自動対局など)
  }
})();
if (typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__lite = LITE;

/** 小さい絵がある絵(拡張子なしの道を | でつないだもの)。build.mjs が static/lite/ の中身から作って埋める。画面なしで動かすときは空 */
declare const __LITE_FILES__: string | undefined;
const LITE_SET = new Set<string>(typeof __LITE_FILES__ === 'undefined' ? [] : __LITE_FILES__.split('|').filter(Boolean));

/** 絵を1枚読む。decode: 読んだあと、ほどき終えるまで待つか */
function load(url: string, decode: boolean): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    held.set(url, img);
    img.onload = () => {
      // 絵をほどき終えてから使う(差し替えたときに一瞬空になるのを防ぐ)。軽い読み方では、出す直前にほどく(heldImage)
      if (decode) void img.decode().catch(() => undefined).then(() => resolve(url));
      else resolve(url);
    };
    img.onerror = () => { held.delete(url); resolve(null); };
    img.src = url;
  });
}

function probe(url: string): Promise<string | null> {
  let p = cache.get(url);
  if (p) return p;
  if (LITE) {
    const base = url.endsWith('.png') ? url.slice(0, -4) : '';
    // 小さい絵が読めなければ、もとの絵で代える
    p = LITE_SET.has(base) ? load(`lite/${base}.webp`, false).then((u) => u ?? load(url, false)) : load(url, false);
  } else p = load(url, true);
  cache.set(url, p);
  return p;
}

/** 読んで持っている絵(probe が返した URL のもの)。無ければ undefined */
export function heldImage(url: string): HTMLImageElement | undefined {
  return held.get(url);
}

/** 表情つきの立ち絵。無い表情は通常の絵で代用し、それも無ければ null */
export async function charImage(who: Who, face: Face): Promise<string | null> {
  if (who === 'narr') return null;
  const base = `assets/characters/${who}`;
  if (face !== 'normal') {
    const f = await probe(`${base}_${face}.png`);
    if (f) return f;
  }
  return probe(`${base}.png`);
}

/** 顔枠に使える絵の住所。src は 'icon'(顔アイコン)か 'sprite'(立ち絵) */
export function iconUrl(who: Exclude<Who, 'narr'>, face: Face, src: Crop['src']): string {
  const base = `assets/characters/${who}`;
  const suf = face === 'normal' ? '' : `_${face}`;
  return src === 'icon' ? `${base}_icon${suf}.png` : `${base}${suf}.png`;
}

/** その絵が置かれているか */
export async function hasImage(url: string): Promise<boolean> {
  return !!(await probe(url));
}

/**
 * 顔枠(丸いアイコン)用の絵と、切り抜き位置。
 * 作者が調整ツールで決めた値があれば、それを使う(icon-crops.ts)。
 * 無ければ、顔アイコン({who}_icon.png、表情は {who}_icon_{face}.png)→ 立ち絵({who}.png、{who}_{face}.png)の順に探す。
 * その表情の絵が無ければ、ふつうの顔にする。
 */
export async function charIcon(who: Who, face: Face = 'normal'): Promise<{ url: string; crop: Omit<Crop, 'src'> } | null> {
  if (who === 'narr') return null;
  const set = cropOf(who, face);
  if (set) {
    const url = await probe(iconUrl(who, face, set.src));
    if (url) return { url, crop: set };
  }
  for (const src of ['icon', 'sprite'] as const) {
    const url = await probe(iconUrl(who, face, src));
    if (url) return { url, crop: DEFAULT_CROP[src] };
  }
  return face === 'normal' ? null : charIcon(who, 'normal');
}

/** 切り抜いた絵の img */
export function cropImg(url: string, c: Omit<Crop, 'src'>): string {
  return `<img src="${url}" alt="" style="width:${c.w}%;left:${c.l}%;top:${c.t}%">`;
}

/** 顔枠の中身(HTML)。絵が無ければ名前の1文字目 */
export async function iconHtml(who: Who, face: Face = 'normal'): Promise<string> {
  if (who === 'narr') return '';
  const c = CHARS[who];
  const ic = await charIcon(who, face);
  if (ic) return `<div class="icon crop" style="background-color:${c.color};border-color:${c.dark}">${cropImg(ic.url, ic.crop)}</div>`;
  return `<div class="icon" style="background-color:${c.color};border-color:${c.dark};color:#fff">${Array.from(c.name)[0]}</div>`;
}

/** 小物の絵(props/ に置いた画像)。無ければ null(付属の SVG を使う) */
export function propImage(kind: string): Promise<string | null> {
  return probe(`props/${kind}.png`);
}

/** 背景の絵。作者の絵(assets/bg/)があればそれ、無ければ生成した絵(props/bg/)。どちらも無ければ null(付属の SVG を使う) */
export async function bgImage(name: string): Promise<string | null> {
  return (await probe(`assets/bg/${name}.png`)) ?? probe(`props/bg/${name}.png`);
}

/** 画像が無いときの仮表示。キャラカラーの汎用シルエットに表情だけ付ける */
export function placeholderSvg(who: Who, face: Face): string {
  if (who === 'narr') return '';
  const c = CHARS[who];
  const eyes: Record<Face, string> = {
    normal: '<circle cx="82" cy="118" r="7"/><circle cx="118" cy="118" r="7"/>',
    smile: '<path d="M72 120q10-14 20 0M108 120q10-14 20 0" fill="none" stroke-width="6" stroke-linecap="round"/>',
    surprise: '<circle cx="82" cy="116" r="10" fill="#fff" stroke-width="5"/><circle cx="118" cy="116" r="10" fill="#fff" stroke-width="5"/>',
    trouble: '<path d="M72 112l18 8-18 8M128 112l-18 8 18 8" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    proud: '<path d="M72 116h20M108 116h20" fill="none" stroke-width="7" stroke-linecap="round"/>',
  };
  const mouth: Record<Face, string> = {
    normal: '<path d="M90 142q10 8 20 0" fill="none" stroke-width="5" stroke-linecap="round"/>',
    smile: '<path d="M86 138q14 20 28 0z" fill="#fff" stroke-width="5" stroke-linejoin="round"/>',
    surprise: '<ellipse cx="100" cy="146" rx="8" ry="10" fill="#fff" stroke-width="5"/>',
    trouble: '<path d="M88 148q12-10 24 0" fill="none" stroke-width="5" stroke-linecap="round"/>',
    proud: '<path d="M86 140q16 12 30-4" fill="none" stroke-width="5" stroke-linecap="round"/>',
  };
  return `<svg viewBox="0 0 200 400" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g-${who}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <path d="M46 400q-10-150 22-204h64q32 54 22 204z" fill="${c.color}" stroke="${c.dark}" stroke-width="6" stroke-linejoin="round"/>
  <circle cx="100" cy="112" r="88" fill="${c.color}" stroke="${c.dark}" stroke-width="6"/>
  <circle cx="100" cy="112" r="85" fill="url(#g-${who})"/>
  <g fill="${c.dark}" stroke="${c.dark}">${eyes[face]}${mouth[face]}</g>
  <ellipse cx="58" cy="140" rx="13" ry="8" fill="#fff" opacity=".6"/>
  <ellipse cx="142" cy="140" rx="13" ry="8" fill="#fff" opacity=".6"/>
  <rect x="52" y="236" width="96" height="40" rx="20" fill="#fff" stroke="${c.dark}" stroke-width="4"/>
  <text x="100" y="264" text-anchor="middle" font-size="24" font-weight="800" fill="${c.dark}" stroke="none" font-family="'M PLUS 1', sans-serif">${c.name}</text>
</svg>`;
}
