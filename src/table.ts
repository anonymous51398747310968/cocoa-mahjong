// 3Dの卓。牌を並べる、カメラを動かす、牌を選ばせる、といった演出を受け持つ。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sfx } from './audio';
import { BOX_OUT_D, BOX_OUT_W, BOX_TOP_Y, buildBoxSet, type BoxSet } from './boxset';
import { Field } from './field';
import { canvasFont, waitGlyphs } from './fonts';
import type { ThreeAct } from './script';
import { clientOf, localOf } from './stage';
import { fastTest } from './testmode';
import { ALL_CODES, BACK_COLOR, BODY_COLOR, TD, TH, TW, disposeTree, makeTile, roundRectPath, tileTexture, type TileObj } from './tiles';

export type Ease = (t: number) => number;
export const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const easeBounce: Ease = (t) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
};

interface Tween {
  start: number;
  dur: number;
  fn: (e: number) => void;
  ease: Ease;
  done: () => void;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/**
 * 並べた牌の場所。row: 何列目、col: その列の何枚目(すき間は数えない)、grp: その列の何組目(すき間で区切る)。どれも0から数える
 */
interface Spot {
  row: number;
  col: number;
  grp: number;
}

/**
 * 牌の選び方。codes は牌の種類(同じ牌が何枚あっても全部)。at は場所で、次の書き方を並べる:
 * 'r:c'(r列のc枚目)、'r:c-d'(c〜d枚目)、'r/g'(r列のg組目)。並べるときの '_' がすき間で、組の区切りになる
 */
export interface TileSel {
  codes?: string[];
  at?: string[];
}

/** 並べるときの、すき間の幅(牌の幅に対する割合) */
const GAP = 0.55;

function spotOf(t: TileObj): Spot | undefined {
  return t.group.userData.spot as Spot | undefined;
}

function matchAt(a: string, t: TileObj): boolean {
  const s = spotOf(t);
  if (!s) return false;
  let m = a.match(/^(\d+)\/(\d+)$/);
  if (m) return s.row === +m[1] && s.grp === +m[2];
  m = a.match(/^(\d+):(\d+)(?:-(\d+))?$/);
  if (m) {
    const c0 = +m[2];
    const c1 = m[3] ? +m[3] : c0;
    return s.row === +m[1] && s.col >= c0 && s.col <= c1;
  }
  return false;
}

/** 見えているものが変わらなくても描き直す間隔(ms)。印に入っていない変化への保険 */
const SAFETY_MS = 1500;
/** 光っている牌の明滅だけのときに、描く間隔の下限(ms)。毎秒60コマの画面で、1コマおきになる */
const PULSE_MS = 25;
/** 数を、そのままのビットで印に混ぜるための置き場 */
const SIG_F = new Float32Array(1);
const SIG_I = new Int32Array(SIG_F.buffer);

export class Table {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  private look = V(0, 0, 0);
  private tweens: Tween[] = [];
  private tiles: TileObj[] = [];
  private busy = new WeakSet<TileObj>();
  private tileLayer = new THREE.Group();
  private boxGroup = new THREE.Group();
  private matGroup = new THREE.Group();
  private extra = new THREE.Group();
  /** オープニングの麻雀セット(最初に箱を出すときに組み立てる) */
  private box: BoxSet | null = null;
  private assist = true;
  private shift = 0.13;
  private bufW = 1920;
  private bufH = 1080;
  private sized = false;
  private bufferPending = false;
  private environmentTarget: THREE.WebGLRenderTarget | null = null;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private hovered: TileObj | null = null;
  private shown = false;
  private rafId = 0;
  /** 卓を表示中か。表示中だけ動きが進み、描く */
  get active(): boolean {
    return this.shown;
  }
  set active(on: boolean) {
    if (on && !this.shown) this.redraw = true;
    this.shown = on;
    if (on) this.ensureLoop();
    else this.stopLoop();
  }
  pickable = false;
  onPick: ((t: TileObj) => void) | null = null;
  /** 牌の上に出す札(組の名前など) */
  private labels = new THREE.Group();
  /** 卓の上に重ねて描く別の場面(対局画面の手牌)。奥行きは卓と別に扱う */
  overlay: { scene: THREE.Scene; camera: THREE.Camera } | null = null;
  /** 毎コマ、描く直前に呼ぶ(対局画面の動き)。なめらかに見せたい動きの途中なら true を返す */
  onFrame: ((now: number) => boolean) | null = null;
  /** 第3章からの「場」(山、4人の手牌、捨て牌、ドラ表示) */
  private field = new Field({
    group: this.extra,
    tween: (d, f, e, dl) => this.tween(d, f, e, dl),
    assist: () => this.assist,
    setPickable: (list) => {
      this.tiles = list;
      if (this.hovered && !list.includes(this.hovered)) this.hovered = null;
    },
    busy: this.busy,
    moveCam: (pos, look, dur, shift) => {
      const s0 = this.shift;
      const p0 = this.camera.position.clone();
      const l0 = this.look.clone();
      return this.tween(dur, (e) => {
        this.camera.position.lerpVectors(p0, pos, e);
        this.look.lerpVectors(l0, look, e);
        this.shift = s0 + (shift - s0) * e;
        this.applyShift();
      });
    },
  });

  constructor(private canvas: HTMLCanvasElement, private readonly lowMemory = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    if (!this.lowMemory) this.makeEnvironment();
    this.scene.environmentIntensity = 0.3;
    // スマホでは、メモリが足りなくなると WebGL が止まることがある(コンテキストの消失)。
    // 止まっているあいだは描かず、戻ったら、消えた環境の光を作り直して描き直す
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.onContextLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.environmentTarget?.dispose();
      this.environmentTarget = null;
      this.scene.environment = null;
      if (this.overlay) this.overlay.scene.environment = null;
      if (!this.lowMemory) this.makeEnvironment();
      this.redraw = true;
      this.ensureLoop();
    });
    // 画面に戻ってきたときは、前の絵が残っているとは限らないので描き直す。裏にいる間はループを止めて電池と熱を抑える
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stopLoop();
      else {
        this.redraw = true;
        this.ensureLoop();
      }
    });
    window.addEventListener('pageshow', () => {
      this.redraw = true;
      this.ensureLoop();
    });

    this.scene.add(new THREE.HemisphereLight(0xfffaf0, 0xf3d9b8, 0.62));
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.5);
    sun.position.set(7, 20, 9);
    sun.castShadow = true;
    const sc = sun.shadow.camera;
    sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0004;
    this.sun = sun;
    this.setShadow('fine');
    this.scene.add(sun);
    const lamp = new THREE.PointLight(0xffd9a0, 40, 60, 1.6);
    lamp.position.set(-6, 16, -4);
    this.scene.add(lamp);

    this.buildMat();
    this.buildBox();
    this.scene.add(this.matGroup, this.boxGroup, this.tileLayer, this.extra, this.labels);
    this.boxGroup.visible = false;
    this.camera.position.set(0, 12, 9);
    this.camera.lookAt(this.look);

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.pickable) return;
      const t = this.hit(e);
      if (t) {
        e.stopPropagation();
        this.onPick?.(t);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const t = this.pickable ? this.hit(e) : null;
      this.hovered = t;
      canvas.style.cursor = t ? 'pointer' : '';
    });
    canvas.addEventListener('pointerleave', () => {
      this.hovered = null;
      canvas.style.cursor = '';
    });
  }

  // ---- 基本 ----

  /** WebGL が止まっている(コンテキストの消失)。戻るまで描かない */
  private lost = false;
  /** WebGL が止まったときに呼ぶ(何が起きたかの記録用) */
  onContextLost: (() => void) | null = null;

  /** 牌や卓に映り込む、まわりの明かり */
  private makeEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.environmentTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.environmentTarget.texture;
    envScene.dispose();
    pmrem.dispose();
    if (this.overlay) this.overlay.scene.environment = this.scene.environment;
  }

  resize(w: number, h: number): void {
    const bw = Math.max(2, Math.round(w));
    const bh = Math.max(2, Math.round(h));
    if (bw === this.bufW && bh === this.bufH && this.sized) return;
    this.sized = true;
    this.bufW = bw;
    this.bufH = bh;
    // 大きさを変えると描いた絵が消えるので、次のコマで描き直す
    this.redraw = true;
    // スマホでは、卓を描くコマまで WebGL の大きなバッファを確保しない。
    if (this.lowMemory) this.bufferPending = true;
    else this.renderer.setSize(this.bufW, this.bufH, false);
    this.camera.aspect = this.bufW / this.bufH;
    this.applyShift();
  }

  private applyShift(): void {
    this.camera.setViewOffset(this.bufW, this.bufH, 0, this.bufH * this.shift, this.bufW, this.bufH);
    this.camera.updateProjectionMatrix();
  }

  /**
   * 影の細かさ(設定の「卓の影」)。fine はいままでの見た目。light は影の絵を小さくし、ぼかしを軽くする(スマホで重いとき用)。
   * 影は signature に入らないので、替えたら redraw で描かせる
   */
  setShadow(q: 'fine' | 'light'): void {
    const sh = this.sun.shadow;
    const size = q === 'light' ? 1024 : 2048;
    if (sh.mapSize.x !== size) {
      sh.mapSize.set(size, size);
      // three は、影の絵が無いときにしか作らない。大きさを替えるときは、前の絵を捨てて、次に描くときに作り直させる
      if (sh.map) {
        sh.map.depthTexture?.dispose();
        sh.map.dispose();
        sh.map = null;
      }
      if (sh.mapPass) {
        sh.mapPass.dispose();
        sh.mapPass = null;
      }
    }
    sh.radius = q === 'light' ? 3 : 5;
    sh.blurSamples = q === 'light' ? 6 : 14;
    this.redraw = true;
    this.ensureLoop();
  }

  setAssist(on: boolean): void {
    this.assist = on;
    this.onAssist?.(on);
    const all: TileObj[] = [...this.tiles];
    this.boxGroup.traverse((o) => { if (o.userData.tile) all.push(o.userData.tile as TileObj); });
    this.extra.traverse((o) => { if (o.userData.tile) all.push(o.userData.tile as TileObj); });
    for (const t of all) t.face.map = tileTexture(t.code, on);
    if (this.box) this.box.mark.map = tileTexture('z1', false);
  }

  /** 図柄のキャッシュを消したあと、表示中の牌に描き直した図柄を貼り直す */
  refreshFaces(): void {
    this.setAssist(this.assist);
  }

  /** 補助表示が切り替わったとき(対局画面が自分の牌を描き直す) */
  onAssist: ((on: boolean) => void) | null = null;

  get assistOn(): boolean {
    return this.assist;
  }

  // ---- 対局画面が使う口 ----

  get scene3d(): THREE.Scene {
    return this.scene;
  }

  /** 動きを足す。卓が表示中のときだけ進む */
  animate(dur: number, fn: (e: number) => void, ease: Ease = easeInOut, delay = 0): Promise<void> {
    return this.tween(dur, fn, ease, delay);
  }

  /** 卓だけを出し、箱や演出用の牌を片づける */
  showBareTable(): void {
    this.finishAll();
    this.clearTiles();
    this.boxGroup.visible = false;
    this.matGroup.visible = true;
  }

  /** カメラを置く。shift は画面の中で卓を上へずらす割合 */
  setView(pos: THREE.Vector3, look: THREE.Vector3, shift: number): void {
    this.camera.position.copy(pos);
    this.look.copy(look);
    this.shift = shift;
    this.applyShift();
  }

  private tween(dur: number, fn: (e: number) => void, ease: Ease = easeInOut, delay = 0): Promise<void> {
    return new Promise((done) => {
      this.tweens.push({ start: performance.now() + delay * 1000, dur: dur * 1000, fn, ease, done });
    });
  }

  private drawAsked = false;
  /** 次のコマで必ず描く(大きさが変わった、画面に戻ってきた、など、見えているものの印では分からない変化) */
  private redraw = true;
  private sun!: THREE.DirectionalLight;
  /** 最後に描いたときの印と時刻 */
  private drawnSig = 0;
  private drawnAt = 0;
  /** 動作確認用の数。コマ数、描いた回数、そのうち念のための描き直しの回数 */
  readonly stats = { ticks: 0, draws: 0, safety: 0 };

  /** 次のコマで描く(動作確認の速い進行で、スクリーンショットを撮る前に呼ぶ) */
  drawNext(): void {
    this.drawAsked = true;
    this.ensureLoop();
  }

  private ensureLoop(): void {
    if (!this.rafId && this.shown && !document.hidden) this.rafId = requestAnimationFrame(this.loop);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  /** 進行中の動きをすべて終わりの状態にする */
  finishAll(): void {
    const list = this.tweens;
    this.tweens = [];
    for (const t of list) {
      t.fn(1);
      t.done();
    }
  }

  private loop = (now: number): void => {
    this.rafId = 0;
    if (!this.active || document.hidden) return;
    this.rafId = requestAnimationFrame(this.loop);
    this.stats.ticks++;
    // なめらかに見せたい動き(牌の移動、カメラ、選べる牌の浮き上がり)が、このコマにあったか
    let smooth = false;
    const rest: Tween[] = [];
    const list = this.tweens;
    this.tweens = [];
    for (const t of list) {
      if (now < t.start) { rest.push(t); continue; }
      const p = t.dur <= 0 ? 1 : Math.min(1, (now - t.start) / t.dur);
      t.fn(t.ease(p));
      smooth = true;
      if (p >= 1) t.done(); else rest.push(t);
    }
    this.tweens = rest.concat(this.tweens);

    const time = now / 1000;
    for (const t of this.tiles) {
      const hv = this.pickable && this.hovered === t ? 1 : 0;
      if (t.hover !== hv) {
        t.hover += (hv - t.hover) * 0.25;
        // 近づいたら目標の値にする(いつまでも少しずつ動いて、描きつづけないように)
        if (Math.abs(hv - t.hover) < 0.01) t.hover = hv;
        smooth = true;
      }
      const k = 1 - 0.5 * t.dim;
      t.body.color.copy(BODY_COLOR).multiplyScalar(k);
      t.back.color.copy(BACK_COLOR).multiplyScalar(k);
      t.face.color.setScalar(1 - 0.55 * t.dim);
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      t.body.emissive.setRGB(0.55 * t.glow * pulse, 0.36 * t.glow * pulse, 0.08 * t.glow * pulse);
      if (!this.busy.has(t)) {
        t.group.position.y = t.home.y + t.glow * (0.24 + 0.07 * Math.sin(time * 5)) + t.hover * 0.16;
      }
    }
    for (const t of this.field.pondTiles) {
      if (this.busy.has(t)) continue;
      const g = t.glow * (0.7 + 0.3 * Math.sin(time * 6));
      // 牌の地はもともと白に近く、光(足す色)だけでは白のまま見えて気づけなかったので、地の色そのものを黄色に寄せる
      t.body.color.setRGB(BODY_COLOR.r, BODY_COLOR.g * (1 - 0.16 * g), BODY_COLOR.b * (1 - 0.62 * g));
      t.body.emissive.setRGB(0.3 * g, 0.18 * g, 0);
      t.group.position.y = t.home.y + t.glow * (0.24 + 0.07 * Math.sin(time * 5));
    }
    if (this.onFrame?.(now)) smooth = true;
    this.camera.lookAt(this.look);
    // 描かなくても、牌をクリックで選べるように、牌とカメラの位置は毎コマ合わせる(ふだんは描くときに合う)。
    // 重ねて描く場面(対局の手牌)も同じ。合わせないと、描かなかったコマのあとのクリックが、前の位置で判定される
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    if (this.overlay) {
      this.overlay.scene.updateMatrixWorld();
      this.overlay.camera.updateMatrixWorld();
    }
    // 動作確認の速い進行では、頼まれたときだけ描く(ソフトウェア描画では1コマに0.3秒以上かかり、ほかの処理が止まるため)
    let sig: number | null = null;
    if (fastTest()) {
      if (!this.drawAsked) return;
    } else if (!this.drawAsked && !this.redraw) {
      // 止まっている画面は描かない。スマホでは、同じ絵を毎秒60回描くだけで重く、熱くなるため。
      // 「前に描いたときと同じか」は、見えているもの全部の印(位置、色、図柄)を比べて決める。
      // 動かす側が「描いて」と知らせる作りにすると、知らせ忘れたところだけ絵が古いままになるので、そうしない
      sig = this.signature();
      const since = now - this.drawnAt;
      if (sig === this.drawnSig) {
        // 印に入っていない変化があっても古い絵のままにならないよう、ときどき描き直す
        if (since < SAFETY_MS) return;
        this.stats.safety++;
      } else if (!smooth && since < PULSE_MS) {
        // 光っている牌の明滅だけのときは、毎秒30回ほどに抑える
        return;
      }
    }
    if (this.lost) return;
    if (!this.environmentTarget) this.makeEnvironment();
    if (this.bufferPending) {
      this.bufferPending = false;
      this.renderer.setSize(this.bufW, this.bufH, false);
    }
    this.drawAsked = false;
    this.redraw = false;
    this.drawnSig = sig ?? this.signature();
    this.drawnAt = now;
    this.stats.draws++;
    this.renderer.render(this.scene, this.camera);
    if (this.overlay) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.overlay.scene, this.overlay.camera);
      this.renderer.autoClear = true;
    }
  };

  /** いま見えているもの全部の印。前に描いたときと同じなら、絵も同じ */
  private signature(): number {
    let h = 0x811c9dc5;
    const mix = (x: number): void => {
      SIG_F[0] = x;
      h = Math.imul(h ^ SIG_I[0], 0x01000193);
    };
    const mixMatrix = (m: THREE.Matrix4): void => {
      const e = m.elements;
      for (let i = 0; i < 16; i++) mix(e[i]);
    };
    const mixMaterial = (m: THREE.Material): void => {
      const x = m as THREE.Material & { color?: THREE.Color; emissive?: THREE.Color; map?: THREE.Texture | null; rotation?: number };
      mix(m.id);
      mix(m.opacity);
      if (x.color) { mix(x.color.r); mix(x.color.g); mix(x.color.b); }
      if (x.emissive) { mix(x.emissive.r); mix(x.emissive.g); mix(x.emissive.b); }
      if (x.map) { mix(x.map.id); mix(x.map.version); }
      if (x.rotation !== undefined) mix(x.rotation);
    };
    const visit = (o: THREE.Object3D): void => {
      mix(o.id);
      mixMatrix(o.matrixWorld);
      const r = o as THREE.Object3D & { material?: THREE.Material | THREE.Material[]; geometry?: THREE.BufferGeometry };
      if (r.geometry) mix(r.geometry.id);
      if (Array.isArray(r.material)) for (const m of r.material) mixMaterial(m);
      else if (r.material) mixMaterial(r.material);
    };
    this.scene.traverseVisible(visit);
    mixMatrix(this.camera.matrixWorld);
    mixMatrix(this.camera.projectionMatrix);
    if (this.overlay) {
      this.overlay.scene.traverseVisible(visit);
      mixMatrix(this.overlay.camera.matrixWorld);
      mixMatrix(this.overlay.camera.projectionMatrix);
    }
    return h;
  }

  private moveCam(pos: THREE.Vector3, look: THREE.Vector3, dur: number): Promise<void> {
    const p0 = this.camera.position.clone();
    const l0 = this.look.clone();
    return this.tween(dur, (e) => {
      this.camera.position.lerpVectors(p0, pos, e);
      this.look.lerpVectors(l0, look, e);
    });
  }

  private hit(e: PointerEvent): TileObj | null {
    const p = localOf(this.canvas, e.clientX, e.clientY);
    this.ndc.set(p.u * 2 - 1, -p.v * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.tiles.map((t) => t.group), true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.tile) o = o.parent;
      if (o) return o.userData.tile as TileObj;
    }
    return null;
  }

  /** 牌が画面のどこに見えているか(動作確認用) */
  screenOf(code: string): { x: number; y: number } | null {
    const t = this.tiles.find((x) => x.code === code);
    return t ? this.screenOfTile(t) : null;
  }

  /** 選び方に合う最初の牌が、画面のどこに見えているか(動作確認用) */
  screenOfSel(sel: TileSel): { x: number; y: number } | null {
    const t = this.select(sel)[0];
    return t ? this.screenOfTile(t) : null;
  }

  screenOfTile(t: TileObj): { x: number; y: number } {
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    const v = t.home.clone().project(this.camera);
    return clientOf(this.canvas, (v.x + 1) / 2, (1 - v.y) / 2);
  }

  /** 木目の模様 */
  private woodTexture(base: string, line: string, repeat = 3): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d')!;
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = line;
    for (let i = 0; i < 46; i++) {
      const y = (i / 46) * 512 + Math.sin(i * 12.9898) * 6;
      c.globalAlpha = 0.1 + 0.22 * Math.abs(Math.sin(i * 78.233));
      c.lineWidth = 1.5 + 3 * Math.abs(Math.sin(i * 3.7));
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + Math.sin(x / 70 + i) * 5);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 4;
    return t;
  }

  /** マットの模様。細かい毛羽立ちと、ふちの縫い目 */
  private matTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(512, 512, 100, 512, 512, 760);
    g.addColorStop(0, '#a2dcb4');
    g.addColorStop(1, '#7fc497');
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 1024);
    let seed = 7;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,110,70,0.06)';
      c.fillRect(rnd() * 1024, rnd() * 1024, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 4;
    c.setLineDash([10, 9]);
    c.strokeRect(22, 22, 980, 980);
    c.setLineDash([]);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /** カメラを好きな位置に置く(動作確認用) */
  debugView(pos: [number, number, number], look: [number, number, number]): void {
    this.finishAll();
    this.camera.position.set(...pos);
    this.look.set(...look);
  }

  // ---- 舞台づくり ----

  private buildMat(): void {
    const wood = new THREE.MeshPhysicalMaterial({ map: this.woodTexture('#f1cfa6', '#c98f5c', 4), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(20.4, 20.4, 1.2, 72), wood);
    top.position.y = -0.75;
    top.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(20.4, 0.55, 16, 72), new THREE.MeshPhysicalMaterial({ color: '#d39c69', roughness: 0.45, clearcoat: 0.5 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.2;
    const mat = new THREE.Mesh(new RoundedBoxGeometry(26.6, 0.3, 26.6, 4, 0.15), new THREE.MeshStandardMaterial({ map: this.matTexture(), roughness: 0.98 }));
    mat.position.y = -0.15;
    mat.receiveShadow = true;
    const edge = new THREE.Mesh(new RoundedBoxGeometry(27.6, 0.24, 27.6, 4, 0.12), new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.9 }));
    edge.position.y = -0.2;
    edge.receiveShadow = true;
    this.matGroup.add(top, rim, edge, mat);
  }

  /** カウンター(麻雀セットを置く台)。セットの中身は、最初に箱を出すときに組み立てる(ensureBox) */
  private buildBox(): void {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(170, 1, 120), new THREE.MeshPhysicalMaterial({ map: this.woodTexture('#e6bd90', '#b98258', 11), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35 }));
    counter.position.set(0, -0.5, -18);
    counter.receiveShadow = true;
    this.boxGroup.add(counter);
  }

  /** 麻雀セット(牌136枚と付属品)を組み立てる。オープニングでしか使わないので、最初に箱を出すときに1回だけ */
  private ensureBox(): BoxSet {
    if (!this.box) this.box = buildBoxSet(this.boxGroup, (base, line, repeat) => this.woodTexture(base, line, repeat), this.assist);
    return this.box;
  }

  private clearTiles(): void {
    for (const t of this.tiles) {
      this.tileLayer.remove(t.group);
      disposeTree(t.group);
    }
    this.tiles = [];
    this.hovered = null;
    disposeTree(this.extra);
    this.extra.clear();
    this.field.reset();
    this.clearLabels();
  }

  private clearLabels(): void {
    for (const o of [...this.labels.children]) {
      const sp = o as THREE.Sprite;
      sp.material.map?.dispose();
      sp.material.dispose();
    }
    this.labels.clear();
  }

  /** 選び方に合う牌 */
  select(sel: TileSel): TileObj[] {
    if (sel.at) return this.tiles.filter((t) => sel.at!.some((a) => matchAt(a, t)));
    if (sel.codes) return this.tiles.filter((t) => sel.codes!.includes(t.code));
    return [];
  }

  /** 牌が場所の指定(at)に合うか */
  matches(t: TileObj, at: string[]): boolean {
    return at.some((a) => matchAt(a, t));
  }

  /** 場所の指定のうち、その牌が入っている1つ(組なら組ごと)の牌 */
  groupOf(t: TileObj, at: string[]): TileObj[] {
    const a = at.find((x) => matchAt(x, t));
    return a ? this.tiles.filter((x) => matchAt(a, x)) : [t];
  }

  // ---- 演出の入口 ----

  async act(name: ThreeAct, args: any = {}): Promise<void> {
    switch (name) {
      case 'box': return this.actBox();
      case 'boxOpen': return this.actBoxOpen();
      case 'boxLook': return this.actBoxLook(String(args.part ?? 'all'));
      case 'boxPick': return this.actBoxPick();
      case 'mat': return this.actMat();
      case 'lay': return this.actLay(args.rows as string[][]);
      case 'arrange': return this.actArrange(args.rows as string[][]);
      case 'label': return this.actLabel((args.items as { at: string; text: string }[]) ?? []);
      case 'focus': return this.actFocus(args);
      case 'hl': return this.glow(this.select(args));
      case 'clear': return this.actClear();
      case 'tableau': return this.actTableau();
      // 場(第3章から)
      case 'fieldPrep': return this.prepField();
      case 'field': return this.actField(args.round ?? '東1局', (args.honba as number | null | undefined) ?? null, (args.kyotaku as number | null | undefined) ?? null);
      case 'deal': return this.field.deal(args.hand as string[], (args.dealer as number) ?? 0);
      case 'draw': return this.field.draw(args.seat as number, args.code as string | undefined);
      case 'discard': return this.field.discard(args.seat as number, args.code as string);
      case 'meld': return this.field.meld((args.seat as number) ?? 0, (args.from as number) ?? -1, (args.hand as string[]) ?? []);
      case 'rinshan': return this.field.drawRinshan((args.seat as number) ?? 0, args.code as string | undefined);
      case 'ron': return this.field.ron(args.from as number);
      case 'dora': return this.field.flipDora(args.code as string, (args.index as number) ?? 0);
      case 'uradora': return this.field.flipUraDora(args.code as string, (args.index as number) ?? 0);
      case 'round': {
        const text = args.text !== undefined ? String(args.text) : undefined;
        const honba = args.honba as number | null | undefined;
        const kyotaku = args.kyotaku as number | null | undefined;
        await waitGlyphs(honba !== undefined || kyotaku !== undefined ? '本場×0123456789' : '', text ?? '');
        this.field.setRound(text, honba, kyotaku);
        return;
      }
      case 'wall': this.field.setRemaining((args.remain as number) ?? 0); return;
      case 'view': return this.field.view(args.name ?? 'table');
      case 'arrows': return this.field.setArrows(args.on !== false);
      case 'riichi': return this.field.riichi((args.seat as number) ?? 0);
      case 'riichiBack': return this.field.riichiBack((args.seat as number) ?? 0, args.to as number | undefined);
      case 'scores': return this.field.setScores((args.values as number[]) ?? []);
      case 'pondHl': return this.actPondHl((args.seat as number) ?? 0, (args.codes as string[]) ?? [], args.label as string | undefined);
      default: {
        // THREE_ACTS に足した名前をここに書き忘れると、型チェックで止まる
        const missing: never = name;
        console.warn('unknown 3d act', missing);
      }
    }
  }

  private actBox(): Promise<void> {
    this.finishAll();
    this.clearTiles();
    const box = this.ensureBox();
    this.matGroup.visible = false;
    this.boxGroup.visible = true;
    box.lid.rotation.x = 0;
    this.boxGroup.traverse((o) => {
      const t = o.userData.tile as TileObj | undefined;
      if (t) {
        t.group.position.copy(t.home);
        t.group.rotation.set(-Math.PI / 2, 0, 0);
        t.group.scale.setScalar(1);
      }
    });
    this.shift = 0.13;
    this.applyShift();
    // ふたを閉じた箱を、ななめ上から(箱の幅が画面の7割ほど)
    const d = BOX_OUT_W * 1.36;
    this.camera.position.set(0, 1.1 + d * 0.44, d * 0.9);
    this.look.set(0, 1.1, 0);
    return Promise.resolve();
  }

  /** 箱の中の全体が、メッセージの枠の上に収まる見え方 */
  private boxViewAll(): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const look = V(0, BOX_TOP_Y - 0.4, 0.4);
    const d = Math.max(BOX_OUT_W * 1.0, BOX_OUT_D * 1.78);
    const elev = 0.9;
    return { pos: V(0, look.y + d * Math.sin(elev), look.z + d * Math.cos(elev)), look };
  }

  private async actBoxOpen(): Promise<void> {
    const box = this.ensureBox();
    sfx('open');
    const v = this.boxViewAll();
    const cam = this.moveCam(v.pos, v.look, 1.6);
    await this.tween(1.0, (e) => { box.lid.rotation.x = -2.0 * e; }, easeOut);
    await cam;
  }

  /** 箱の中の見るところを変える。part: 'side' は付属品(点棒・サイコロ・親の目印)に寄る、'all' は全体に戻る */
  private actBoxLook(part: string): Promise<void> {
    const box = this.ensureBox();
    if (part === 'side') {
      // 箱の右からのぞきこむ(細長い仕切りが、画面の横いっぱいに入る)
      const c = box.accCenter;
      return this.moveCam(V(c.x + 7.4, c.y + 10.2, c.z), V(c.x - 0.5, c.y, c.z), 1.3);
    }
    const v = this.boxViewAll();
    return this.moveCam(v.pos, v.look, 1.0);
  }

  private async actBoxPick(): Promise<void> {
    const t = this.ensureBox().pick;
    const g = t.group;
    const p0 = g.position.clone();
    // カメラと見ている点を結ぶ線の上、カメラの手前へ持ち上げて、面をカメラに向ける
    const dir = this.look.clone().sub(this.camera.position).normalize();
    const p1 = this.camera.position.clone().addScaledVector(dir, 9.5);
    const tilt = -Math.atan2(-dir.y, -dir.z);
    sfx('tile');
    await this.tween(1.1, (e) => {
      g.position.lerpVectors(p0, p1, e);
      g.rotation.x = -Math.PI / 2 + (Math.PI / 2 + tilt) * e;
      g.scale.setScalar(1 + 0.7 * e);
    }, easeOut);
    sfx('sparkle');
    // ゆっくり左右に振って全体を見せる
    await this.tween(2.2, (e) => { g.rotation.y = Math.sin(e * Math.PI * 2) * 0.55; }, (x) => x);
  }

  private actMat(): Promise<void> {
    this.finishAll();
    this.clearTiles();
    this.boxGroup.visible = false;
    this.matGroup.visible = true;
    this.shift = 0.13;
    this.applyShift();
    this.camera.position.set(0, 13, 10);
    this.look.set(0, 0, 0);
    return Promise.resolve();
  }

  private frame(list: TileObj[], dur = 0.8): Promise<void> {
    if (!list.length) return Promise.resolve();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const t of list) {
      minX = Math.min(minX, t.home.x); maxX = Math.max(maxX, t.home.x);
      minZ = Math.min(minZ, t.home.z); maxZ = Math.max(maxZ, t.home.z);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const w = maxX - minX + TW + 1.6;
    const d = maxZ - minZ + TH + 1.2;
    const vf = THREE.MathUtils.degToRad(this.camera.fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    const elev = 1.0;
    const distW = (w / 2 / Math.tan(hf / 2)) * 1.16;
    const distD = ((d * Math.sin(elev)) / 2 / Math.tan(vf / 2)) / 0.56;
    const dist = Math.max(distW, distD, 6.5);
    return this.moveCam(V(cx, Math.sin(elev) * dist, cz + Math.cos(elev) * dist), V(cx, 0, cz), dur);
  }

  /** 並べる場所を決める。'_' はすき間 */
  private layout(rows: string[][]): { code: string; home: THREE.Vector3; spot: Spot }[] {
    const gx = TW + 0.1;
    const gz = TH + 0.3;
    const totalZ = (rows.length - 1) * gz;
    const out: { code: string; home: THREE.Vector3; spot: Spot }[] = [];
    rows.forEach((row, ri) => {
      const items: { code: string; x: number; spot: Spot }[] = [];
      let x = 0;
      let col = 0;
      let grp = 0;
      let pend = false;
      for (const code of row) {
        if (code === '_') {
          if (items.length) pend = true;
          x += gx * GAP;
          continue;
        }
        if (pend) {
          grp++;
          pend = false;
        }
        items.push({ code, x, spot: { row: ri, col: col++, grp } });
        x += gx;
      }
      if (!items.length) return;
      const mid = (items[0].x + items[items.length - 1].x) / 2;
      for (const it of items) out.push({ code: it.code, home: V(it.x - mid, TD / 2, -totalZ / 2 + ri * gz), spot: it.spot });
    });
    return out;
  }

  private place(t: TileObj, spot: Spot): void {
    t.group.userData.spot = spot;
    t.group.userData.row = spot.row;
  }

  /** 上から落として置く */
  private dropIn(t: TileObj, delay: number): Promise<void> {
    t.group.rotation.x = -Math.PI / 2;
    t.group.position.set(t.home.x, t.home.y + 5, t.home.z);
    t.group.visible = false;
    this.tileLayer.add(t.group);
    this.busy.add(t);
    return this.tween(0.5, (e) => {
      t.group.visible = true;
      t.group.position.y = t.home.y + 5 * (1 - e);
      if (e >= 1) this.busy.delete(t);
    }, easeBounce, delay);
  }

  private async actLay(rows: string[][]): Promise<void> {
    this.finishAll();
    this.clearTiles();
    const waits: Promise<void>[] = [];
    this.layout(rows).forEach((p, i) => {
      const t = makeTile(p.code, this.assist);
      t.home.copy(p.home);
      this.place(t, p.spot);
      this.tiles.push(t);
      waits.push(this.dropIn(t, i * 0.03));
    });
    sfx('tiles');
    const cam = this.frame(this.tiles, 0.9);
    await Promise.all(waits);
    await cam;
  }

  /**
   * 並んでいる牌を、新しい並びへ動かす(組に分けて見せるときなど)。同じ牌は、左にあるものから順に使う。
   * 新しい並びに無い牌は消え、足りない牌は上から落ちてくる。明るさと光り方はそのまま
   */
  private async actArrange(rows: string[][]): Promise<void> {
    this.finishAll();
    this.clearLabels();
    const plan = this.layout(rows);
    const used = new Set<TileObj>();
    const next: TileObj[] = [];
    const waits: Promise<void>[] = [];
    let k = 0;
    for (const p of plan) {
      let t = this.tiles.find((x) => !used.has(x) && x.code === p.code);
      if (t) {
        used.add(t);
        const tile = t;
        const from = tile.group.position.clone();
        const to = p.home.clone();
        tile.home.copy(to);
        this.busy.add(tile);
        const moved = from.distanceTo(to) > 0.01;
        waits.push(this.tween(0.55, (e) => {
          tile.group.position.lerpVectors(from, to, e);
          if (moved) tile.group.position.y += Math.sin(e * Math.PI) * 0.9;
          if (e >= 1) this.busy.delete(tile);
        }, easeInOut, (k++) * 0.025));
      } else {
        t = makeTile(p.code, this.assist);
        t.home.copy(p.home);
        waits.push(this.dropIn(t, 0.3 + (k++) * 0.03));
      }
      this.place(t, p.spot);
      next.push(t);
    }
    const gone = this.tiles.filter((t) => !used.has(t));
    for (const t of gone) {
      this.busy.add(t);
      const s0 = t.group.scale.x;
      waits.push(this.tween(0.3, (e) => {
        t.group.scale.setScalar(s0 * (1 - e) + 0.001);
        if (e >= 1) { this.tileLayer.remove(t.group); disposeTree(t.group); }
      }));
    }
    this.tiles = next;
    this.hovered = null;
    sfx('whoosh');
    const cam = this.frame(next, 0.8);
    await Promise.all(waits);
    await cam;
  }

  /**
   * 牌の上(画面では牌の少し上)に札を出す。at は場所の指定1つ(組の名前を出すなら 'r/g')。空の配列で消す
   */
  private async actLabel(items: { at: string; text: string }[]): Promise<void> {
    this.clearLabels();
    if (!items.length) return;
    await waitGlyphs('', items.map((i) => i.text).join(''));
    for (const it of items) {
      const list = this.select({ at: [it.at] });
      if (!list.length) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity;
      for (const t of list) {
        minX = Math.min(minX, t.home.x);
        maxX = Math.max(maxX, t.home.x);
        minZ = Math.min(minZ, t.home.z);
      }
      const sp = this.makeLabel(it.text);
      sp.position.set((minX + maxX) / 2, TD + 0.25, minZ - TH / 2 - 0.42);
      sp.scale.multiplyScalar(0.001);
      this.labels.add(sp);
      const sx = sp.userData.w as number;
      void this.tween(0.35, (e) => { sp.scale.set(sx * e + 0.001, 0.62 * e + 0.001, 1); }, easeBounce);
    }
    sfx('pop');
    await this.tween(0.35, () => undefined);
  }

  /** 捨て牌を光らせ、label があれば最初の1枚の上(画面では牌の少し上)に札を出す。codes を空にすると光りも札も消す */
  private async actPondHl(seat: number, codes: string[], label?: string): Promise<void> {
    this.clearLabels();
    const hl = this.field.hlPond(seat, codes);
    const t = label ? this.field.pondMatch(seat, codes)[0] : undefined;
    if (t && label) {
      await waitGlyphs('', label);
      const sp = this.makeLabel(label);
      sp.position.set(t.home.x, TD + 0.9, t.home.z - TH / 2 - 0.25);
      sp.scale.multiplyScalar(0.001);
      this.labels.add(sp);
      const sx = sp.userData.w as number;
      await this.tween(0.35, (e) => { sp.scale.set(sx * e + 0.001, 0.62 * e + 0.001, 1); }, easeBounce);
    }
    await hl;
  }

  private makeLabel(text: string): THREE.Sprite {
    const cv = document.createElement('canvas');
    const H = 96;
    const c = cv.getContext('2d')!;
    const font = `${canvasFont.decoW} 58px ${canvasFont.deco}`;
    c.font = font;
    const tw = Math.ceil(c.measureText(text).width);
    cv.width = tw + 64;
    cv.height = H;
    c.font = font;
    const r = H / 2 - 6;
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#e2668a';
    c.lineWidth = 7;
    roundRectPath(c, 4, 6, cv.width - 8, H - 12, r);
    c.fill();
    c.stroke();
    c.fillStyle = '#c2456c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cv.width / 2, H / 2 + 3);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 10;
    sp.userData.w = 0.62 * (cv.width / H);
    sp.userData.text = text; // 動作確認(つづきからの見比べ)が読む
    return sp;
  }

  private actFocus(args: { row?: number; rows?: number[]; codes?: string[]; at?: string[] }): Promise<void> {
    let sel: TileObj[];
    if (args.codes || args.at) sel = this.select(args);
    else if (args.rows) sel = this.tiles.filter((t) => args.rows!.includes(t.group.userData.row as number));
    else if (typeof args.row === 'number') sel = this.tiles.filter((t) => t.group.userData.row === args.row);
    else sel = this.tiles;
    const set = new Set(sel);
    for (const t of this.tiles) {
      const to = set.has(t) ? 0 : 1;
      const from = t.dim;
      void this.tween(0.4, (e) => { t.dim = from + (to - from) * e; });
    }
    return this.frame(sel, 0.8);
  }

  /** この牌だけを光らせる(空なら全部消す) */
  glow(list: TileObj[]): Promise<void> {
    const on = new Set(list);
    for (const t of this.tiles) {
      const to = on.has(t) ? 1 : 0;
      const from = t.glow;
      if (to !== from) void this.tween(0.25, (e) => { t.glow = from + (to - from) * e; });
    }
    if (list.length) sfx('pop');
    return this.tween(0.3, () => undefined);
  }

  private async actClear(): Promise<void> {
    const list = this.tiles;
    sfx('whoosh');
    await Promise.all(list.map((t, i) => {
      this.busy.add(t);
      const s0 = t.group.scale.x;
      return this.tween(0.3, (e) => {
        t.group.scale.setScalar(s0 * (1 - e) + 0.001);
        t.group.position.y = t.home.y + e * 1.5;
      }, easeInOut, i * 0.008);
    }));
    this.clearTiles();
  }

  /** 場を作る: 山を積み、真ん中の表示を置き、上から見下ろしたところから自分の席の視点へ */
  /**
   * 場を作る前の片づけ。前の牌を消し、真上からのカメラにする。動きが無いので、卓が隠れているときにも使える。
   * 卓を表に出す前(mode3d を入れる前)に呼んでおくと、切り替えの一瞬に前の卓が見えない
   */
  private prepField(): Promise<void> {
    this.finishAll();
    this.clearTiles();
    this.boxGroup.visible = false;
    this.matGroup.visible = true;
    this.shift = 0.2;
    this.applyShift();
    this.camera.position.set(0, 44, 0.5);
    this.look.set(0, 0, 0);
    return Promise.resolve();
  }

  private async actField(round: string, honba: number | null = null, kyotaku: number | null = null): Promise<void> {
    await this.prepField();
    await waitGlyphs(honba !== null || kyotaku !== null ? '本場×0123456789' : '', round + '残り0123456789');
    const built = this.field.build(round, honba, kyotaku);
    await Promise.all([built, this.field.view('table', 2.0)]);
  }

  /** 卓のお披露目。山と手牌を並べ、自分の席からの視点に落ち着く */
  private async actTableau(): Promise<void> {
    this.finishAll();
    this.clearTiles();
    this.boxGroup.visible = false;
    this.matGroup.visible = true;
    this.shift = 0.2;
    this.applyShift();
    this.camera.position.set(0, 44, 0.5);
    this.look.set(0, 0, 0);

    // 真ん中の表示
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#7a5640';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#fff3dc';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 96px "M PLUS 1", sans-serif';
    c.fillText('東1局', 256, 256);
    c.font = '800 54px "M PLUS 1", sans-serif';
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(256, 256);
      c.rotate((-i * Math.PI) / 2);
      c.fillStyle = i === 0 ? '#ffe08a' : '#fff3dc';
      c.fillText('25000', 0, 190);
      c.restore();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const panel = new THREE.Mesh(new RoundedBoxGeometry(5.2, 0.5, 5.2, 4, 0.2), new THREE.MeshStandardMaterial({ color: '#7a5640', roughness: 0.6 }));
    panel.position.y = 0.25;
    panel.castShadow = true;
    const panelTop = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 4.7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    panelTop.rotation.x = -Math.PI / 2;
    panelTop.position.y = 0.51;
    this.extra.add(panel, panelTop);

    const waits: Promise<void>[] = [];
    let i = 0;
    const drop = (t: TileObj, delay: number): void => {
      const y1 = t.home.y;
      t.group.position.set(t.home.x, y1 + 6, t.home.z);
      t.group.visible = false;
      this.busy.add(t);
      waits.push(this.tween(0.45, (e) => {
        t.group.visible = true;
        t.group.position.y = y1 + 6 * (1 - e);
        if (e >= 1) this.busy.delete(t);
      }, easeBounce, delay));
    };
    // 山(17列×2段を4辺)。牌は裏向き
    const d = 9.7; // 17枚ぶんの幅の半分(約8.7)＋牌の奥行きの半分より外に置き、角で重ならないようにする
    const codes = [...ALL_CODES, ...ALL_CODES, ...ALL_CODES, ...ALL_CODES];
    let ci = 0;
    for (let side = 0; side < 4; side++) {
      const yaw = (side * Math.PI) / 2;
      for (let k = 0; k < 17; k++) {
        for (let layer = 0; layer < 2; layer++) {
          const t = makeTile(codes[ci++ % codes.length], this.assist);
          const lx = (k - 8) * (TW + 0.02);
          const p = V(lx, TD / 2 + layer * TD, d).applyAxisAngle(V(0, 1, 0), yaw);
          t.home.copy(p);
          t.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, yaw, 0, 'YXZ'));
          this.extra.add(t.group);
          drop(t, i * 0.006);
          i++;
        }
      }
    }
    // 手牌。自分の分だけ表が見える
    const hand = ['m2', 'm3', 'm4', 'm7', 'p3', 'p4', 'p5', 'p9', 's6', 's7', 'z1', 'z5', 'z5'];
    const hs = 1.22;
    for (let side = 0; side < 4; side++) {
      const yaw = (side * Math.PI) / 2;
      for (let k = 0; k < 13; k++) {
        const t = makeTile(side === 0 ? hand[k] : 'z5', this.assist);
        const lx = (k - 6) * (TW + 0.03) * hs;
        const p = V(lx, (TH / 2) * hs, 12.25).applyAxisAngle(V(0, 1, 0), yaw);
        t.home.copy(p);
        t.group.scale.setScalar(hs);
        t.group.quaternion.setFromEuler(new THREE.Euler(side === 0 ? -0.32 : 0, yaw, 0, 'YXZ'));
        if (side !== 0) t.face.visible = false;
        this.extra.add(t.group);
        drop(t, 0.9 + (side * 13 + k) * 0.012);
      }
    }
    sfx('tiles');
    // 遅れて鳴らす音も動きとして持つ(finishAll で一緒に済ませられるように)
    void this.tween(0, () => undefined, easeInOut, 0.5).then(() => sfx('tiles'));
    void this.tween(0, () => undefined, easeInOut, 1.0).then(() => sfx('tiles'));
    await Promise.all(waits);
    await this.moveCam(V(0, 27, 35.5), V(0, 0, 0.6), 2.0);
  }
}
