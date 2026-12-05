// 文字のかざり(お試し)。本文は M PLUS 1p のまま、見出し・名札・ボタン・宣言の字(deco)と、点数の数字(num)だけを替える。
// お試しは確認版(dist-web)だけ。フォントは CDN(cdn.jsdelivr.net)から、選んだときに読む。
// 作者が選んだら、その組だけを本番用(dist/)に同梱し、ここは選んだ組に固定する。

export interface FontFace {
  family: string;
  /** 細い字は、同じ色のふちで少し太らせる(em)。ブラウザの機械的な太字は形がにじむので使わない */
  stroke?: number;
  /** @fontsource のパッケージ名と版(CDN の住所に使う) */
  pkg: string;
  ver: string;
  weight: number;
}

export interface FontSet {
  id: string;
  label: string;
  deco: FontFace | null;
  num: FontFace | null;
}

const MAIN = '"M PLUS 1p", "Yu Gothic", "Meiryo", sans-serif';

const ROUNDED: FontFace = { family: 'M PLUS Rounded 1c', pkg: 'm-plus-rounded-1c', ver: '5.3.0', weight: 800 };
const MOCHIY: FontFace = { family: 'Mochiy Pop One', pkg: 'mochiy-pop-one', ver: '5.3.0', weight: 400 };
const YUSEI: FontFace = { family: 'Yusei Magic', pkg: 'yusei-magic', ver: '5.3.0', weight: 400, stroke: 0.035 };
const HACHI: FontFace = { family: 'Hachi Maru Pop', pkg: 'hachi-maru-pop', ver: '5.3.0', weight: 400, stroke: 0.05 };
const FREDOKA: FontFace = { family: 'Fredoka', pkg: 'fredoka', ver: '5.3.0', weight: 600 };
const BALOO: FontFace = { family: 'Baloo 2', pkg: 'baloo-2', ver: '5.3.0', weight: 700 };

export const FONT_SETS: FontSet[] = [
  { id: 'base', label: 'いまのまま', deco: null, num: null },
  { id: 'round', label: 'まるもじ', deco: ROUNDED, num: FREDOKA },
  { id: 'pop', label: 'ぽっぷ', deco: MOCHIY, num: FREDOKA },
  { id: 'board', label: 'こくばん', deco: YUSEI, num: BALOO },
  { id: 'hand', label: 'てがき', deco: HACHI, num: BALOO },
];

/** 確認版か。確認版の index.html には data-build="web" が付く(build.mjs) */
export const isWebBuild = (): boolean => document.documentElement.dataset.build === 'web';

const stack = (f: FontFace | null): string => (f ? `"${f.family}", ${MAIN}` : MAIN);

/** canvas に描くときに使う字 */
export const canvasFont = { deco: MAIN, decoW: 800, decoStroke: 0, num: MAIN, numW: 800 };

const linked = new Set<string>();
function link(f: FontFace): void {
  const href = `https://cdn.jsdelivr.net/npm/@fontsource/${f.pkg}@${f.ver}/${f.weight}.css`;
  if (linked.has(href)) return;
  linked.add(href);
  const el = document.createElement('link');
  el.rel = 'stylesheet';
  el.href = href;
  document.head.appendChild(el);
}

/** 字が使えるようになるまで待つ。読めなかったら false */
async function ready(f: FontFace, sample: string): Promise<boolean> {
  const spec = `${f.weight} 40px "${f.family}"`;
  // <link> の CSS が届くまでは、字の定義がまだ無い。少し待ちながら何度か試す
  for (let i = 0; i < 40; i++) {
    try {
      const got = await document.fonts.load(spec, sample);
      if (got.length && document.fonts.check(spec, sample)) return true;
    } catch {
      /* まだ定義が無い */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

const SAMPLE = 'ココア先生のまーじゃん教室設定メニューリーチロンツモポンチーあがり流局はじめからつづきフリー対局役一覧用語集チノリゼ千夜シャロ東南西北0123456789-本場局残り';

export function findSet(id: string): FontSet {
  return FONT_SETS.find((s) => s.id === id) ?? FONT_SETS[0];
}

/** 組を当てる。確認版でなければ、いつも「いまのまま」。読み終わったら true(読めなかった字があれば false) */
export async function applyFontSet(id: string): Promise<boolean> {
  const set = isWebBuild() ? findSet(id) : FONT_SETS[0];
  const root = document.documentElement.style;
  const faces = [set.deco, set.num].filter((f): f is FontFace => !!f);
  faces.forEach(link);
  const ok = (await Promise.all(faces.map((f) => ready(f, SAMPLE)))).every(Boolean);
  // 読めた字だけ使う。読めなかったら本文と同じ字に戻す
  const deco = ok ? set.deco : null;
  const num = ok ? set.num : null;
  root.setProperty('--f-deco', stack(deco));
  root.setProperty('--f-deco-w', String(deco?.weight ?? 800));
  root.setProperty('--f-deco-stroke', `${deco?.stroke ?? 0}em`);
  root.setProperty('--f-num', stack(num));
  root.setProperty('--f-num-w', String(num?.weight ?? 800));
  canvasFont.deco = stack(deco);
  canvasFont.decoW = deco?.weight ?? 800;
  canvasFont.decoStroke = deco?.stroke ?? 0;
  canvasFont.num = stack(num);
  canvasFont.numW = num?.weight ?? 800;
  return ok;
}

/** 設定の選択肢に、それぞれの字で名前を書くため、名前の字だけ先に読む */
export function preloadLabels(): void {
  for (const s of FONT_SETS) {
    if (!s.deco) continue;
    link(s.deco);
    void document.fonts.load(`${s.deco.weight} 30px "${s.deco.family}"`, s.label).catch(() => {});
  }
}
