// 対局の補助(仕様書「補助機能」)。主人公の手と盤面から、次のものを数える。
// ・捨てるとテンパイになる牌と、そのときの待ち・見えていない枚数
// ・テンパイしているときの待ち、フリテンと役なしの注意
// ・今の手で狙える役の候補
// ・「ココアに聞く」のおすすめの一打と、その理由
// あがれるか(役があるか)は、計算用ライブラリの判定(Game.allow_hule)をそのまま使う。ここで役を判定しない。
import { Game, Util, type Board, type He, type Rule, type Shoupai } from '@kobalab/majiang-core';

export const norm = (p: string): string => p[0] + (p[1] === '0' ? '5' : p[1]);
export const isYaochu = (p: string): boolean => p[0] === 'z' || p[1] === '1' || p[1] === '9';

/** 牌の文字列('m123p0,z111=' など)に出てくる牌を数える。'_' や向きの印は数えない */
export function countTiles(str: string, into: Map<string, number>): void {
  for (const seg of str.split(',')) {
    let suit = '';
    for (const ch of seg) {
      if ('mpsz'.includes(ch)) suit = ch;
      else if (suit && ch >= '0' && ch <= '9') {
        const k = suit + (ch === '0' ? '5' : ch);
        into.set(k, (into.get(k) ?? 0) + 1);
      }
    }
  }
}

/** 見えている牌の数(自分の手、全員の捨て牌と鳴いた牌、ドラ表示)。ほかの人の伏せた手牌は '_' なので数えない */
export function visibleTiles(b: Board): Map<string, number> {
  const m = new Map<string, number>();
  for (let l = 0; l < 4; l++) {
    countTiles(b.shoupai[l].toString(), m);
    for (const p of (b.he[l] as unknown as { _pai: string[] })._pai) {
      if (!/[+=-]$/.test(p)) countTiles(p, m); // 鳴かれた牌は、鳴いた人の面子で数える
    }
  }
  for (const p of b.shan.baopai) countTiles(p, m);
  return m;
}

/** 牌の呼び方(「3のマンズ」「白」)。チュートリアルの言い方に合わせる */
export function tileLabel(p: string): string {
  const n = p[1] === '0' ? 5 : Number(p[1]);
  if (p[0] === 'z') return ['東', '南', '西', '北', '白', '發', '中'][n - 1];
  const suit = { m: 'マンズ', p: 'ピンズ', s: 'ソーズ' }[p[0] as 'm' | 'p' | 's'];
  return `${p[1] === '0' ? '赤い5' : n}の${suit}`;
}

/** 補助を数えるのに要る、主人公の席の様子 */
export interface AssistCtx {
  rule: Rule;
  board: Board;
  /** 自分の席(0:東 1:南 2:西 3:北) */
  seat: number;
  shoupai: Shoupai;
  he: He;
  /** ロンできる状態か(フリテンでない)。ライブラリの Player が持っている値 */
  nengRong: boolean;
}

export interface WaitInfo {
  /** 待ちの牌('m5' など。赤は区別しない) */
  tile: string;
  /** 自分から見えていない残りの枚数 */
  left: number;
  /** リーチなしでも、ロンしてよい役があるか */
  yakuRon: boolean;
  /** リーチなしでも、ツモったときに役があるか */
  yakuTsumo: boolean;
}

export interface TenpaiInfo {
  waits: WaitInfo[];
  /** フリテン(待ちの牌を自分で捨てている、または見逃した)。ロンはできず、ツモならあがれる */
  furiten: boolean;
  /** リーチしているか(リーチしていれば、どの待ちでも役がある) */
  riichi: boolean;
}

/** 13枚の手(鳴きを含む)の待ち。テンパイでなければ null */
export function waitsOf(ctx: AssistCtx, sp: Shoupai, seen = visibleTiles(ctx.board)): WaitInfo[] | null {
  // 14枚(手番)の手には待ちが無い。ライブラリの tingpai も null を返す
  if (sp._zimo || Util.xiangting(sp) !== 0) return null;
  const { rule, board, seat } = ctx;
  return (Util.tingpai(sp) ?? []).map((tile) => ({
    tile,
    left: Math.max(0, 4 - (seen.get(tile) ?? 0)),
    yakuRon: Game.allow_hule(rule, sp, tile + '=', board.zhuangfeng, seat, false, true),
    yakuTsumo: Game.allow_hule(rule, sp.clone().zimo(tile), null, board.zhuangfeng, seat, false, true),
  }));
}

/** いまの13枚の手がテンパイなら、その様子。フリテンは、ライブラリの見ている値をそのまま使う */
export function tenpaiNow(ctx: AssistCtx): TenpaiInfo | null {
  const waits = waitsOf(ctx, ctx.shoupai);
  if (!waits) return null;
  return { waits, furiten: !ctx.nengRong, riichi: ctx.shoupai.lizhi };
}

export interface DiscardHint {
  /** 捨てる牌(返事の書き方。引いた牌は '_' 付き) */
  p: string;
  waits: WaitInfo[];
  /** その牌を捨てたあとフリテンになるか(待ちの牌が自分の捨て牌にある) */
  furiten: boolean;
}

/** 自分の番(14枚)で、捨てるとテンパイになる牌。dapai は捨てられる牌(返事の書き方) */
export function tenpaiDiscards(ctx: AssistCtx, dapai: string[]): DiscardHint[] {
  const seen = visibleTiles(ctx.board);
  const out: DiscardHint[] = [];
  const done = new Set<string>();
  for (const p of dapai) {
    const key = p.replace('_', '');
    if (done.has(key)) continue;
    done.add(key);
    const after = ctx.shoupai.clone().dapai(key);
    const waits = waitsOf(ctx, after, seen);
    if (!waits) continue;
    const furiten = waits.some((w) => ctx.he.find(w.tile) || norm(key) === w.tile);
    out.push({ p, waits, furiten });
  }
  return out;
}

// ---- 狙える役の候補 ----

export interface YakuHint {
  name: string;
  /** もうそろっている(役牌の3枚など) */
  done?: boolean;
}

const WIND_NAMES = ['東', '南', '西', '北'];

/** 今の手で狙えそうな役(多くて4つ)。鳴いていて候補が無ければ空 */
export function yakuHints(ctx: AssistCtx): YakuHint[] {
  const str = ctx.shoupai.toString();
  const [conc, ...melds] = str.split(',');
  const all = new Map<string, number>();
  countTiles(str, all);
  const hidden = new Map<string, number>();
  countTiles(conc, hidden);
  const menzen = ctx.shoupai.menqian;
  const out: YakuHint[] = [];

  // 役牌: 三元牌、場の風、自分の風が2枚以上
  const yakuhai: [string, string][] = [['z5', '白'], ['z6', '發'], ['z7', '中']];
  const zf = ctx.board.zhuangfeng;
  yakuhai.push([`z${zf + 1}`, WIND_NAMES[zf]]);
  if (ctx.seat !== zf) yakuhai.push([`z${ctx.seat + 1}`, WIND_NAMES[ctx.seat]]);
  for (const [k, name] of yakuhai) {
    const n = all.get(k) ?? 0;
    if (n >= 2) out.push({ name: `役牌 ${name}`, done: n >= 3 });
  }

  // タンヤオ: 鳴いた牌に1・9・字牌が無く、手の中の1・9・字牌が2枚まで
  const meldYaochu = melds.some((m) => {
    const t = new Map<string, number>();
    countTiles(m, t);
    return [...t.keys()].some(isYaochu);
  });
  let yaochu = 0;
  for (const [k, n] of hidden) if (isYaochu(k)) yaochu += n;
  if (!meldYaochu && yaochu <= 2) out.push({ name: 'タンヤオ' });

  // ホンイツ・チンイツ: 1つの種類(と字牌)にほぼそろっている
  const bySuit = { m: 0, p: 0, s: 0, z: 0 };
  for (const [k, n] of all) bySuit[k[0] as keyof typeof bySuit] += n;
  const top = (['m', 'p', 's'] as const).reduce((a, b) => (bySuit[b] > bySuit[a] ? b : a));
  const other = bySuit.m + bySuit.p + bySuit.s - bySuit[top];
  if (other <= 2 && bySuit[top] >= 7) out.push({ name: bySuit.z === 0 ? 'チンイツ' : 'ホンイツ' });

  // トイトイ: 同じ牌の組が4つ以上で、チーをしていない
  const chi = melds.some((m) => !/^[mpsz](\d)\1\1/.test(m.replace(/0/g, '5')));
  let pairs = 0;
  for (const n of hidden.values()) if (n >= 2) pairs++;
  if (!chi && pairs + melds.length >= 4) out.push({ name: 'トイトイ' });

  // チートイツ: 鳴いていなくて、ペアが5組以上
  if (menzen && [...hidden.values()].filter((n) => n >= 2).length >= 5) out.push({ name: 'チートイツ' });

  // 三色同順・イッツー: 形の大部分ができている
  const has = (k: string): boolean => (all.get(k) ?? 0) > 0;
  for (let n = 1; n <= 7; n++) {
    let c = 0;
    for (const s of ['m', 'p', 's']) for (let d = 0; d < 3; d++) if (has(s + (n + d))) c++;
    if (c >= 7) {
      out.push({ name: '三色同順' });
      break;
    }
  }
  for (const s of ['m', 'p', 's']) {
    let c = 0;
    for (let n = 1; n <= 9; n++) if (has(s + n)) c++;
    if (c >= 7) {
      out.push({ name: 'イッツー' });
      break;
    }
  }

  // リーチ: 鳴いていなければ、いつでも狙える。リーチしていれば先頭に
  if (ctx.shoupai.lizhi) out.unshift({ name: 'リーチ', done: true });
  else if (menzen) out.push({ name: 'リーチ' });
  return out.slice(0, 4);
}

// ---- ココアに聞く ----

export interface Advice {
  /** おすすめの牌(返事の書き方)。ツモをすすめるときなどは null */
  p: string | null;
  text: string;
}

/** リーチした人に対する、牌の危なさ。0 は安全(その人が捨てた牌) */
function danger(b: Board, p: string, seats: number[], seen: Map<string, number>): number {
  let worst = 0;
  const k = norm(p);
  for (const l of seats) {
    const he = b.he[l];
    if (he.find(k)) continue;
    let v: number;
    if (k[0] === 'z') v = (seen.get(k) ?? 0) >= 2 ? 1 : 2;
    else {
      const n = Number(k[1]);
      const suji = (n > 3 && he.find(k[0] + (n - 3))) || (n < 7 && he.find(k[0] + (n + 3)));
      v = suji ? 1.5 : n === 1 || n === 9 ? 2 : 3;
    }
    worst = Math.max(worst, v);
  }
  return worst;
}

/**
 * おすすめの一打。dapai は捨てられる牌、riichi はリーチして捨てられる牌、tsumo はツモであがれるか。
 * names は席(l)ごとの名前。おすすめの牌は、かならず dapai の中から選ぶ
 */
export function advise(ctx: AssistCtx, opts: { dapai: string[]; riichi: string[]; tsumo: boolean }, names: string[]): Advice {
  const sp = ctx.shoupai;
  if (opts.tsumo) return { p: null, text: 'ツモであがれるよ！\n「ツモ」を押してね！' };
  if (!opts.dapai.length) return { p: null, text: 'うーん、いまは捨てられる牌がないみたい。' };
  if (sp.lizhi) return { p: opts.dapai[0], text: 'リーチしたあとは\n引いた牌をそのまま捨てよう！' };

  const seen = visibleTiles(ctx.board);
  const hidden = new Map<string, number>();
  countTiles(sp.toString().split(',')[0], hidden);
  const list = [...new Set(opts.dapai)].map((p) => {
    const key = p.replace('_', '');
    const after = sp.clone().dapai(key);
    const x = Util.xiangting(after);
    const n = Util.tingpai(after).reduce((a, t) => a + Math.max(0, 4 - (seen.get(t) ?? 0)), 0);
    return { p, key, after, x, n, yaochu: isYaochu(key) ? 1 : 0 };
  });
  list.sort((a, b) => a.x - b.x || b.n - a.n || b.yaochu - a.yaochu);

  // リーチされていて、あがりまで遠ければ守る
  const threats = [0, 1, 2, 3].filter((l) => l !== ctx.seat && ctx.board.shoupai[l].lizhi);
  if (threats.length && Util.xiangting(sp) >= 2) {
    const safe = list
      .map((c) => ({ ...c, d: danger(ctx.board, c.key, threats, seen) }))
      .sort((a, b) => a.d - b.d || a.x - b.x || b.n - a.n)[0];
    const who = threats.length === 1 ? names[threats[0]] : 'リーチした人';
    const t = tileLabel(safe.key);
    if (who === '私') {
      return safe.d === 0
        ? { p: safe.p, text: `えへへ、私がリーチ中だよ！\n${t}は私が捨てた牌だから\n私にはロンされないよ〜。` }
        : { p: safe.p, text: `えへへ、私がリーチ中だよ！\n${t}ならほかの牌よりは\nあたりにくいはず！` };
    }
    return safe.d === 0
      ? { p: safe.p, text: `${who}がリーチしてるから守ろう！\n${t}は${who}が捨てた牌だから\n${who}にはロンされないよ。` }
      : { p: safe.p, text: `${who}がリーチしてるから守ろう！\n${t}ならほかの牌よりは\nあたりにくいはずだよ。` };
  }

  const best = list[0];
  const t = tileLabel(best.key);
  if (best.x === 0) {
    const waits = waitsOf(ctx, best.after, seen) ?? [];
    const left = waits.reduce((a, w) => a + w.left, 0);
    const waitNames = waits.slice(0, 3).map((w) => tileLabel(w.tile)).join('、') + (waits.length > 3 ? 'など' : '');
    const lines = [`${t}を捨てるとテンパイ！`, `待ちは${waitNames}だよ。`];
    const anyYaku = waits.some((w) => w.yakuRon);
    // left は、自分から見えていない枚数(山に残っているとは限らない)
    lines.push(`見えていない待ちは${left}枚。`);
    // ひとこと足すときは行を分ける(1行に入れると吹き出しの幅で途中から折り返す)
    if (opts.riichi.includes(best.p)) lines.push(anyYaku ? 'リーチもかけられるね！' : '役がないからリーチしよう！');
    else if (!waits.some((w) => w.yakuTsumo)) lines.push('役がないからあがれないよ。');
    return { p: best.p, text: lines.join('\n') };
  }
  const k = norm(best.key);
  if ((hidden.get(k) ?? 0) === 1) {
    if (k[0] === 'z') return { p: best.p, text: `${t}はほかの牌とつながらないから\n先に手放しちゃおう！` };
    const n = Number(k[1]);
    let near = 0;
    for (let d = -2; d <= 2; d++) if (d && n + d >= 1 && n + d <= 9) near += hidden.get(k[0] + (n + d)) ?? 0;
    if (!near) return { p: best.p, text: `${t}はほかの牌と離れてるから\n手放しちゃおう！` };
  }
  return { p: best.p, text: `${t}を捨てるのがおすすめだよ！\nほしい牌が一番たくさん残るよ。` };
}
