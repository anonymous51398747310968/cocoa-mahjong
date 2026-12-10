// シナリオの命令と、書きやすくするための短い関数。
import type { Sfx } from './audio';

export type Who = 'cocoa' | 'chino' | 'rize' | 'chiya' | 'sharo' | 'tippy' | 'narr';
export type Face = 'normal' | 'smile' | 'surprise' | 'trouble' | 'proud';
export type Emote = 'sweat' | 'bang' | 'question' | 'note' | 'heart' | 'sparkle' | 'dots';
export type Pos = 'left' | 'center' | 'right';

export interface SayOpt {
  face?: Face;
  emote?: Emote;
  jump?: boolean;
  shake?: boolean;
  sfx?: Sfx;
}

/**
 * 3Dの卓の演出の名前(three() の1つめ)。ここに無い名前は型チェックで止まる。
 * 足すときは、ここと table.ts の act() の両方に書く(片方だけだと型チェックで止まる)
 */
export const THREE_ACTS = [
  'box', 'boxOpen', 'boxLook', 'boxPick', 'mat', 'lay', 'arrange', 'label', 'focus', 'hl', 'clear', 'tableau',
  // 場(第3章から)
  'fieldPrep', 'field', 'deal', 'draw', 'discard', 'meld', 'rinshan', 'ron', 'dora', 'uradora', 'round', 'wall', 'view', 'arrows', 'riichi', 'riichiBack', 'pondHl', 'scores',
] as const;
export type ThreeAct = (typeof THREE_ACTS)[number];
/**
 * 卓を隠したまま(mode3d が off のあいだ)呼んでよい演出。動きが無く、すぐ終わるものだけ。
 * ほかの演出は、卓が隠れているあいだは動きが進まず、終わるのを待つと先へ進めなくなる(check:text が確かめる)
 */
export const THREE_HIDDEN_OK: readonly ThreeAct[] = ['box', 'mat', 'fieldPrep'];

export type Cmd =
  | ({ t: 'say'; who: Who; text: string } & SayOpt)
  | { t: 'choice'; options: { label: string; then: Cmd[] }[] }
  | { t: 'quiz'; options: { label: string; ok?: boolean }[]; hint: Cmd[] }
  | { t: 'show'; who: Who; pos: Pos; face?: Face; from?: 'left' | 'right' }
  | { t: 'hide'; who: Who }
  | { t: 'clearChars' }
  | { t: 'sfx'; name: Sfx }
  | { t: 'shake' }
  /** 小物を見せる。held を書くと、そのキャラが胸の前で持つ。書かなければ、主人公の目の前(画面の下の中央)に置く */
  | { t: 'prop'; kind: string | null; held?: Who }
  | { t: 'fade'; dir: 'out' | 'in' }
  | { t: 'wait'; ms: number }
  | { t: 'three'; act: ThreeAct; args?: unknown; nowait?: boolean }
  | { t: 'mode3d'; on: boolean }
  /**
   * 卓のまわりの顔枠。winds は席ごとの風(席は 0:自分 1:右 2:向かい 3:左、風は 0:東 1:南 2:西 3:北。東が親)、
   * turn は番の人の席。書かなければ今のまま、null で消す
   */
  | { t: 'seats'; on: boolean; winds?: number[] | null; turn?: number | null; members?: [Who, Who, Who] }
  | { t: 'assist'; mode: 'hide' | 'restore' }
  /** 卓の牌を選ばせる。target は牌の種類。at を書くと場所で決める(書き方は table.ts の TileSel) */
  | { t: 'pick'; prompt: string; target: string[]; at?: string[]; hint: Cmd[] }
  | { t: 'term'; id: string }
  | { t: 'scene'; id: string; setup?: Cmd[] }
  | { t: 'card'; main: string; sub?: string }
  | { t: 'bg'; name: string }
  | { t: 'bgm'; name: string };

export interface Chapter {
  id: string;
  title: string;
  /** 本編か応用編か(省くと本編) */
  group?: 'main' | 'adv';
  /** 章を終えたときに用語集へ添える用語(まとめには入れない用語) */
  extraTerms?: string[];
  script: Cmd[];
}

export const say = (who: Who, text: string, o: SayOpt = {}): Cmd => ({ t: 'say', who, text, ...o });
export const n = (text: string, o: SayOpt = {}): Cmd => say('narr', text, o);
export const cocoa = (text: string, o: SayOpt = {}): Cmd => say('cocoa', text, o);
export const chino = (text: string, o: SayOpt = {}): Cmd => say('chino', text, o);
export const rize = (text: string, o: SayOpt = {}): Cmd => say('rize', text, o);
export const chiya = (text: string, o: SayOpt = {}): Cmd => say('chiya', text, o);
export const sharo = (text: string, o: SayOpt = {}): Cmd => say('sharo', text, o);
export const tippy = (text: string, o: SayOpt = {}): Cmd => say('tippy', text, o);

export const show = (who: Who, pos: Pos, face?: Face, from?: 'left' | 'right'): Cmd => ({ t: 'show', who, pos, face, from });
export const hide = (who: Who): Cmd => ({ t: 'hide', who });
export const se = (name: Sfx): Cmd => ({ t: 'sfx', name });
export const wait = (ms: number): Cmd => ({ t: 'wait', ms });
/** 背景を切り替える(rabbithouse / festival) */
export const bg = (name: string): Cmd => ({ t: 'bg', name });
/** 小物を出す(held: 持っているキャラ)。消すときは prop(null) */
export const prop = (kind: string | null, held?: Who): Cmd => ({ t: 'prop', kind, held });
/** 卓のまわりの顔枠に、席の風(東南西北)と番の印を出す。members は [右, 向かい, 左] の席のキャラ */
export const seatMarks = (winds?: number[] | null, turn?: number | null, members?: [Who, Who, Who]): Cmd => ({ t: 'seats', on: true, winds, turn, members });
export const three = (act: ThreeAct, args?: unknown, nowait = false): Cmd => ({ t: 'three', act, args, nowait });
/** 自動セーブの区切り。setup は「つづきから」でここから再開するときだけ実行する */
export const scene = (id: string, setup: Cmd[] = []): Cmd => ({ t: 'scene', id, setup });
export const term = (id: string): Cmd => ({ t: 'term', id });
export const choice = (...options: [string, Cmd[]][]): Cmd => ({
  t: 'choice',
  options: options.map(([label, then]) => ({ label, then })),
});
/** 正解のある選択クイズ。正解の選択肢は先頭に「◎」を付けて書く。 */
export const quiz = (labels: string[], hint: Cmd[]): Cmd => ({
  t: 'quiz',
  options: labels.map((l) => (l.startsWith('◎') ? { label: l.slice(1), ok: true } : { label: l })),
  hint,
});
export const pick = (prompt: string, target: string[], hint: Cmd[]): Cmd => ({ t: 'pick', prompt, target, hint });
/** 場所で答えを決める牌えらび。'0/2'(1列目の3組目)のように書くと、その組のどの牌でも正解 */
export const pickAt = (prompt: string, at: string[], hint: Cmd[]): Cmd => ({ t: 'pick', prompt, target: [], at, hint });
