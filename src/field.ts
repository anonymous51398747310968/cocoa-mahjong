// 第3章からの「場」。ノベルの卓に、山・4人の手牌・捨て牌・ドラ表示・真ん中の表示を並べ、
// 配る・引く・捨てる・ドラをめくる・ロンで牌をもらう、の動きを見せる。
//
// 席の番号は 0:自分(手前) 1:右(リゼ) 2:向かい(ココア) 3:左(チノ)。打つ順は 0→1→2→3(対局画面と同じ)。
// 山の積み方と取る順は対局画面(match/view.ts)と同じ考え方で、切る場所だけ「自分の山の右から7列目」に決めてある。
// 動きはすべて卓の tween で行う。続きからの舞台づくりでは finishAll で一瞬で終わる(setTimeout は使わない)。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sfx } from './audio';
import { canvasFont } from './fonts';
import { TD, TH, TW, disposeTree, makeTile, tileOrder, type TileObj } from './tiles';

type Ease = (t: number) => number;
const linear: Ease = (t) => t;
const easeOut: Ease = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

const WALL_D = 9.7;
const HAND_D = 12.25;
const HAND_SCALE = 1.22;
const MELD_SCALE = 1.08;
const HAND_PITCH = (TW + 0.03) * HAND_SCALE;
/** 引いた牌と手牌の間 */
const DRAWN_GAP = 0.45 * HAND_SCALE;
/** 自分の手牌は、少し後ろへ倒して表を見せる */
const SELF_TILT = -0.32;
const POND_START = 4.05;
const POND_PITCH = TW + 0.04;
const POND_GAP_Z = TH + 0.05;
const PANEL = 5.2;
/** 取られる山の列数(残り7列が、引かずにとっておく14枚) */
const LIVE_STACKS = 61;

/** 席の向き。席 s の「前」は卓の外側(+z を s 回、左回りに回したもの) */
const yawOf = (seat: number): number => (seat * Math.PI) / 2;
/** 席から見た位置(右が +x、外側が +z)を、卓の座標に直す */
const local = (seat: number, x: number, y: number, z: number): THREE.Vector3 => V(x, y, z).applyAxisAngle(UP, yawOf(seat));
const quat = (x: number, yaw: number): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, yaw, 0, 'YXZ'));

export interface FieldHost {
  /** 場の物を置く入れ物(卓を片づけると、まとめて消える) */
  group: THREE.Group;
  tween(dur: number, fn: (e: number) => void, ease?: Ease, delay?: number): Promise<void>;
  assist(): boolean;
  /** 自分の手牌を、牌えらびや光らせる対象にする */
  setPickable(list: TileObj[]): void;
  /** 動かしている牌(卓の毎コマの処理で高さを書き換えないように) */
  busy: WeakSet<TileObj>;
  moveCam(pos: THREE.Vector3, look: THREE.Vector3, dur: number, shift: number): Promise<void>;
}

interface WallSlot {
  pos: THREE.Vector3;
  yaw: number;
  tile: TileObj | null;
}

/** 卓の見え方。table: 自分の席から卓全体、hand: 自分の手牌と捨て牌に寄る(選択肢の上に出す)、center: 真ん中の表示(局と残り)に寄る、pond: 自分の捨て牌に寄る(メッセージ枠より上に大きく映す) */
const VIEWS = {
  table: { pos: V(0, 27, 35.5), look: V(0, 0, 0.6), shift: 0.12 },
  hand: { pos: V(0, 15.5, 25.5), look: V(0, 0, 8.2), shift: 0.22 },
  center: { pos: V(0, 12.5, 8), look: V(0, 0, 0.4), shift: 0.1 },
  pond: { pos: V(0, 9.5, 12.5), look: V(0, 0, 3.4), shift: 0.05 },
} as const;

export class Field {
  private wall: WallSlot[] = [];
  private liveOrder: number[] = [];
  private nextLive = 0;
  /** とっておく14枚の列(最後の列が切った場所の隣) */
  private deadStacks: number[] = [];
  /** カンのあとに山のはしから引いた枚数 */
  private rinshanTaken = 0;
  /** 手牌。自分の分だけ表、ほかの人は裏(図柄は見せない) */
  private hands: TileObj[][] = [[], [], [], []];
  /** 引いた牌(手牌の右に少し離して置く) */
  private drawn: (TileObj | null)[] = [null, null, null, null];
  private ponds: TileObj[][] = [[], [], [], []];
  /** 鳴いた牌(席ごとの組の並び)と、次に置く右端の x 座標 */
  private melds: TileObj[][][] = [[], [], [], []];
  private meldCursor = [12.2, 12.2, 12.2, 8.8];
  private panelCanvas: HTMLCanvasElement | null = null;
  private panelTex: THREE.CanvasTexture | null = null;
  /** 打つ順の矢印(卓の四すみに、上から見て時計と反対回り) */
  private arrows: THREE.Mesh | null = null;
  /** 4人の点数(真ん中の表示に出す) */
  private scores = [25000, 25000, 25000, 25000];
  /** リーチした人(次に捨てる牌を横にする)と、横にした捨て牌の番号 */
  private riichiNext = [false, false, false, false];
  /** リーチで卓に出した1000点の棒(席ごと) */
  private riichiSticks: (THREE.Group | null)[] = [null, null, null, null];
  private sideways: Set<number>[] = [new Set(), new Set(), new Set(), new Set()];
  private round = '東1局';
  /** 真ん中の表示に出す本場と場に残ったリーチ棒の数(どちらも null なら本編どおり出さない) */
  private honba: number | null = null;
  private kyotaku: number | null = null;
  built = false;

  constructor(private host: FieldHost) {}

  /** 卓を片づけたとき(物は host.group ごと消えている) */
  reset(): void {
    this.wall = [];
    this.liveOrder = [];
    this.nextLive = 0;
    this.deadStacks = [];
    this.rinshanTaken = 0;
    this.hands = [[], [], [], []];
    this.drawn = [null, null, null, null];
    this.ponds = [[], [], [], []];
    this.melds = [[], [], [], []];
    this.meldCursor = [12.2, 12.2, 12.2, 8.8];
    this.panelCanvas = null;
    this.panelTex = null;
    this.arrows = null;
    this.scores = [25000, 25000, 25000, 25000];
    this.riichiNext = [false, false, false, false];
    this.riichiSticks = [null, null, null, null];
    this.sideways = [new Set(), new Set(), new Set(), new Set()];
    this.honba = null;
    this.kyotaku = null;
    this.built = false;
  }

  /** 山から引ける残りの枚数 */
  get remaining(): number {
    return this.liveOrder.length - this.nextLive - this.rinshanTaken;
  }

  /** 捨て牌の並び(光らせる演出で使う) */
  get pondTiles(): TileObj[] {
    return this.ponds.flat();
  }

  // ---- 組み立て ----

  /** 山を積み、真ん中の表示を置く。手牌はまだ配らない。山は上から落ちてくる */
  build(round = '東1局', honba: number | null = null, kyotaku: number | null = null): Promise<void> {
    this.round = round;
    this.honba = honba;
    this.kyotaku = kyotaku;
    this.buildPanel();
    const waits: Promise<void>[] = [];
    let i = 0;
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < 17; k++) {
        for (let layer = 0; layer < 2; layer++) {
          const pos = local(side, (k - 8) * (TW + 0.02), TD / 2 + layer * TD, WALL_D);
          const t = this.backTile();
          t.home.copy(pos);
          t.group.quaternion.copy(quat(Math.PI / 2, yawOf(side)));
          this.host.group.add(t.group);
          this.wall.push({ pos, yaw: yawOf(side), tile: t });
          waits.push(this.dropIn(t, i * 0.006));
          i++;
        }
      }
    }
    // 切る場所は自分の山(席0)の右から7列目。そこから時計回り(k の小さいほう)へ取っていく
    const clockwise = [0, 3, 2, 1];
    const stacks: number[] = [];
    let si = 0;
    let k = 16 - 7;
    for (let n = 0; n < 68; n++) {
      stacks.push(clockwise[si] * 17 + k);
      if (--k < 0) {
        k = 16;
        si = (si + 1) % 4;
      }
    }
    this.liveOrder = [];
    for (let n = 0; n < LIVE_STACKS; n++) this.liveOrder.push(stacks[n] * 2 + 1, stacks[n] * 2);
    this.deadStacks = stacks.slice(LIVE_STACKS);
    this.built = true;
    this.drawPanel();
    sfx('tiles');
    void this.host.tween(0, () => undefined, linear, 0.45).then(() => sfx('tiles'));
    return Promise.all(waits).then(() => undefined);
  }

  /** 13枚ずつ配る(4枚ずつ3回、1枚ずつ1回)。親(dealer の席)から右回りに。hand は自分の13枚 */
  deal(hand: string[], dealer = 0): Promise<void> {
    const mine = [...hand].sort((a, b) => tileOrder(a) - tileOrder(b));
    const waits: Promise<void>[] = [];
    let batch = 0;
    for (let round = 0; round < 4; round++) {
      const n = round < 3 ? 4 : 1;
      for (let o = 0; o < 4; o++) {
        const seat = (dealer + o) % 4;
        for (let j = 0; j < n; j++) {
          const slot = this.takeLive();
          if (!slot) continue;
          const idx = this.hands[seat].length;
          const code = seat === 0 ? mine[idx] : 'z5';
          const t = this.handTile(seat, code);
          t.group.position.copy(slot.pos);
          t.group.quaternion.copy(quat(Math.PI / 2, slot.yaw));
          this.hands[seat].push(t);
          const to = this.handPos(seat, idx);
          waits.push(this.fly(t, to.pos, to.quat, 0.32, batch * 0.16 + j * 0.03, seat === 0));
        }
        batch++;
      }
    }
    this.syncPickable();
    sfx('tiles');
    void this.host.tween(0, () => undefined, linear, 1.2).then(() => sfx('tiles'));
    void this.host.tween(0, () => undefined, linear, 2.2).then(() => sfx('tiles'));
    return Promise.all(waits).then(() => this.drawPanel());
  }

  /** 山から1枚引いて、その人の手牌の右に置く。自分なら code の牌が表で来る */
  draw(seat: number, code = 'z5'): Promise<void> {
    const slot = this.takeLive();
    if (!slot) return Promise.resolve();
    const t = this.handTile(seat, seat === 0 ? code : 'z5');
    t.group.position.copy(slot.pos);
    t.group.quaternion.copy(quat(Math.PI / 2, slot.yaw));
    this.drawn[seat] = t;
    this.syncPickable();
    const to = this.drawnPos(seat);
    sfx('tile');
    this.drawPanel();
    return this.fly(t, to.pos, to.quat, 0.45, 0, seat === 0);
  }

  /**
   * 1枚捨てる。自分なら手牌(引いた牌を含む)から code の牌を、ほかの人なら引いた牌の場所から code を表にして出す。
   * 捨てたあと、自分の手牌は並べ直す
   */
  async discard(seat: number, code: string): Promise<void> {
    let t: TileObj | null = null;
    if (seat === 0) {
      const d = this.drawn[0];
      if (d && d.code === code) {
        t = d;
        this.drawn[0] = null;
      } else {
        const i = this.hands[0].findIndex((x) => x.code === code);
        if (i >= 0) t = this.hands[0].splice(i, 1)[0];
        if (this.drawn[0]) {
          this.hands[0].push(this.drawn[0]);
          this.drawn[0] = null;
        }
      }
      if (!t) return;
    } else {
      const from = this.drawn[seat] ?? this.hands[seat].pop() ?? null;
      this.drawn[seat] = null;
      const face = makeTile(code, this.host.assist());
      if (from) {
        face.group.position.copy(from.group.position);
        face.group.quaternion.copy(from.group.quaternion);
        face.group.scale.copy(from.group.scale);
        from.group.removeFromParent();
      }
      this.host.group.add(face.group);
      t = face;
    }
    const list = this.ponds[seat];
    list.push(t);
    // リーチを宣言した人の、次の捨て牌は横にする
    if (this.riichiNext[seat]) {
      this.riichiNext[seat] = false;
      this.sideways[seat].add(list.length - 1);
    }
    const at = this.pondPos(seat, list.length - 1);
    this.syncPickable();
    sfx('tile');
    const waits = [this.fly(t, at.pos, at.quat, 0.42, 0, true, 1)];
    if (seat === 0) waits.push(this.relayoutSelf(0.1));
    await Promise.all(waits);
  }

  /**
   * リーチ: 1000点の棒を、その人の前(真ん中の表示と捨て牌のあいだ)に置き、点数を1000減らす。
   * 次に捨てる牌は横にする。真ん中にリーチ棒の数を出しているときは、その数も1つ増やす(フリー対局の表示と同じ数え方)
   */
  riichi(seat: number): Promise<void> {
    this.riichiNext[seat] = true;
    this.scores[seat] -= 1000;
    if (this.kyotaku !== null) this.kyotaku++;
    this.drawPanel();
    const stick = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.14, 0.34, 2, 0.06), new THREE.MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.45 }));
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 20), new THREE.MeshBasicMaterial({ color: '#e0405e' }));
    dot.position.y = 0.08;
    stick.add(body, dot);
    body.castShadow = true;
    const home = local(seat, 0, 0.07, PANEL / 2 + 0.44);
    stick.quaternion.copy(quat(0, yawOf(seat)));
    stick.position.copy(home);
    stick.position.y += 3;
    this.host.group.add(stick);
    this.riichiSticks[seat] = stick;
    sfx('pop');
    return this.host.tween(0.45, (e) => {
      stick.position.y = home.y + 3 * (1 - e);
    }, easeOut);
  }

  /**
   * リーチで出した1000点の棒が、あがった人の手元へ行く(to を省くと出した本人に戻る)。
   * 棒をその席の側へ引いて消し、点数を1000足す。真ん中のリーチ棒の数は1つ減らす
   */
  riichiBack(seat: number, to = seat): Promise<void> {
    const stick = this.riichiSticks[seat];
    if (!stick) return Promise.resolve();
    this.riichiSticks[seat] = null;
    this.scores[to] += 1000;
    if (this.kyotaku !== null && this.kyotaku > 0) this.kyotaku--;
    const from = stick.position.clone();
    const dest = local(to, 0, 0.6, PANEL / 2 + 3.2);
    sfx('pop');
    return this.host.tween(0.6, (e) => {
      stick.position.lerpVectors(from, dest, e);
      stick.scale.setScalar(1 - 0.85 * e);
    }, easeOut).then(() => {
      disposeTree(stick);
      stick.removeFromParent();
      this.drawPanel();
    });
  }

  /** ロン: seat の最後の捨て牌をもらって、自分の手牌の右に置く */
  ron(from: number): Promise<void> {
    const t = this.ponds[from].pop();
    if (!t) return Promise.resolve();
    this.drawn[0] = t;
    this.syncPickable();
    const to = this.drawnPos(0);
    sfx('whoosh');
    return this.fly(t, to.pos, to.quat, 0.6, 0, true, HAND_SCALE);
  }

  /**
   * 鳴き(ポン・チー・カン): from の最後の捨て牌(from < 0 なら暗槓で手牌のみ)と、
   * 手牌から handCodes の牌を取って、その席の右手前に並べる。
   */
  async meld(seat: number, from: number, handCodes: string[]): Promise<void> {
    const called = from >= 0 ? (this.ponds[from].pop() ?? null) : null;
    const handTiles: TileObj[] = [];
    if (seat === 0) {
      for (const code of handCodes) {
        const i = this.hands[0].findIndex((x) => x.code === code);
        if (i >= 0) {
          handTiles.push(this.hands[0].splice(i, 1)[0]);
        } else if (this.drawn[0]?.code === code) {
          handTiles.push(this.drawn[0]);
          this.drawn[0] = null;
        }
      }
    } else {
      for (const code of handCodes) {
        const src = this.drawn[seat] ?? this.hands[seat].pop() ?? null;
        if (src === this.drawn[seat]) this.drawn[seat] = null;
        const face = makeTile(code, this.host.assist());
        if (src) {
          face.group.position.copy(src.group.position);
          face.group.quaternion.copy(src.group.quaternion);
          face.group.scale.copy(src.group.scale);
          src.group.removeFromParent();
        }
        this.host.group.add(face.group);
        handTiles.push(face);
      }
    }
    let ordered: TileObj[];
    let sidewaysIdx = -1;
    const downSet = new Set<number>();
    if (called) {
      const rel = (from - seat + 4) % 4;
      // 上家(左)=0、対面(向かい)=1、下家(右)=右端
      sidewaysIdx = rel === 3 ? 0 : rel === 2 ? 1 : handTiles.length;
      ordered = [...handTiles];
      ordered.splice(sidewaysIdx, 0, called);
    } else {
      ordered = [...handTiles];
      if (ordered.length >= 4) {
        downSet.add(0);
        downSet.add(ordered.length - 1);
      }
    }
    this.melds[seat].push(ordered);
    let x = this.meldCursor[seat];
    const frontEdge = HAND_D + 0.45;
    const waits: Promise<void>[] = [];
    for (let i = ordered.length - 1; i >= 0; i--) {
      const t = ordered[i];
      const side = i === sidewaysIdx;
      const down = downSet.has(i);
      const w = (side ? TH : TW) * MELD_SCALE;
      x -= w / 2;
      const z = frontEdge - ((side ? TW : TH) * MELD_SCALE) / 2;
      const y = (TD * MELD_SCALE) / 2;
      const q = quat(down ? Math.PI / 2 : -Math.PI / 2, yawOf(seat) + (side ? Math.PI / 2 : 0));
      const pos = local(seat, x, y, z);
      if (down) t.face.visible = false;
      waits.push(this.fly(t, pos, q, 0.5, 0, !down, MELD_SCALE));
      x -= w / 2 + 0.04;
    }
    this.meldCursor[seat] = x - 0.35;
    this.syncPickable();
    sfx('tile');
    if (seat === 0) waits.push(this.relayoutSelf(0.08));
    await Promise.all(waits);
  }

  /** カンのあと、山のはし(とっておいた14枚の端)から1枚引く */
  drawRinshan(seat: number, code = 'z5'): Promise<void> {
    const slot = this.takeRinshan();
    if (!slot) return Promise.resolve();
    const t = this.handTile(seat, seat === 0 ? code : 'z5');
    t.group.position.copy(slot.pos);
    t.group.quaternion.copy(quat(Math.PI / 2, slot.yaw));
    this.drawn[seat] = t;
    this.syncPickable();
    const to = this.drawnPos(seat);
    sfx('tile');
    this.drawPanel();
    return this.fly(t, to.pos, to.quat, 0.48, 0, seat === 0);
  }

  /** ドラ表示をめくる(index=0 は切った場所から3列目、1 は4列目…の上の段) */
  flipDora(code: string, index = 0): Promise<void> {
    const stack = this.deadStacks[this.deadStacks.length - 3 - index];
    const slot = this.wall[stack * 2 + 1];
    if (!slot?.tile) return Promise.resolve();
    const old = slot.tile;
    const t = makeTile(code, this.host.assist());
    t.group.position.copy(slot.pos);
    t.group.quaternion.copy(old.group.quaternion);
    this.host.group.add(t.group);
    old.group.removeFromParent();
    slot.tile = t;
    const q0 = t.group.quaternion.clone();
    const q1 = quat(-Math.PI / 2, slot.yaw);
    sfx('pop');
    return this.host.tween(0.5, (e) => {
      t.group.quaternion.slerpQuaternions(q0, q1, e);
      t.group.position.y = slot.pos.y + Math.sin(e * Math.PI) * 1.2;
    }, easeInOut);
  }

  /**
   * 裏ドラ表示をめくる(index=0 は切った場所から3列目の下の段)。
   * 上のドラ表示をそっと持ち上げながら、下の牌を卓の内側へ引き出して表向きに並べる
   */
  flipUraDora(code: string, index = 0): Promise<void> {
    const stack = this.deadStacks[this.deadStacks.length - 3 - index];
    const topSlot = this.wall[stack * 2 + 1];
    const botSlot = this.wall[stack * 2];
    if (!botSlot?.tile) return Promise.resolve();
    const old = botSlot.tile;
    const t = makeTile(code, this.host.assist());
    t.group.position.copy(botSlot.pos);
    t.group.quaternion.copy(old.group.quaternion);
    this.host.group.add(t.group);
    old.group.removeFromParent();
    botSlot.tile = t;
    const p0 = botSlot.pos.clone();
    const slide = V(0, 0, -(TH + 0.85)).applyAxisAngle(UP, botSlot.yaw);
    const p1 = p0.clone().add(slide);
    p1.y = TD / 2;
    t.home.copy(p1);
    const q0 = t.group.quaternion.clone();
    const q1 = quat(-Math.PI / 2, botSlot.yaw);
    const topTile = topSlot?.tile ?? null;
    const topY = topSlot?.pos.y ?? 0;
    sfx('pop');
    return this.host.tween(0.65, (e) => {
      t.group.position.lerpVectors(p0, p1, e);
      t.group.position.y += Math.sin(e * Math.PI) * 0.9;
      t.group.quaternion.slerpQuaternions(q0, q1, e);
      if (topTile) topTile.group.position.y = topY + Math.sin(e * Math.PI) * 0.9;
    }, easeInOut);
  }

  /** 真ん中の表示の局・本場・供託を書き替える */
  setRound(text?: string, honba?: number | null, kyotaku?: number | null): void {
    if (text !== undefined) this.round = text;
    if (honba !== undefined) this.honba = honba;
    if (kyotaku !== undefined) this.kyotaku = kyotaku;
    this.drawPanel();
  }

  /** 山の残りを指定の枚数まで減らす(中盤・終盤の場面づくり用) */
  setRemaining(remain: number): void {
    const target = Math.max(0, Math.floor(remain));
    while (this.remaining > target) {
      if (!this.takeLive()) break;
    }
    this.drawPanel();
  }

  /** 4人の持ち点を、決めた数にする(席 0:自分 1:右 2:向かい 3:左)。真ん中の表示を書きかえる */
  setScores(values: number[]): void {
    this.scores = [0, 1, 2, 3].map((i) => values[i] ?? this.scores[i]);
    this.drawPanel();
  }

  /** カメラを動かす。dora はドラ表示に寄る */
  view(name: 'table' | 'hand' | 'center' | 'pond' | 'dora', dur = 1.2): Promise<void> {
    if (name === 'dora') {
      const slot = this.wall[this.deadStacks[this.deadStacks.length - 3] * 2 + 1];
      if (slot) return this.host.moveCam(V(slot.pos.x * 0.55, 11, slot.pos.z + 10.5), V(slot.pos.x * 0.8, 0, slot.pos.z - 1.2), dur, 0.1);
    }
    const v = VIEWS[name as keyof typeof VIEWS] ?? VIEWS.table;
    return this.host.moveCam(v.pos, v.look, dur, v.shift);
  }

  // ---- 中身 ----

  private takeLive(): WallSlot | null {
    const idx = this.liveOrder[this.nextLive];
    if (idx === undefined) return null;
    this.nextLive++;
    const slot = this.wall[idx];
    slot.tile?.group.removeFromParent();
    slot.tile = null;
    return slot;
  }

  private takeRinshan(): WallSlot | null {
    const k = this.rinshanTaken;
    const stack = this.deadStacks[this.deadStacks.length - 1 - Math.floor(k / 2)];
    if (stack === undefined) return null;
    const idx = stack * 2 + (k % 2 === 0 ? 1 : 0);
    this.rinshanTaken++;
    const slot = this.wall[idx];
    slot.tile?.group.removeFromParent();
    slot.tile = null;
    return slot;
  }

  private backTile(): TileObj {
    const t = makeTile('z5', this.host.assist());
    t.face.visible = false;
    return t;
  }

  /** 手牌の牌を作る(自分は表、ほかの人は裏)。飛んでいるあいだは図柄を隠す */
  private handTile(seat: number, code: string): TileObj {
    const t = makeTile(code, this.host.assist());
    t.face.visible = false;
    t.group.scale.setScalar(1);
    this.host.group.add(t.group);
    void seat;
    return t;
  }

  private handPos(seat: number, i: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const pos = local(seat, (i - 6) * HAND_PITCH, (TH / 2) * HAND_SCALE, HAND_D);
    return { pos, quat: quat(seat === 0 ? SELF_TILT : 0, yawOf(seat)) };
  }

  private drawnPos(seat: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const pos = local(seat, (this.hands[seat].length - 6) * HAND_PITCH + DRAWN_GAP, (TH / 2) * HAND_SCALE, HAND_D);
    return { pos, quat: quat(seat === 0 ? SELF_TILT : 0, yawOf(seat)) };
  }

  private pondPos(seat: number, i: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const row = Math.min(2, Math.floor(i / 6));
    const side = this.sideways[seat];
    // 同じ段の、自分より前の牌の幅を足していく(横にした牌は、長いほうが横になる)
    const SIDE_PITCH = TH + 0.04;
    let x = -2.5 * POND_PITCH - POND_PITCH / 2;
    for (let k = row * 6; k < i; k++) x += side.has(k) ? SIDE_PITCH : POND_PITCH;
    const flat = side.has(i);
    x += (flat ? SIDE_PITCH : POND_PITCH) / 2;
    const z = POND_START + row * POND_GAP_Z + (flat ? (TH - TW) / 2 : 0);
    const pos = local(seat, x, TD / 2, z);
    return { pos, quat: quat(-Math.PI / 2, yawOf(seat) + (flat ? Math.PI / 2 : 0)) };
  }

  /**
   * 牌を飛ばす(弧を描いて移る)。show なら着いたところで図柄を見せる(自分の手牌と捨て牌)。
   * scale を渡すと、その大きさに変える(手牌は大きめ、捨て牌はふつう)
   */
  private fly(t: TileObj, pos: THREE.Vector3, q: THREE.Quaternion, dur: number, delay: number, show: boolean, scale = HAND_SCALE): Promise<void> {
    const p0 = t.group.position.clone();
    const q0 = t.group.quaternion.clone();
    const s0 = t.group.scale.x;
    t.home.copy(pos);
    this.host.busy.add(t);
    return this.host.tween(dur, (e) => {
      t.group.position.lerpVectors(p0, pos, e);
      t.group.position.y += Math.sin(e * Math.PI) * 1.1;
      t.group.quaternion.slerpQuaternions(q0, q, e);
      t.group.scale.setScalar(s0 + (scale - s0) * e);
      if (e >= 1) {
        if (show) t.face.visible = true;
        this.host.busy.delete(t);
      }
    }, easeOut, delay);
  }

  /** 自分の手牌を並べ直す(左から種類と数字の順) */
  private relayoutSelf(delay: number): Promise<void> {
    const hand = this.hands[0];
    hand.sort((a, b) => tileOrder(a.code) - tileOrder(b.code));
    this.syncPickable();
    return Promise.all(hand.map((t, i) => {
      const to = this.handPos(0, i);
      if (t.home.distanceTo(to.pos) < 0.01) return Promise.resolve();
      const p0 = t.group.position.clone();
      t.home.copy(to.pos);
      this.host.busy.add(t);
      return this.host.tween(0.3, (e) => {
        t.group.position.lerpVectors(p0, to.pos, e);
        t.group.quaternion.copy(to.quat);
        if (e >= 1) this.host.busy.delete(t);
      }, easeInOut, delay);
    })).then(() => undefined);
  }

  /** 自分の手牌(と引いた牌)を、選べる牌として卓に渡す。場所は '0:i'(引いた牌は '0:13') */
  private syncPickable(): void {
    const list = [...this.hands[0]];
    list.forEach((t, i) => { t.group.userData.spot = { row: 0, col: i, grp: 0 }; t.group.userData.row = 0; });
    const d = this.drawn[0];
    if (d) {
      d.group.userData.spot = { row: 0, col: 13, grp: 1 };
      d.group.userData.row = 0;
      list.push(d);
    }
    this.host.setPickable(list);
  }

  private dropIn(t: TileObj, delay: number): Promise<void> {
    const y1 = t.home.y;
    t.group.position.set(t.home.x, y1 + 6, t.home.z);
    t.group.visible = false;
    return this.host.tween(0.45, (e) => {
      t.group.visible = true;
      t.group.position.y = y1 + 6 * (1 - e);
    }, easeOut, delay);
  }

  /** その席の捨て牌のうち、codes に当たるもの(seat が負なら全員の捨て牌から) */
  pondMatch(seat: number, codes: string[]): TileObj[] {
    const pool = seat < 0 ? this.ponds.flat() : (this.ponds[seat] ?? []);
    return pool.filter((t) => codes.includes(t.code));
  }

  /** 捨て牌を光らせる(フリテンなどの説明用)。codes を空にすると消す */
  hlPond(seat: number, codes: string[]): Promise<void> {
    const targets = new Set(this.pondMatch(seat, codes));
    for (const t of this.ponds.flat()) {
      const to = targets.has(t) ? 1 : 0;
      const from = t.glow;
      if (to !== from) void this.host.tween(0.25, (e) => { t.glow = from + (to - from) * e; });
    }
    if (targets.size) sfx('pop');
    return this.host.tween(0.3, () => undefined);
  }

  // ---- 打つ順の矢印 ----

  /** 打つ順(自分 → 右 → 向かい → 左)の矢印を、卓の四すみに出す・消す */
  setArrows(on: boolean): Promise<void> {
    if (!this.arrows) {
      if (!on) return Promise.resolve();
      this.arrows = this.buildArrows();
    }
    const mesh = this.arrows;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    const from = mat.opacity;
    const to = on ? 0.92 : 0;
    mesh.visible = true;
    return this.host.tween(0.6, (e) => {
      mat.opacity = from + (to - from) * e;
      if (e >= 1 && !on) mesh.visible = false;
    }, easeOut);
  }

  /** 卓を上から見た絵(下が自分)に、四すみの曲がった矢印を描いて、卓に敷く */
  private buildArrows(): THREE.Mesh {
    const SIZE = 22;
    const PX = 1024;
    const k = PX / SIZE;
    const cv = document.createElement('canvas');
    cv.width = PX;
    cv.height = PX;
    const c = cv.getContext('2d')!;
    c.translate(PX / 2, PX / 2);
    const R = 7.1 * k;
    const deg = Math.PI / 180;
    // 角度は、右が 0、下(自分)が 90 度。打つ順は角度が小さくなる向き(下 → 右 → 上 → 左)
    for (let q = 0; q < 4; q++) {
      const a0 = (62 + q * 90) * deg;
      const a1 = (30 + q * 90) * deg;
      for (const [w, col] of [[0.78, '#b97e4f'], [0.52, '#fff6e2']] as const) {
        c.strokeStyle = col;
        c.lineWidth = w * k;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, R, a0, a1, true);
        c.stroke();
      }
      // 矢じり(進む向きは、角度が小さくなるほうの接線)
      const ex = Math.cos(a1) * R;
      const ey = Math.sin(a1) * R;
      const tx = Math.sin(a1);
      const ty = -Math.cos(a1);
      const nx = Math.cos(a1);
      const ny = Math.sin(a1);
      const L = 1.15 * k;
      const W = 0.78 * k;
      c.beginPath();
      c.moveTo(ex + tx * L, ey + ty * L);
      c.lineTo(ex + nx * W, ey + ny * W);
      c.lineTo(ex - nx * W, ey - ny * W);
      c.closePath();
      c.lineJoin = 'round';
      c.lineWidth = 0.13 * k;
      c.strokeStyle = '#b97e4f';
      c.fillStyle = '#fff6e2';
      c.fill();
      c.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.012;
    mesh.renderOrder = 1;
    this.host.group.add(mesh);
    return mesh;
  }

  // ---- 真ん中の表示 ----

  private buildPanel(): void {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    this.panelCanvas = cv;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.panelTex = tex;
    const panel = new THREE.Mesh(new RoundedBoxGeometry(PANEL, 0.22, PANEL, 3, 0.08), new THREE.MeshStandardMaterial({ color: '#7a5640', roughness: 0.6 }));
    panel.position.y = 0.11;
    panel.castShadow = true;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(PANEL - 0.5, PANEL - 0.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.225;
    this.host.group.add(panel, top);
  }

  private drawPanel(): void {
    const cv = this.panelCanvas;
    if (!cv || !this.panelTex) return;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#7a5640';
    c.fillRect(0, 0, 512, 512);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const hasMeta = this.honba !== null || this.kyotaku !== null;
    c.fillStyle = '#fff3dc';
    c.font = `${canvasFont.decoW} ${hasMeta ? 88 : 100}px ${canvasFont.deco}`;
    c.fillText(this.round, 256, hasMeta ? 186 : 212);
    c.fillStyle = '#ffd99a';
    c.font = `${canvasFont.decoW} ${hasMeta ? 58 : 66}px ${canvasFont.deco}`;
    c.fillText(`残り ${this.remaining}`, 256, hasMeta ? 270 : 318);
    if (hasMeta) {
      const hy = 342;
      c.font = '800 38px "M PLUS 1", sans-serif';
      c.fillStyle = 'rgba(255,243,220,.92)';
      c.fillText(`${this.honba ?? 0}本場`, 182, hy);
      // 場に残った1000点リーチ棒の絵と本数
      c.fillStyle = '#fffdf6';
      c.fillRect(256, hy - 8, 66, 15);
      c.fillStyle = '#e2453d';
      c.beginPath();
      c.arc(289, hy - 0.5, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,243,220,.92)';
      c.textAlign = 'left';
      c.fillText(`×${this.kyotaku ?? 0}`, 330, hy);
      c.textAlign = 'center';
    }
    c.font = '800 46px "M PLUS 1", sans-serif';
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(256, 256);
      c.rotate((-i * Math.PI) / 2);
      c.fillStyle = i === 0 ? '#ffe08a' : '#fff3dc';
      c.fillText(String(this.scores[i]), 0, 205);
      c.restore();
    }
    this.panelTex.needsUpdate = true;
  }
}
