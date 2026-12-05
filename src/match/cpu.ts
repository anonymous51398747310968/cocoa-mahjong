// 相手キャラの打ち方。進行役(@kobalab/majiang-core の Game)から届く知らせに、返事をする。
// 本格的に強くはしない(仕様書「相手の打ち方」)。キャラごとの癖は STYLES の数値で出す。
import { Game, Player, Util, type Msg, type Reply, type Shoupai } from '@kobalab/majiang-core';

export type CpuStyle = 'cocoa' | 'chino' | 'rize' | 'chiya' | 'sharo';
export type CpuLevel = 'easy' | 'normal';

interface StyleDef {
  /** テンパイしたらリーチする割合(0〜1)。役があって待ちが少ないときに見送る判断はしない */
  riichi: number;
  /** リーチされたとき、この向聴数(あがりまでの距離)以上なら守りに回る。99 は守らない */
  fold: number;
  /** 役牌(三元牌と自分・場の風)をポンするか */
  ponYakuhai: boolean;
  /** 断么九(2〜8だけ)を目指して、ポンやチーで速くするか */
  callTanyao: boolean;
  /** 他の人の捨てた牌で、カン(大明槓)をするか */
  minkan: boolean;
}

export const STYLES: Record<CpuStyle, StyleDef> = {
  // 直感派でリーチが大好き
  cocoa: { riichi: 1, fold: 99, ponYakuhai: true, callTanyao: false, minkan: false },
  // 堅実で守りが固い
  chino: { riichi: 0.8, fold: 1, ponYakuhai: true, callTanyao: false, minkan: false },
  // 攻撃的で、鳴いて速攻
  rize: { riichi: 0.9, fold: 3, ponYakuhai: true, callTanyao: true, minkan: false },
  // 高い手とロマンを追う
  chiya: { riichi: 1, fold: 3, ponYakuhai: false, callTanyao: false, minkan: true },
  // 安くても早くあがる節約型
  sharo: { riichi: 0.7, fold: 2, ponYakuhai: true, callTanyao: true, minkan: false },
};

/** 強さごとの、最善でない牌を選ぶ割合 */
const SLIP: Record<CpuLevel, number> = { easy: 0.3, normal: 0.05 };

const norm = (p: string): string => p[0] + (p[1] === '0' ? '5' : p[1]);
const isYaochu = (p: string): boolean => p[0] === 'z' || p[1] === '1' || p[1] === '9';

/** 牌の文字列('m123p0,z111=' など)に出てくる牌を数える。'_' や向きの印は数えない */
function countTiles(str: string, into: Map<string, number>): void {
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

export class CpuPlayer extends Player {
  readonly style: StyleDef;

  constructor(
    readonly who: CpuStyle,
    readonly level: CpuLevel = 'easy',
    private rand: () => number = Math.random,
  ) {
    super();
    this.style = STYLES[who];
  }

  private reply(r?: Reply): void {
    this._callback?.(r);
  }

  // ---- 何もしなくてよい知らせ ----
  protected action_kaiju(): void { this.reply(); }
  protected action_qipai(): void { this.reply(); }
  protected action_hule(): void { this.reply(); }
  protected action_pingju(): void { this.reply(); }
  protected action_jieju(): void { this.reply(); }

  // ---- 自分の番 ----
  protected action_zimo(zimo: NonNullable<Msg['zimo']>, gangzimo?: boolean): void {
    if (zimo.l !== this._menfeng) return this.reply();
    const sp = this.shoupai;
    if (this.allow_hule(sp, null, !!gangzimo)) return this.reply({ hule: '-' });
    // カン: 向聴数が悪くならなければする(リーチ後の制限は進行役が確かめる)
    const best = this.bestDiscard(sp);
    for (const m of this.get_gang_mianzi(sp) ?? []) {
      if (Util.xiangting(sp.clone().gang(m)) <= best.x) return this.reply({ gang: m });
    }
    if (sp.lizhi) return this.reply({ dapai: best.p });
    // リーチ
    const can = this.allow_lizhi(sp);
    if (Array.isArray(can) && can.length && this.rand() < this.style.riichi) {
      const pick = can
        .map((p) => ({ p, n: this.waits(sp.clone().dapai(p)) }))
        .sort((a, b) => b.n - a.n)[0];
      return this.reply({ dapai: pick.p + '*' });
    }
    return this.reply({ dapai: best.p });
  }

  // ---- 誰かが捨てた ----
  protected action_dapai(dapai: NonNullable<Msg['dapai']>): void {
    if (dapai.l === this._menfeng) return this.reply();
    const d = ['', '+', '=', '-'][(4 + dapai.l - this._menfeng) % 4];
    const p = dapai.p.slice(0, 2) + d;
    const sp = this.shoupai;
    if (this.allow_hule(sp, p)) return this.reply({ hule: '-' });
    if (sp.lizhi) return this.reply();
    const call = this.chooseCall(sp, p);
    return this.reply(call ? { fulou: call } : undefined);
  }

  // ---- 誰かが鳴いた。自分なら捨てる ----
  protected action_fulou(fulou: NonNullable<Msg['fulou']>): void {
    if (fulou.l !== this._menfeng) return this.reply();
    if (/^[mpsz]\d{4}/.test(fulou.m)) return this.reply(); // 大明槓のあとは嶺上牌を引く
    return this.reply({ dapai: this.bestDiscard(this.shoupai).p });
  }

  // ---- 誰かがカンした。加槓なら槍槓であがれるか ----
  protected action_gang(gang: NonNullable<Msg['gang']>): void {
    if (gang.l === this._menfeng || /^[mpsz]\d{4}$/.test(gang.m)) return this.reply();
    const d = ['', '+', '=', '-'][(4 + gang.l - this._menfeng) % 4];
    const p = gang.m[0] + gang.m.slice(-1) + d;
    if (this.allow_hule(this.shoupai, p, true)) return this.reply({ hule: '-' });
    return this.reply();
  }

  // ---- 考える部品 ----

  /** 見えている牌の数(自分の手、全員の捨て牌と鳴いた牌、ドラ表示) */
  private visible(): Map<string, number> {
    const m = new Map<string, number>();
    const b = this._model;
    for (let l = 0; l < 4; l++) {
      countTiles(b.shoupai[l].toString(), m);
      for (const p of (b.he[l] as unknown as { _pai: string[] })._pai) {
        if (!/[+=-]$/.test(p)) countTiles(p, m); // 鳴かれた牌は、鳴いた人の面子で数える
      }
    }
    for (const p of b.shan.baopai) countTiles(p, m);
    return m;
  }

  /** 13枚の手で、あがりに近づく牌が山などに残っている数 */
  private waits(sp: Shoupai, seen = this.visible()): number {
    return Util.tingpai(sp).reduce((n, p) => n + Math.max(0, 4 - (seen.get(norm(p)) ?? 0)), 0);
  }

  /** リーチしている人がいれば、その人の席 */
  private riichiSeats(): number[] {
    const out: number[] = [];
    for (let l = 0; l < 4; l++) if (l !== this._menfeng && this._model.shoupai[l].lizhi) out.push(l);
    return out;
  }

  /** リーチした人に対する、牌の危なさ。0 は安全(その人が捨てた牌) */
  private danger(p: string, seats: number[], seen: Map<string, number>): number {
    let worst = 0;
    const k = norm(p);
    for (const l of seats) {
      const he = this._model.he[l];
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

  /** 捨てる牌を選ぶ。x は捨てたあとの向聴数 */
  private bestDiscard(sp: Shoupai): { p: string; x: number } {
    const seen = this.visible();
    const list = this.get_dapai(sp).map((p) => {
      const after = sp.clone().dapai(p);
      const x = Util.xiangting(after);
      return { p, x, n: this.waits(after, seen), honor: isYaochu(p) ? 1 : 0 };
    });
    // 向聴数が少ない → 残りの有効牌が多い → 端や字牌から捨てる
    list.sort((a, b) => a.x - b.x || b.n - a.n || b.honor - a.honor);
    const best = list[0];
    // リーチされていて、遠い手なら守る
    const seats = this.riichiSeats();
    const nowX = Util.xiangting(sp);
    if (seats.length && nowX >= this.style.fold) {
      const safe = list
        .map((c) => ({ ...c, d: this.danger(c.p, seats, seen) }))
        .sort((a, b) => a.d - b.d || a.x - b.x || b.n - a.n);
      return safe[0];
    }
    // ときどき、最善でない牌を選ぶ(強さで割合が変わる)
    if (list.length > 1 && this.rand() < SLIP[this.level]) {
      const near = list.filter((c) => c.x <= best.x + (this.level === 'easy' ? 1 : 0)).slice(0, 4);
      return near[Math.floor(this.rand() * near.length)];
    }
    return best;
  }

  /** 役牌か(三元牌、自分の風、場の風) */
  private isYakuhai(p: string): boolean {
    if (p[0] !== 'z') return false;
    const n = Number(p[1]);
    return n >= 5 || n === this._menfeng + 1 || n === this._model.zhuangfeng + 1;
  }

  /** 鳴くならその面子('z555=' など)。鳴かないなら null */
  private chooseCall(sp: Shoupai, p: string): string | null {
    const s = this.style;
    const before = Util.xiangting(sp);
    if (s.minkan) {
      const g = this.get_gang_mianzi(sp, p) ?? [];
      if (g.length) return g[0];
    }
    const tries: string[] = [...(this.get_peng_mianzi(sp, p) ?? []), ...(s.callTanyao ? this.get_chi_mianzi(sp, p) ?? [] : [])];
    for (const m of tries) {
      const after = sp.clone().fulou(m);
      // 鳴いたあと、一番よい牌を捨てた向聴数
      const x = Math.min(...this.get_dapai(after).map((d) => Util.xiangting(after.clone().dapai(d))));
      if (x >= before) continue;
      if (s.ponYakuhai && this.isYakuhai(norm(p)) && m.length === 5 && /^z(\d)\1\1/.test(m)) return m;
      if (s.callTanyao && this.tanyaoOk(after)) return m;
    }
    return null;
  }

  /** 鳴いたあとの手が、2〜8の牌だけでそろえられそうか(端や字牌が1枚までなら捨てて間に合う) */
  private tanyaoOk(after: Shoupai): boolean {
    const m = new Map<string, number>();
    countTiles(after.toString(), m);
    let yaochu = 0;
    for (const [k, n] of m) if (isYaochu(k)) yaochu += n;
    return yaochu <= 1;
  }
}

/** フリー対局の相手3人と、主人公の席の仮の打ち手(試験用) */
export function makeCpus(whos: CpuStyle[], level: CpuLevel, rand: () => number = Math.random): CpuPlayer[] {
  return whos.map((w) => new CpuPlayer(w, level, rand));
}

export { Game };
