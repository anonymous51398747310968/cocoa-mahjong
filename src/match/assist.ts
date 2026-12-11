// 対局の補助(仕様書「補助機能」)。主人公の手と盤面から、次のものを数える。
// ・捨てるとテンパイになる牌と、そのときの待ち・見えていない枚数
// ・テンパイしているときの待ち、フリテンと役なしの注意
// ・今の手で狙える役の候補
// ・「ココアに聞く」のおすすめ(捨てる牌、リーチ・ツモ・カン、ロン・ポン・チー・カンをするか)と、その理由
// あがれるか(役があるか)は、計算用ライブラリの判定(Game.allow_hule)をそのまま使う。ここで役を判定しない。
import { Game, Util, type Board, type He, type Rule, type Shoupai } from '@kobalab/majiang-core';
import type { CallOptions } from './seat';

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
  doubleRiichi?: boolean;
  /**
   * 席(l)ごとの、その人のリーチのあとに、だれかが捨てた牌(赤は区別しない)。
   * リーチした人は、見逃すとその局はずっとロンできないので、その人にはもうロンされない。無ければ、数えない
   */
  passed?: ReadonlySet<string>[];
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
export function yakuHints(ctx: AssistCtx, sp: Shoupai = ctx.shoupai): YakuHint[] {
  const str = sp.toString();
  // 鳴いた直後の末尾のカンマは打牌待ちの印。空の面子をチーと判定しない。
  const [conc, ...melds] = str.replace(/,$/, '').split(',');
  const all = new Map<string, number>();
  countTiles(str, all);
  const hidden = new Map<string, number>();
  countTiles(conc, hidden);
  const menzen = sp.menqian;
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
  if (sp.lizhi) out.unshift({ name: 'リーチ', done: true });
  else if (menzen) out.push({ name: 'リーチ' });
  return out.slice(0, 4);
}

// ---- ココアに聞く ----
//
// 考え方(強さより、教わったことに沿った分かりやすさを優先する):
// ・あがりまでの距離が近くなる牌を選ぶ。同じなら、ほしい牌(あがりに近づく牌)が多く見えていないほう
// ・ほしい牌の数がほぼ同じなら、ドラ・赤ドラと、2枚ある役牌を残す(1枚だけの字牌のドラは、あと1枚でテンパイの手では、ほしい牌を減らしてまでは残さない)。赤い5とふつうの5の両方を捨てられるときは、赤は候補にしない
// ・ほしい牌の数に大きな差があって、ドラ・赤ドラを捨てるほうをすすめるときは、ドラだと言ったうえですすめる(fastDora、fastAka。2026-12-09 作者の答え)
// ・鳴いている手は、役の道が残る牌を選ぶ
// ・テンパイにできるなら、待ちが見えていないもの、フリテンでないもの、役がある(かリーチできる)ものを先に
// ・リーチされていて、あがりまで遠ければ守る。近ければ攻めるが、同じくらいなら安全な牌から
// ・安全な順は、リーチした人が捨てた牌とリーチのあとにだれかが捨てた牌 → 2枚以上見えている字牌 → スジ → 1・9と字牌 → 片側だけのスジ → そのほか。
//   スジは、4・5・6なら両側(1と7、2と8、3と9)が要る。リーチのあとにだれかが捨てた牌も、スジの手がかりに数える(応用編で教える内容と同じ。docs/OUYOU.md)
// 返事には、選んだ理由(reason)を付ける。セリフは理由ごとに LINES から選ぶ(理由と文がずれないように)

export type AdviceReason =
  | 'tsumo' | 'none' | 'afterRiichi' | 'kan'
  | 'foldSafe' | 'foldPassed' | 'foldHonor' | 'foldSuji' | 'foldRisky' | 'foldLate' | 'pushSafe' | 'pushPassed' | 'push'
  | 'tenpai' | 'dama' | 'deadWait' | 'tenpaiNoYaku'
  | 'honor' | 'honorYaku' | 'loneDora' | 'fastDora' | 'fastAka' | 'isolated' | 'edge' | 'widest' | 'keepDora' | 'keepAka' | 'keepYakuhai' | 'keepYaku' | 'tanyao' | 'weakPair' | 'tie'
  | 'ron' | 'ronLead' | 'ronShort' | 'ronTie' | 'ponYakuhai' | 'callTenpai' | 'callTenpaiLate' | 'callAdvance' | 'callForYaku' | 'kanYes'
  | 'callNoYaku' | 'callNoYakuOpen' | 'callNoGain' | 'callFold' | 'callKeepRiichi' | 'callKeepMenzen' | 'kanNo';

export interface Advice {
  /** おすすめの牌(返事の書き方)。牌ではなくボタンをすすめるときは null */
  p: string | null;
  /** おすすめのボタン(自分の番の「ツモ」「リーチ」「カン」) */
  act?: 'tsumo' | 'riichi' | 'gang';
  text: string;
  reason: AdviceReason;
}

export interface CallAdvice {
  /** おすすめ(パスも含む) */
  pick: 'ron' | 'pon' | 'chi' | 'kan' | 'pass';
  /** 鳴くなら、その面子(返事の書き方) */
  meld?: string;
  text: string;
  reason: AdviceReason;
}

/**
 * 理由ごとのセリフ(ココアの口調)。同じ理由でも言い方をいくつか持ち、場面ごとに替える。
 * {t} 捨てる牌、{who} リーチした人、{d} 残す牌、{y} 役の名前、{n} 枚数、{c} 鳴きの名前、{use} 手から出す牌。
 * 1行は全角22字まで(吹き出しの幅)、多くて4行。言葉は用語集にあるものだけを使う。
 * 「残り」は山の数の言い方なので、待ちやほしい牌の数は「見えていない」と言う
 */
export const LINES: Record<AdviceReason, string[]> = {
  tsumo: ['ツモであがれるよ！\n「ツモ」を押してね！', 'やったね、あがりの形だよ！\n「ツモ」を押そう！'],
  none: ['うーん、いまは\n捨てられる牌がないみたい。'],
  afterRiichi: ['リーチしたあとは\n引いた牌をそのまま捨てよう！', 'リーチ中は手を変えられないよ。\n引いた牌を捨てて、あがりを待とう！'],
  kan: ['カンができるよ！\nドラが1枚ふえて、\nもう1枚引けるんだ。', '同じ牌が4枚そろったね！\n「カン」を押すと、ドラがふえるよ。'],
  foldSafe: ['{who}がリーチしてるから守ろう！\n{t}は{who}が捨てた牌だから\n{who}にはロンされないよ。', '{who}のリーチが来てるね。\n{t}なら、{who}が自分で\n捨ててるから安心だよ。'],
  foldPassed: ['{who}がリーチしてるから守ろう！\n{t}は、リーチのあとに捨てられて\nロンされなかった牌だから安心だよ。', '{who}のリーチが来てるね。\n{t}は、リーチのあとに\nもう捨てられてる牌だから\nロンされないよ。'],
  foldHonor: ['{who}がリーチしてるから守ろう！\n{t}はもう何枚も見えてるから\nあたりにくいはずだよ。'],
  foldSuji: ['{who}がリーチしてるから守ろう！\n{t}ならほかの牌よりは\nあたりにくいはずだよ。'],
  foldRisky: ['{who}がリーチしてるから守りたいけど\n安全な牌がないみたい…。\n{t}がいちばんましかな。'],
  foldLate: ['{who}がリーチしてるね。\nあと少しだけど、山がもう少ないし、\nあがっても点数が低そうだよ。\n{t}を捨てて守ろう！'],
  pushSafe: ['{who}がリーチしてるね。\n{t}は{who}が捨てた牌だから\n安心して捨てられるよ！'],
  pushPassed: ['{who}がリーチしてるね。\n{t}は、リーチのあとに\nもう捨てられてる牌だから\n安心して捨てられるよ！'],
  push: ['{who}がリーチしてるけど\nあがりが近いから攻めよう！\n{t}を捨ててね。', '{who}のリーチはこわいけど\nこっちもあと少し！\n{t}を捨てて勝負だよ！'],
  tenpai: ['{t}を捨てるとテンパイ！'],
  // テンパイのセリフに足す1行(リーチをすすめないとき)。22字ちょうどの言い方があるので、足すときは字数を数える
  dama: ['あがれば1位で終わり！リーチはなしでいいよ。', '1位で役もあるから、リーチはなしでいいよ。'],
  deadWait: ['テンパイにできるけど、待ちの牌が\nもう全部見えちゃってるよ。\n{t}を捨てて、待ちを変えよう！'],
  tenpaiNoYaku: ['テンパイにできるけど\n役がないとあがれないよ。\n{t}を捨てて\n{y}をねらおう！'],
  honor: ['{t}はほかの牌とつながらないから\n先に手放しちゃおう！', '{t}は1枚だけだね。\n字牌は同じ牌でしかそろわないから\n先に捨てよう！'],
  honorYaku: ['{t}は役牌だけど、1枚だけだね。\nほかの牌を残したほうが\nあがりに近いよ。'],
  loneDora: ['{t}はドラだけど、1枚だけだね。\nあがりが近いから\nここは手放しちゃおう！'],
  fastDora: ['{t}はドラだけど、\nこれを捨てると、ほしい牌が\nいちばん多くなるよ。', 'ドラはもったいないけど、\n{t}を捨てると、\nほしい牌がいちばん多いんだ。'],
  fastAka: ['{t}は赤ドラだけど、\nこれを捨てると、ほしい牌が\nいちばん多くなるよ。', '赤ドラはもったいないけど、\n{t}を捨てると、\nほしい牌がいちばん多いんだ。'],
  isolated: ['{t}はほかの牌と離れてるから\n手放しちゃおう！', '{t}のまわりの牌がないね。\nつながりにくいから捨てよう！'],
  edge: ['{t}ははしっこの牌で\nつながりにくいから、手放そう！', '1と9は順子になりにくいんだ。\n{t}を捨てよう！'],
  widest: ['{t}を捨てるのがおすすめだよ！\nほしい牌が一番たくさんになるよ。', '{t}を捨てよう！\nあがりに近づく牌が、\n見えていないだけで{n}枚あるよ。', '{t}がいらないかな。\nこれを捨てると、ほしい牌が\nいちばん多くなるんだ。'],
  keepDora: ['{t}を捨てよう！\n{d}はドラだから\n大事に持っておこうね。', '{d}はドラだよ！\n残しておきたいから\n{t}を捨てよう。'],
  keepAka: ['{t}を捨てよう！\n{d}は赤ドラだから\n大事に持っておこうね。', '{d}は赤ドラだよ！\n持ってるだけで点が上がるから\n{t}のほうを捨てよう。'],
  keepYakuhai: ['{t}を捨てよう！\n{d}は3枚そろうと役になるから\n残しておこうね。', '{d}は役牌だよ。\nもう1枚来たら役になるから\n{t}を捨てよう！'],
  keepYaku: ['{t}を捨てよう！\n{d}を捨てると\n役がなくなっちゃうよ。', '鳴いたあとは役が大事！\n{y}をねらえるように\n{t}を捨てよう。'],
  tanyao: ['{t}を捨てて\nタンヤオをねらおう！', 'タンヤオが見えてきたね。\n1・9・字牌はいらないから\n{t}を捨てよう！'],
  weakPair: ['{t}か{d}を捨てると、\nほしい牌がいちばん多くなるよ。\n{t}を捨ててみよう！', '{t}と{d}は、\nどっちを捨てても、ほしい牌が\nいちばん多くなるよ。\n{t}にしよう！'],
  tie: ['{t}がおすすめかな。\nほしい牌の数は、ほかの牌と\n同じくらいだよ。', 'うーん、迷うね！\nどれも同じくらいだけど\n{t}を捨ててみよう。'],
  ron: ['ロンであがれるよ！\n「ロン」を押してね！', 'それ、あがりの牌だよ！\n「ロン」を押そう！'],
  ronLead: ['ロンできるよ！\n自分だけがロンすると、\n2位に{n}点差で1位だよ！\n（一発・裏ドラを除く目安だよ）'],
  ronShort: ['ロンできるよ！\n自分だけがロンすると、\n1位とはまだ{n}点差だよ。\n（一発・裏ドラを除く目安だよ）'],
  ronTie: ['ロンできるよ！\n自分だけがロンすると、\n1位の人と同点だよ。\n（一発・裏ドラを除く目安だよ）'],
  ponYakuhai: ['ポンしよう！\n{t}が3枚そろって、役になるよ。', '{t}は役牌だよ！\nポンすれば、それだけで役がつくんだ。'],
  callTenpai: ['{c}するとテンパイだよ！\n役もあるから、あがれるね。', '{c}しよう！\nテンパイになって、役もつくよ。'],
  callTenpaiLate: ['山が少なくなってきたね。\n{c}して、テンパイにしておこう！'],
  callAdvance: ['{c}しよう！\nあがりに一歩近づくよ。', 'もう鳴いてるから、どんどんいこう！\n{c}すると、あがりに近づくよ。'],
  callForYaku: ['{c}して、{y}をねらおう！', '{y}が見えてるね。\n{c}して、早くあがっちゃおう！'],
  kanYes: ['カンしよう！\nドラが1枚ふえるよ。'],
  callNoYaku: ['鳴くとリーチができなくなって\n役がなくなっちゃうよ。\nここはパスしよう！', 'いまは鳴かないほうがいいよ。\n鳴いたあとにつく役が\n見あたらないんだ。'],
  callNoYakuOpen: ['鳴いても役がつかないよ。\nここはパスして、\n役になる牌を待とう！'],
  callNoGain: ['鳴いても、あがりには\n近づかないよ。パスしよう！', 'この牌はもらわなくて大丈夫。\nパスで次を待とう！'],
  callFold: ['{who}がリーチしてるから\n鳴かずに守ろう！\nパスがおすすめだよ。'],
  callKeepRiichi: ['鳴かなくてもテンパイが近いよ。\nパスして、リーチをねらおう！', 'あと少しで自分でそろいそう！\n鳴かずに、リーチをねらおう。'],
  callKeepMenzen: ['鳴かずに、リーチを\nねらうのがおすすめだよ。', 'まだ急がなくて大丈夫。\nパスして、自分でそろえていこう！'],
  kanNo: ['カンはしなくていいかな。\nリーチができなくなっちゃうよ。', 'ここはパスしよう！\nカンすると、手が見えちゃうからね。'],
};

/** リーチしているのがココアのとき(「私」)の言い方。無い理由は LINES を使う */
export const LINES_ME: Partial<Record<AdviceReason, string[]>> = {
  foldSafe: ['えへへ、私がリーチ中だよ！\n{t}は私が捨てた牌だから\n私にはロンされないよ〜。'],
  foldPassed: ['えへへ、私がリーチ中だよ！\n{t}は、リーチのあとに\nもう捨てられてる牌だから\n私にはロンされないよ〜。'],
  foldHonor: ['えへへ、私がリーチ中だよ！\n{t}はもう何枚も見えてるから\nあたりにくいはず！'],
  foldSuji: ['えへへ、私がリーチ中だよ！\n{t}ならほかの牌よりは\nあたりにくいはず！'],
  foldRisky: ['えへへ、私がリーチ中だよ！\n安全な牌はないみたいだね…。\n{t}がいちばんましかな。'],
  foldLate: ['えへへ、私がリーチ中だよ！\nあと少しだけど、山がもう少ないし、\nあがっても点数が低そうだね。\n{t}を捨てて守るのがおすすめ！'],
  pushSafe: ['えへへ、私がリーチ中だよ！\n{t}は私が捨てた牌だから\n安心して捨てられるよ〜。'],
  pushPassed: ['えへへ、私がリーチ中だよ！\n{t}は、リーチのあとに\nもう捨てられてる牌だから\n安心して捨てられるよ〜。'],
  push: ['私がリーチ中だけど、\n{n2}もあがりが近いね！\n{t}を捨てて勝負だよ！'],
  callFold: ['えへへ、私がリーチ中だよ！\n鳴かずに守るのが\nおすすめかな〜。'],
};

/** テンパイのセリフに足す行 */
export const TENPAI_LINES = {
  waits: '待ちは{w}だよ。',
  left: '見えていない待ちは{n}枚。',
  riichiToo: ['リーチもかけられるね！', 'リーチすると点が上がるよ！'],
  riichiNeed: '役がないからリーチしよう！',
  noYaku: '役がないからあがれないよ。',
  tsumoOnly: 'ロンはできないけど、ツモならあがれるよ！',
  furiten: 'でもフリテンだからロンできないよ。',
};

/**
 * 待ちを言う行。同じ種類の数牌はまとめる(「1・4・7のマンズ」)。
 * 1行(全角22字)に入らないときは、区切りで2行に分ける
 */
export function waitsLine(tiles: string[]): string {
  const groups: string[] = [];
  for (const s of ['m', 'p', 's'] as const) {
    const ns = [...new Set(tiles.filter((p) => p[0] === s).map((p) => (p[1] === '0' ? '5' : p[1])))].sort();
    if (ns.length) groups.push(`${ns.join('・')}の${{ m: 'マンズ', p: 'ピンズ', s: 'ソーズ' }[s]}`);
  }
  const zs = [...new Set(tiles.filter((p) => p[0] === 'z'))].sort().map(tileLabel);
  if (zs.length) groups.push(zs.join('・'));
  const one = fill(TENPAI_LINES.waits, { w: groups.join('、') });
  if (Array.from(one).length <= 22 || groups.length < 2) return one;
  const cut = Math.ceil(groups.length / 2);
  return fill(TENPAI_LINES.waits, { w: groups.slice(0, cut).join('、') + '、\n' + groups.slice(cut).join('、') });
}

/** 補助のセリフに出てくる字(先に読ませておくために使う) */
export function adviceGlyphs(): string {
  const all = [...Object.values(LINES).flat(), ...Object.values(LINES_ME).flat(), ...Object.values(TENPAI_LINES).flat()];
  return all.join('') + '東南西北白發中赤い0123456789のマンズピンソー、など・ポンチーカンをと使うのはだよ。()役牌タンヤオチンイツホンイツトイトイチートイツイッツー三色同順リーチ人した';
}

function fill(tpl: string, v: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
}

/** 理由のセリフを1つ選ぶ。seed が同じなら同じ文(同じ場面で聞き直しても、文が変わらないように) */
function line(reason: AdviceReason, v: Record<string, string | number>, seed: number): string {
  const me = v.who === '私' ? LINES_ME[reason] : undefined;
  const list = me ?? LINES[reason];
  return fill(list[Math.abs(seed) % list.length], v);
}

/**
 * リーチした人(席 l)に、その牌がもうロンされないわけ。
 * 'he' はその人が自分で捨てた牌、'passed' はその人のリーチのあとにだれかが捨てた牌。どちらでもなければ null
 */
function goneFor(ctx: AssistCtx, l: number, k: string): 'he' | 'passed' | null {
  if (ctx.board.he[l].find(k)) return 'he';
  return ctx.passed?.[l]?.has(k) ? 'passed' : null;
}

/**
 * リーチした人に対する、牌の危なさ(何人かいれば、いちばん危ない人に合わせる)。
 * 0 安全(その人が捨てた牌、リーチのあとにだれかが捨てた牌) / 1 2枚以上見えている字牌 / 1.5 スジ /
 * 2 1・9と、1枚しか見えていない字牌 / 2.5 片側だけのスジ(4・5・6) / 3 そのほか
 */
function danger(ctx: AssistCtx, p: string, seats: number[], seen: Map<string, number>): number {
  let worst = 0;
  const k = norm(p);
  for (const l of seats) {
    if (goneFor(ctx, l, k)) continue;
    let v: number;
    if (k[0] === 'z') v = (seen.get(k) ?? 0) >= 2 ? 1 : 2;
    else {
      const n = Number(k[1]);
      const lo = n > 3 && !!goneFor(ctx, l, k[0] + (n - 3));
      const hi = n < 7 && !!goneFor(ctx, l, k[0] + (n + 3));
      // 4・5・6 は、両側がそろってスジ(4なら1と7)。片側だけなら、少しあたりにくいだけ
      const mid = n >= 4 && n <= 6;
      v = (mid ? lo && hi : lo || hi) ? 1.5 : n === 1 || n === 9 ? 2 : lo || hi ? 2.5 : 3;
    }
    worst = Math.max(worst, v);
  }
  return worst;
}

/** 安全な牌(danger が 0)が、リーチのあとに捨てられた牌だから安全なのか(リーチした人のだれかにとって、その人の捨て牌ではない) */
function safeByPassed(ctx: AssistCtx, p: string, seats: number[]): boolean {
  const k = norm(p);
  return seats.some((l) => goneFor(ctx, l, k) === 'passed');
}

/** 山の「残り」が、これより多くないとき、「もう少ない」と数える(自分の番は、あと2〜3回) */
const LATE_PAISHU = 12;
/** あがったときの点数が、これに届かないとき、「安い」と数える(子の3翻が3900点。2翻までの手) */
const CHEAP_POINTS = 3900;

/**
 * その牌でロンしたときの点数。役が無ければ 0。riichi は、リーチをかけたものとして数えるか。
 * 一発と裏ドラ、本場、場に残ったリーチ棒は数えない(あがるまで分からないものは、あてにしない)
 */
function ronPoints(ctx: AssistCtx, sp: Shoupai, tile: string, riichi: boolean): number {
  const b = ctx.board;
  const h = Util.hule(sp, tile + '=', Util.hule_param({ rule: ctx.rule, zhuangfeng: b.zhuangfeng, menfeng: ctx.seat, lizhi: riichi ? 1 : 0, baopai: b.shan.baopai }));
  return h?.hupai ? h.defen : 0;
}

/**
 * イーシャンテンの手(13枚)が、あがったときの点数のめやす(ロン)。
 * テンパイになる引き方ごとに、役のある待ちがいちばん多く見えていない捨て方をして、その待ちでロンしたときの点数を、
 * 見えていない枚数で重みを付けて平均する。鳴いていない手は、リーチをかけたものとして数える
 */
function winValue(ctx: AssistCtx, sp: Shoupai, seen: Map<string, number>): number {
  const riichi = sp.menqian;
  const left = (t: string): number => Math.max(0, 4 - (seen.get(t) ?? 0));
  let sum = 0;
  let weight = 0;
  for (const t of Util.tingpai(sp)) {
    const c = left(t);
    if (!c) continue;
    const h = sp.clone().zimo(t);
    let bestN = 0;
    let bestV = 0;
    const done = new Set<string>();
    for (const d of h.get_dapai() ?? []) {
      const key = d.replace('_', '');
      if (done.has(key)) continue;
      done.add(key);
      const a = h.clone().dapai(key);
      if (Util.xiangting(a) !== 0) continue;
      let n = 0;
      let v = 0;
      for (const w of Util.tingpai(a)) {
        const l = left(w);
        const pts = l ? ronPoints(ctx, a, w, riichi) : 0;
        if (pts) { n += l; v += l * pts; }
      }
      if (n > bestN || (n && n === bestN && v / n > bestV)) { bestN = n; bestV = v / n; }
    }
    if (bestN) { sum += c * bestV; weight += c; }
  }
  return weight ? sum / weight : 0;
}

/**
 * いま points 点のあがりをすると、自分が1位のまま対局が終わるか。
 * 最後の局(東風戦なら東4局、半荘戦なら南4局)か、その先の延長で、いま自分だけがいちばん多く、あがったあとに30000点以上になるとき。
 * 進行役の決まり(ライブラリの Game.last): 最後の局より先へ進むとき、30000点以上の人がいれば終わる。
 * 最後の局で親があがったときは、親が30000点以上の1位なら終わる(「オーラス止めあり」のとき)
 */
function winEndsGame(ctx: AssistCtx, points: number): boolean {
  const b = ctx.board;
  const lastJu = Number(ctx.rule['場数']) * 4 - 1;
  const ju = b.zhuangfeng * 4 + b.jushu;
  if (!(lastJu >= 0) || ju < lastJu) return false;
  if (ctx.seat === 0 && ju === lastJu && !ctx.rule['オーラス止めあり']) return false;
  const me = b.player_id[ctx.seat];
  const my = b.defen[me];
  if (b.defen.some((d, id) => id !== me && d >= my)) return false;
  return my + points >= 30000;
}

/** ドラ表示の牌から、ドラの牌 */
function doraOf(ind: string): string {
  const n = ind[1] === '0' ? 5 : Number(ind[1]);
  if (ind[0] !== 'z') return ind[0] + ((n % 9) + 1);
  return n <= 4 ? 'z' + ((n % 4) + 1) : 'z' + (((n - 4) % 3) + 5);
}

/** その牌が持っているドラの数(赤ドラと、ドラ表示から決まるドラ) */
export function doraCount(b: Board, p: string): number {
  const k = norm(p);
  let n = p[1] === '0' ? 1 : 0;
  for (const ind of b.shan.baopai) if (doraOf(ind) === k) n++;
  return n;
}

/** 役牌か(三元牌、場の風、自分の風) */
export function isYakuhai(ctx: AssistCtx, p: string): boolean {
  if (p[0] !== 'z') return false;
  const n = Number(p[1]);
  return n >= 5 || n === ctx.board.zhuangfeng + 1 || n === ctx.seat + 1;
}

/** 鳴いたあとの手に、役の道が残っているか(その役の名前。無ければ空)。リーチは数えない */
function routes(ctx: AssistCtx, sp: Shoupai): string[] {
  return yakuHints(ctx, sp).map((y) => y.name.replace(/^役牌 (.+)$/, '役牌($1)')).filter((n) => n !== 'リーチ');
}

/** リーチしている、ほかの人の席 */
function riichiSeats(ctx: AssistCtx): number[] {
  return [0, 1, 2, 3].filter((l) => l !== ctx.seat && ctx.board.shoupai[l].lizhi);
}

/** 場面ごとに決まる数(セリフの言い方を選ぶのに使う) */
function seedOf(ctx: AssistCtx, key: string): number {
  return ctx.board.shan.paishu + key.charCodeAt(0) + key.charCodeAt(1) * 3;
}

interface Cand {
  p: string;
  key: string;
  after: Shoupai;
  /** 捨てたあとの、あがりまでの距離 */
  x: number;
  /** ほしい牌のうち、見えていない枚数 */
  n: number;
  /** その牌が持っているドラの数 */
  dora: number;
  /** 手放すと惜しい度合い(ドラ、2枚ある役牌) */
  loss: number;
  /** 捨てやすさ(1枚だけの字牌 > はしっこの孤立 > 2・8の孤立 > 3〜7の孤立 > そのほか) */
  junk: number;
  d: number;
  /** d が 0 のとき、リーチのあとに捨てられた牌だから安全なのか(リーチした人の捨て牌ではない) */
  passed: boolean;
  route: boolean;
}

/**
 * おすすめ。dapai は捨てられる牌、riichi はリーチして捨てられる牌、tsumo はツモであがれるか、gang はカンできる面子。
 * pick は、「リーチ」を押したあとの、リーチの牌を選んでいるところか(そこでは「リーチはなしでいい」とは言わない)。
 * names は席(l)ごとの名前(ココアの呼び方。ココアは「私」)。おすすめの牌は、かならず dapai の中から選ぶ
 */
export function advise(ctx: AssistCtx, opts: { dapai: string[]; riichi: string[]; tsumo: boolean; gang?: string[]; pick?: boolean }, names: string[]): Advice {
  const sp = ctx.shoupai;
  const b = ctx.board;
  const seed0 = b.shan.paishu;
  if (opts.tsumo) return { p: null, act: 'tsumo', reason: 'tsumo', text: line('tsumo', {}, seed0) };
  if (!opts.dapai.length) return { p: null, reason: 'none', text: line('none', {}, seed0) };

  const seen = visibleTiles(b);
  const hidden = new Map<string, number>();
  countTiles(sp.toString().split(',')[0], hidden);
  const threats = riichiSeats(ctx);
  const who = threats.length === 1 ? names[threats[0]] : 'リーチした人';
  const nowX = Util.xiangting(sp);
  const open = !sp.menqian;

  // 捨てる候補。同じ牌は1つにまとめ、赤い5は、ふつうの5も捨てられるなら候補にしない
  const uniq = new Map<string, string>();
  for (const p of opts.dapai) if (!uniq.has(p.replace('_', ''))) uniq.set(p.replace('_', ''), p);
  for (const key of [...uniq.keys()]) if (key[1] === '0' && uniq.has(key[0] + '5')) uniq.delete(key);
  const isolatedOf = (k: string): number => {
    if ((hidden.get(k) ?? 0) !== 1) return 0;
    if (k[0] === 'z') return 3;
    const n = Number(k[1]);
    let near = 0;
    for (let d = -2; d <= 2; d++) if (d && n + d >= 1 && n + d <= 9) near += hidden.get(k[0] + (n + d)) ?? 0;
    return near ? 0 : n === 1 || n === 9 ? 2 : 1;
  };
  const list: Cand[] = [...uniq].map(([key, p]) => {
    const after = sp.clone().dapai(key);
    const x = Util.xiangting(after);
    const n = Util.tingpai(after).reduce((a, t) => a + Math.max(0, 4 - (seen.get(t) ?? 0)), 0);
    const k = norm(key);
    const dora = doraCount(b, key);
    const pairYaku = isYakuhai(ctx, k) && (hidden.get(k) ?? 0) === 2 ? 1 : 0;
    const iso = isolatedOf(k);
    const d = threats.length ? danger(ctx, key, threats, seen) : 0;
    return {
      p, key, after, x, n, dora,
      loss: dora * 10 + pairYaku * 6,
      // つながっていない牌は、字牌 → 1・9 → 2・8 → 3〜7 の順に捨てやすい(2と8は、順子の作り方が2通りしかない)
      junk: iso * 4 + (isYaochu(k) ? 2 : 0) + (iso === 1 && (k[1] === '2' || k[1] === '8') ? 1 : 0),
      d,
      passed: threats.length > 0 && d === 0 && safeByPassed(ctx, key, threats),
      // 鳴いていない手はリーチがある。テンパイになる牌は、あとで、あがりの判定そのもので役を確かめる
      route: !open || x === 0 || routes(ctx, after).length > 0,
    };
  });
  const T = (c: Cand): string => tileLabel(c.key);

  // リーチしたあとは、引いた牌を捨てるだけ(カンできるときは、カンをすすめる)
  if (sp.lizhi) {
    if (opts.gang?.length) return { p: null, act: 'gang', reason: 'kan', text: line('kan', {}, seed0) };
    return { p: opts.dapai[0], reason: 'afterRiichi', text: line('afterRiichi', {}, seed0) };
  }

  // リーチされていて、あがりまで遠ければ守る
  if (threats.length && nowX >= 2) {
    const safe = [...list].sort((a, c) => a.d - c.d || a.loss - c.loss || a.x - c.x || c.n - a.n)[0];
    const reason: AdviceReason = safe.d === 0 ? (safe.passed ? 'foldPassed' : 'foldSafe') : safe.d === 1 ? 'foldHonor' : safe.d === 1.5 ? 'foldSuji' : 'foldRisky';
    return { p: safe.p, reason, text: line(reason, { who, t: T(safe) }, seedOf(ctx, safe.key)) };
  }

  // テンパイにできる牌
  const tenpai = list
    .filter((c) => c.x === 0)
    .map((c) => {
      const waits = waitsOf(ctx, c.after, seen) ?? [];
      const left = waits.reduce((a, w) => a + w.left, 0);
      return {
        c, waits, left,
        furiten: waits.some((w) => ctx.he.find(w.tile) || norm(c.key) === w.tile),
        canRiichi: opts.riichi.includes(c.p),
        yakuRon: waits.some((w) => w.yakuRon),
        yakuTsumo: waits.some((w) => w.yakuTsumo),
      };
    })
    .sort((a, c) =>
      Number(c.left > 0) - Number(a.left > 0) || Number(a.furiten) - Number(c.furiten)
      || Number(c.yakuRon || c.canRiichi) - Number(a.yakuRon || a.canRiichi) || Number(c.yakuTsumo) - Number(a.yakuTsumo)
      || a.c.d - c.c.d || c.left - a.left || a.c.loss - c.c.loss);
  const rest = list.filter((c) => c.x > 0);
  // 鳴いていて、テンパイにしても役が無いなら、役の道が残る牌があれば、そちらを選ぶ
  const t0 = tenpai[0];
  const noYaku = !!t0 && open && !t0.yakuRon && !t0.yakuTsumo && rest.some((c) => c.route);
  if (tenpai.length && !noYaku && (tenpai[0].left > 0 || !rest.length)) {
    const t = tenpai[0];
    // ひとこと足すときは行を分ける(1行に入れると吹き出しの幅で途中から折り返す)
    const lines = [line('tenpai', { t: T(t.c) }, 0), waitsLine(t.waits.map((w) => w.tile)), fill(TENPAI_LINES.left, { n: t.left })];
    let act: Advice['act'];
    let reason: AdviceReason = 'tenpai';
    if (t.furiten) lines.push(TENPAI_LINES.furiten);
    else if (t.canRiichi) {
      // リーチしない理由のあるとき: 見えていない待ちのどれでも、リーチなしでロンできて、
      // いちばん安いあがりでも、自分が1位のまま対局が終わる(応用編の「リーチしない理由のある例」)
      const pts = t.waits.filter((w) => w.left > 0).map((w) => ronPoints(ctx, t.c.after, w.tile, false));
      if (!opts.pick && pts.length && pts.every((x) => x > 0) && winEndsGame(ctx, Math.min(...pts))) {
        lines.push(line('dama', {}, seedOf(ctx, t.c.key)));
        reason = 'dama';
      } else {
        lines.push(t.yakuRon ? TENPAI_LINES.riichiToo[seedOf(ctx, t.c.key) % 2] : TENPAI_LINES.riichiNeed);
        act = 'riichi';
      }
    } else if (!t.yakuRon) lines.push(t.yakuTsumo ? TENPAI_LINES.tsumoOnly : TENPAI_LINES.noYaku);
    // 吹き出しは4行まで(5行になると、手牌の上の札に届く)。待ちが2行のときは、枚数の行を外す(枚数は右上の「待ち」にも出ている)
    if (lines.join('\n').split('\n').length > 4) lines.splice(2, 1);
    return { p: t.c.p, act, reason, text: lines.join('\n') };
  }

  // カン: あがりから遠ざからず、リーチされていなければ、すすめる
  const minX = Math.min(...list.map((c) => c.x));
  if (opts.gang?.length && !threats.length) {
    const ok = opts.gang.some((m) => Util.xiangting(sp.clone().gang(m)) <= minX);
    if (ok) return { p: null, act: 'gang', reason: 'kan', text: line('kan', {}, seed0) };
  }

  // あがりにいちばん近くなる牌の中から選ぶ
  const src = rest.length ? rest : list;
  const bestX = Math.min(...src.map((c) => c.x));
  let pool = src.filter((c) => c.x === bestX);
  const byWide = [...pool].sort((a, c) => c.n - a.n || c.junk - a.junk);
  // 鳴いている手は、役の道が残る牌だけにする
  let lostRoute: Cand | null = null;
  if (open && pool.some((c) => c.route) && pool.some((c) => !c.route)) {
    if (!byWide[0].route) lostRoute = byWide[0];
    pool = pool.filter((c) => c.route);
  }
  const bestN = Math.max(...pool.map((c) => c.n));
  // ほしい牌の数が、いちばん多い牌とほぼ同じ(4分の1まで少なくてよい)牌の中で、惜しくない牌から捨てる
  const slack = Math.min(6, Math.max(1, Math.round(bestN * 0.25)));
  const near = pool.filter((c) => c.n >= bestN - slack);
  near.sort((a, c) => (threats.length ? a.d - c.d : 0) || a.loss - c.loss || c.n - a.n || c.junk - a.junk);
  let best = near[0];
  // 1枚だけの字牌のドラは、あがりが近くなったら(あと1枚でテンパイ)、ほしい牌を減らしてまでは残さない
  const loneDora = !threats.length && bestX <= 1
    ? near.filter((c) => c.dora > 0 && c.key[0] === 'z' && (hidden.get(c.key) ?? 0) === 1 && c.n > best.n).sort((a, c) => c.n - a.n)[0]
    : undefined;
  if (loneDora) best = loneDora;
  // リーチされていて、あと1枚でテンパイ(イーシャンテン)のとき。ふつうは攻める。
  // 山がもう少なく、あがっても安く、進めるにはスジでない牌を捨てるしかないときだけ、守る(応用編の「あと3つ」が、3つとも守る側)。
  // 安全な牌(現物、2枚以上見えている字牌、スジ)を捨てて進められるなら、ほしい牌が減っても、その牌で進める
  if (threats.length && !tenpai.length && bestX === 1 && best.d >= 2 && b.shan.paishu <= LATE_PAISHU && winValue(ctx, best.after, seen) < CHEAP_POINTS) {
    const safest = (cands: Cand[]): Cand => [...cands].sort((a, c) => a.d - c.d || a.loss - c.loss || a.x - c.x || c.n - a.n)[0];
    const keep = safest(pool);
    if (keep.d <= 1.5) best = keep;
    else {
      const safe = safest(list);
      if (safe.d <= 1.5) return { p: safe.p, reason: 'foldLate', text: line('foldLate', { who, t: T(safe) }, seedOf(ctx, safe.key)) };
    }
  }
  const v: Record<string, string | number> = { t: T(best), who, n: best.n, n2: names[ctx.seat] ?? '' };
  const seed = seedOf(ctx, best.key);
  const say = (reason: AdviceReason, extra: Record<string, string | number> = {}): Advice =>
    ({ p: best.p, reason, text: line(reason, { ...v, ...extra }, seed) });

  if (noYaku) return say('tenpaiNoYaku', { y: routes(ctx, best.after)[0] ?? '役' });
  if (tenpai.length) return say('deadWait');
  if (threats.length) return say(best.d === 0 ? (best.passed ? 'pushPassed' : 'pushSafe') : 'push');
  if (loneDora) return say('loneDora');
  if (lostRoute) return say('keepYaku', { d: T(lostRoute), y: routes(ctx, best.after)[0] ?? '役' });
  // ほしい牌の数が同じか多いのに、選ばなかった牌(その牌を残した理由を言う)
  const kept = pool.filter((c) => c !== best && c.n >= best.n && c.loss > best.loss).sort((a, c) => c.loss - a.loss)[0];
  if (kept) {
    if (kept.dora > best.dora) return say(kept.key[1] === '0' ? 'keepAka' : 'keepDora', { d: T(kept) });
    return say('keepYakuhai', { d: T(kept) });
  }
  // ドラや赤ドラをすすめるときは、ドラだと分かったうえで捨てることを言う(「つながりにくい」とは言わない。赤い5はつながりやすい牌)。
  // 「ほしい牌がいちばん多い」と言えるときだけ(ほかの牌のほうが多いときは、下の理由にまかせる)
  if (best.dora > 0 && best.n >= bestN) return say(best.key[1] === '0' ? 'fastAka' : 'fastDora');
  const k = norm(best.key);
  const single = (hidden.get(k) ?? 0) === 1;
  if (single && k[0] === 'z') return say(isYakuhai(ctx, k) ? 'honorYaku' : 'honor');
  const iso = isolatedOf(k);
  if (iso === 2) return say('edge');
  if (iso === 1) return say('isolated');
  const wider = pool.filter((c) => c !== best && c.n >= best.n).length;
  if (!wider) return say('widest');
  // タンヤオと言うのは、捨てたあとの手に 1・9・字牌が1枚までのときだけ
  let yaochuLeft = 0;
  for (const [h, c] of hidden) if (isYaochu(h)) yaochuLeft += c;
  if (isYaochu(k) && yaochuLeft - 1 <= 1 && routes(ctx, best.after).includes('タンヤオ')) return say('tanyao');
  // かたまりが多い手で、弱い2枚組(ペンチャン、カンチャンなど)の片方をすすめるとき。
  // 同じ数になるのが、となりか1つとばしの1枚だけで、ほかの牌を捨てると、ほしい牌がはっきり減るときだけ言う
  // (「ほかの牌と同じくらい」と言うと、両面をこわしても同じに聞こえるため)
  const same = pool.filter((c) => c !== best && c.n >= best.n);
  if (same.length === 1 && best.n >= bestN && k[0] !== 'z' && pool.some((c) => c.n < best.n)) {
    const o = norm(same[0].key);
    if (o[0] === k[0] && o !== k && Math.abs(Number(o[1]) - Number(k[1])) <= 2) return say('weakPair', { d: T(same[0]) });
  }
  return say('tie');
}

const CALL_NAMES = { pon: 'ポン', chi: 'チー', kan: 'カン' } as const;

/** 鳴きの面子から、手から出す牌 */
function handTiles(m: string): string[] {
  return (m.slice(1).match(/\d[+=-]?/g) ?? []).filter((i) => i.length === 1).map((i) => m[0] + i);
}

// オーラス以降の逆転の目安。表に見えている情報で、自分だけがロンしたときの点差を出す。
// 点数は人の番号順、あがりの精算は席順なので、席順にそろえてから比べる。
function ronGap(ctx: AssistCtx, tile: string): number | undefined {
  const { board: b, seat, shoupai, rule } = ctx;
  if (b.zhuangfeng * 4 + b.jushu < Number(rule['場数']) * 4 - 1) return;
  if (b.defen[b.player_id[seat]] >= Math.max(...b.defen)) return;
  const change = Util.hule(shoupai, tile, Util.hule_param({
    rule, zhuangfeng: b.zhuangfeng, menfeng: seat, lizhi: ctx.doubleRiichi ? 2 : shoupai.lizhi ? 1 : 0,
    baopai: b.shan.baopai, haidi: b.shan.paishu === 0 ? 2 : 0,
    changbang: b.changbang, lizhibang: b.lizhibang,
  }))?.fenpei;
  if (!change) return;
  const totals = b.player_id.map((id, l) => b.defen[id] + change[l]);
  return totals[seat] - Math.max(...totals.filter((_, l) => l !== seat));
}

/**
 * ほかの人が捨てた牌に、何をするか。call は、できること(ロン、チー、ポン、カン)。
 * 鳴くのをすすめるのは、役の道があって、あがりに近づくときだけ
 */
export function adviseCall(ctx: AssistCtx, call: CallOptions, names: string[]): CallAdvice {
  const sp = ctx.shoupai;
  const b = ctx.board;
  const seed = b.shan.paishu;
  if (call.ron) {
    const gap = call.ronTile ? ronGap(ctx, call.ronTile) : undefined;
    if (gap !== undefined && Number.isFinite(gap)) {
      const reason = gap > 0 ? 'ronLead' : gap < 0 ? 'ronShort' : 'ronTie';
      return { pick: 'ron', reason, text: line(reason, { n: Math.abs(gap) }, seed) };
    }
    return { pick: 'ron', reason: 'ron', text: line('ron', {}, seed) };
  }
  const threats = riichiSeats(ctx);
  const who = threats.length === 1 ? names[threats[0]] : 'リーチした人';
  const before = Util.xiangting(sp);
  const menzen = sp.menqian;
  const seen = visibleTiles(b);
  const pass = (reason: AdviceReason): CallAdvice => ({ pick: 'pass', reason, text: line(reason, { who }, seed) });

  /** wait は、鳴いてテンパイにしたときの、役のある待ちの、見えていない枚数(いちばん多い捨て方で) */
  type Opt = { kind: 'pon' | 'chi' | 'kan'; m: string; x: number; route: boolean; after: Shoupai; yakuhai: boolean; wait: number };
  const evalOpt = (kind: Opt['kind'], m: string): Opt => {
    const after = sp.clone().fulou(m);
    const yakuhai = kind !== 'chi' && isYakuhai(ctx, norm(m.slice(0, 2)));
    // 大明槓は、捨てずに1枚引く
    if (kind === 'kan') return { kind, m, after, yakuhai, wait: 0, x: Util.xiangting(after), route: routes(ctx, after).length > 0 };
    let x = 99;
    let wait = 0;
    for (const d of after.get_dapai() ?? []) {
      const a2 = after.clone().dapai(d);
      const x2 = Util.xiangting(a2);
      x = Math.min(x, x2);
      // テンパイになるなら、役があるかを、あがりの判定そのもので確かめる。役のある待ちの枚数も数える
      if (x2 === 0) wait = Math.max(wait, (waitsOf(ctx, a2, seen) ?? []).reduce((a, w) => a + (w.yakuRon || w.yakuTsumo ? w.left : 0), 0));
    }
    return { kind, m, after, yakuhai, wait, x, route: x === 0 ? wait > 0 : routes(ctx, after).length > 0 };
  };
  const yesFor = (o: Opt, reason: AdviceReason, extra: Record<string, string> = {}): CallAdvice => {
    const c = CALL_NAMES[o.kind];
    const t = tileLabel(o.m[0] + (o.m.match(/\d(?=[+=-])/)?.[0] ?? o.m[1]));
    let text = line(reason, { c, t, who, ...extra }, seed);
    // チーの組み合わせがいくつかあるときは、手から出す牌も言う
    const same = new Set((o.kind === 'chi' ? call.chi : o.kind === 'pon' ? call.pon : call.kan).map((m) => handTiles(m).map(norm).join()));
    if (same.size > 1) {
      const use = handTiles(o.m).map((p) => (p[1] === '0' ? '赤い5' : p[1])).join('と');
      text += `\n使うのは${use}の${{ m: 'マンズ', p: 'ピンズ', s: 'ソーズ' }[o.m[0] as 'm' | 'p' | 's']}だよ。`;
    }
    return { pick: o.kind, meld: o.m, reason, text };
  };

  // カンを聞かれたとき(同じ牌を3枚持っている)。ポンもできるが、3枚そろっているのを崩すだけなので、すすめない
  if (call.kan.length) {
    if (menzen) return pass('kanNo');
    if (threats.length) return pass('callFold');
    const k = evalOpt('kan', call.kan[0]);
    if (k.route && k.x <= before) return yesFor(k, 'kanYes');
    if (!call.chi.length) return pass(k.route ? 'callNoGain' : 'callNoYakuOpen');
  }
  const opts: Opt[] = [
    ...(call.kan.length ? [] : call.pon.map((m) => evalOpt('pon', m))),
    ...call.chi.map((m) => evalOpt('chi', m)),
  ];
  if (!opts.length) return pass('callNoGain');
  // チーの組み合わせがいくつかあって、どれもテンパイになるなら、役のある待ちが多く見えていない組み合わせを先に
  // (4・5・7・8 で 6 をチーするとき、4・5 を使うと 9 では役が無い。7・8 を使えば、3 と 6 のどちらでもタンヤオ)。
  // 同じなら、赤い5を使う組み合わせを先に(手に残すと、あとで捨ててしまうことがあるため。画面の選び方と同じ)
  opts.sort((a, c) => Number(c.route) - Number(a.route) || a.x - c.x || Number(c.yakuhai) - Number(a.yakuhai) || Number(a.kind === 'chi') - Number(c.kind === 'chi')
    || c.wait - a.wait || Number(c.m.includes('0')) - Number(a.m.includes('0')));
  const o = opts[0];
  const yes = (reason: AdviceReason, extra: Record<string, string> = {}): CallAdvice => yesFor(o, reason, extra);
  if (!o.route) return pass(menzen ? 'callNoYaku' : 'callNoYakuOpen');
  if (threats.length && before >= 2) return pass('callFold');
  // 役牌のポンは、あがりから遠ざからなければ、する(それだけで役がつく)
  if (o.yakuhai && o.kind === 'pon' && o.x <= before) return yes('ponYakuhai');
  if (o.x >= before) return pass('callNoGain');
  const late = b.shan.paishu <= 20;
  if (o.x === 0) {
    if (!menzen) return yes('callTenpai');
    return late ? yes('callTenpaiLate') : pass('callKeepRiichi');
  }
  if (!menzen) return yes('callAdvance');
  if (before <= 1) return pass('callKeepRiichi');
  // 鳴いていない手は、はっきりした役が見えているときだけ鳴く
  const strong = strongRoute(ctx, o.after);
  return strong ? yes('callForYaku', { y: strong }) : pass('callKeepMenzen');
}

/** 鳴いてもよいくらい、はっきり見えている役(その名前)。無ければ null */
function strongRoute(ctx: AssistCtx, sp: Shoupai): string | null {
  const hints = yakuHints(ctx, sp);
  const done = hints.find((y) => y.done && y.name.startsWith('役牌'));
  if (done) return '役牌';
  const all = new Map<string, number>();
  countTiles(sp.toString(), all);
  let yaochu = 0;
  for (const [k, n] of all) if (isYaochu(k)) yaochu += n;
  const names = hints.map((y) => y.name);
  if (names.includes('タンヤオ') && yaochu <= 1) return 'タンヤオ';
  for (const y of ['チンイツ', 'ホンイツ', 'トイトイ']) if (names.includes(y)) return y;
  return null;
}
