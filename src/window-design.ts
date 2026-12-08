// メッセージ枠の見た目(大きさ、位置、話す人ごとの色)。作者が「ウィンドウの調整」で決めた値をここに書き込む。
// 値はすべて CSS の変数(--w-*)にして :root に置き、style.css の .msg まわりが使う。
// 調整ツール(wintool.ts)で変えた値は、このブラウザに保存され、ゲームの枠にもそのまま使われる。
// 枠の高さ・幅(1600×300)と本文の字の大きさ(44px)は、調整できる項目に入れていない。
// 1行26字・3行の決まり(check:text)と、選択肢や卓の並びが、この大きさを前提にしているため。

export interface WinColors {
  /** 名札・ページ送りうさぎ・選択肢の花 */
  tab: string;
  /** 枠の地 */
  bg: string;
}

export type ColorKey = keyof WinColors;
export const COLOR_KEYS: ColorKey[] = ['tab', 'bg'];
export const COLOR_LABEL: Record<ColorKey, string> = { tab: '名札とうさぎ', bg: '地' };

/** 話す人(地の文は narr) */
export const WIN_WHOS = ['cocoa', 'chino', 'rize', 'chiya', 'sharo', 'tippy', 'narr'] as const;
export type WinWho = (typeof WIN_WHOS)[number];

export interface LayoutSpec {
  key: string;
  group: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** CSS の単位。'' は数だけ。bool は 0 か 1 */
  unit: 'px' | 'em' | '' | 'bool';
}

/** 調整できる項目。key がそのまま CSS の変数名(--w-key)になる */
export const LAYOUT_SPEC: LayoutSpec[] = [
  { group: '枠', key: 'radius', label: '角の丸み', min: 0, max: 120, step: 1, unit: 'px' },
  { group: '枠', key: 'shadow', label: '影の濃さ', min: 0, max: 3, step: 0.1, unit: '' },
  { group: '名札', key: 'tab-left', label: '位置(会話)', min: 0, max: 1200, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-left3d', label: '位置(卓)', min: 0, max: 1200, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-h', label: '高さ', min: 36, max: 100, step: 1, unit: 'px' },
  { group: '名札', key: 'tab-pad', label: '左右の余白', min: 10, max: 160, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-minw', label: '最小の幅', min: 0, max: 600, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-font', label: '字の大きさ', min: 20, max: 56, step: 1, unit: 'px' },
  { group: '名札', key: 'tab-spacing', label: '字の間', min: 0, max: 0.5, step: 0.01, unit: 'em' },
  { group: '名札', key: 'tab-flowers', label: '両わきの花', min: 0, max: 1, step: 1, unit: 'bool' },
  { group: '顔枠(卓)', key: 'icon', label: '大きさ', min: 100, max: 240, step: 1, unit: 'px' },
  { group: '顔枠(卓)', key: 'icon-left', label: '横の位置', min: 0, max: 200, step: 1, unit: 'px' },
  { group: '顔枠(卓)', key: 'icon-top', label: '縦の位置', min: -120, max: 140, step: 1, unit: 'px' },
  { group: '文', key: 'text-left', label: '書き出しの位置(会話)', min: 40, max: 300, step: 1, unit: 'px' },
  { group: '文', key: 'text-left3d', label: '書き出しの位置(卓)', min: 150, max: 400, step: 1, unit: 'px' },
  { group: '文', key: 'text-top', label: '上の余白', min: 20, max: 120, step: 1, unit: 'px' },
  { group: '文', key: 'lh', label: '行の高さ', min: 50, max: 90, step: 1, unit: 'px' },
  { group: 'うさぎ', key: 'next', label: '大きさ', min: 36, max: 110, step: 1, unit: 'px' },
  { group: 'うさぎ', key: 'next-right', label: '右からの位置', min: 16, max: 300, step: 1, unit: 'px' },
  { group: 'うさぎ', key: 'next-bottom', label: '下からの位置', min: 10, max: 160, step: 1, unit: 'px' },
  { group: 'うさぎ', key: 'next-hop', label: '跳ねる', min: 0, max: 1, step: 1, unit: 'bool' },
];

export interface WinDesign {
  layout: Record<string, number>;
  colors: Record<WinWho, WinColors>;
}

const LAV = '#a47fad';

/**
 * ウィンドウの既定値(調整ツールの「コピー」の中身を貼る)。
 * text-left3d、next、next-right を変えたら、scripts/check.ts の MAX_LAST も確かめる。
 * 卓の場面の文は 266px から始まり、3行目24字の右はしは、およそ 1343px。うさぎは右から 36px(幅 78px → 左はし 1486px)なので、重ならない
 */
export const WIN_DESIGN: WinDesign = {
  layout: {
    radius: 50, shadow: 1,
    'tab-left': 46, 'tab-left3d': 46, 'tab-h': 58, 'tab-pad': 68, 'tab-minw': 280, 'tab-font': 34, 'tab-spacing': 0.18, 'tab-flowers': 1,
    icon: 190, 'icon-left': 48, 'icon-top': 56,
    'text-left': 96, 'text-left3d': 266, 'text-top': 52, lh: 70,
    next: 78, 'next-right': 36, 'next-bottom': 18, 'next-hop': 1,
  },
  colors: {
    cocoa: { tab: '#ec8aa5', bg: '#ffffff' },
    chino: { tab: '#68a3d6', bg: '#ffffff' },
    rize: { tab: LAV, bg: '#ffffff' },
    chiya: { tab: '#6aae78', bg: '#ffffff' },
    sharo: { tab: '#d3a12a', bg: '#ffffff' },
    tippy: { tab: '#a68f72', bg: '#ffffff' },
    // 地の文(名札は出さない)。喫茶店の木の色
    narr: { tab: '#a98b78', bg: '#ffffff' },
  },
};

// ---- 調整中の値(このブラウザに保存) ----

const KEY = 'cocoa-mahjong-window-draft-v1';

export interface WinDraft {
  layout?: Record<string, number>;
  colors?: Partial<Record<WinWho, Partial<WinColors>>>;
}

/**
 * 保存してある調整中の値。もう無い項目(内側の線や右下の飾りなど)と、決めた値と同じものは捨てる
 * (作者が貼った値を組み込んだあと、「コピー」に同じ値が残り続けないように)
 */
export function loadWinDraft(): WinDraft {
  let raw: WinDraft;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as WinDraft;
  } catch {
    return {};
  }
  const keys = new Set(LAYOUT_SPEC.map((s) => s.key));
  const layout: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw.layout ?? {})) if (keys.has(k) && typeof v === 'number' && WIN_DESIGN.layout[k] !== v) layout[k] = v;
  const colors: WinDraft['colors'] = {};
  for (const w of WIN_WHOS) {
    const mine: Partial<WinColors> = {};
    for (const k of COLOR_KEYS) {
      const v = raw.colors?.[w]?.[k];
      if (typeof v === 'string' && v !== WIN_DESIGN.colors[w][k]) mine[k] = v;
    }
    if (Object.keys(mine).length) colors[w] = mine;
  }
  const out: WinDraft = {};
  if (Object.keys(layout).length) out.layout = layout;
  if (Object.keys(colors).length) out.colors = colors;
  return out;
}

export function saveWinDraft(d: WinDraft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* 保存できなくても、その場では使える */
  }
}

export function clearWinDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 何もしない */
  }
}

let draft: WinDraft = loadWinDraft();

/** 調整ツールから、いま使う値を差し替える */
export function setWinDraft(d: WinDraft): void {
  draft = d;
}

/** いま使う値(調整中の値 → 決めた値) */
export function currentDesign(): WinDesign {
  const colors = {} as Record<WinWho, WinColors>;
  for (const w of WIN_WHOS) colors[w] = { ...WIN_DESIGN.colors[w], ...draft.colors?.[w] };
  return { layout: { ...WIN_DESIGN.layout, ...draft.layout }, colors };
}

/** 大きさと位置を、:root の CSS の変数(--w-*)と、オン・オフの印(data-w-*)にする */
export function applyWinLayout(): void {
  const { layout } = currentDesign();
  const root = document.documentElement;
  for (const s of LAYOUT_SPEC) {
    const v = layout[s.key];
    if (v === undefined) continue;
    if (s.unit === 'bool') root.setAttribute(`data-w-${s.key}`, v ? '1' : '0');
    else root.style.setProperty(`--w-${s.key}`, `${v}${s.unit}`);
  }
}
