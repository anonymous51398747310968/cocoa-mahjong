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
  /** 相手の打牌の速さ。normal:1手0.8秒ほど fast:0.4秒ほど */
  cpuSpeed: 'normal' | 'fast';
  /** リーチのあと、引いた牌を自動で捨てるか(ツモやカンができるときは止まる) */
  riichiAuto: boolean;
  /** 対局中の補助の段階。full:フル light:ひかえめ none:なし */
  assistLevel: AssistLevel;
  /** カットインを出す場面。always:リーチとあがり win:あがりだけ off:出さない */
  cutin: 'always' | 'win' | 'off';
  /** 卓のまわりの顔枠の横に名前を出すか(会話の卓と対局の両方) */
  seatNames: boolean;
  /** 卓の影。fine:きれい(いままでの見た目) light:かるい(影を粗くして、スマホでの重さを抑える) */
  shadow: 'fine' | 'light';
  /** スマホを縦に持っているとき、舞台を 90 度回して横長に出すか */
  turnPortrait: boolean;
}

export type AssistLevel = 'full' | 'light' | 'none';

/** フリー対局の記録 */
export interface Records {
  /** 最後まで打った対局の数 */
  games: number;
  /** 順位ごとの回数(1位〜4位) */
  ranks: [number, number, number, number];
  /** あがった役と回数。キーは計算用ライブラリの役の名前(「立直」など) */
  yaku: Record<string, number>;
  /** あがった回数 */
  wins: number;
}

/** フリー対局で、前回選んだもの(次に開いたときの初期値) */
export interface FreeSetup {
  opponents: ('cocoa' | 'chino' | 'rize' | 'chiya' | 'sharo')[];
  length: 'tonpu' | 'hanchan';
  level: 'easy' | 'normal';
}

export interface SaveData {
  name: string;
  settings: Settings;
  /** 続きから始める場所。anchor は場面内の内容を照合する目印、at は実行時の命令番号。無ければ場面の頭から */
  progress: { chapter: string; scene: string; at?: number; anchor?: string } | null;
  cleared: string[];
  /** 章セレクトで、前の章を終えずに自分で開いた章(終えた章の cleared とは別。用語集と役一覧は cleared だけを見る) */
  unlocked: string[];
  read: Record<string, 1>;
  terms: string[];
  free: FreeSetup;
  records: Records;
}

const KEY = 'cocoa-mahjong-save-v1';

/** 名前を決めていないときの呼び名。名前を聞く欄にも、はじめから入れておく(作者の指定) */
export const DEFAULT_NAME = '俺';
/** 主人公の名前(決めていなければ DEFAULT_NAME) */
export const playerName = (): string => save.name || DEFAULT_NAME;

function defaults(): SaveData {
  return {
    name: '',
    settings: {
      textSpeed: 1, tileAssist: true, cocoaCall: 'ちゃん', sound: true, scoreFacing: 'me', tableView: 'near', cpuSpeed: 'normal',
      riichiAuto: true, assistLevel: 'full', cutin: 'always', seatNames: false, shadow: 'fine', turnPortrait: true,
    },
    progress: null,
    cleared: [],
    unlocked: [],
    read: {},
    terms: [],
    free: { opponents: ['cocoa', 'chino', 'rize'], length: 'tonpu', level: 'easy' },
    records: { games: 0, ranks: [0, 0, 0, 0], yaku: {}, wins: 0 },
  };
}

// 最後にこのタブで読めた、または保存できた内容。ほかのタブの更新を巻き戻さない。
let lastStored: string | null = null;
export const save: SaveData = load();

function load(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    lastStored = raw;
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...d,
      ...p,
      settings: { ...d.settings, ...(p.settings ?? {}) },
      read: p.read ?? {},
      cleared: p.cleared ?? [],
      unlocked: p.unlocked ?? [],
      terms: p.terms ?? [],
      free: { ...d.free, ...(p.free ?? {}) },
      records: { ...d.records, ...(p.records ?? {}), yaku: { ...(p.records?.yaku ?? {}) } },
    };
  } catch {
    return d;
  }
}

/** 起動時の容量チェック後も、既読データの増加などで保存できなくなることがある。 */
export let saveError: 'write' | 'conflict' | null = null;

export function persist(): void {
  try {
    const next = JSON.stringify(save);
    const current = localStorage.getItem(KEY);
    if (current !== lastStored && current !== next) {
      saveError = 'conflict';
      return;
    }
    if (current !== next) localStorage.setItem(KEY, next);
    lastStored = next;
    saveError = null;
  } catch {
    saveError = 'write';
  }
}

export function resetStory(): void {
  save.progress = null;
  persist();
}
