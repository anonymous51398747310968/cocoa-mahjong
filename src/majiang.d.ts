// @kobalab/majiang-core(MIT)の、このゲームで使う部分だけの型。
// 牌は 'm1'〜'z7' で書き、赤い5は 'm0' 'p0' 's0'。手牌は 'm123p406s789z11' のような文字列で表す。
declare module '@kobalab/majiang-core' {
  export class Shoupai {
    static fromString(paistr?: string): Shoupai;
    clone(): Shoupai;
    zimo(p: string, check?: boolean): this;
    dapai(p: string, check?: boolean): this;
    fulou(m: string, check?: boolean): this;
    gang(m: string, check?: boolean): this;
    get_dapai(check?: boolean): string[] | null;
    toString(): string;
    readonly lizhi: boolean;
    readonly menqian: boolean;
    /** 手番で引いた牌(鳴いた直後は、その面子)。手番でなければ null */
    readonly _zimo: string | null;
  }
  /** ルール。引数なしで標準(赤牌は各色1枚など) */
  export type Rule = Record<string, unknown>;
  export function rule(opts?: Record<string, unknown>): Rule;
  /** 捨て牌の列 */
  export class He {
    find(p: string): boolean;
  }

  /** 牌山のうち、手番の人から見える部分 */
  export interface ShanView {
    readonly paishu: number;
    readonly baopai: string[];
  }

  /** 卓の様子(各人が見ている分) */
  export class Board {
    zhuangfeng: number;
    jushu: number;
    changbang: number;
    lizhibang: number;
    defen: number[];
    shan: ShanView;
    shoupai: Shoupai[];
    he: He[];
    player_id: number[];
    lunban: number;
  }

  /** 進行役から各人に届く知らせ */
  export interface Msg {
    kaiju?: { id: number; rule: Rule; title: string; player: string[]; qijia: number };
    qipai?: { zhuangfeng: number; jushu: number; changbang: number; lizhibang: number; defen: number[]; baopai: string; shoupai: string[] };
    zimo?: { l: number; p: string };
    gangzimo?: { l: number; p: string };
    dapai?: { l: number; p: string };
    fulou?: { l: number; m: string };
    gang?: { l: number; m: string };
    kaigang?: { baopai: string };
    hule?: HuleMsg;
    pingju?: { name: string; shoupai: string[]; fenpei: number[] };
    jieju?: Paipu;
  }

  /** あがりの知らせ。l はあがった人の席、baojia は振り込んだ人の席(ツモなら null) */
  export interface HuleMsg {
    l: number;
    /** あがった形の手牌(ロンなら、あがり牌を引いた形) */
    shoupai: string;
    baojia: number | null;
    /** 裏ドラの表示牌(リーチしていなければ null) */
    fubaopai: string[] | null;
    fu?: number;
    fanshu?: number;
    /** 役満の倍数 */
    damanguan?: number;
    /** あがりの点数 */
    defen: number;
    /** 役。役満は fanshu が '*' の並び */
    hupai: { name: string; fanshu: number | string }[];
    /** 席ごとの点数の増減(場のリーチ棒と積み棒を含む) */
    fenpei: number[];
  }

  /** 知らせへの返事。何もしないなら空 */
  export interface Reply {
    dapai?: string;
    hule?: string;
    fulou?: string;
    gang?: string;
    daopai?: string;
  }

  export interface Paipu {
    title: string;
    player: string[];
    qijia: number;
    log: Record<string, unknown>[][];
    defen: number[];
    point: string[];
    rank: number[];
  }

  /** 打つ人の土台。action_kaiju などを足して使う */
  export class Player {
    protected _model: Board;
    protected _id: number;
    protected _menfeng: number;
    protected _rule: Rule;
    protected _callback: ((reply?: Reply) => void) | undefined;
    /** ロンできる状態か(false ならフリテン)。自分が捨てたときと、待ちの牌を見送ったときに書き換わる */
    protected _neng_rong: boolean;
    protected _diyizimo: boolean;
    action(msg: Msg, callback?: (reply?: Reply) => void): void;
    readonly shoupai: Shoupai;
    readonly he: He;
    readonly shan: ShanView;
    readonly model: Board;
    get_dapai(shoupai: Shoupai): string[];
    get_chi_mianzi(shoupai: Shoupai, p: string): string[];
    get_peng_mianzi(shoupai: Shoupai, p: string): string[];
    get_gang_mianzi(shoupai: Shoupai, p?: string): string[];
    allow_lizhi(shoupai: Shoupai, p?: string): boolean | string[];
    allow_hule(shoupai: Shoupai, p: string | null, hupai?: boolean): boolean;
  }

  export class Game {
    constructor(players: Player[], callback?: (paipu: Paipu) => void, rule?: Rule, title?: string);
    /** 待ち時間なしで、最後まで一気に進める(試験用) */
    do_sync(): this;
    kaiju(qijia?: number): void;
    readonly model: unknown;
    view: unknown;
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
    /**
     * あがりの点数。rongpai はロンする牌に向きを付けたもの('m5=' など。ツモなら null で、手は引いたあとの14枚)。
     * あがりの形でなければ undefined、役が無ければ hupai が無く defen は 0
     */
    hule(shoupai: Shoupai, rongpai: string | null, param: HuleParam): { hupai?: { name: string; fanshu: number | string }[]; fu?: number; fanshu?: number; defen: number; fenpei?: number[] } | undefined;
    /** hule に渡す場の様子。lizhi は 1 でリーチ。baopai はドラ表示の牌 */
    hule_param(param?: { rule?: Rule; zhuangfeng?: number; menfeng?: number; lizhi?: number; haidi?: number; changbang?: number; lizhibang?: number; baopai?: string[]; fubaopai?: string[] | null }): HuleParam;
  };
  export type HuleParam = Record<string, unknown>;
}
