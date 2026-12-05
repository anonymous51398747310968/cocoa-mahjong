// 対局画面の試作。局の途中(東1局、7巡目)の場面から始め、自分のツモと打牌が動く。
// 相手は「引いた牌をそのまま捨てる」だけで、鳴きもあがりもしない。見た目と操作感を確かめるためのもの。
import { Shoupai, Util } from '@kobalab/majiang-core';
import { sfx } from '../audio';
import { save } from '../state';
import type { Table } from '../table';
import { MatchHud, type ActButton, type SeatInfo } from './hud';
import { MatchView, type HandSlot, type SeatState } from './view';

const wait = (sec: number): Promise<void> => new Promise((r) => setTimeout(r, sec * 1000));

/** 手牌の文字列(ライブラリの書き方)。'm0' のような赤い5もそのまま渡せる */
function paistr(codes: string[]): string {
  const by: Record<string, string> = { m: '', p: '', s: '', z: '' };
  for (const c of codes) by[c[0]] += c[1];
  return (['m', 'p', 's', 'z'] as const).filter((k) => by[k]).map((k) => k + by[k]).join('');
}

/** 決まった並びの乱数(試作の場面を毎回同じにする) */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function fullSet(): string[] {
  const all: string[] = [];
  for (const s of ['m', 'p', 's']) {
    for (let n = 1; n <= 9; n++) for (let k = 0; k < 4; k++) all.push(s + (n === 5 && k === 0 ? 0 : n));
  }
  for (let n = 1; n <= 7; n++) for (let k = 0; k < 4; k++) all.push('z' + n);
  return all;
}

/** 打牌に使うキー(キーボードの最上段の左から13個)。e.code で見るので、日本語入力中でも効く */
const KEY_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'IntlYen'];

export class MatchProto {
  active = false;
  private view: MatchView;
  private hud: MatchHud;
  private seats: SeatState[] = [];
  private hand: string[] = [];
  private pool: string[] = [];
  private remaining = 0;
  private kyotaku = 0;
  private turn = 0;
  private riichiPending = false;
  private myTurn = false;
  private runId = 0;
  private dora: string[] = [];
  onMenu: (() => void) | null = null;

  constructor(private table: Table, private root: HTMLElement) {
    this.view = new MatchView(table);
    this.hud = new MatchHud(root);
    this.view.onDiscard = (s) => void this.discard(s);
    root.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const p = this.stagePoint(e);
      const s = this.view.handAt(p.x, p.y);
      this.view.hover(s);
      root.style.cursor = this.view.hoveredSlot ? 'pointer' : '';
    });
    root.addEventListener('pointerdown', (e) => {
      if (!this.active || e.button !== 0) return;
      const p = this.stagePoint(e);
      const s = this.view.handAt(p.x, p.y);
      if (s) void this.discard(s);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.querySelector('.overlay.on')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        const d = this.view.drawnSlot;
        if (d) void this.discard(d);
        return;
      }
      const i = KEY_CODES.indexOf(e.code);
      if (i < 0) return;
      e.preventDefault();
      const slots = this.view.handSlots().filter((s) => s !== this.view.drawnSlot);
      if (slots[i]) void this.discard(slots[i]);
    });
  }

  /** 画面の座標(1920×1080)に直す */
  private stagePoint(e: PointerEvent): { x: number; y: number } {
    const r = document.getElementById('stage')!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1920, y: ((e.clientY - r.top) / r.height) * 1080 };
  }

  async start(): Promise<void> {
    this.active = true;
    const run = ++this.runId;
    const myName = save.name || 'あなた';
    const infos: SeatInfo[] = [
      { who: null, name: myName, wind: 0 },
      { who: 'rize', name: 'リゼ', wind: 1 },
      { who: 'cocoa', name: 'ココア', wind: 2 },
      { who: 'chino', name: 'チノ', wind: 3 },
    ];
    await this.hud.build(infos, '試作版：あなたのツモと打牌だけが動きます。相手は引いた牌をそのまま捨てます');
    if (run !== this.runId) return;
    this.hud.on('mtMenu', () => this.onMenu?.());
    this.hud.on('mtAssist', () => {
      save.settings.tileAssist = !save.settings.tileAssist;
      this.table.setAssist(save.settings.tileAssist);
      this.hud.setDora(this.dora, save.settings.tileAssist);
      sfx('select');
    });

    // 東1局 7巡目。ココアがリーチ、リゼが中をポンしている
    this.seats = [
      { name: myName, wind: 0, score: 25000, riichi: false, melds: [], handCount: 13, drawn: false,
        discards: ['z4', 'm9', 'p1', 's1', 'z2', 'm1'].map((code) => ({ code, sideways: false })) },
      { name: 'リゼ', wind: 1, score: 25000, riichi: false, handCount: 10, drawn: false,
        melds: [{ codes: ['z7', 'z7', 'z7'], sideways: 2 }],
        discards: ['z1', 'p9', 'm8', 's9', 'p1', 'm2'].map((code) => ({ code, sideways: false })) },
      { name: 'ココア', wind: 2, score: 24000, riichi: true, melds: [], handCount: 13, drawn: false,
        discards: ['s2', 'z4', 'm1', 'p2', 'm6'].map((code, i) => ({ code, sideways: i === 3 })) },
      { name: 'チノ', wind: 3, score: 25000, riichi: false, melds: [], handCount: 13, drawn: false,
        discards: ['z2', 'z1', 'm9', 'p9', 's1', 'z4'].map((code) => ({ code, sideways: false })) },
    ];
    this.kyotaku = 1;
    this.riichiPending = false;
    this.dora = ['p4'];
    this.hand = ['m2', 'm3', 'm4', 'p0', 'p6', 'p7', 's3', 's4', 's5', 's7', 's8', 'z6', 'z6'];
    const firstDraw = 'z3';

    // 見えていない牌を山に。相手の手牌と王牌のぶんを除いた残りが、これから引く牌
    const seen = [...this.hand, firstDraw, ...this.dora, ...this.seats.flatMap((s) => [...s.discards.map((d) => d.code), ...s.melds.flatMap((m) => m.codes)])];
    const pool = fullSet();
    for (const c of seen) pool.splice(pool.indexOf(c), 1);
    const r = rng(20261205);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    pool.splice(0, 13 + 10 + 13 + 13); // 相手3人の手牌と、ドラ表示以外の王牌
    this.pool = pool;
    this.remaining = pool.length;

    this.view.open();
    this.view.setSeats(this.seats);
    this.view.buildWall(0, 7);
    this.view.takeWall(122 - this.remaining);
    this.view.flipDora(0, this.dora[0]);
    this.view.buildPanel();
    this.view.setPonds();
    this.view.layoutHands();
    this.view.setStick(2, true);
    this.hud.setDora(this.dora, save.settings.tileAssist);
    this.hud.setRiichi(2, true);
    this.view.setHand(this.hand, null, false);
    this.updateKeys();
    this.setTurn(0);
    await wait(0.6);
    if (run !== this.runId) return;
    this.drawSelf(firstDraw, false);
  }

  stop(): void {
    this.active = false;
    this.runId++;
    this.myTurn = false;
    this.view.handEnabled = false;
    this.view.close();
    this.root.innerHTML = '';
  }

  private setTurn(seat: number): void {
    this.turn = seat;
    this.view.updatePanel({ round: '東1局', honba: 0, kyotaku: this.kyotaku, remaining: this.remaining, turn: seat });
    this.hud.setTurn(seat);
  }

  private updateKeys(): void {
    const slots = this.view.handSlots();
    const d = this.view.drawnSlot;
    this.hud.setKeys(slots.filter((s) => s !== d).map((s) => s.x), d ? d.x : null);
  }

  // ---- 自分の番 ----

  /** fromWall が false のときは、山から取ったあとの牌(場面の最初の1枚) */
  private drawSelf(code: string, fromWall = true): void {
    if (fromWall) this.view.drawFromWall();
    this.remaining = this.pool.length;
    this.setTurn(0);
    this.view.setHand(this.hand, code);
    // リーチのあとは、引いた牌しか捨てられない
    const lockAll = this.seats[0].riichi;
    for (const s of this.view.handSlots()) s.locked = lockAll && s !== this.view.drawnSlot;
    this.updateKeys();
    sfx('tile');
    this.myTurn = true;
    this.view.handEnabled = true;
    this.refreshActs();
  }

  private shoupai14(): Shoupai {
    const d = this.view.drawnSlot;
    return Shoupai.fromString(paistr(this.hand) + (d ? d.code : ''));
  }

  private refreshActs(): void {
    const list: ActButton[] = [];
    if (this.myTurn) {
      const sp = this.shoupai14();
      if (Util.xiangting(sp) === -1) list.push({ id: 'tsumo', label: 'ツモ', kind: 'win' });
      if (!this.seats[0].riichi && !this.riichiPending && this.seats[0].score >= 1000 && this.remaining >= 4 && this.riichiChoices().length) {
        list.push({ id: 'riichi', label: 'リーチ', kind: 'riichi' });
      }
    }
    this.hud.setActs(list, (id) => this.press(id));
  }

  /** 捨てるとテンパイになる牌 */
  private riichiChoices(): string[] {
    const sp = this.shoupai14();
    const out: string[] = [];
    for (const p of sp.get_dapai() ?? []) {
      const c = p.replace('_', '');
      if (Util.xiangting(sp.clone().dapai(c)) === 0) out.push(c);
    }
    return out;
  }

  private press(id: string): void {
    sfx('select');
    if (id === 'riichi') {
      this.riichiPending = true;
      const ok = new Set(this.riichiChoices());
      for (const s of this.view.handSlots()) s.locked = !ok.has(s.code);
      this.hud.flash('リーチ', '#e2668a');
      this.refreshActs();
    } else if (id === 'tsumo') {
      this.myTurn = false;
      this.view.handEnabled = false;
      this.hud.setActs([], () => undefined);
      this.hud.flash('ツモ', '#ee9d4c');
      this.hud.showEnd('あがり！', '試作版では、点数の計算と表示はまだありません。', 'もう一度', () => this.restart());
    }
  }

  private async discard(slot: HandSlot): Promise<void> {
    if (!this.myTurn || slot.locked) return;
    // リーチのあとは、引いた牌しか捨てられない
    if (this.seats[0].riichi && slot !== this.view.drawnSlot) return;
    this.myTurn = false;
    this.view.handEnabled = false;
    this.hud.setActs([], () => undefined);
    const run = this.runId;
    const code = slot.code;
    const sideways = this.riichiPending;
    // 手牌から抜く(引いた牌を捨てたときは、手牌はそのまま)
    if (slot !== this.view.drawnSlot) {
      this.hand.splice(this.hand.indexOf(code), 1);
      this.hand.push(this.view.drawnSlot!.code);
    }
    for (const s of this.view.handSlots()) s.locked = false;
    await this.view.removeFromHand(slot);
    if (run !== this.runId) return;
    this.view.setHand(this.hand, null);
    this.hud.setKeys([], null);
    await this.view.addDiscard(0, { code, sideways });
    if (sideways) {
      this.riichiPending = false;
      this.seats[0].riichi = true;
      this.seats[0].score -= 1000;
      this.kyotaku++;
      this.view.setStick(0, true);
      this.hud.setRiichi(0, true);
      sfx('pop');
    }
    this.updateKeys();
    await this.othersTurn(run);
  }

  // ---- 相手の番(引いた牌をそのまま捨てる) ----

  private async othersTurn(run: number): Promise<void> {
    for (const seat of [1, 2, 3]) {
      if (!this.pool.length) return this.ryukyoku();
      this.setTurn(seat);
      await wait(0.35);
      if (run !== this.runId) return;
      const code = this.pool.pop()!;
      this.remaining = this.pool.length;
      this.view.drawFromWall();
      this.view.setOppDrawn(seat, true);
      this.setTurn(seat);
      await wait(0.8);
      if (run !== this.runId) return;
      this.view.setOppDrawn(seat, false);
      await this.view.addDiscard(seat, { code, sideways: false });
      if (run !== this.runId) return;
    }
    if (!this.pool.length) return this.ryukyoku();
    await wait(0.3);
    if (run !== this.runId) return;
    this.drawSelf(this.pool.pop()!);
  }

  private ryukyoku(): void {
    this.setTurn(-1);
    this.hud.flash('流局', '#4f8fc4');
    this.hud.showEnd('流局', '山の牌がなくなりました。試作版なので、ここまでです。', 'もう一度', () => this.restart());
  }

  private restart(): void {
    this.view.close();
    this.root.innerHTML = '';
    void this.start();
  }
}
