// @kobalab/majiang-core(MIT)の、このゲームで使う部分だけの型。
// 牌は 'm1'〜'z7' で書き、赤い5は 'm0' 'p0' 's0'。手牌は 'm123p406s789z11' のような文字列で表す。
declare module '@kobalab/majiang-core' {
  export class Shoupai {
    static fromString(paistr?: string): Shoupai;
    clone(): Shoupai;
    zimo(p: string, check?: boolean): this;
    dapai(p: string, check?: boolean): this;
    get_dapai(check?: boolean): string[] | null;
    toString(): string;
    readonly lizhi: boolean;
    readonly menqian: boolean;
  }
  /** ルール。引数なしで標準(赤牌は各色1枚など) */
  export type Rule = Record<string, unknown>;
  export function rule(opts?: Record<string, unknown>): Rule;
  export class Game {
    /**
     * あがれるか(役があるか、フリテンでないかも含む)。p はロンする牌に、出した人の向きを付けたもの
     * ('+' 下家、'=' 対面、'-' 上家)。ツモなら null。hupai はリーチや海底など、状況による役があるか
     */
    static allow_hule(rule: Rule, shoupai: Shoupai, p: string | null, zhuangfeng: number, menfeng: number, hupai: boolean, neng_rong?: boolean): boolean;
  }
  export const Util: {
    /** あがりまでの距離(シャンテン数)。0 でテンパイ、-1 であがりの形 */
    xiangting(shoupai: Shoupai): number;
    /** テンパイのときの待ち牌 */
    tingpai(shoupai: Shoupai): string[];
  };
}
