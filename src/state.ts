// セーブデータと設定。保存先はブラウザ内(localStorage)。

export type CallSuffix = 'ちゃん' | 'くん' | 'さん';

export interface Settings {
  textSpeed: number; // 0:おそい 1:ふつう 2:はやい 3:一瞬
  tileAssist: boolean; // 牌の補助表示
  cocoaCall: CallSuffix;
  sound: boolean;
  /** 対局の真ん中の表示で、点数をどちらに向けるか。me:すべて自分向き seat:それぞれの席向き */
  scoreFacing: 'me' | 'seat';
  /** 対局の卓の見え方。near:寄せて大きく whole:卓の全体 */
  tableView: 'near' | 'whole';
  /** 文字のかざり(お試し)。fonts.ts の FONT_SETS の id */
  fontSet: string;
}

export interface SaveData {
  name: string;
  settings: Settings;
  progress: { chapter: string; scene: string } | null;
  cleared: string[];
  read: Record<string, 1>;
  terms: string[];
}

const KEY = 'cocoa-mahjong-save-v1';

function defaults(): SaveData {
  return {
    name: '',
    settings: { textSpeed: 1, tileAssist: true, cocoaCall: 'ちゃん', sound: true, scoreFacing: 'me', tableView: 'near', fontSet: 'base' },
    progress: null,
    cleared: [],
    read: {},
    terms: [],
  };
}

export const save: SaveData = load();

function load(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...d,
      ...p,
      settings: { ...d.settings, ...(p.settings ?? {}) },
      read: p.read ?? {},
      cleared: p.cleared ?? [],
      terms: p.terms ?? [],
    };
  } catch {
    return d;
  }
}

export function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* 保存できない環境でも遊べるようにする */
  }
}

export function resetStory(): void {
  save.progress = null;
  persist();
}
