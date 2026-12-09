// 顔枠(丸いアイコン)の切り抜き位置。作者が「顔枠の調整」で決めた値をここに書き込む。
// w は丸枠の幅に対する絵の幅(%)、l と t は丸枠の左上から見た絵の左上の位置(丸枠の幅に対する %)。
// 立ち絵は全身の絵(880×2010)で、値はその絵の幅に対するもの(2026-12-09 に、800×1200 だったころの値から計算で直した。見える顔は同じ)。
// src は使う絵: 'icon' は顔アイコン({who}_icon.png、表情は {who}_icon_{face}.png)、'sprite' は立ち絵({who}.png、{who}_{face}.png)。
import type { Face, Who } from './script';

export interface Crop {
  src: 'icon' | 'sprite';
  w: number;
  l: number;
  t: number;
}

export type CropTable = Partial<Record<Exclude<Who, 'narr'>, Partial<Record<Face, Crop>>>>;

/** 作者が決めた値(調整ツールの「コピー」の中身を貼る)。2026-12-05 に作者が調整 */
export const ICON_CROPS: CropTable = {
  cocoa: {
    smile: { src: 'sprite', w: 218.57, l: -46.54, t: -24.1 },
    proud: { src: 'sprite', w: 218.57, l: -48.84, t: -24.3 },
    surprise: { src: 'sprite', w: 218.57, l: -58.44, t: -23 },
    trouble: { src: 'sprite', w: 218.57, l: -58.84, t: -26 },
  },
  chino: {
    trouble: { src: 'sprite', w: 218.57, l: -57.84, t: -28.6 },
    proud: { src: 'sprite', w: 218.57, l: -54.64, t: -25.6 },
    smile: { src: 'sprite', w: 218.57, l: -56.64, t: -26 },
    surprise: { src: 'sprite', w: 218.57, l: -59.34, t: -24.9 },
  },
  chiya: {
    proud: { src: 'sprite', w: 202.07, l: -48.09, t: -21.3 },
    trouble: { src: 'sprite', w: 202.07, l: -47.59, t: -19.1 },
    surprise: { src: 'sprite', w: 202.07, l: -51.89, t: -19.3 },
    smile: { src: 'sprite', w: 202.07, l: -47.79, t: -20.4 },
    normal: { src: 'icon', w: 100, l: 0, t: 0.3 },
  },
  sharo: {
    smile: { src: 'sprite', w: 218.57, l: -57.73, t: -31.2 },
    surprise: { src: 'sprite', w: 218.57, l: -58.14, t: -26.8 },
    trouble: { src: 'sprite', w: 218.57, l: -55.34, t: -32.6 },
    proud: { src: 'sprite', w: 218.57, l: -56.54, t: -25.9 },
  },
  rize: {
    smile: { src: 'sprite', w: 218.57, l: -59.34, t: -24.9 },
    surprise: { src: 'sprite', w: 218.57, l: -59.34, t: -24.9 },
    trouble: { src: 'sprite', w: 218.57, l: -59.34, t: -24.9 },
    proud: { src: 'sprite', w: 218.57, l: -59.34, t: -24.9 },
  },
};

/** 決めていないときの値。顔アイコンはそのまま、立ち絵は顔のあたりを切り抜く */
export const DEFAULT_CROP: Record<Crop['src'], Omit<Crop, 'src'>> = {
  icon: { w: 100, l: 0, t: 0 },
  sprite: { w: 236.5, l: -68.25, t: -31 },
};

/** 調整ツールで動かした値。決めた値をここに書き込むまでのあいだ、このブラウザでだけ使う */
const KEY = 'cocoa-mahjong-icon-crops-v2';
/** 立ち絵が 800×1200 だったころの控え。全身の絵(880×2010。左右に 40 ずつ広い)の値に直して、引きつぐ */
const KEY_V1 = 'cocoa-mahjong-icon-crops-v1';
const r2 = (v: number): number => Math.round(v * 100) / 100;

function migrateV1(): CropTable {
  const old = localStorage.getItem(KEY_V1);
  if (!old) return {};
  localStorage.removeItem(KEY_V1);
  const t = JSON.parse(old) as CropTable;
  for (const faces of Object.values(t)) {
    for (const [face, c] of Object.entries(faces ?? {}) as [Face, Crop][]) {
      if (c.src === 'sprite') faces[face] = { ...c, w: r2(c.w * 1.1), l: r2(c.l - c.w * 0.05) };
    }
  }
  return t;
}

export function loadDraft(): CropTable {
  try {
    const now = localStorage.getItem(KEY);
    return now ? (JSON.parse(now) as CropTable) : migrateV1();
  } catch {
    return {};
  }
}

export function saveDraft(t: CropTable): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* 保存できなくても、その場では使える */
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 何もしない */
  }
}

/** 調整中の値のうち、書き込み済みの値と同じものは捨てる(書き込んだあとに、調整した印が残らないように) */
function prune(t: CropTable): CropTable {
  const out: CropTable = {};
  for (const [who, faces] of Object.entries(t) as [keyof CropTable, Partial<Record<Face, Crop>>][]) {
    for (const [face, c] of Object.entries(faces ?? {}) as [Face, Crop][]) {
      const b = ICON_CROPS[who]?.[face];
      if (b && b.src === c.src && b.w === c.w && b.l === c.l && b.t === c.t) continue;
      out[who] = { ...out[who], [face]: c };
    }
  }
  return out;
}

let draft: CropTable = prune(loadDraft());
saveDraft(draft);

/** 調整ツールから、いま使う値を差し替える */
export function setDraft(t: CropTable): void {
  draft = t;
}

/** その顔の切り抜き。調整中の値 → 決めた値 の順に見る。無ければ null(絵の有無で決める) */
export function cropOf(who: Exclude<Who, 'narr'>, face: Face): Crop | null {
  return draft[who]?.[face] ?? ICON_CROPS[who]?.[face] ?? null;
}
