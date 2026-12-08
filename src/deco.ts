// 画面のかざりの絵(花、跳ねるうさぎ、幕のうさぎ)。SVG で描き、CSS の変数(url)として渡す。
// 名札・選択肢・切り替えの幕・ページ送りで、同じモチーフを使う。
// メッセージ枠の色だけは、話す人の色にする(winVars。色と大きさは window-design.ts)。
import { svgUrl } from './art';
import { WIN_WHOS, applyWinLayout, currentDesign, type WinWho } from './window-design';

export const LAV = '#a47fad';

/** 話す人のメッセージ枠の色。CSS の変数にして #msg に置く。色は window-design.ts */
export function winVars(who: string): Record<string, string> {
  const all = currentDesign().colors;
  const c = all[who as WinWho] ?? all.narr;
  return { '--win-tab': c.tab, '--win-bg': c.bg };
}

/**
 * メッセージ枠の大きさ・位置を、いまの値にする(はじめと、ウィンドウの調整で変えるたび)。
 * あわせて、話す人ごとの名札の色を :root の --tab-<だれ> に置く(卓のまわりの名前が使う)
 */
export function applyWinDesign(): void {
  applyWinLayout();
  const { colors } = currentDesign();
  for (const w of WIN_WHOS) document.documentElement.style.setProperty(`--tab-${w}`, colors[w].tab);
}

/** 5枚の花びらの中央を丸く抜いた形(mask 用。どんな色の丸札・ボタンにもそのまま馴染む) */
function flowerCutPath(): string {
  const cx = 15, cy = 15, rc = 7.0, rp = 5.4, rh = 3.7;
  const cos36 = Math.cos(Math.PI / 5);
  const b = 2 * rc * cos36;
  const d = (b + Math.sqrt(b * b - 4 * (rc * rc - rp * rp))) / 2;
  const large = d * cos36 < rc ? 1 : 0;
  const pts = [0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * 2 + 1) * (Math.PI / 5);
    return [+(cx + d * Math.cos(a)).toFixed(2), +(cy + d * Math.sin(a)).toFixed(2)];
  });
  const outer = `M${pts[0][0]} ${pts[0][1]}` + pts.map((_, i) => {
    const [x, y] = pts[(i + 1) % 5];
    return `A${rp} ${rp} 0 ${large} 1 ${x} ${y}`;
  }).join('') + 'Z';
  const hole = `M${cx} ${cy - rh}A${rh} ${rh} 0 1 0 ${cx} ${cy + rh}A${rh} ${rh} 0 1 0 ${cx} ${cy - rh}Z`;
  return `${outer}${hole}`;
}

/** 正面を向いたうさぎの顔(耳2本と顔)。幕の読み込み中で使う(40×50 の箱) */
export function bunnySvg(fill: string, x = 0, y = 0, r = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${r})" fill="${fill}">
    <ellipse cx="13" cy="14" rx="5.4" ry="13" transform="rotate(-8 13 14)"/>
    <ellipse cx="27" cy="14" rx="5.4" ry="13" transform="rotate(8 27 14)"/>
    <ellipse cx="20" cy="35" rx="14" ry="12.5"/></g>`;
}

/** 右へ軽やかに跳ねる横向きうさぎのシルエット(ページ送りアイコン。88×62 の箱) */
const NEXT_BUNNY_PATH =
  'M54 19C47 13 39 7 42 5 45 2 53 7 58 14 57 9 57 3 60 3 64 2 66 10 65 17' +
  'C72 18 80 22 82 27 84 31 79 35 73 35 72 35 70 35 69 35' +
  'C74 39 80 43 81 47 82 50 78 51 74 49 71 47 68 44 65 42' +
  'C67 46 69 50 67 52 65 54 61 52 57 46 54 43 51 42 46 42' +
  'C39 42 33 43 27 46 21 50 13 56 7 56 3 56 3 52 7 49 12 45 19 41 21 38' +
  'C17 39 11 40 8 38 6 36 8 33 12 32 8 30 7 25 11 23 14 21 18 23 20 26' +
  'C28 21 41 18 54 19Z';

const svg = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const url = (s: string): string => `url("${svgUrl(s)}")`;

/** CSS で使う絵を、:root の変数にしておく(main.ts で最初に1回) */
export function applyDecoVars(): void {
  const vars: Record<string, string> = {
    // 白いうさぎ(幕の読み込み中の mask に使う形)
    '--bunny': url(svg(40, 50, bunnySvg('#fff'))),
    // 5枚花びらの抜き型(名札・選択肢・章一覧などの mask に使う)
    '--flower-cut': url(svg(30, 30, `<path fill="#fff" fill-rule="evenodd" d="${flowerCutPath()}"/>`)),
    // ページ送りの跳ねるうさぎ(mask に使う)
    '--next-bunny': url(svg(88, 62, `<path fill="#fff" d="${NEXT_BUNNY_PATH}"/>`)),
  };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
  applyWinDesign();
}
