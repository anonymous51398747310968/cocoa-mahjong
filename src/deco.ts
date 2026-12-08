// 画面のかざりの絵(花の抜き型、走るうさぎのスプライト)。CSS の変数(url)として渡す。
// 名札・選択肢・切り替えの幕・ページ送りで、同じモチーフを使う。
// メッセージ枠の色だけは、話す人の色にする(winVars。色と大きさは window-design.ts)。
import { svgUrl } from './art';
import { WIN_WHOS, applyWinLayout, currentDesign, type WinWho } from './window-design';

export const LAV = '#a47fad';

const BUNNY_SPRITE = 'assets/ui/bunny-run-sprite-240.png';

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

const svg = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const url = (s: string): string => `url("${svgUrl(s)}")`;

/** CSS で使う絵を、:root の変数にしておく(main.ts で最初に1回) */
export function applyDecoVars(): void {
  const vars: Record<string, string> = {
    // 5枚花びらの抜き型(名札・選択肢・章一覧などの mask に使う)
    '--flower-cut': url(svg(30, 30, `<path fill="#fff" fill-rule="evenodd" d="${flowerCutPath()}"/>`)),
    // 走るうさぎのスプライト(12コマ・1コマ 240×202px。ページ送りと幕の読み込み中で使う)
    '--bunny-sprite': `url("${BUNNY_SPRITE}")`,
  };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
  // スプライトを最初に先読みしておく
  const preload = new Image();
  preload.src = BUNNY_SPRITE;
  applyWinDesign();
}
