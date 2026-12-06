// メッセージ枠の見た目(大きさ、位置、話す人ごとの色)。作者が「ウィンドウの調整」で決めた値をここに書き込む。
// 値はすべて CSS の変数(--w-*)にして :root に置き、style.css の .msg まわりが使う。
// 調整ツール(wintool.ts)で変えた値は、このブラウザに保存され、ゲームの枠にもそのまま使われる。
// 枠の高さ・幅(1600×300)と本文の字の大きさ(44px)は、調整できる項目に入れていない。
// 1行26字・3行の決まり(check:text)と、選択肢や卓の並びが、この大きさを前提にしているため。

export interface WinColors {
  /** 名札と ▼ */
  tab: string;
  /** 枠の内側の線、顔枠の波形のふち */
  line: string;
  /** 枠の地 */
  bg: string;
  /** 右下の花 */
  flower: string;
  /** 花の芯 */
  center: string;
  /** 右下のうさぎ */
  bunny: string;
}

export type ColorKey = keyof WinColors;
export const COLOR_KEYS: ColorKey[] = ['tab', 'line', 'bg', 'flower', 'center', 'bunny'];
export const COLOR_LABEL: Record<ColorKey, string> = { tab: '名札と▼', line: '線', bg: '地', flower: '花', center: '花の芯', bunny: 'うさぎ' };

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
  { group: '枠', key: 'radius', label: '角の丸み', min: 0, max: 150, step: 1, unit: 'px' },
  { group: '枠', key: 'rim', label: '白いふちの太さ', min: 0, max: 24, step: 1, unit: 'px' },
  { group: '枠', key: 'line', label: '内側の線の太さ', min: 0, max: 12, step: 1, unit: 'px' },
  { group: '枠', key: 'shadow', label: '影の濃さ', min: 0, max: 3, step: 0.1, unit: '' },
  { group: '名札', key: 'tab-left', label: '位置(会話)', min: 0, max: 1200, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-left3d', label: '位置(卓)', min: 0, max: 1200, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-h', label: '高さ', min: 36, max: 110, step: 1, unit: 'px' },
  { group: '名札', key: 'tab-pad', label: '左右の余白', min: 10, max: 160, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-minw', label: '最小の幅', min: 0, max: 600, step: 2, unit: 'px' },
  { group: '名札', key: 'tab-font', label: '字の大きさ', min: 20, max: 60, step: 1, unit: 'px' },
  { group: '名札', key: 'tab-spacing', label: '字の間', min: 0, max: 0.5, step: 0.01, unit: 'em' },
  { group: '名札', key: 'tab-radius', label: '上の角の丸み', min: 0, max: 60, step: 1, unit: 'px' },
  { group: '名札', key: 'fillet', label: '付け根のくぼみ', min: 0, max: 50, step: 1, unit: 'px' },
  { group: '名札', key: 'tab-flowers', label: '両わきの花', min: 0, max: 1, step: 1, unit: 'bool' },
  { group: '顔枠(卓)', key: 'icon', label: '大きさ', min: 100, max: 240, step: 1, unit: 'px' },
  { group: '顔枠(卓)', key: 'icon-left', label: '横の位置', min: 0, max: 200, step: 1, unit: 'px' },
  { group: '顔枠(卓)', key: 'icon-top', label: '縦の位置', min: -120, max: 140, step: 1, unit: 'px' },
  { group: '顔枠(卓)', key: 'icon-rim', label: '白いふちの太さ', min: 0, max: 20, step: 1, unit: 'px' },
  { group: '文', key: 'text-left', label: '書き出しの位置(会話)', min: 40, max: 300, step: 1, unit: 'px' },
  { group: '文', key: 'text-left3d', label: '書き出しの位置(卓)', min: 150, max: 400, step: 1, unit: 'px' },
  { group: '文', key: 'text-top', label: '上の余白', min: 20, max: 120, step: 1, unit: 'px' },
  { group: '文', key: 'lh', label: '行の高さ', min: 50, max: 90, step: 1, unit: 'px' },
  { group: '▼', key: 'next', label: '大きさ', min: 20, max: 80, step: 1, unit: 'px' },
  { group: '▼', key: 'next-right', label: '右からの位置', min: 20, max: 400, step: 1, unit: 'px' },
  { group: '▼', key: 'next-bottom', label: '下からの位置', min: 10, max: 200, step: 1, unit: 'px' },
  { group: '▼', key: 'next-hop', label: '跳ねる', min: 0, max: 1, step: 1, unit: 'bool' },
  { group: '飾り', key: 'deco-on', label: '右下の花とうさぎ', min: 0, max: 1, step: 1, unit: 'bool' },
  { group: '飾り', key: 'deco', label: '大きさ', min: 60, max: 240, step: 1, unit: 'px' },
  { group: '飾り', key: 'deco-right', label: '右からの位置', min: 0, max: 200, step: 1, unit: 'px' },
  { group: '飾り', key: 'deco-bottom', label: '下からの位置', min: 0, max: 150, step: 1, unit: 'px' },
];

export interface WinDesign {
  layout: Record<string, number>;
  colors: Record<WinWho, WinColors>;
}

const LAV = '#a47fad';
const LAV_LINE = '#b996c3';

/**
 * 作者が決めた値(調整ツールの「コピー」の中身を貼る)。
 * text-left3d、next、next-right を変えたら、scripts/check.ts の MAX_LAST_3D(卓の場面の3行目の字数の上限)も計算し直す。
 * いまの値では、卓の場面の文は 270px から始まり、▼ は右から 150px(白いふちは 0)なので、3行目は25字まで
 */
export const WIN_DESIGN: WinDesign = {
  layout: {
    // 2026-12-06 作者が決めた値。白いふち・内側の線・影なし、名札は左寄せで花なし、顔枠は大きく白いふちなし
    radius: 66, rim: 0, line: 0, shadow: 0,
    'tab-left': 52, 'tab-left3d': 52, 'tab-h': 62, 'tab-pad': 76, 'tab-minw': 300, 'tab-font': 38, 'tab-spacing': 0.24, 'tab-radius': 30, fillet: 0, 'tab-flowers': 0,
    icon: 190, 'icon-left': 51, 'icon-top': 51, 'icon-rim': 0,
    'text-left': 104, 'text-left3d': 270, 'text-top': 40, lh: 70,
    next: 44, 'next-right': 150, 'next-bottom': 36, 'next-hop': 1,
    'deco-on': 1, deco: 120, 'deco-right': 22, 'deco-bottom': 14,
  },
  colors: {
    cocoa: { tab: '#ec8aa5', line: '#f3b4c5', bg: '#fef7f8', flower: '#f2a2b8', center: '#fde3ea', bunny: '#f6c0cd' },
    chino: { tab: '#68a3d6', line: '#a6cbeb', bg: '#f6fafd', flower: '#8dbde6', center: '#e1effa', bunny: '#b5d5ef' },
    rize: { tab: LAV, line: LAV_LINE, bg: '#fbf6fa', flower: '#c48eb4', center: '#f3dcea', bunny: '#c8a7cf' },
    chiya: { tab: '#6aae78', line: '#a5d3ad', bg: '#f6fbf5', flower: '#8fc79a', center: '#e2f3e5', bunny: '#b6dcbd' },
    sharo: { tab: '#d3a12a', line: '#ebcf7f', bg: '#fefaee', flower: '#e9c15a', center: '#fbf0cc', bunny: '#f0d58e' },
    tippy: { tab: '#a68f72', line: '#d3c4ae', bg: '#fbf8f3', flower: '#c4b195', center: '#efe7da', bunny: '#d8cbb7' },
    // 地の文(名札は出さない)。喫茶店の木の色
    narr: { tab: '#a98b78', line: '#d6c2b2', bg: '#fdf8f2', flower: '#d2b8a5', center: '#f4e9df', bunny: '#dccbbd' },
  },
};

// ---- 調整中の値(このブラウザに保存) ----

const KEY = 'cocoa-mahjong-window-draft-v1';

export interface WinDraft {
  layout?: Record<string, number>;
  colors?: Partial<Record<WinWho, Partial<WinColors>>>;
}

/**
 * 保存してある調整中の値。もう無い項目(波形のふちなど)と、決めた値と同じものは捨てる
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
