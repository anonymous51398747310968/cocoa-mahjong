// フリー対局。進行役(@kobalab/majiang-core の Game)、主人公の席(seat.ts)、相手キャラ(cpu.ts)を、
// 対局画面(view.ts の3Dと hud.ts の重ねる表示)につなぐ。
//
// 進め方: 進行役は4人全員の返事がそろうまで次へ進まない。主人公の席は、知らせごとに画面の動きを見せ、
// 入力が要るときは押されるまで待ってから返事をする。なので画面より先に進行役が進むことはない。
// 相手キャラは、自分の番だけ「考える時間」(設定の打牌の速さ)を置いてから返事をする。
//
// 席の番号: 画面の席 v は 0:自分 1:右(下家) 2:向かい(対面) 3:左(上家)。プレイヤーの番号(id)も
// 自分を 0 にして左回りに 1,2,3 と振るので、画面の席 v と id はいつも同じ。進行役の席 l(0 が東=親)は局ごとに回る。
import { Game, Util, type HuleMsg, type Msg, type Paipu, type Reply } from '@kobalab/majiang-core';
import { sfx } from '../audio';
import { CHARS, callName, cocoaCalls, iconHtml } from '../chars';
import { persist, playerName, save, type AssistLevel } from '../state';
import type { Face } from '../script';
import type { Table } from '../table';
import { tileNum } from '../tiles';
import { AssistUi } from './assist-ui';
import { banter, line, type Scene } from './lines';
import { firstYakuComment, recordGame, recordLabel, recordWin } from './records';
import { CpuPlayer, type CpuLevel, type CpuStyle } from './cpu';
import { MatchHud, tileImg, type ActButton, type SeatInfo } from './hud';
import { matchRule, type MatchLength } from './rules';
import { HumanSeat, type CallOptions, type SeatEvent, type TurnOptions } from './seat';
import { MatchView, type HandSlot, type Meld, type SeatState } from './view';
import { rubyHtml } from '../glossary';
import { scoreLabel, yakuDescription, yakuFan, yakuName } from './yaku';
import { localOf } from '../stage';

export interface MatchSetup {
  /** 相手3人 */
  opponents: CpuStyle[];
  length: MatchLength;
  level: CpuLevel;
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * 打っているあいだの、考える時間と一言の出し方。作者が調整しやすいよう、ここにまとめる。
 * 割合は 0〜1、時間はミリ秒(動作確認の pace をかける前)
 */
const CHAT = {
  /** ふつうの速さで1手に置く時間(この間でばらつく)。はやいは fastMs */
  baseMs: [350, 650] as const,
  fastMs: 100,
  /** 考えこむ割合と、足す時間。はやいでは割合も時間も半分 */
  ponder: 0.22,
  ponderMs: [900, 1700] as const,
  /** 考えこんだとき、唸り声を吹き出しに出す割合(出さなければ「・・・」が動くだけ) */
  mumble: 0.65,
  /** ほかの人がリーチしているとき、迷う割合と足す時間(困り顔になる) */
  danger: 0.6,
  dangerMs: [700, 1500] as const,
  /** 迷って捨てた牌が当たらなかったときの、ほっとした一言 */
  relief: 0.45,
  /** 引いた牌であがりに近づいたとき、笑顔になる割合と、一言を言う割合 */
  goodFace: 0.6,
  goodLine: 0.35,
  /** 捨てたあとの一言 */
  afterDiscard: 0.13,
  /** リーチの前のひと呼吸と、つぶやく割合 */
  preRiichiMs: [600, 1000] as const,
  preRiichiLine: 0.6,
  /** リーチのあと、あがれない牌を引いたときの一言 */
  waiting: 0.2,
  /** ほかの人の出来事への一言: 相手のリーチ、鳴かれた、主人公が鳴いた、ドラが増えた、山が残り少ない */
  otherRiichi: 0.6,
  calledFrom: 0.4,
  playerCall: 0.5,
  dora: 0.6,
  late: 0.7,
  /** 山の残りがこの枚数になったら「残り少ない」 */
  lateAt: 12,
  /** 主人公がこの時間(ミリ秒、実時間)考えていたら、急かさない一言(1局に1回まで) */
  playerWaitMs: 20000,
  /** 一言どうしの間: 同じ人は seatGap、誰かが話したあとはほかの人も anyGap あける */
  seatGap: 6000,
  anyGap: 1800,
};

/** 一言に使う乱数。進行役と相手の打ち方は Math.random を使うので、それとは分けて、対局の流れを変えない */
let chatSeed = (Date.now() ^ 0x9e3779b9) >>> 0;
function chatRand(): number {
  chatSeed = (chatSeed + 0x6d2b79f5) >>> 0;
  let t = chatSeed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = ([a, b]: readonly [number, number]): number => a + chatRand() * (b - a);
const never = <T>(): Promise<T> => new Promise<T>(() => undefined);
const WIND = ['東', '南', '西', '北'];

/** 打牌に使うキー(キーボードの最上段の左から13個)。e.code で見るので、日本語入力中でも効く */
const KEY_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'IntlYen'];

/** 牌の文字列('m123p406z11' など)を、牌の並びにする */
function tilesOf(str: string): string[] {
  const out: string[] = [];
  let suit = '';
  for (const ch of str) {
    if ('mpsz'.includes(ch)) suit = ch;
    else if (suit && ch >= '0' && ch <= '9') out.push(suit + ch);
  }
  return out;
}

/** 赤い5も普通の5として見た牌 */
const norm = (code: string): string => code[0] + tileNum(code);

/**
 * 面子の文字列(ライブラリの書き方)を、並べ方にする。
 * チー 'm12-3'(- の前の牌を上家から)、ポン 'z555='、大明槓 'm5555+'、暗槓 'm5550'、加槓 'm555=5'。
 * 鳴いた牌は、出した人の向きに横にする: 上家(-)は左端、対面(=)は左から2枚目、下家(+)は右端。
 */
export function toMeld(m: string): Meld {
  const s = m[0];
  const items = m.slice(1).match(/\d[+=-]?/g) ?? [];
  const called = items.findIndex((i) => i.length === 2);
  if (called < 0) {
    // 暗槓。両端を裏にする
    return { codes: items.map((i) => s + i), sideways: -1, down: [0, items.length - 1] };
  }
  const dir = items[called][1];
  const kakan = items.length === 4 && !m.endsWith(dir);
  const rest = items.filter((_, i) => i !== called && !(kakan && i === 3)).map((i) => s + i[0]);
  const at = dir === '-' ? 0 : dir === '=' ? 1 : rest.length;
  const codes = [...rest];
  codes.splice(at, 0, s + items[called][0]);
  return { codes, sideways: at, added: kakan ? s + items[3] : undefined };
}

/** 面子のうち、自分の手から出す牌(チーの選び分けのボタンに出す) */
function handTilesOf(m: string): string[] {
  const s = m[0];
  return (m.slice(1).match(/\d[+=-]?/g) ?? []).filter((i) => i.length === 1).map((i) => s + i);
}

/** 相手キャラが自分の番に何をするか(考える演出に使う) */
export interface ThinkInfo {
  /** 牌を引いたあとか、鳴いたあとか */
  from: 'draw' | 'call';
  act: 'discard' | 'riichi' | 'tsumo' | 'gang';
  /** 前に捨てたあとの向聴数(あがりまでの距離。0 がテンパイ) */
  before: number;
  /** いまの手(捨てる前)で、いちばん良い向聴数 */
  best: number;
  /** もうリーチしている */
  inRiichi: boolean;
}

/** 自分の番だけ、考える時間(と演出)を置いてから返事をする相手キャラ */
class PacedCpu extends CpuPlayer {
  /** 前に捨てたあとの向聴数 */
  private x = 8;

  constructor(who: CpuStyle, level: CpuLevel, private think: (info: ThinkInfo | null) => Promise<void>) {
    super(who, level);
  }

  action(msg: Msg, callback?: (reply?: Reply) => void): void {
    if (!callback) return super.action(msg);
    super.action(msg, (r) => {
      if (msg.qipai) this.x = Util.xiangting(this.shoupai);
      const own = !!r && !!(r.dapai || r.gang || (r.hule && (msg.zimo || msg.gangzimo)));
      if (!own) return callback(r);
      let info: ThinkInfo | null = null;
      try {
        info = this.info(msg, r);
      } catch {
        info = null;
      }
      // 演出でエラーが起きても、返事は必ずする(進行役を止めない)
      void Promise.resolve()
        .then(() => this.think(info))
        .catch(() => undefined)
        .then(() => callback(r));
    });
  }

  private info(msg: Msg, r: Reply): ThinkInfo {
    const sp = this.shoupai;
    const before = this.x;
    if (r.dapai) this.x = Util.xiangting(sp.clone().dapai(r.dapai.replace('*', '')));
    return {
      from: msg.fulou ? 'call' : 'draw',
      act: r.hule ? 'tsumo' : r.gang ? 'gang' : r.dapai?.endsWith('*') ? 'riichi' : 'discard',
      before,
      best: Util.xiangting(sp),
      inRiichi: sp.lizhi,
    };
  }
}

export class MatchGame {
  active = false;
  onMenu: (() => void) | null = null;
  /** 終局の「タイトルへ」 */
  onExit: (() => void) | null = null;
  /** 演出の待ち時間の倍率。動作確認で小さくして、早く進める(画面の動きそのものは変わらない) */
  pace = 1;
  /** 画面の側で起きたエラー(動作確認で見る)。起きても、その知らせには「何もしない」と返して先へ進める */
  errors: string[] = [];
  /** 動いている進行役(動作確認用。山を仕込むのに使う) */
  game: Game | null = null;
  private view: MatchView;
  private hud: MatchHud;
  private run = 0;
  private human: HumanSeat | null = null;
  private setup: MatchSetup | null = null;
  private whoById: (CpuStyle | null)[] = [];
  private names: string[] = [];
  private seats: SeatState[] = [];
  private dora: string[] = [];
  /** 最後に牌を捨てた人(画面の席)。鳴かれたら、その人の河から牌を取る */
  private lastDiscard = -1;
  private turn = -1;
  /** 局の終わりに見せる点数(進行役の盤面には、まだ足されていないため) */
  private endScores: number[] | null = null;
  /** 自分の番の入力待ち */
  private turnWait: { opts: TurnOptions; riichi: boolean; resolve: (r: Reply) => void } | null = null;
  private assist: AssistUi;
  /** 対局の最初の局を配ったか(開局のあいさつを1回だけ出す) */
  private opened = false;
  /** 局の番号(配るたびに増える)。遅れて出す一言が、次の局に出ないようにする */
  private hand = 0;
  /** 局が終わってから次を配るまでは、打っているあいだの一言を出さない */
  private quiet = true;
  /** 一言の間: 画面の席ごとに最後に話した時刻と、誰かが最後に話した時刻 */
  private chatAt = [0, 0, 0, 0];
  private chatAny = 0;
  /** 迷って捨てた人(画面の席)。次に誰かが牌を引いたら(当たらなかったので)ほっとする */
  private relieved = -1;
  /** 捨てたあとに一言を言う人 */
  private afterLine = new Set<number>();
  /** この局で「残り少ない」と、主人公への声かけを言ったか */
  private saidLate = false;
  private saidWait = false;

  constructor(private table: Table, private root: HTMLElement) {
    this.view = new MatchView(table);
    this.hud = new MatchHud(root);
    this.assist = new AssistUi({
      hud: this.hud,
      view: this.view,
      faces: () => this.table.assistOn,
      ctx: () => (this.active && this.human && this.seats.length ? this.human.assistCtx() : null),
      dapaiOf: (s) => this.dapaiOf(s),
      // 「ココアに聞く」で話すのはココアなので、ココアの呼び方にする(チノちゃん、自分のことは「私」)
      namesByL: () => [0, 1, 2, 3].map((l) => {
        const v = this.vs(l);
        const who = this.whoById[v];
        return who ? cocoaCalls(who) : callName('cocoa');
      }),
      cocoaSeat: () => {
        const v = this.whoById.indexOf('cocoa');
        return v > 0 ? v : null;
      },
    });
    this.view.onAssistChanged = () => {
      this.hud.assist = this.table.assistOn;
      this.hud.setDora(this.dora, this.table.assistOn);
    };
    const clearHover = (): void => {
      if (!this.view.hoveredSlot && !root.style.cursor) return;
      this.view.hover(null);
      root.style.cursor = '';
      this.assist.hover(null);
    };
    root.addEventListener('pointermove', (e) => {
      if (!this.active || e.pointerType === 'touch') return;
      if (document.querySelector('.overlay.on') || this.hud.popOpen || this.hud.modalOpen || (e.target as HTMLElement).closest('button, .mt-pop, .mt-end, .mt-cut')) {
        clearHover();
        return;
      }
      const p = this.stagePoint(e);
      const before = this.view.hoveredSlot;
      this.view.hover(this.view.handAt(p.x, p.y));
      root.style.cursor = this.view.hoveredSlot ? 'pointer' : '';
      if (this.view.hoveredSlot !== before) this.assist.hover(this.view.hoveredSlot);
    });
    root.addEventListener('pointerleave', clearHover);
    root.addEventListener('pointerdown', (e) => {
      if (!this.active || !e.isPrimary || e.button !== 0) return;
      const target = e.target as HTMLElement;
      // 補助の小窓が開いていれば、外を押したら閉じるだけにする
      if (this.hud.popOpen) {
        if (!target.closest('#mtPop, #mtAssist')) this.hud.showPop(null);
        return;
      }
      if (document.querySelector('.overlay.on') || this.hud.modalOpen || target.closest('button, .mt-end, .mt-cut')) return;
      const p = this.stagePoint(e);
      const s = this.view.handAt(p.x, p.y);
      if (s) this.clickSlot(s);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.querySelector('.overlay.on') || !this.turnWait) return;
      if (e.code === 'Space') {
        e.preventDefault();
        const d = this.view.drawnSlot;
        if (d) this.clickSlot(d);
        return;
      }
      const i = KEY_CODES.indexOf(e.code);
      if (i < 0) return;
      e.preventDefault();
      const slots = this.view.handSlots().filter((s) => s !== this.view.drawnSlot);
      if (slots[i]) this.clickSlot(slots[i]);
    });
  }

  private pause(ms: number): Promise<void> {
    return wait(ms * this.pace);
  }

  /** 画面の座標(1920×1080)に直す */
  private stagePoint(e: PointerEvent): { x: number; y: number } {
    const p = localOf(document.getElementById('stage')!, e.clientX, e.clientY);
    return { x: p.u * 1920, y: p.v * 1080 };
  }

  // ---- 始める・やめる ----

  async start(setup: MatchSetup): Promise<void> {
    this.teardown();
    this.active = true;
    this.opened = false;
    const run = ++this.run;
    this.setup = setup;
    // 相手3人の席はくじで決める。id 1 が右、2 が向かい、3 が左
    const opp = [...setup.opponents];
    for (let i = opp.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [opp[i], opp[j]] = [opp[j], opp[i]];
    }
    this.whoById = [null, ...opp];
    this.names = [playerName(), ...opp.map((w) => CHARS[w].name)];
    const infos: SeatInfo[] = this.names.map((name, v) => ({ who: this.whoById[v], name, wind: v }));
    await this.hud.build(infos, '');
    if (run !== this.run) return;
    this.hud.assist = this.table.assistOn;
    this.hud.on('mtMenu', () => this.onMenu?.());
    this.hud.on('mtAssist', () => this.togglePop());
    this.hud.on('mtAsk', () => {
      sfx('select');
      void this.assist.ask();
    });
    this.root.dataset.view = save.settings.tableView;
    this.view.open();

    const human = new HumanSeat((ev) => this.handle(ev, run));
    human.onError = (e) => { this.errors.push(String((e as Error)?.stack ?? e)); };
    this.human = human;
    const cpus = opp.map((w) => new PacedCpu(w, setup.level, (info) => this.cpuThink(w, info, run)));
    const game = new Game([human, ...cpus], () => undefined, matchRule(setup.length), 'フリー対局');
    this.game = game;
    game.kaiju();
  }

  /** 対局をやめる(メニューの「タイトルへ」など) */
  stop(): void {
    this.teardown();
    this.active = false;
  }

  private teardown(): void {
    this.run++;
    this.quiet = true;
    this.relieved = -1;
    this.afterLine.clear();
    this.seats = [];
    this.human?.stop();
    this.human = null;
    this.game = null;
    this.turnWait = null;
    this.endScores = null;
    this.view.handEnabled = false;
    this.view.close();
    this.hud.reset();
    this.root.style.cursor = '';
    this.root.innerHTML = '';
  }

  /** 設定(点数の向き、卓の見え方)が変わったとき */
  applyPrefs(): void {
    this.root.dataset.view = save.settings.tableView;
    if (this.active) {
      this.view.applyPrefs();
      this.assist.refresh();
    }
  }

  /** 補助ボタンの小窓(牌の補助表示と、対局の補助の段階を切り替える) */
  private togglePop(): void {
    sfx('select');
    if (this.hud.popOpen) {
      this.hud.showPop(null);
      return;
    }
    this.hud.showAdvice(null);
    const s = save.settings;
    const seg = (id: string, opts: [string, string][], cur: string): string =>
      `<div class="seg" data-k="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'sel' : ''}">${l}</button>`).join('')}</div>`;
    const el = this.hud.showPop(`
      <div class="pr"><div class="pl">牌の数字と読み方</div>${seg('tile', [['1', 'オン'], ['0', 'オフ']], s.tileAssist ? '1' : '0')}</div>
      <div class="pr"><div class="pl">対局の補助</div>${seg('lv', [['full', 'フル'], ['light', 'ひかえめ'], ['none', 'なし']], s.assistLevel)}</div>
      <p class="note">フル: テンパイの印、待ちと残り枚数、ねらえる役、注意<br>ひかえめ: 注意だけ(どちらも「ココアに聞く」を使えます)</p>`);
    if (!el) return;
    el.querySelectorAll<HTMLElement>('[data-k]').forEach((g) => g.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
      if (g.dataset.k === 'tile') {
        s.tileAssist = b.dataset.v === '1';
        this.table.setAssist(s.tileAssist);
      } else {
        s.assistLevel = b.dataset.v as AssistLevel;
        this.assist.refresh();
        this.assist.hover(this.view.hoveredSlot);
      }
      persist();
      sfx('select');
    }));
  }

  /** 真ん中の表示を描き直す(字が届いたとき) */
  redrawPanel(): void {
    if (this.active) this.view.redrawPanel();
  }

  // ---- 知らせを受けて、画面を動かす ----

  private async handle(ev: SeatEvent, run: number): Promise<Reply | undefined> {
    if (run !== this.run) return never();
    const m = ev.msg;
    let r: Reply | undefined;
    if (m.qipai) await this.onQipai(run);
    else if (m.zimo || m.gangzimo) r = await this.onZimo((m.zimo ?? m.gangzimo)!, !!m.gangzimo, run, ev.turn);
    else if (m.dapai) r = await this.onDapai(m.dapai, run, ev.call);
    else if (m.fulou) r = await this.onFulou(m.fulou, run, ev.turn);
    else if (m.gang) r = await this.onGang(m.gang, !!ev.chankan, run);
    else if (m.kaigang) this.onKaigang(m.kaigang.baopai);
    else if (m.hule) await this.onHule(m.hule, run);
    else if (m.pingju) await this.onPingju(m.pingju, run);
    else if (m.jieju) await this.onJieju(m.jieju, run);
    // メニューなどを開いているあいだは、先へ進めない
    while (document.querySelector('.overlay.on') && run === this.run) await wait(150);
    if (run !== this.run) return never();
    return r;
  }

  private get board() {
    return this.human!.model;
  }

  /** 進行役の席 l を、画面の席にする */
  private vs(l: number): number {
    return (l - this.human!.seat + 4) % 4;
  }

  /** 画面の席を、進行役の席 l にする */
  private lOf(v: number): number {
    return (this.human!.seat + v) % 4;
  }

  private roundName(): string {
    const b = this.board;
    return `${WIND[b.zhuangfeng]}${b.jushu + 1}局`;
  }

  private refreshPanel(turn = this.turn): void {
    this.turn = turn;
    const b = this.board;
    this.seats.forEach((s, v) => { s.score = this.endScores?.[v] ?? b.defen[v]; });
    this.view.updatePanel({ round: this.roundName(), honba: b.changbang, kyotaku: this.endScores ? 0 : b.lizhibang, remaining: b.shan.paishu, turn });
    this.hud.setTurn(turn);
  }

  /** 自分の手牌(鳴いた牌と、引いた牌 drawn を除く) */
  private concealed(drawn: string | null): string[] {
    const out = tilesOf(this.human!.shoupai.toString().split(',')[0]);
    if (drawn) {
      const i = out.lastIndexOf(drawn);
      if (i >= 0) out.splice(i, 1);
    }
    return out;
  }

  private face(v: number, face: Face, holdMs = 0): void {
    if (v !== 0) this.hud.setFace(v, face, holdMs);
  }

  /** 相手キャラ(画面の席 v)の、出来事への一言。ほかの吹き出しがあっても入れ替える。主人公の席には出さない */
  private say(v: number, scene: Scene, delay = 0): void {
    const who = this.whoById[v];
    if (!who) return;
    this.speak(v, line(who, scene), delay);
  }

  /** 吹き出しを出す。遅らせるときは、そのあいだに対局や局が変わったら出さない */
  private speak(v: number, text: string, delay = 0): void {
    const now = performance.now() + delay * this.pace;
    this.chatAt[v] = Math.max(this.chatAt[v], now);
    if (!delay) return this.hud.say(v, text);
    const run = this.run;
    const hand = this.hand;
    window.setTimeout(() => {
      if (run === this.run && hand === this.hand) this.hud.say(v, text);
    }, delay * this.pace);
  }

  /**
   * 打っているあいだの一言。割合 p で言う。ほかの吹き出しが出ているとき、局の終わり、話したばかりのときは言わない。
   * thought は考えている吹き出しにする(stopThink で消す)。pair は直前の一言の続き(迷ったあとのほっとした一言)で、
   * 間をあけずに言う(ほかの吹き出しを上書きしないのは同じ)。言ったら true
   */
  private chat(v: number, scene: Scene, p: number, o: { delay?: number; thought?: boolean; pair?: boolean } = {}): boolean {
    const who = this.whoById[v];
    if (!who || this.quiet || this.hud.busy(v) || chatRand() >= p) return false;
    const now = performance.now();
    if (!o.pair && (now < this.chatAt[v] + CHAT.seatGap * this.pace || now < this.chatAny + CHAT.anyGap * this.pace)) return false;
    this.chatAt[v] = now;
    this.chatAny = now;
    const text = line(who, scene, chatRand);
    if (o.thought) this.hud.think(v, text);
    else if (o.delay) {
      const run = this.run;
      const hand = this.hand;
      window.setTimeout(() => {
        if (run === this.run && hand === this.hand && !this.quiet && !this.hud.busy(v)) this.hud.say(v, text);
      }, o.delay * this.pace);
    } else this.hud.say(v, text);
    return true;
  }

  /** 考えている吹き出し(「・・・」が動くだけ)。ほかの吹き出しが出ていれば出さない */
  private dots(v: number): boolean {
    if (this.quiet || this.hud.busy(v)) return false;
    this.hud.think(v, null);
    return true;
  }

  /** 相手キャラのうち、でたらめに1人(一言用の乱数を使う) */
  private anyCpu(except: number[] = []): number | null {
    const c = [1, 2, 3].filter((v) => !except.includes(v));
    return c.length ? c[Math.floor(chatRand() * c.length)] : null;
  }

  /**
   * 相手キャラが自分の番で考える。考える時間を置き、そのあいだ迷う様子や唸り声、表情を見せる。
   * ここで起きたエラーは errors に入れ、時間だけ置いて先へ進める
   */
  private async cpuThink(who: CpuStyle, info: ThinkInfo | null, run: number): Promise<void> {
    const fast = save.settings.cpuSpeed === 'fast';
    const base = fast ? CHAT.fastMs : between(CHAT.baseMs);
    const v = this.whoById.indexOf(who);
    if (run !== this.run || v < 1 || !info) return wait(base * this.pace);
    let extra = 0;
    let face: Face | null = null;
    let bubble = false;
    try {
      const half = fast ? 0.5 : 1;
      const risky = !info.inRiichi && this.seats.some((s, o) => o !== v && s.riichi);
      if (info.from === 'call' || info.act === 'tsumo' || info.act === 'gang') {
        // 鳴いたあとは「もらうぞ」の一言が出ているので、間だけ置く。ツモとカンは、すぐ宣言を見せる
      } else if (info.inRiichi) {
        // リーチのあとは、引いた牌をすぐ捨てる
        extra = -base * 0.4;
        this.chat(v, 'waiting', CHAT.waiting);
      } else if (info.act === 'riichi') {
        extra = between(CHAT.preRiichiMs) * half;
        bubble = this.chat(v, 'preRiichi', CHAT.preRiichiLine, { thought: true });
      } else if (risky && chatRand() < CHAT.danger) {
        extra = between(CHAT.dangerMs) * half;
        face = 'trouble';
        bubble = this.chat(v, 'danger', CHAT.mumble, { thought: true }) || this.dots(v);
        this.relieved = v;
      } else {
        if (info.best < info.before && chatRand() < CHAT.goodFace) {
          face = 'smile';
          this.chat(v, 'goodDraw', CHAT.goodLine);
        } else if (chatRand() < CHAT.ponder * half) {
          extra = between(CHAT.ponderMs) * half;
          bubble = this.chat(v, 'think', CHAT.mumble, { thought: true }) || this.dots(v);
        }
        if (chatRand() < CHAT.afterDiscard) this.afterLine.add(v);
      }
      if (face === 'smile') this.face(v, 'smile', (base + extra + 1400) * this.pace);
      else if (face) this.face(v, face);
    } catch (e) {
      this.errors.push(String((e as Error)?.stack ?? e));
    }
    await wait(Math.max(60, base + extra) * this.pace);
    if (run !== this.run) return;
    if (bubble) this.hud.stopThink(v);
    if (face === 'trouble') this.face(v, 'normal');
  }

  /** 相手3人のうち、でたらめに1人 */
  private someone(except: number[] = []): number | null {
    const c = [1, 2, 3].filter((v) => !except.includes(v));
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }

  /** カットインを出すか(設定)。riichi はリーチのカットイン */
  private cutinOn(riichi: boolean): boolean {
    const c = save.settings.cutin;
    return c === 'always' || (c === 'win' && !riichi);
  }

  /** 相手キャラのカットイン。出さない設定なら、宣言の文字と吹き出しにする */
  private async declare(v: number, word: string, scene: Scene, face: Face, color: string): Promise<void> {
    const who = this.whoById[v]!;
    const t = line(who, scene);
    if (this.cutinOn(scene === 'riichi')) {
      sfx('pop');
      await this.hud.cutin({ who, face, word, text: t, ms: 1400 * this.pace });
    } else {
      this.hud.flash(word, color);
      this.hud.say(v, t);
    }
  }

  private async onQipai(run: number): Promise<void> {
    const h = this.human!;
    const b = this.board;
    this.hand++;
    this.quiet = true;
    this.relieved = -1;
    this.afterLine.clear();
    this.saidLate = false;
    this.saidWait = false;
    this.endScores = null;
    this.dora = [b.shan.baopai[0]];
    this.lastDiscard = -1;
    this.seats = [0, 1, 2, 3].map((v) => ({
      name: this.names[v], wind: this.lOf(v), score: b.defen[v], riichi: false, discards: [], melds: [], handCount: 13, drawn: false,
    }));
    this.view.resetHand();
    this.view.setSeats(this.seats);
    const dice = 2 + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6);
    this.view.buildWall(this.vs(0), dice);
    this.view.takeWall(52);
    this.view.flipDora(0, this.dora[0]);
    this.view.buildPanel();
    this.view.setPonds();
    this.view.layoutHands();
    this.view.setSelfMelds([]);
    this.hud.setWinds(this.seats.map((s) => s.wind));
    this.hud.hidePanel();
    for (let v = 0; v < 4; v++) {
      this.hud.setRiichi(v, false);
      this.face(v, 'normal');
    }
    this.hud.setDora(this.dora, this.table.assistOn);
    this.hud.setActs([], () => undefined);
    this.hud.setKeys([], null);
    this.assist.clear();
    this.view.setHand(this.concealed(null), null, false);
    this.refreshPanel(-1);
    this.assist.refresh();
    const honba = b.changbang ? ` ${b.changbang}本場` : '';
    this.hud.flash(this.roundName() + honba, h.seat === 0 ? '#e2668a' : '#ee9d4c');
    sfx('pop');
    if (!this.opened) {
      // 開局のあいさつ。3人が順に
      this.opened = true;
      [1, 2, 3].forEach((v, i) => this.say(v, 'start', 500 + i * 450));
      await this.pause(1900);
    } else await this.pause(1300);
    if (run !== this.run) return;
    this.quiet = false;
  }

  private async onZimo(z: { l: number; p: string }, rinshan: boolean, run: number, turn?: TurnOptions): Promise<Reply | undefined> {
    const v = this.vs(z.l);
    if (rinshan) this.view.drawRinshan();
    else this.view.drawFromWall();
    this.refreshPanel(v);
    // 迷って捨てた牌に、誰もロンしなかった
    if (this.relieved > 0) {
      const o = this.relieved;
      this.relieved = -1;
      this.chat(o, 'relief', CHAT.relief, { delay: 120, pair: true });
    }
    if (!this.saidLate && this.board.shan.paishu <= CHAT.lateAt) {
      this.saidLate = true;
      const o = this.anyCpu([v]);
      if (o !== null) this.chat(o, 'late', CHAT.late, { delay: 200 });
    }
    if (v === 0) {
      this.view.setHand(this.concealed(z.p), z.p);
      sfx('tile');
      return turn ? this.myTurn(turn) : undefined;
    }
    this.seats[v].drawn = true;
    this.view.setOppDrawn(v, true);
    await this.pause(120);
    if (run !== this.run) return undefined;
    return undefined;
  }

  private async onDapai(d: { l: number; p: string }, run: number, call?: CallOptions): Promise<Reply | undefined> {
    const v = this.vs(d.l);
    const code = d.p.slice(0, 2);
    const riichi = d.p.endsWith('*');
    this.lastDiscard = v;
    const disc = { code, sideways: riichi };
    this.seats[v].discards.push(disc);
    if (v === 0) {
      this.view.setHand(this.concealed(null), null);
      this.hud.setKeys([], null);
    } else {
      this.seats[v].drawn = false;
      this.view.setOppDrawn(v, false);
      if (this.afterLine.delete(v) && !riichi) this.chat(v, 'afterDiscard', 1, { delay: 150 });
    }
    await this.view.addDiscard(v, disc);
    if (run !== this.run) return undefined;
    if (riichi) {
      this.seats[v].riichi = true;
      this.view.setStick(v, true);
      this.hud.setRiichi(v, true);
      // 自分のリーチには相手3人が驚き、1人が一言。相手のリーチは、その人が得意げ(カットイン)
      if (v === 0) {
        this.hud.flash('リーチ', '#e2668a');
        sfx('pop');
        for (const o of [1, 2, 3]) this.face(o, 'surprise', 1600);
        const o = this.someone();
        if (o !== null) this.say(o, 'playerRiichi', 500);
        await this.pause(900);
        if (run !== this.run) return undefined;
      } else {
        this.face(v, 'proud', 2400);
        await this.declare(v, 'リーチ', 'riichi', 'proud', '#e2668a');
        if (run !== this.run) return undefined;
        // ほかの相手キャラ(リーチしていない人)が1人、驚いて一言
        const o = this.anyCpu([v, ...[1, 2, 3].filter((x) => this.seats[x].riichi)]);
        if (o !== null && this.chat(o, 'otherRiichi', CHAT.otherRiichi, { delay: 150 })) this.face(o, 'surprise', 1600);
        if (!this.cutinOn(true)) {
          await this.pause(900);
          if (run !== this.run) return undefined;
        }
      }
    }
    this.refreshPanel(v);
    const r = call ? await this.offerCall(call, { seat: v, code }) : undefined;
    if (run !== this.run) return undefined;
    // 見送ったあとの様子(フリテンなど)を出す。ロンしたときは局が終わるので出さない
    if (!r?.hule) this.assist.refresh();
    return r;
  }

  private async onFulou(f: { l: number; m: string }, run: number, turn?: TurnOptions): Promise<Reply | undefined> {
    const v = this.vs(f.l);
    const src = this.lastDiscard;
    if (src >= 0) {
      this.seats[src].discards.pop();
      this.view.popDiscard(src);
      this.face(src, 'surprise', 1800);
      this.afterLine.delete(src);
    }
    this.relieved = -1;
    this.seats[v].melds.push(toMeld(f.m));
    const name = /^[mpsz]\d{4}/.test(f.m) ? 'カン' : /^[mpsz](\d)\1\1/.test(f.m.replace(/0/g, '5')) ? 'ポン' : 'チー';
    sfx('select');
    if (v === 0) {
      this.view.setSelfMelds(this.seats[0].melds);
      this.view.setHand(this.concealed(null), null);
      this.hud.flash(name, '#3f9a62');
      // 主人公が鳴いたら、まず誰か(ココアが多め)が一言。言わなければ、鳴かれた人が一言
      const c = this.whoById.indexOf('cocoa');
      const o = c > 0 && c !== src && chatRand() < 0.6 ? c : this.anyCpu([src]);
      const said = o !== null && this.chat(o, 'playerCall', CHAT.playerCall, { delay: 500 });
      if (!said && src > 0) this.chat(src, 'calledFrom', CHAT.calledFrom, { delay: 900 });
    } else {
      // ポン・チーのあとは1枚捨てるので、引いた牌のぶんも立てておく(大明槓は、このあと嶺上牌を引く)
      this.seats[v].handCount = 13 - 3 * this.seats[v].melds.length;
      this.seats[v].drawn = name !== 'カン';
      this.view.layoutHands();
      this.hud.callout(v, name);
      this.say(v, 'call', 250);
      if (src > 0 && src !== v) this.chat(src, 'calledFrom', CHAT.calledFrom, { delay: 900 });
    }
    this.refreshPanel(v);
    await this.pause(600);
    if (run !== this.run) return undefined;
    return v === 0 && turn ? this.myTurn(turn) : undefined;
  }

  private async onGang(g: { l: number; m: string }, chankan: boolean, run: number): Promise<Reply | undefined> {
    const v = this.vs(g.l);
    const s = this.seats[v];
    const meld = toMeld(g.m);
    if (meld.added) {
      // 加槓: ポンしていた面子に1枚足す
      const key = norm(meld.added);
      const i = s.melds.findIndex((x) => x.codes.length === 3 && x.codes.every((c) => norm(c) === key));
      if (i >= 0) s.melds[i] = meld;
      else s.melds.push(meld);
    } else s.melds.push(meld);
    sfx('select');
    if (v === 0) {
      this.view.setSelfMelds(s.melds);
      this.view.setHand(this.concealed(null), null);
      this.hud.flash('カン', '#3f9a62');
    } else {
      s.handCount = 13 - 3 * s.melds.length;
      s.drawn = false;
      this.view.layoutHands();
      this.hud.callout(v, 'カン');
    }
    await this.pause(600);
    if (run !== this.run || !chankan) return undefined;
    const r = await this.offerCall({ ron: true, chi: [], pon: [], kan: [] }, meld.added ? { seat: null, code: meld.added } : undefined);
    if (run !== this.run) return undefined;
    if (!r?.hule) this.assist.refresh();
    return r;
  }

  private onKaigang(baopai: string): void {
    this.dora.push(baopai);
    this.view.flipDora(this.dora.length - 1, baopai);
    this.hud.setDora(this.dora, this.table.assistOn);
    sfx('pop');
    const o = this.anyCpu();
    if (o !== null) this.chat(o, 'dora', CHAT.dora, { delay: 300 });
  }

  // ---- 自分の番 ----

  /** 牌を捨てたときの返事の文字列。引いた牌は '_' を付ける */
  private dapaiOf(slot: HandSlot): string {
    return slot === this.view.drawnSlot ? slot.code + '_' : slot.code;
  }

  private applyLocks(): void {
    const w = this.turnWait;
    for (const s of this.view.handSlots()) {
      s.locked = !w || !(w.riichi ? w.opts.riichi : w.opts.dapai).includes(this.dapaiOf(s));
    }
  }

  private updateKeys(): void {
    if (!this.turnWait) return this.hud.setKeys([], null);
    const slots = this.view.handSlots();
    const d = this.view.drawnSlot;
    this.hud.setKeys(slots.filter((s) => s !== d).map((s) => s.x), d ? d.x : null);
  }

  private myTurn(opts: TurnOptions): Promise<Reply> {
    return new Promise((resolve) => {
      this.turnWait = { opts, riichi: false, resolve };
      this.applyLocks();
      this.view.handEnabled = true;
      this.updateKeys();
      this.turnButtons();
      this.assist.turn(opts, false);
      this.watchIdle();
      // リーチのあとは、引いた牌を自動で捨てる(設定)。ツモやカンができるときは止まって待つ
      if (save.settings.riichiAuto && this.human?.shoupai.lizhi && !opts.tsumo && !opts.gang.length && opts.dapai.length === 1) {
        const w = this.turnWait;
        const run = this.run;
        void (async () => {
          await this.pause(500);
          while (document.querySelector('.overlay.on') && run === this.run) await wait(150);
          if (this.turnWait !== w || run !== this.run) return;
          const d = this.view.drawnSlot;
          if (d) this.clickSlot(d);
        })();
      }
    });
  }

  /**
   * 主人公が長く考えていたら、急かさない一言を1回だけ(1局に1回まで)。ココアがいればココア。
   * メニューや補助の小窓を開いているあいだは数えない
   */
  private watchIdle(): void {
    if (this.saidWait) return;
    const w = this.turnWait;
    const run = this.run;
    void (async () => {
      // 実際に過ぎた時間で数える(画面が重いと、待ちの1回が 0.5 秒より長くなるため)
      let idle = 0;
      let last = performance.now();
      while (this.turnWait === w && run === this.run && !this.saidWait) {
        await wait(500);
        // 待っているあいだに対局をやめた、番が終わった、というときは、画面をさわらずに終わる
        // (やめたあとは対局の画面が片づいていて、読もうとするとエラーになる)
        if (this.turnWait !== w || run !== this.run) break;
        const now = performance.now();
        const dt = now - last;
        last = now;
        if (document.querySelector('.overlay.on') || this.hud.popOpen) continue;
        idle += dt;
        if (idle < CHAT.playerWaitMs || this.turnWait !== w || run !== this.run) continue;
        const c = this.whoById.indexOf('cocoa');
        const o = c > 0 ? c : this.anyCpu();
        if (o !== null && this.chat(o, 'playerWait', 1)) this.saidWait = true;
        else idle -= 2000;
      }
    })();
  }

  private turnButtons(): void {
    const w = this.turnWait;
    if (!w) return this.hud.setActs([], () => undefined);
    const list: ActButton[] = [];
    if (w.riichi) list.push({ id: 'cancel', label: 'やめる', kind: 'pass' });
    else {
      if (w.opts.tsumo) list.push({ id: 'tsumo', label: 'ツモ', kind: 'win' });
      if (w.opts.riichi.length) list.push({ id: 'riichi', label: 'リーチ', kind: 'riichi' });
      if (w.opts.gang.length) list.push({ id: 'gang', label: 'カン', kind: 'call' });
    }
    this.hud.setActs(list, (id) => this.pressTurn(id));
  }

  private endTurn(r: Reply): void {
    const w = this.turnWait;
    if (!w) return;
    this.turnWait = null;
    this.view.handEnabled = false;
    for (const s of this.view.handSlots()) s.locked = false;
    this.hud.setActs([], () => undefined);
    this.hud.setKeys([], null);
    this.assist.endTurn();
    w.resolve(r);
  }

  private pressTurn(id: string): void {
    const w = this.turnWait;
    if (!w) return;
    sfx('select');
    if (id === 'tsumo') return this.endTurn({ hule: '-' });
    if (id === 'riichi' || id === 'cancel') {
      // リーチは、テンパイのまま捨てられる牌を選んでもらう(ほかの牌は暗くする)
      w.riichi = id === 'riichi';
      this.applyLocks();
      this.assist.setRiichiPick(w.riichi);
      return this.turnButtons();
    }
    if (id === 'gang') {
      if (w.opts.gang.length === 1) return this.endTurn({ gang: w.opts.gang[0] });
      const list: ActButton[] = w.opts.gang.map((m) => ({ id: 'g:' + m, label: '', kind: 'call', tiles: toMeld(m).codes }));
      list.push({ id: 'back', label: 'もどる', kind: 'pass' });
      return this.hud.setActs(list, (x) => this.pressTurn(x));
    }
    if (id === 'back') return this.turnButtons();
    if (id.startsWith('g:')) return this.endTurn({ gang: id.slice(2) });
  }

  private clickSlot(slot: HandSlot): void {
    const w = this.turnWait;
    if (!w || slot.locked) return;
    const p = this.dapaiOf(slot);
    const list = w.riichi ? w.opts.riichi : w.opts.dapai;
    if (!list.includes(p)) return;
    void this.view.removeFromHand(slot);
    this.endTurn({ dapai: w.riichi ? p + '*' : p });
  }

  /** ほかの人の捨て牌(や加槓)に対して、ロン・ポン・チー・カンのボタンを出して待つ */
  private offerCall(c: CallOptions, target?: { seat: number | null; code: string }): Promise<Reply | undefined> {
    this.assist.offer(c);
    return new Promise((resolve) => {
      // どの牌の話かが分かるように、捨てられた牌を卓の上で目立たせ、ボタンにも同じ牌の絵を出す
      const got = target ? [target.code] : undefined;
      if (target) this.view.markDiscard(target.seat);
      const done = (r?: Reply): void => {
        this.hud.setActs([], () => undefined);
        this.view.markDiscard(null);
        this.assist.endOffer();
        resolve(r);
      };
      const main = (): void => {
        const list: ActButton[] = [];
        if (c.ron) list.push({ id: 'ron', label: 'ロン', kind: 'win', got });
        if (c.kan.length) list.push({ id: 'kan', label: 'カン', kind: 'call', got });
        if (c.pon.length) list.push({ id: 'pon', label: 'ポン', kind: 'call', got });
        if (c.chi.length) list.push({ id: 'chi', label: 'チー', kind: 'call', got });
        list.push({ id: 'pass', label: 'パス', kind: 'pass' });
        this.hud.setActs(list, press);
      };
      // 組み合わせが複数あれば、手から出す牌を見せて選んでもらう
      const choose = (all: string[]): void => {
        // 赤い5を使うかどうかだけが違う組み合わせは1つにまとめる(赤ドラはどこにあっても数えるので、損得が無い)。
        // 赤い5を使う方を残す(手に残すと、あとで捨ててしまうことがあるため)
        const seen = new Set<string>();
        const opts = [...all].sort((a, b) => Number(b.includes('0')) - Number(a.includes('0'))).filter((m) => {
          const key = handTilesOf(m).map(norm).join();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        if (opts.length === 1) return done({ fulou: opts[0] });
        const list: ActButton[] = opts.map((m) => ({ id: 'm:' + m, label: '', kind: 'call', tiles: handTilesOf(m), got }));
        list.push({ id: 'back', label: 'もどる', kind: 'pass' });
        this.hud.setActs(list, press);
      };
      const press = (id: string): void => {
        sfx('select');
        if (id === 'ron') done({ hule: '-' });
        else if (id === 'pass') done(undefined);
        else if (id === 'pon') choose(c.pon);
        else if (id === 'chi') choose(c.chi);
        else if (id === 'kan') choose(c.kan);
        else if (id === 'back') main();
        else if (id.startsWith('m:')) done({ fulou: id.slice(2) });
      };
      main();
      sfx('pop');
    });
  }

  // ---- 局の終わり ----

  private tiles(codes: (string | null)[], cls = ''): string {
    return codes.map((c) => tileImg(c, this.table.assistOn, cls)).join('');
  }

  /** 手牌の文字列を、並べた絵にする。last はあがり牌として少し離す */
  private handHtml(paistr: string, winTile: boolean): string {
    const [concealed, ...melds] = paistr.split(',');
    const t = tilesOf(concealed);
    const last = winTile ? t.pop() : undefined;
    const meldHtml = melds.filter(Boolean).map((m) => {
      const md = toMeld(m);
      const one = (c: string, i: number): string => {
        const t = tileImg(md.down?.includes(i) ? null : c, this.table.assistOn, i === md.sideways ? 'side' : '');
        // 加槓は、横にした牌の上に足した牌を重ねる
        return i === md.sideways && md.added ? `<span class="stack">${tileImg(md.added, this.table.assistOn, 'side')}${t}</span>` : t;
      };
      return `<span class="meld">${md.codes.map(one).join('')}</span>`;
    });
    return `<div class="hand">${this.tiles(t)}${last ? `<span class="win">${this.tiles([last])}</span>` : ''}${meldHtml.join('')}</div>`;
  }

  private scoreRows(before: number[], delta: number[], extra: (v: number) => string = () => '<span></span>'): string {
    return `<div class="rows">${[0, 1, 2, 3].map((v) => {
      const d = delta[v];
      const sign = d > 0 ? 'plus' : d < 0 ? 'minus' : '';
      return `<div class="row"><span class="nm">${this.names[v]}</span>${extra(v)}<span class="sc">${before[v]}</span><span class="d ${sign}">${d > 0 ? '+' : ''}${d || '±0'}</span><span class="sc after">${before[v] + d}</span></div>`;
    }).join('')}</div>`;
  }

  /**
   * あがりへの一言: 振り込んだ相手キャラ、主人公のあがりならココア(いなければ誰か1人)、
   * 決まった組み合わせ(リゼとシャロ、ココアとチノなど)の掛け合い
   */
  private reactToWin(v: number, from: number | null): void {
    const seated = [1, 2, 3].map((o) => this.whoById[o]).filter((w): w is CpuStyle => !!w);
    const seatOf = (w: CpuStyle): number => this.whoById.indexOf(w);
    const used: number[] = [v];
    const winner = this.whoById[v];
    const b = winner ? banter(winner, seated, from !== null ? this.whoById[from] : null) : null;
    if (b) {
      const by = seatOf(b.by);
      this.speak(by, b.text, 300);
      used.push(by);
      if (b.reply) this.speak(v, b.reply, 1300);
    }
    if (from !== null && from !== 0 && !used.includes(from)) {
      this.say(from, 'dealin', 300);
      used.push(from);
    }
    if (v === 0) {
      const c = seated.includes('cocoa') ? seatOf('cocoa') : null;
      const o = c !== null && !used.includes(c) ? c : this.someone(used);
      if (o !== null) this.say(o, 'playerWin', 500);
    }
  }

  private async onHule(h: HuleMsg, run: number): Promise<void> {
    const v = this.vs(h.l);
    const from = h.baojia == null ? null : this.vs(h.baojia);
    this.quiet = true;
    this.relieved = -1;
    this.turnWait = null;
    this.assist.clear();
    this.view.handEnabled = false;
    this.hud.setActs([], () => undefined);
    this.hud.setKeys([], null);
    sfx('ok');
    // あがった人は笑顔、振り込んだ人は困り顔、ほかは驚く。自分があがったら、先生のココアは(振り込んでいなければ)笑顔でほめる
    for (let o = 1; o < 4; o++) {
      const who = this.whoById[o];
      const f: Face = o === v ? 'smile' : o === from ? 'trouble' : who === 'cocoa' && v === 0 ? 'smile' : 'surprise';
      this.face(o, f);
    }
    const word = from === null ? 'ツモ' : 'ロン';
    if (v === 0) this.hud.flash(word, '#ee9d4c');
    else await this.declare(v, word, from === null ? 'tsumo' : 'ron', 'smile', '#ee9d4c');
    if (run !== this.run) return;
    this.reactToWin(v, from);
    await this.pause(v !== 0 && this.cutinOn(false) ? 1700 : 1900);
    if (run !== this.run) return;
    const before = [0, 1, 2, 3].map((o) => this.board.defen[o]);
    const delta = [0, 1, 2, 3].map((o) => h.fenpei[this.lOf(o)]);
    const head = `<div class="res-head"><b>${this.names[v]}</b>の${from === null ? 'ツモ' : `ロン<small>(${this.names[from]}から)</small>`}</div>`;
    const yaku = `<ul class="yaku${h.hupai.length > 4 ? ' many' : ''}">${h.hupai.map((y, i) => {
      const row = `<span>${yakuName(y.name)}</span><b>${yakuFan(y.fanshu)}</b>`;
      return yakuDescription(y.name)
        ? `<li><button class="yaku-help" data-id="role-${i}" aria-label="${yakuName(y.name)}、${yakuFan(y.fanshu)}の説明">${row}</button></li>`
        : `<li>${row}</li>`;
    }).join('')}</ul>`;
    const dora = `<div class="dora"><span>ドラ表示</span>${this.tiles(this.dora)}${h.fubaopai ? `<span>裏ドラ表示</span>${this.tiles(h.fubaopai)}` : ''}</div>`;
    // 本場とリーチ棒のぶんは点数の外で受け取るので、点数の動きと合うよう書き添える
    const extra = h.fenpei[h.l] - h.defen;
    const pts = `<div class="pts"><span>${scoreLabel(h.fu, h.fanshu, h.damanguan)}</span><b>${h.defen}点</b>${extra > 0 ? `<small>リーチ棒・本場 +${extra}</small>` : ''}</div>`;
    const body = `<div class="mt-res">${head}${this.handHtml(h.shoupai, true)}${dora}<div class="mid">${yaku}${pts}</div>${this.scoreRows(before, delta)}</div>`;
    // 自分のあがりは記録する。初めての役があれば、結果のあとにココアが一言
    const fresh = v === 0 ? recordWin(h.hupai) : [];
    // 説明から戻っても、記録・音・点数の更新は繰り返さない。
    while (run === this.run) {
      const id = await this.hud.showPanel('あがり', body, [{ id: 'next', label: '次へ', primary: true }], 'wide');
      if (id === 'next' || run !== this.run) break;
      const role = h.hupai[Number(id.slice('role-'.length))];
      const desc = role && yakuDescription(role.name);
      if (!desc) continue;
      const note = `<div class="yaku-detail"><strong>${yakuName(role.name)}</strong>
        <b>今回のあがりで ${yakuFan(role.fanshu)}</b><p>${rubyHtml(desc)}</p></div>`;
      await this.hud.showPanel('あがりの解説', note, [{ id: 'back', label: '結果にもどる', primary: true }], 'first');
    }
    if (run !== this.run) return;
    this.endScores = before.map((b, o) => b + delta[o]);
    this.refreshPanel(-1);
    if (fresh.length) {
      const icon = await iconHtml('cocoa', 'smile');
      if (run !== this.run) return;
      const names = fresh.map((k) => `<b>${recordLabel(k)}</b>`).join('・');
      // ココアは、いちばんまれな役についてひとこと
      const say = firstYakuComment(fresh[fresh.length - 1]).replace(/\n/g, '<br>');
      sfx('ok');
      await this.hud.showPanel('はじめての役', `<div class="mt-first"><div class="names">${names}</div><div class="talk">${icon}<div class="say"><div class="nm">ココア</div><p>${say}</p></div></div></div>`, [{ id: 'next', label: '次へ', primary: true }], 'first');
    }
  }

  private async onPingju(p: { name: string; shoupai: string[]; fenpei: number[] }, run: number): Promise<void> {
    this.quiet = true;
    this.relieved = -1;
    this.turnWait = null;
    this.assist.clear();
    this.view.handEnabled = false;
    this.hud.setActs([], () => undefined);
    this.hud.setKeys([], null);
    this.hud.flash('流局', '#4f8fc4');
    const o = this.someone();
    if (o !== null) this.say(o, 'ryukyoku', 400);
    await this.pause(1800);
    if (run !== this.run) return;
    const before = [0, 1, 2, 3].map((o) => this.board.defen[o]);
    const delta = [0, 1, 2, 3].map((o) => p.fenpei[this.lOf(o)]);
    const tenpai = (o: number): boolean => !!p.shoupai[this.lOf(o)];
    const n = [0, 1, 2, 3].filter(tenpai).length;
    const note = p.name === '流し満貫'
      ? '流し満貫です！(捨てた牌がすべて1・9・字牌で、一度も鳴かれませんでした)'
      : '山の牌がなくなりました。' + (n === 0 ? '全員ノーテンなので点数は動きません' : n === 4 ? '全員テンパイなので点数は動きません' : 'テンパイしていない人がテンパイの人に点数を払います');
    const hands = [0, 1, 2, 3].filter(tenpai).map((o) => `<div class="tp"><span class="nm">${this.names[o]}</span>${this.handHtml(p.shoupai[this.lOf(o)], false)}</div>`).join('');
    const body = `<div class="mt-res"><p class="note">${note}</p>${hands}${this.scoreRows(before, delta, (o) => `<span class="tag ${tenpai(o) ? 'on' : ''}">${tenpai(o) ? 'テンパイ' : 'ノーテン'}</span>`)}</div>`;
    await this.hud.showPanel('流局', body, [{ id: 'next', label: '次へ', primary: true }], 'wide');
    if (run !== this.run) return;
    this.endScores = before.map((b, o) => b + delta[o]);
    this.refreshPanel(-1);
  }

  private async onJieju(paipu: Paipu, run: number): Promise<void> {
    await this.pause(300);
    if (run !== this.run) return;
    const order = [0, 1, 2, 3].sort((a, b) => paipu.rank[a] - paipu.rank[b]);
    // 順位に合わせた顔: 1位は笑顔、4位は困り顔
    for (let o = 1; o < 4; o++) this.face(o, paipu.rank[o] === 1 ? 'smile' : paipu.rank[o] === 4 ? 'trouble' : 'normal');
    // 順位ごとの一言。結果の箱に重ならないよう、箱を出す前に見せる
    [1, 2, 3].forEach((o, i) => this.say(o, paipu.rank[o] === 1 ? 'rank1' : paipu.rank[o] === 4 ? 'rank4' : 'mid', i * 350));
    await this.pause(2300);
    if (run !== this.run) return;
    const rows = order.map((o) => `<div class="row rank${paipu.rank[o]}"><span class="rk">${paipu.rank[o]}位</span><span class="nm">${this.names[o]}</span><span class="sc after">${paipu.defen[o]}</span></div>`).join('');
    const mine = paipu.rank[0];
    recordGame(mine);
    const rankMsgs = ['トップ！　おめでとう！', '2位！　よくがんばったね！', '3位！　次は巻き返そう！', '4位！　いい練習になったね！'];
    const msg = rankMsgs[mine - 1] ?? `${mine}位！　おつかれさま！`;
    // 持ち点が0点未満になって途中で終わったときは、そのわけを書く(早く終わって戸惑わないように)
    const bust = order.filter((o) => paipu.defen[o] < 0).map((o) => this.names[o]);
    const why = bust.length ? `<p class="note why">${bust.join('と')}の持ち点が0点を下回ったため、ここで終わりです</p>` : '';
    sfx(mine === 1 ? 'ok' : 'pop');
    const id = await this.hud.showPanel('終局', `<div class="mt-res final">${why}<p class="note">${msg}</p><div class="rows">${rows}</div></div>`, [
      { id: 'title', label: 'タイトルへ' },
      { id: 'again', label: 'もう一度', primary: true },
    ]);
    if (run !== this.run) return;
    if (id === 'again' && this.setup) void this.start(this.setup);
    else this.onExit?.();
  }
}
