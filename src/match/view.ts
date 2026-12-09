// 対局画面の3D。卓の上に山、手牌(相手の分は裏向き)、捨て牌、鳴いた牌、真ん中の表示を並べる。
// 自分の手牌だけは、卓とは別の場面に大きく描き、画面の下端に重ねる(どの席からでも大きく見せるため)。
//
// 席の番号は 0:自分(手前) 1:右(下家) 2:向かい(対面) 3:左(上家)。打つ順は 0→1→2→3。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sfx } from '../audio';
import { canvasFont } from '../fonts';
import { save } from '../state';
import { easeBounce, easeInOut, easeOut, type Table } from '../table';
import { BACK_COLOR, BODY_COLOR, TD, TH, TW, disposeTree, makeTile, roundRectPath, tileOrder, tileTexture, type TileObj } from '../tiles';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export interface Meld {
  /** 左から順に。横にする牌(鳴いた牌)は sideways に番号を入れる。横にしない(暗槓)なら -1 */
  codes: string[];
  sideways: number;
  /** 裏向きに置く牌の番号(暗槓の両端) */
  down?: number[];
  /** 加槓で足した牌。横にした牌の奥に重ねて置く */
  added?: string;
}

export interface Discard {
  code: string;
  /** リーチを宣言した牌は横向きに置く */
  sideways: boolean;
}

export interface SeatState {
  name: string;
  /** 自風 0:東 1:南 2:西 3:北 */
  wind: number;
  score: number;
  riichi: boolean;
  discards: Discard[];
  melds: Meld[];
  /** 相手の手牌の枚数(引いた牌は含めない) */
  handCount: number;
  /** 相手が引いた牌を持っているか */
  drawn: boolean;
}

export interface PanelState {
  round: string;
  honba: number;
  kyotaku: number;
  remaining: number;
  turn: number;
}

/** 山の1か所。drawOrder は配牌とツモで取られる順番(0〜121)。王牌は -1 */
interface WallSlot {
  pos: THREE.Vector3;
  yaw: number;
  tile: TileObj | null;
}

const WALL_D = 9.7; // 17枚ぶんの幅の半分(約8.7)と牌の奥行きの半分より外に置き、角で山が重ならないようにする
const HAND_D = 12.3;
const HAND_SCALE = 1.08;
const POND_START = 4.15; // 捨て牌の1列目の中心(真ん中の表示の端から、リーチ棒のぶん空ける)
const PS = 1.12; // 捨て牌は少し大きくして読みやすくする
const POND_GAP_Z = TH * PS + 0.05;
const PANEL = 5.6;
/** 「寄せて大きく」のカメラ。自分の捨て牌の3列目が、手牌と操作のボタンにかからない近さまで寄せる */
const NEAR = { pos: V(0, 28, 15), look: V(0, 0, 0.4), shift: 0.04 };

const WIND = ['東', '南', '西', '北'];

/** 席の向き。席 s の「前」は卓の外側(+z を s 回、左回りに回したもの) */
function yawOf(seat: number): number {
  return (seat * Math.PI) / 2;
}

/** 席から見た位置(右が +x、外側が +z)を、卓の座標に直す */
function local(seat: number, x: number, y: number, z: number): THREE.Vector3 {
  return V(x, y, z).applyAxisAngle(UP, yawOf(seat));
}

/** 幅に収まるよう、必要なら文字を小さくして書く(6桁の点数やマイナスの点数のため) */
function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font: string, weight: number): void {
  c.font = `${weight} ${size}px ${font}`;
  const w = c.measureText(text).width;
  if (w > maxW) c.font = `${weight} ${Math.floor((size * maxW) / w)}px ${font}`;
  c.fillText(text, x, y);
}

// ---- 手牌(画面の下端に重ねて描く) ----

/** 手牌の場面は、画面の座標(1920×1080、左上が原点)をそのまま使う */
const HAND_PX = 88; // 牌1枚の幅
const HAND_PITCH = HAND_PX + 4;
const HAND_GAP = 26; // 引いた牌との間
const HAND_Y = 984; // 牌の中心の高さ
const HAND_TILT = 0.3;

export interface HandSlot {
  code: string;
  obj: TileObj;
  /** 置き場所の x(画面の座標) */
  x: number;
  /** いま描いている x。並べ替えのときに x へ滑っていく */
  cx: number;
  /** 動きで足す高さ */
  ay: number;
  /** マウスを乗せたときの浮き */
  lift: number;
  /** 今は捨てられない牌(リーチの宣言中など)。少し暗くする */
  locked: boolean;
}

export class MatchView {
  private root = new THREE.Group();
  private wall: WallSlot[] = [];
  /** 取られる順に並べた山の場所(配牌とツモ) */
  private liveOrder: number[] = [];
  private nextLive = 0;
  private ponds: THREE.Group[] = [];
  private pondCount: Discard[][] = [[], [], [], []];
  /** それぞれの人が最後に捨てた牌(鳴くかどうかを選ぶあいだ、目立たせる) */
  private lastTile: (TileObj | null)[] = [null, null, null, null];
  private marked: { t: TileObj; y: number } | null = null;
  private hands: THREE.Group[] = [];
  /** 相手が引いた牌(手牌の右に少し離して立てる) */
  private oppDrawn: (TileObj | null)[] = [];
  private meldGroups: THREE.Group[] = [];
  private sticks: THREE.Object3D[] = [];
  private panelTex: THREE.CanvasTexture;
  private panelCanvas: HTMLCanvasElement;
  private panelState: PanelState | null = null;
  private seats: SeatState[] = [];

  // 手牌
  readonly handScene = new THREE.Scene();
  readonly handCam: THREE.PerspectiveCamera;
  private hand: HandSlot[] = [];
  private drawn: HandSlot | null = null;
  private hovered: HandSlot | null = null;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  /** 自分が打牌できるとき true。マウスを乗せた牌が浮く */
  handEnabled = false;
  onDiscard: ((slot: HandSlot) => void) | null = null;
  /** 補助表示が切り替わったとき(画面の上の表示も描き直す) */
  onAssistChanged: (() => void) | null = null;
  /** 自分の鳴いた牌(手牌の場面の右下) */
  private selfMelds = new THREE.Group();

  constructor(private table: Table) {
    // 手牌用のカメラ。画角を狭くして、z=0 の面で 1 = 1px になる距離に置く
    const fov = 14;
    const dist = 540 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    this.handCam = new THREE.PerspectiveCamera(fov, 16 / 9, dist - 600, dist + 600);
    this.handCam.position.set(0, 0, dist);
    this.handCam.lookAt(0, 0, 0);
    this.handScene.add(new THREE.HemisphereLight(0xfffaf0, 0xf3d9b8, 0.9));
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.6);
    sun.position.set(-300, 700, 900);
    this.handScene.add(sun);
    this.handScene.environment = table.scene3d.environment;
    this.handScene.environmentIntensity = 0.3;

    this.panelCanvas = document.createElement('canvas');
    this.panelCanvas.width = 1024;
    this.panelCanvas.height = 1024;
    this.panelTex = new THREE.CanvasTexture(this.panelCanvas);
    this.panelTex.colorSpace = THREE.SRGBColorSpace;
    this.panelTex.anisotropy = 4;
    this.panelTex.userData.shared = true;
  }

  // ---- 出し入れ ----

  open(): void {
    this.table.showBareTable();
    this.table.scene3d.add(this.root);
    this.table.overlay = { scene: this.handScene, camera: this.handCam };
    this.table.onFrame = (now) => this.frame(now);
    this.table.onAssist = () => {
      this.refreshFaces();
      this.onAssistChanged?.();
    };
    this.handScene.add(this.selfMelds);
    // 映り込みの明かりは、卓のものを使う(WebGL が止まって戻ると作り直されるので、開くたびに読み直す)
    this.handScene.environment = this.table.scene3d.environment;
    this.applyCamera();
  }

  /** 設定(卓の見え方)に合わせてカメラを置く。自分の席から斜めに見下ろし、手牌を重ねるぶん卓を上寄りに置く */
  applyCamera(): void {
    if (save.settings.tableView === 'near') this.table.setView(NEAR.pos, NEAR.look, NEAR.shift);
    else this.table.setView(V(0, 32, 18), V(0, 0, 0), 0.06);
  }

  /** 設定が変わったとき、真ん中の表示とカメラを直す */
  applyPrefs(): void {
    this.applyCamera();
    this.redrawPanel();
  }

  /** 真ん中の表示を描き直す(字が届いたときなど) */
  redrawPanel(): void {
    if (this.panelState) this.updatePanel(this.panelState);
  }

  close(): void {
    this.table.scene3d.remove(this.root);
    this.table.overlay = null;
    this.table.onFrame = null;
    this.table.onAssist = null;
    this.discard();
    this.handScene.remove(this.selfMelds);
    this.hand = [];
    this.drawn = null;
    this.hovered = null;
    this.sticks = [];
    this.oppDrawn = [];
  }

  // ---- 組み立て ----

  /**
   * 局の始めの山を作る。dealer は親の席、dice はサイコロの目の合計。
   * 山を切る場所は、親から左回りにサイコロの目で数えた人の山の、右端から目の数だけ進んだところ。
   * そこから右回り(上から見て時計回り)に取っていき、切った場所の右側7列が王牌になる。
   */
  buildWall(dealer: number, dice: number): void {
    const group = new THREE.Group();
    this.wall = [];
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < 17; k++) {
        for (let layer = 0; layer < 2; layer++) {
          const lx = (k - 8) * (TW + 0.02);
          const pos = local(side, lx, TD / 2 + layer * TD, WALL_D);
          const t = makeTile('z5', this.table.assistOn);
          t.group.position.copy(pos);
          t.home.copy(pos);
          t.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, yawOf(side), 0, 'YXZ'));
          t.face.visible = false;
          group.add(t.group);
          this.wall.push({ pos, yaw: yawOf(side), tile: t });
        }
      }
    }
    this.root.add(group);

    // 時計回りの順に、山の列(席, 右端からの番号)を並べる。席の山の右端は k=16
    const wallSeat = (dealer + dice - 1) % 4;
    const clockwise = [0, 3, 2, 1];
    const stacks: number[] = []; // 列の番号 = side*17 + k
    let si = clockwise.indexOf(wallSeat);
    let k = 16 - dice;
    for (let n = 0; n < 68; n++) {
      stacks.push(clockwise[si] * 17 + k);
      k--;
      if (k < 0) {
        k = 16;
        si = (si + 1) % 4;
      }
    }
    // 先頭から61列が取られる山、残り7列が王牌。1列は上の段から取る
    this.liveOrder = [];
    for (let n = 0; n < 61; n++) {
      const base = stacks[n] * 2;
      this.liveOrder.push(base + 1, base);
    }
    this.deadStacks = stacks.slice(61);
    this.nextLive = 0;
  }

  /** 王牌の列。最後の列が切った場所の隣 */
  private deadStacks: number[] = [];
  /** 嶺上牌を引いた回数。山の最後から取る(王牌を14枚に保つため、山の最後の牌が王牌に回る形) */
  private endTaken = 0;

  /** 局が替わるとき、卓の上の物と手牌を片づける */
  /** 卓の上の物と手牌を外して、GPU に載っている分を捨てる(真ん中の表示の絵は使い回すので残る) */
  private discard(): void {
    disposeTree(this.root);
    this.root.clear();
    for (const h of this.handSlots()) {
      this.handScene.remove(h.obj.group);
      disposeTree(h.obj.group);
    }
    disposeTree(this.selfMelds);
    this.selfMelds.clear();
  }

  resetHand(): void {
    this.discard();
    this.wall = [];
    this.ponds = [];
    this.pondCount = [[], [], [], []];
    this.hands = [];
    this.meldGroups = [];
    this.sticks = [];
    this.oppDrawn = [];
    this.hand = [];
    this.drawn = null;
    this.hovered = null;
    this.handEnabled = false;
    this.endTaken = 0;
  }

  /** ドラ表示をめくる。n 番目(0から)は、切った場所から3列目の上の段、その次は4列目… */
  flipDora(n: number, code: string): void {
    const stack = this.deadStacks[this.deadStacks.length - 3 - n];
    const slot = this.wall[stack * 2 + 1];
    if (!slot?.tile) return;
    const t = makeTile(code, this.table.assistOn);
    t.group.position.copy(slot.pos);
    t.group.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, slot.yaw, 0, 'YXZ'));
    slot.tile.group.parent?.add(t.group);
    disposeTree(slot.tile.group);
    slot.tile.group.removeFromParent();
    slot.tile = t;
  }

  /** 山から n 枚を一度に取り除く(配牌や、途中から始める場面) */
  takeWall(n: number): void {
    for (let i = 0; i < n; i++) this.removeLive(false);
  }

  /** 山から1枚取る。取った牌はふわっと持ち上がって消える */
  drawFromWall(): void {
    this.removeLive(true);
  }

  /** カンのあとの嶺上牌。見た目は山の最後の牌を取る */
  drawRinshan(): void {
    this.removeLive(true, true);
  }

  private removeLive(anim: boolean, fromEnd = false): void {
    const idx = fromEnd ? this.liveOrder[this.liveOrder.length - 1 - this.endTaken++] : this.liveOrder[this.nextLive++];
    const slot = this.wall[idx];
    if (!slot?.tile) return;
    const t = slot.tile;
    slot.tile = null;
    if (!anim) {
      t.group.removeFromParent();
      return;
    }
    const y0 = t.group.position.y;
    void this.table.animate(0.25, (e) => {
      t.group.position.y = y0 + e * 0.8;
      t.group.scale.setScalar(1 - e * 0.9);
      if (e >= 1) t.group.removeFromParent();
    }, easeOut);
  }

  // ---- 真ん中の表示 ----

  buildPanel(): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(PANEL, 0.5, PANEL, 5, 0.22),
      new THREE.MeshPhysicalMaterial({ color: '#7a5640', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    );
    body.position.y = 0.25;
    body.castShadow = true;
    body.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(PANEL - 0.36, PANEL - 0.36), new THREE.MeshBasicMaterial({ map: this.panelTex, toneMapped: false }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.505;
    g.add(body, top);
    this.root.add(g);
  }

  setSeats(seats: SeatState[]): void {
    this.seats = seats;
  }

  updatePanel(p: PanelState): void {
    this.panelState = p;
    const c = this.panelCanvas.getContext('2d')!;
    const W = 1024;
    c.clearRect(0, 0, W, W);
    const font = '"M PLUS 1", "Yu Gothic", sans-serif';
    // 地
    const bg = c.createRadialGradient(W / 2, W / 2, 80, W / 2, W / 2, 720);
    bg.addColorStop(0, '#5d3f2e');
    bg.addColorStop(1, '#3f2a1f');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, W);
    // 縁取り: 金の線を二重に、角に小さな菱形
    const frame = (inset: number, r: number): void => {
      roundRectPath(c, inset, inset, W - inset * 2, W - inset * 2, r);
    };
    c.lineWidth = 8;
    c.strokeStyle = '#c99667';
    frame(22, 40);
    c.stroke();
    c.lineWidth = 3;
    c.setLineDash([14, 12]);
    c.strokeStyle = 'rgba(255,226,180,.35)';
    frame(40, 28);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#e9b97e';
    for (const [x, y] of [[22, 22], [W - 22, 22], [22, W - 22], [W - 22, W - 22]]) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-13, -13, 26, 26);
      c.restore();
    }
    // 中央。点数を自分向きにそろえるときは、左右の辺に点数を立てて置くぶん、中央を小さくする
    const facingMe = save.settings.scoreFacing === 'me';
    const k = facingMe ? 0.8 : 1;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff3dc';
    c.font = `${canvasFont.decoW} ${150 * k}px ${canvasFont.deco}`;
    c.fillText(p.round, W / 2, W / 2 - 92 * k);
    c.font = `800 ${96 * k}px ${font}`;
    c.fillStyle = '#ffd99a';
    c.fillText(`残り ${p.remaining}`, W / 2, W / 2 + 40 * k);
    // 本場と、場に出ているリーチ棒
    const hy = W / 2 + 140 * k;
    c.font = `800 ${62 * k}px ${font}`;
    c.fillStyle = 'rgba(255,243,220,.85)';
    c.fillText(`${p.honba}本場`, W / 2 - 110 * k, hy);
    c.fillStyle = '#fffdf6';
    c.fillRect(W / 2 + 30 * k, hy - 12 * k, 110 * k, 22 * k);
    c.fillStyle = '#e2453d';
    c.beginPath();
    c.arc(W / 2 + 85 * k, hy - 1 * k, 8 * k, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,243,220,.85)';
    c.textAlign = 'left';
    c.fillText(`×${p.kyotaku}`, W / 2 + 152 * k, hy);
    c.textAlign = 'center';
    // 4辺。手番の人の辺を光らせる
    for (let i = 0; i < 4; i++) {
      const s = this.seats[i];
      if (!s) continue;
      const on = p.turn === i;
      c.save();
      c.translate(W / 2, W / 2);
      c.rotate((-i * Math.PI) / 2);
      if (on) {
        const gl = c.createLinearGradient(0, 330, 0, 512);
        gl.addColorStop(0, 'rgba(255,214,120,0)');
        gl.addColorStop(1, 'rgba(255,214,120,.55)');
        c.fillStyle = gl;
        c.fillRect(-512, 330, 1024, 182);
        c.fillStyle = '#ffd36e';
        c.fillRect(-300, 494, 600, 18);
      }
      // 自分向きにそろえるときは、辺の場所だけ回して、文字は回さない
      if (facingMe) c.rotate((i * Math.PI) / 2);
      const side = facingMe && i % 2 === 1;
      // 左右の辺は幅が狭いので、風を上、点数を下に積む
      const sx = i === 1 ? 362 : -362;
      const wind = side ? { x: sx, y: -100 } : { x: -250, y: facingMe && i === 2 ? -418 : 418 };
      const score = side ? { x: sx, y: 46, w: 250, size: 100 } : { x: 60, y: wind.y, w: 400, size: 106 };
      c.fillStyle = s.wind === 0 ? '#e2668a' : '#fff3dc';
      c.beginPath();
      c.arc(wind.x, wind.y - 4, 60, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = s.wind === 0 ? '#fff' : '#5d3f2e';
      c.font = `800 80px ${font}`;
      c.fillText(WIND[s.wind], wind.x, wind.y);
      c.fillStyle = on ? '#ffe7a8' : '#fff3dc';
      fitText(c, String(s.score), score.x, score.y, score.w, score.size, canvasFont.num, canvasFont.numW);
      c.restore();
    }
    this.panelTex.needsUpdate = true;
  }

  // ---- 相手の手牌と、鳴いた牌 ----

  /** 相手の手牌(裏向きに立てる)と、全員の鳴いた牌を置き直す */
  layoutHands(): void {
    for (const g of [...this.hands, ...this.meldGroups]) { disposeTree(g); g.removeFromParent(); }
    this.hands = [];
    this.meldGroups = [];
    this.oppDrawn = [null];
    for (let seat = 0; seat < 4; seat++) {
      const s = this.seats[seat];
      const mg = new THREE.Group();
      // 鳴いた牌は、その人の右手前に寝かせる。右端から左へ並べる。
      // 左の人の右手前は画面の左下で、自分の手牌に隠れるので、少し内側から並べる
      let x = seat === 3 ? 8.8 : 12.6;
      // 自分の鳴いた牌は、手牌と同じ場面(画面の右下)に出す
      for (const m of seat === 0 ? [] : [...s.melds].reverse()) {
        for (let i = m.codes.length - 1; i >= 0; i--) {
          const side = i === m.sideways;
          const w = side ? TH : TW;
          x -= w / 2;
          const down = !!m.down?.includes(i);
          const t = makeTile(down ? 'z5' : m.codes[i], this.table.assistOn);
          if (down) t.face.visible = false;
          const z = side ? HAND_D + 0.05 + (TH - TW) / 2 : HAND_D - 0.05;
          const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(down ? Math.PI / 2 : -Math.PI / 2, yawOf(seat) + (side ? Math.PI / 2 : 0), 0, 'YXZ'));
          t.group.position.copy(local(seat, x, TD / 2, z));
          t.group.quaternion.copy(quat);
          mg.add(t.group);
          if (side && m.added) {
            // 加槓: 横にした牌の奥(卓の中央寄り)に、もう1枚横にして置く
            const a = makeTile(m.added, this.table.assistOn);
            a.group.position.copy(local(seat, x, TD / 2, z - TW - 0.04));
            a.group.quaternion.copy(quat);
            mg.add(a.group);
          }
          x -= w / 2 + 0.03;
        }
        x -= 0.3;
      }
      this.root.add(mg);
      this.meldGroups.push(mg);
      if (seat === 0) {
        this.hands.push(new THREE.Group());
        continue;
      }
      // 手牌。鳴いた牌があれば、そのぶん左へ寄せる
      const hg = new THREE.Group();
      const pitch = (TW + 0.03) * HAND_SCALE;
      const n = s.handCount;
      // 引いた牌(手牌の右に少し離して立てる)のぶんも、鳴いた牌の手前で止める
      const right = Math.min(x - 0.6 - (pitch + 0.35), (n / 2) * pitch);
      const start = right - n * pitch + pitch / 2;
      const put = (lx: number): TileObj => {
        const t = makeTile('z5', this.table.assistOn);
        t.face.visible = false;
        t.group.scale.setScalar(HAND_SCALE);
        t.group.position.copy(local(seat, lx, (TH / 2) * HAND_SCALE, HAND_D));
        t.home.copy(t.group.position);
        t.group.quaternion.setFromEuler(new THREE.Euler(0, yawOf(seat), 0, 'YXZ'));
        hg.add(t.group);
        return t;
      };
      for (let i = 0; i < n; i++) put(start + i * pitch);
      const d = put(start + n * pitch + 0.35);
      d.group.visible = s.drawn;
      this.oppDrawn.push(d);
      this.root.add(hg);
      this.hands.push(hg);
    }
  }

  /** 相手が牌を引いた/引いた牌を手から出した */
  setOppDrawn(seat: number, on: boolean): void {
    const t = this.oppDrawn[seat];
    if (!t) return;
    t.group.visible = on;
    if (!on) return;
    const y = t.home.y;
    void this.table.animate(0.22, (e) => { t.group.position.y = y + 0.9 * (1 - e); }, easeOut);
  }

  // ---- 捨て牌 ----

  /** 捨て牌の置き場所。6枚で次の列へ。3列目から先は横に伸ばす */
  private pondPlace(seat: number, list: Discard[], i: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const row = Math.min(2, Math.floor(i / 6));
    const from = row * 6;
    let x = -3 * (TW * PS + 0.04);
    for (let j = from; j < i; j++) x += (list[j].sideways ? TH : TW) * PS + 0.04;
    const side = list[i].sideways;
    const w = (side ? TH : TW) * PS;
    x += w / 2;
    const z = POND_START + row * POND_GAP_Z + (side ? ((TH - TW) * PS) / 2 : 0);
    const pos = local(seat, x, (TD * PS) / 2, z);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, yawOf(seat) + (side ? Math.PI / 2 : 0), 0, 'YXZ'));
    return { pos, quat };
  }

  /** 捨て牌をまとめて置く(途中から始める場面) */
  setPonds(): void {
    for (const g of this.ponds) { disposeTree(g); g.removeFromParent(); }
    this.ponds = [];
    this.lastTile = [null, null, null, null];
    this.marked = null;
    for (let seat = 0; seat < 4; seat++) {
      const g = new THREE.Group();
      const list = this.seats[seat].discards;
      this.pondCount[seat] = [];
      list.forEach((d, i) => {
        this.pondCount[seat].push(d);
        const t = makeTile(d.code, this.table.assistOn);
        const { pos, quat } = this.pondPlace(seat, this.pondCount[seat], i);
        t.group.position.copy(pos);
        t.group.quaternion.copy(quat);
        t.group.scale.setScalar(PS);
        g.add(t.group);
        this.lastTile[seat] = t;
      });
      this.root.add(g);
      this.ponds.push(g);
    }
  }

  /** 1枚捨てる。上から落ちて、軽く弾む */
  async addDiscard(seat: number, d: Discard): Promise<void> {
    const list = this.pondCount[seat];
    list.push(d);
    const t = makeTile(d.code, this.table.assistOn);
    const { pos, quat } = this.pondPlace(seat, list, list.length - 1);
    t.group.quaternion.copy(quat);
    t.group.scale.setScalar(PS);
    t.group.position.copy(pos);
    t.group.position.y += 1.6;
    this.ponds[seat].add(t.group);
    this.lastTile[seat] = t;
    sfx('tile');
    await this.table.animate(0.32, (e) => { t.group.position.y = pos.y + 1.6 * (1 - e); }, easeBounce);
  }

  /**
   * いま捨てられた牌を目立たせる(ロン・ポン・チー・カンを選ぶあいだ。どの牌の話かが分かるように)。
   * 少し浮かせて、黄色に寄せる。動きが終わったら止まる(明滅させない。選んでいるあいだ描きつづけないため)。
   * seat が null なら、もとに戻す
   */
  markDiscard(seat: number | null): void {
    const old = this.marked;
    if (old) {
      this.marked = null;
      old.t.body.color.copy(BODY_COLOR);
      old.t.body.emissive.setRGB(0, 0, 0);
      old.t.group.position.y = old.y;
    }
    const t = seat === null ? null : this.lastTile[seat];
    if (!t) return;
    const m = { t, y: t.group.position.y };
    this.marked = m;
    t.body.color.setRGB(BODY_COLOR.r, BODY_COLOR.g * 0.84, BODY_COLOR.b * 0.38);
    t.body.emissive.setRGB(0.3, 0.18, 0);
    void this.table.animate(0.22, (e) => { if (this.marked === m) t.group.position.y = m.y + 0.3 * e; });
  }

  /** 最後に捨てた牌を河から取る(ポンされたとき) */
  popDiscard(seat: number): void {
    this.pondCount[seat].pop();
    if (this.marked?.t === this.lastTile[seat]) this.marked = null;
    this.lastTile[seat] = null;
    const g = this.ponds[seat];
    const last = g.children[g.children.length - 1];
    if (last) { disposeTree(last); g.remove(last); }
  }

  /** リーチ棒を、その人の捨て牌の手前に置く */
  setStick(seat: number, on: boolean): void {
    if (this.sticks[seat]) {
      disposeTree(this.sticks[seat]);
      this.sticks[seat].removeFromParent();
      delete this.sticks[seat];
    }
    if (!on) return;
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.14, 0.34, 3, 0.06), new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.35, clearcoat: 0.6 }));
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 20), new THREE.MeshBasicMaterial({ color: '#e2453d' }));
    dot.position.y = 0.075;
    bar.castShadow = true;
    g.add(bar, dot);
    g.position.copy(local(seat, 0, 0.07, PANEL / 2 + 0.42));
    g.rotation.y = yawOf(seat);
    this.root.add(g);
    this.sticks[seat] = g;
  }

  // ---- 自分の手牌 ----

  private makeHandTile(code: string): TileObj {
    const t = makeTile(code, this.table.assistOn);
    t.group.scale.setScalar(HAND_PX);
    t.group.rotation.x = HAND_TILT;
    this.handScene.add(t.group);
    return t;
  }

  /** 手牌の左端の x。手牌の枚数が変わっても、左端の位置は動かさない */
  private handLeft(): number {
    const right = 1920 - 330;
    return right - 14 * HAND_PITCH - HAND_GAP + HAND_PITCH / 2;
  }

  /** 手牌を並べ直す(並べ替えも含む)。動かす牌はすっと滑らせる */
  setHand(codes: string[], drawn: string | null, animate = true): void {
    const old = [...this.hand, ...(this.drawn ? [this.drawn] : [])];
    const used = new Set<HandSlot>();
    const take = (code: string): HandSlot => {
      const s = old.find((o) => o.code === code && !used.has(o));
      if (s) {
        used.add(s);
        return s;
      }
      const obj = this.makeHandTile(code);
      const slot: HandSlot = { code, obj, x: 0, cx: NaN, ay: 0, lift: 0, locked: false };
      used.add(slot);
      return slot;
    };
    const sorted = [...codes].sort((a, b) => tileOrder(a) - tileOrder(b));
    const left = this.handLeft();
    this.hand = sorted.map((c, i) => {
      const s = take(c);
      s.x = left + i * HAND_PITCH;
      return s;
    });
    this.drawn = drawn ? take(drawn) : null;
    if (this.drawn) this.drawn.x = left + sorted.length * HAND_PITCH + HAND_GAP;
    for (const o of old) if (!used.has(o)) { disposeTree(o.obj.group); this.handScene.remove(o.obj.group); }

    for (const s of this.handSlots()) {
      if (Number.isNaN(s.cx) || !animate) {
        s.cx = s.x;
        if (animate && s === this.drawn) {
          // 引いた牌は、上からすっと入る
          s.ay = 60;
          void this.table.animate(0.22, (e) => { s.ay = 60 * (1 - e); }, easeOut);
        }
        continue;
      }
      const from = s.cx;
      const to = s.x;
      if (Math.abs(from - to) < 0.5) continue;
      // 遠くへ動く牌(引いた牌を手の中に入れるとき)は、少し持ち上げてから差し込む
      const arc = Math.abs(from - to) > HAND_PITCH * 1.5 ? 70 : 0;
      void this.table.animate(0.26, (e) => {
        s.cx = from + (to - from) * e;
        s.ay = Math.sin(e * Math.PI) * arc;
      }, easeInOut);
    }
  }

  /** 自分の鳴いた牌を、画面の右下に右から並べる。横にする牌は、鳴いた相手の向きを表す */
  setSelfMelds(melds: Meld[]): void {
    disposeTree(this.selfMelds);
    this.selfMelds.clear();
    const px = 70;
    const bottom = HAND_Y + (HAND_PX * TH) / 2;
    let x = 1880;
    for (const m of [...melds].reverse()) {
      for (let i = m.codes.length - 1; i >= 0; i--) {
        const side = i === m.sideways;
        const w = (side ? TH : TW) * px;
        x -= w / 2;
        const down = !!m.down?.includes(i);
        const t = makeTile(down ? 'z5' : m.codes[i], this.table.assistOn);
        if (down) t.face.visible = false;
        t.group.scale.setScalar(px);
        const h = (side ? TW : TH) * px;
        t.group.position.set(x - 960, 540 - (bottom - h / 2), 0);
        // 裏向きは、牌を縦に半回転させて背を見せる
        t.group.rotation.set(HAND_TILT, down ? Math.PI : 0, side ? Math.PI / 2 : 0);
        this.selfMelds.add(t.group);
        if (side && m.added) {
          // 加槓: 横にした牌の上に重ねる
          const a = makeTile(m.added, this.table.assistOn);
          a.group.scale.setScalar(px);
          a.group.position.set(x - 960, 540 - (bottom - h / 2) + h + 3, 0);
          a.group.rotation.set(HAND_TILT, 0, Math.PI / 2);
          this.selfMelds.add(a.group);
        }
        x -= w / 2 + 3;
      }
      x -= 18;
    }
  }

  /** 左から並べた手牌(引いた牌は最後) */
  handSlots(): HandSlot[] {
    return [...this.hand, ...(this.drawn ? [this.drawn] : [])];
  }

  get drawnSlot(): HandSlot | null {
    return this.drawn;
  }

  /** 手牌から1枚を消す(捨てたとき)。牌はふっと持ち上がって消える */
  removeFromHand(slot: HandSlot): Promise<void> {
    const g = slot.obj.group;
    this.hand = this.hand.filter((h) => h !== slot);
    if (this.drawn === slot) this.drawn = null;
    if (this.hovered === slot) this.hovered = null;
    const y0 = g.position.y;
    return this.table.animate(0.14, (e) => {
      g.position.y = y0 + 40 * e;
      g.scale.setScalar(HAND_PX * (1 - 0.25 * e));
      if (e >= 1) this.handScene.remove(g);
    }, easeOut);
  }

  /** 画面の座標(1920×1080)にある手牌 */
  handAt(sx: number, sy: number): HandSlot | null {
    this.ndc.set((sx / 1920) * 2 - 1, -(sy / 1080) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.handCam);
    const slots = this.handSlots();
    const hits = this.raycaster.intersectObjects(slots.map((s) => s.obj.group), true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.tile) o = o.parent;
      const s = slots.find((x) => x.obj.group === o);
      if (s) return s;
    }
    return null;
  }

  hover(slot: HandSlot | null): void {
    this.hovered = this.handEnabled && slot && !slot.locked ? slot : null;
  }

  get hoveredSlot(): HandSlot | null {
    return this.hovered;
  }

  private refreshFaces(): void {
    const on = this.table.assistOn;
    this.root.traverse((o) => {
      const t = o.userData.tile as TileObj | undefined;
      if (t) t.face.map = tileTexture(t.code, on);
    });
    for (const s of this.handSlots()) s.obj.face.map = tileTexture(s.code, on);
    this.selfMelds.traverse((o) => {
      const t = o.userData.tile as TileObj | undefined;
      if (t) t.face.map = tileTexture(t.code, on);
    });
  }

  /** 手牌を毎コマ置き直す。浮き上がる途中の牌があれば true(なめらかに描くため) */
  private frame(_now: number): boolean {
    let moving = false;
    for (const s of this.handSlots()) {
      const target = this.handEnabled && this.hovered === s && !s.locked ? 18 : 0;
      if (s.lift !== target) moving = true;
      s.lift += (target - s.lift) * 0.3;
      if (Math.abs(target - s.lift) < 0.05) s.lift = target;
      // 画面の座標(左上が原点の px)を、手牌の場面の位置に直す
      s.obj.group.position.set(s.cx - 960, 540 - HAND_Y + s.lift + s.ay, 0);
      const k = s.locked ? 0.5 : 1;
      s.obj.body.color.copy(BODY_COLOR).multiplyScalar(k);
      s.obj.back.color.copy(BACK_COLOR).multiplyScalar(k);
      s.obj.face.color.setScalar(s.locked ? 0.4 : 1);
    }
    return moving;
  }
}
