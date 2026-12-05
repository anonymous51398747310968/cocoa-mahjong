// 顔枠(丸いアイコン)の切り抜き位置。作者が「顔枠の調整」で決めた値をここに書き込む。
// w は丸枠の幅に対する絵の幅(%)、l と t は丸枠の左上から見た絵の左上の位置(丸枠の幅に対する %)。
// src は使う絵: 'icon' は顔アイコン({who}_icon.png、表情は {who}_icon_{face}.png)、'sprite' は立ち絵({who}.png、{who}_{face}.png)。
import type { Face, Who } from './script';

export interface Crop {
  src: 'icon' | 'sprite';
  w: number;
  l: number;
  t: number;
}

export type CropTable = Partial<Record<Exclude<Who, 'narr'>, Partial<Record<Face, Crop>>>>;

/** 作者が決めた値(調整ツールの「コピー」の中身を貼る) */
export const ICON_CROPS: CropTable = {};

/** 決めていないときの値。顔アイコンはそのまま、立ち絵は顔のあたりを切り抜く */
export const DEFAULT_CROP: Record<Crop['src'], Omit<Crop, 'src'>> = {
  icon: { w: 100, l: 0, t: 0 },
  sprite: { w: 215, l: -57.5, t: -31 },
};

/** 調整ツールで動かした値。決めた値をここに書き込むまでのあいだ、このブラウザでだけ使う */
const KEY = 'cocoa-mahjong-icon-crops-v1';

export function loadDraft(): CropTable {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as CropTable;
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

let draft: CropTable = loadDraft();

/** 調整ツールから、いま使う値を差し替える */
export function setDraft(t: CropTable): void {
  draft = t;
}

/** その顔の切り抜き。調整中の値 → 決めた値 の順に見る。無ければ null(絵の有無で決める) */
export function cropOf(who: Exclude<Who, 'narr'>, face: Face): Crop | null {
  return draft[who]?.[face] ?? ICON_CROPS[who]?.[face] ?? null;
}
