// キャラクターの定義と画像の読み込み。
// 画像は assets/characters/ に置かれたものを使い、無ければ仮表示にする。
import type { Face, Who } from './script';
import { save } from './state';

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

/** そのキャラが主人公を呼ぶときの名前 */
export function callName(who: Who): string {
  const nm = save.name || 'あなた';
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

function probe(url: string): Promise<string | null> {
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(url);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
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

/** 卓上の顔枠用。専用アイコンがあれば優先 */
export async function charIcon(who: Who): Promise<{ url: string; crop: boolean } | null> {
  if (who === 'narr') return null;
  const icon = await probe(`assets/characters/${who}_icon.png`);
  if (icon) return { url: icon, crop: false };
  const body = await probe(`assets/characters/${who}.png`);
  return body ? { url: body, crop: true } : null;
}

export function bgImage(name: string): Promise<string | null> {
  return probe(`assets/bg/${name}.png`);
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
  <text x="100" y="264" text-anchor="middle" font-size="24" font-weight="800" fill="${c.dark}" stroke="none" font-family="'M PLUS 1p', sans-serif">${c.name}</text>
</svg>`;
}
