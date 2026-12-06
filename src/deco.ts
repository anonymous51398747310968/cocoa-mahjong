// 画面のかざりの絵(うさぎ、花、▼)。SVG で描き、CSS の変数(url)として渡す。
// メッセージ枠・名札・選択肢・切り替えの幕・正解のエフェクトで、同じ形を使う。
// 色はラベンダーを軸にした、平らな(グラデーションを使わない)配色。
import { svgUrl } from './art';

export const LAV = '#a47fad';
export const LAV_LINE = '#b996c3';
export const BUNNY_COLOR = '#c8a7cf';
export const MAUVE = '#c48eb4';
const MAUVE_CENTER = '#f3dcea';

/** 5枚の花びらの花(直径およそ 26 × r)。中心が (x, y) */
export function flowerSvg(petal: string, center: string, x = 0, y = 0, r = 1): string {
  const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-7.2" r="6.4" transform="rotate(${a})"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${r})"><g fill="${petal}">${petals}</g><circle r="3.8" fill="${center}"/></g>`;
}

/** 正面を向いたうさぎの顔(耳2本と顔)。40×50 の箱 */
export function bunnySvg(fill: string, x = 0, y = 0, r = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${r})" fill="${fill}">
    <ellipse cx="13" cy="14" rx="5.4" ry="13" transform="rotate(-8 13 14)"/>
    <ellipse cx="27" cy="14" rx="5.4" ry="13" transform="rotate(8 27 14)"/>
    <ellipse cx="20" cy="35" rx="14" ry="12.5"/></g>`;
}

const svg = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const url = (s: string): string => `url("${svgUrl(s)}")`;

/** CSS で使う絵を、:root の変数にしておく(main.ts で最初に1回) */
export function applyDecoVars(): void {
  const vars: Record<string, string> = {
    // 白いうさぎ(mask に使う形)
    '--bunny': url(svg(40, 50, bunnySvg('#fff'))),
    // 名札の両わきの白い花
    '--flower-w': url(svg(30, 30, flowerSvg('#fff', LAV, 15, 15, 1))),
    // 選択肢の頭の花(ラベンダー)
    '--flower-l': url(svg(30, 30, flowerSvg(LAV, '#fff', 15, 15, 1))),
    // メッセージ枠の左下と右下(花とうさぎ)
    '--deco-l': url(svg(110, 90, flowerSvg(MAUVE, MAUVE_CENTER, 16, 16, 0.72) + bunnySvg(BUNNY_COLOR, 22, 30, 1) + flowerSvg(MAUVE, MAUVE_CENTER, 80, 70, 0.8))),
    '--deco-r': url(svg(110, 90, flowerSvg(MAUVE, MAUVE_CENTER, 30, 70, 0.8) + bunnySvg(BUNNY_COLOR, 48, 30, 1) + flowerSvg(MAUVE, MAUVE_CENTER, 94, 16, 0.72))),
    // 正解のエフェクトの形(色は付けずに mask で使う)
    '--heart': url(svg(40, 36, `<path d="M20 34C8 25 2 18 2 11 2 5 6.5 1 11.5 1c3.6 0 6.6 2 8.5 5 1.9-3 4.9-5 8.5-5C33.5 1 38 5 38 11c0 7-6 14-18 23z" fill="#fff"/>`)),
    '--bean': url(svg(36, 44, `<path fill="#fff" fill-rule="evenodd" d="M18 2C27 2 34 11 34 22S27 42 18 42 2 33 2 22 9 2 18 2zm1.6 6c-4.8 4.6 2.6 10.4-1.2 14.8-3.8 4.4-1 10.6 1.4 13.4-5.4-2.6-6.8-9-3.6-13.2 3.4-4.6-2.4-10.8 3.4-15z"/>`)),
    '--flower-m': url(svg(30, 30, flowerSvg('#fff', 'rgba(255,255,255,.55)', 15, 15, 1))),
    // 文字送りの ▼(角を丸めた三角)
    '--next-tri': url(svg(40, 34, `<path d="M6 4h28q5 0 2.4 4.4L22.6 29q-2.6 4.2-5.2 0L3.6 8.4Q1 4 6 4z" fill="#fff"/>`)),
  };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
}
