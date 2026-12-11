// 主人公の席。進行役(@kobalab/majiang-core の Game)から届く知らせを、画面なしで受け取る。
// 知らせが届いたその場で、できること(捨てられる牌、リーチ、ツモ、カン、ロン、ポン、チー)を数え上げ、
// ui に渡す。ui の返事を、その知らせの返事として進行役へ返す。
//
// はまりどころ(ライブラリの作り):
// ・ロンできるかは、知らせが届いたその場で数える。Player は action_dapai から戻った直後に、
//   見送った牌でフリテンの印を付けるので、あとで数えると「ロン」が出なくなる。
// ・返事は知らせごとの callback で返す。this._callback は次の知らせで上書きされる
//   (ドラが増えた知らせ kaigang には callback が無い)。
// ・出せない返事は、進行役が黙ってツモ切りなどに替える。なので返事は、ここで数えた文字列をそのまま使う。
import { Player, type Msg, type Reply } from '@kobalab/majiang-core';
import { norm, type AssistCtx } from './assist';

/** 自分の番にできること。文字列は、そのまま返事に使う形 */
export interface TurnOptions {
  /** 捨てられる牌。引いた牌は 'm1_' のように '_' が付く。鳴いた直後は、喰い替えになる牌を含まない */
  dapai: string[];
  /** リーチして捨てられる牌(dapai と同じ書き方)。リーチできなければ空。返事は牌 + '*' */
  riichi: string[];
  /** ツモであがれるか */
  tsumo: boolean;
  /** カン(暗槓・加槓)できる面子 */
  gang: string[];
}

/** ほかの人が捨てた牌に対して、できること */
export interface CallOptions {
  ron: boolean;
  /** 捨て牌に捨てた人の向きを付けたもの。槍槓では使わない。 */
  ronTile?: string;
  chi: string[];
  pon: string[];
  /** 大明槓 */
  kan: string[];
}

export interface SeatEvent {
  msg: Msg;
  /** 自分の番(引いたとき、鳴いた直後)なら、できること */
  turn?: TurnOptions;
  /** ほかの人が捨てたとき、何かできるなら */
  call?: CallOptions;
  /** ほかの人の加槓で、槍槓(その牌でロン)できるなら true */
  chankan?: boolean;
}

export type SeatUi = (ev: SeatEvent) => Promise<Reply | undefined>;

const DIR = ['', '+', '=', '-'];

/** 返事が、数えたできることの中にあるか(画面の側の取り違いを見つけるため) */
export function replyAllowed(ev: SeatEvent, r: Reply | undefined): boolean {
  if (!r || !Object.keys(r).length) return true; // 何もしない(パス)は、いつでもできる
  if (ev.turn) {
    const t = ev.turn;
    if (r.hule) return t.tsumo;
    if (r.gang) return t.gang.includes(r.gang);
    if (r.dapai) return r.dapai.endsWith('*') ? t.riichi.includes(r.dapai.slice(0, -1)) : t.dapai.includes(r.dapai);
    return false;
  }
  if (ev.call) {
    const c = ev.call;
    if (r.hule) return c.ron;
    if (r.fulou) return [...c.chi, ...c.pon, ...c.kan].includes(r.fulou);
    return false;
  }
  if (ev.chankan) return !!r.hule;
  return false;
}

export class HumanSeat extends Player {
  /** 知らせを1つずつ順に ui へ渡すための列 */
  private chain: Promise<void> = Promise.resolve();
  /** いま組み立てている知らせ(action_* が、できることを書き足す) */
  private building: SeatEvent | null = null;
  private stopped = false;
  private doubleRiichi = false;
  /** 数えたできることの外の返事を、ui が返した回数(試験で 0 を確かめる) */
  mismatches = 0;
  /**
   * 席(l)ごとの、その人のリーチのあとに、だれか(自分も含む)が捨てた牌。局ごとに空にする。
   * リーチした人は、あがれる牌を見逃すと、その局はずっとロンできない(ライブラリの決まり)。
   * なので、ここにある牌は、その人にはもうロンされない(「ココアに聞く」が、守るときの安全な牌に数える)
   */
  private passed: Set<string>[] = [new Set(), new Set(), new Set(), new Set()];
  onError: ((e: unknown) => void) | null = null;

  constructor(private ui: SeatUi) {
    super();
  }

  /** 対局をやめる。以後の知らせには返事をしない(進行役はそこで止まる) */
  stop(): void {
    this.stopped = true;
  }

  /** この局での自分の席(0:東 1:南 2:西 3:北) */
  get seat(): number {
    return this._menfeng;
  }

  get playerId(): number {
    return this._id;
  }

  /** 補助を数えるための、いまの席の様子。ui の中で呼ぶ(盤面はその知らせまで進んでいる) */
  assistCtx(): AssistCtx {
    return {
      rule: this._rule,
      board: this._model,
      seat: this._menfeng,
      shoupai: this.shoupai,
      he: this.he,
      nengRong: this._neng_rong,
      passed: this.passed,
      doubleRiichi: this.doubleRiichi,
    };
  }

  action(msg: Msg, callback?: (reply?: Reply) => void): void {
    if (this.stopped) return;
    const ev: SeatEvent = { msg };
    this.building = ev;
    if (msg.qipai) {
      this.passed = [new Set(), new Set(), new Set(), new Set()];
      this.doubleRiichi = false;
    }
    // 捨てた人のほかに、もうリーチしている人がいれば、その人にはこの牌が通ったことになる
    // (その人がこの牌でロンすれば、局はここで終わる。リーチを宣言した牌そのものは、宣言した人の捨て牌)
    const d = msg.dapai;
    // 自分の最初の捨て牌で、誰も鳴いていない。Player は捨てた直後にこの印を消す。
    if (d && d.l === this._menfeng && d.p.endsWith('*')) this.doubleRiichi = this._diyizimo;
    if (d) for (let l = 0; l < 4; l++) if (l !== d.l && this._model.shoupai[l].lizhi) this.passed[l].add(norm(d.p));
    // 盤面を進める。返事の要る知らせなら action_* が呼ばれ、できることを ev に書き足す
    super.action(msg, callback ? () => undefined : undefined);
    this.building = null;
    let replied = false;
    const send = (r?: Reply): void => {
      if (replied || this.stopped || !callback) return;
      replied = true;
      callback(r);
    };
    this.chain = this.chain
      .then(async () => {
        if (this.stopped) return;
        const r = await this.ui(ev);
        if (callback && !replyAllowed(ev, r)) {
          this.mismatches++;
          console.warn('出せない返事', JSON.stringify(ev.turn ?? ev.call ?? ev.chankan), JSON.stringify(r));
        }
        send(r);
      })
      .catch((e) => {
        console.error(e);
        this.onError?.(e);
        // 画面の側で失敗しても止まらないよう、何もしない返事をする(進行役がツモ切りやパスに替える)
        send();
      });
  }

  protected action_kaiju(): void {}
  protected action_qipai(): void {}
  protected action_hule(): void {}
  protected action_pingju(): void {}
  protected action_jieju(): void {}

  protected action_zimo(zimo: NonNullable<Msg['zimo']>, gangzimo?: boolean): void {
    if (zimo.l !== this._menfeng || !this.building) return;
    const sp = this.shoupai;
    const riichi = this.allow_lizhi(sp);
    this.building.turn = {
      dapai: this.get_dapai(sp) ?? [],
      riichi: Array.isArray(riichi) ? riichi : [],
      tsumo: this.allow_hule(sp, null, !!gangzimo),
      gang: this.get_gang_mianzi(sp) ?? [],
    };
  }

  protected action_dapai(dapai: NonNullable<Msg['dapai']>): void {
    if (dapai.l === this._menfeng || !this.building) return;
    const sp = this.shoupai;
    const p = dapai.p.slice(0, 2) + DIR[(4 + dapai.l - this._menfeng) % 4];
    const c: CallOptions = {
      ron: this.allow_hule(sp, p),
      ronTile: p,
      chi: sp.lizhi ? [] : this.get_chi_mianzi(sp, p) ?? [],
      pon: sp.lizhi ? [] : this.get_peng_mianzi(sp, p) ?? [],
      kan: sp.lizhi ? [] : this.get_gang_mianzi(sp, p) ?? [],
    };
    if (c.ron || c.chi.length || c.pon.length || c.kan.length) this.building.call = c;
  }

  protected action_fulou(fulou: NonNullable<Msg['fulou']>): void {
    if (fulou.l !== this._menfeng || !this.building) return;
    if (/^[mpsz]\d{4}/.test(fulou.m)) return; // 大明槓のあとは嶺上牌を引く
    this.building.turn = { dapai: this.get_dapai(this.shoupai) ?? [], riichi: [], tsumo: false, gang: [] };
  }

  protected action_gang(gang: NonNullable<Msg['gang']>): void {
    if (gang.l === this._menfeng || !this.building) return;
    if (/^[mpsz]\d{4}$/.test(gang.m)) return; // 暗槓は槍槓できない(国士無双は扱わない)
    const p = gang.m[0] + gang.m.slice(-1) + DIR[(4 + gang.l - this._menfeng) % 4];
    if (this.allow_hule(this.shoupai, p, true)) this.building.chankan = true;
  }
}
