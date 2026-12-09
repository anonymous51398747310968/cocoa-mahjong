// 牌の図柄(一般的な麻雀牌のデザインを描き起こしたもの)と、3Dの牌の形。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const TW = 1;
export const TH = 1.32;
export const TD = 0.7;

const CW = 256;
const CH = 338;
const NAVY = '#2b3a67';
const RED = '#d6453d';
const GREEN = '#2e9e5b';
const BLUE = '#2f6fb5';
const FONT = '"M PLUS 1", "Yu Gothic", "Meiryo", sans-serif';

const KANJI_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR = ['東', '南', '西', '北', '白', '發', '中'];
const HONOR_READ = ['トン', 'ナン', 'シャー', 'ペー', 'ハク', 'ハツ', 'チュン'];
const SUIT_COLOR: Record<string, string> = { m: RED, p: BLUE, s: GREEN };

export const ALL_CODES: string[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => 'm' + i),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => 'p' + i),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => 's' + i),
  ...[1, 2, 3, 4, 5, 6, 7].map((i) => 'z' + i),
];

/** 赤い5は m0 p0 s0 と書く(計算用ライブラリと同じ書き方) */
export function isRed(code: string): boolean {
  return code[0] !== 'z' && code[1] === '0';
}

/** 牌の数字。赤い5は5 */
export function tileNum(code: string): number {
  return isRed(code) ? 5 : Number(code[1]);
}

/** 手牌を並べる順(マンズ、ピンズ、ソーズ、字牌。赤い5は普通の5の右) */
export function tileOrder(code: string): number {
  return 'mpsz'.indexOf(code[0]) * 100 + tileNum(code) * 10 + (isRed(code) ? 1 : 0);
}

interface Rect { x: number; y: number; w: number; h: number }

/** 角丸の矩形パス(CanvasRenderingContext2D.roundRect 非対応の古い iOS Safari でも動く) */
export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawMan(ctx: CanvasRenderingContext2D, n: number, r: Rect, red: boolean): void {
  const size = Math.min(r.h * 0.5, r.w * 0.72);
  text(ctx, KANJI_NUM[n - 1], r.x + r.w / 2, r.y + r.h * 0.27, size, red ? RED : NAVY);
  text(ctx, '萬', r.x + r.w / 2, r.y + r.h * 0.74, size, RED);
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

const PIN: Record<number, { p: [number, number][]; r: number; c: string[] }> = {
  2: { p: [[0.5, 0.25], [0.5, 0.75]], r: 0.2, c: [BLUE, GREEN] },
  3: { p: [[0.22, 0.2], [0.5, 0.5], [0.78, 0.8]], r: 0.17, c: [BLUE, RED, GREEN] },
  4: { p: [[0.28, 0.26], [0.72, 0.26], [0.28, 0.74], [0.72, 0.74]], r: 0.19, c: [BLUE, GREEN, GREEN, BLUE] },
  5: { p: [[0.25, 0.22], [0.75, 0.22], [0.5, 0.5], [0.25, 0.78], [0.75, 0.78]], r: 0.165, c: [BLUE, GREEN, RED, GREEN, BLUE] },
  6: { p: [[0.28, 0.19], [0.72, 0.19], [0.28, 0.52], [0.72, 0.52], [0.28, 0.82], [0.72, 0.82]], r: 0.155, c: [GREEN, GREEN, RED, RED, RED, RED] },
  7: { p: [[0.2, 0.12], [0.5, 0.23], [0.8, 0.34], [0.3, 0.62], [0.7, 0.62], [0.3, 0.87], [0.7, 0.87]], r: 0.125, c: [GREEN, GREEN, GREEN, RED, RED, RED, RED] },
  8: { p: [[0.28, 0.13], [0.72, 0.13], [0.28, 0.38], [0.72, 0.38], [0.28, 0.62], [0.72, 0.62], [0.28, 0.87], [0.72, 0.87]], r: 0.12, c: [BLUE, BLUE, BLUE, BLUE, BLUE, BLUE, BLUE, BLUE] },
  9: { p: [[0.2, 0.17], [0.5, 0.17], [0.8, 0.17], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.83], [0.5, 0.83], [0.8, 0.83]], r: 0.135, c: [BLUE, BLUE, BLUE, RED, RED, RED, GREEN, GREEN, GREEN] },
};

function drawPin(ctx: CanvasRenderingContext2D, n: number, r: Rect, red: boolean): void {
  if (n === 1) {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const R = r.w * 0.42;
    ctx.fillStyle = BLUE;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GREEN;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 0.56, cy + Math.sin(a) * R * 0.56, R * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.3, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const d = PIN[n];
  d.p.forEach(([px, py], i) => dot(ctx, r.x + px * r.w, r.y + py * r.h, d.r * r.w, red ? RED : d.c[i]));
}

function stick(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.45);
  ctx.fill();
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = Math.max(2, w * 0.22);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.lineTo(cx + w / 2, cy);
  ctx.stroke();
}

const SOU: Record<number, { p: [number, number, boolean?][]; h: number }> = {
  2: { p: [[0.5, 0.27], [0.5, 0.73]], h: 0.38 },
  3: { p: [[0.5, 0.27], [0.3, 0.73], [0.7, 0.73]], h: 0.38 },
  4: { p: [[0.3, 0.27], [0.7, 0.27], [0.3, 0.73], [0.7, 0.73]], h: 0.38 },
  5: { p: [[0.22, 0.27], [0.78, 0.27], [0.5, 0.5, true], [0.22, 0.73], [0.78, 0.73]], h: 0.36 },
  6: { p: [[0.22, 0.27], [0.5, 0.27], [0.78, 0.27], [0.22, 0.73], [0.5, 0.73], [0.78, 0.73]], h: 0.38 },
  7: { p: [[0.5, 0.17, true], [0.22, 0.5], [0.5, 0.5], [0.78, 0.5], [0.22, 0.83], [0.5, 0.83], [0.78, 0.83]], h: 0.27 },
  8: { p: [[0.17, 0.27], [0.39, 0.27], [0.61, 0.27], [0.83, 0.27], [0.17, 0.73], [0.39, 0.73], [0.61, 0.73], [0.83, 0.73]], h: 0.38 },
  9: { p: [[0.22, 0.17], [0.5, 0.17, true], [0.78, 0.17], [0.22, 0.5], [0.5, 0.5, true], [0.78, 0.5], [0.22, 0.83], [0.5, 0.83, true], [0.78, 0.83]], h: 0.27 },
};

function drawBird(ctx: CanvasRenderingContext2D, r: Rect): void {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const u = Math.min(r.w, r.h * 0.8) / 100;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(u, u);
  // しっぽ
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const a of [-0.5, -0.15, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(-14, 24);
    ctx.quadraticCurveTo(-34 + a * 30, 46, -40 + a * 40, 62);
    ctx.stroke();
  }
  // からだ
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.ellipse(0, 10, 30, 26, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // はね
  ctx.fillStyle = '#8fd0a6';
  ctx.beginPath();
  ctx.ellipse(-6, 12, 17, 12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // あたま
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.arc(22, -22, 19, 0, Math.PI * 2);
  ctx.fill();
  // とさか
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(16, -42, 7, 0, Math.PI * 2);
  ctx.arc(27, -43, 7, 0, Math.PI * 2);
  ctx.fill();
  // くちばし
  ctx.beginPath();
  ctx.moveTo(38, -26);
  ctx.lineTo(54, -19);
  ctx.lineTo(38, -13);
  ctx.closePath();
  ctx.fill();
  // 目
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath(); ctx.arc(27, -24, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.beginPath(); ctx.arc(28, -24, 3, 0, Math.PI * 2); ctx.fill();
  // あし
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, 34); ctx.lineTo(-4, 50);
  ctx.moveTo(10, 34); ctx.lineTo(10, 50);
  ctx.stroke();
  ctx.restore();
}

function drawSou(ctx: CanvasRenderingContext2D, n: number, r: Rect, red: boolean): void {
  if (n === 1) {
    drawBird(ctx, r);
    return;
  }
  const d = SOU[n];
  const w = r.w * (n === 8 ? 0.13 : 0.15);
  d.p.forEach(([px, py, accent]) => stick(ctx, r.x + px * r.w, r.y + py * r.h, w, d.h * r.h, red || accent ? RED : GREEN));
}

function drawHonor(ctx: CanvasRenderingContext2D, n: number, r: Rect): void {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  if (n === 5) return; // 白は何も描かれていない、完全に無地の牌
  const color = n === 6 ? GREEN : n === 7 ? RED : NAVY;
  text(ctx, HONOR[n - 1], cx, cy + r.h * 0.02, Math.min(r.w * 0.86, r.h * 0.8), color);
}

export function drawTileFace(code: string, assist: boolean): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const ctx = cv.getContext('2d')!;
  const suit = code[0];
  const red = isRed(code);
  const num = tileNum(code);
  const art: Rect = assist ? { x: 22, y: 78, w: 212, h: 246 } : { x: 18, y: 16, w: 220, h: 306 };
  ctx.save();
  ctx.shadowColor = 'rgba(70, 45, 20, 0.28)';
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 2;
  if (suit === 'm') drawMan(ctx, num, art, red);
  else if (suit === 'p') drawPin(ctx, num, art, red);
  else if (suit === 's') drawSou(ctx, num, art, red);
  else drawHonor(ctx, num, art);
  ctx.restore();

  if (assist) {
    if (code === 'z5') {
      // 白は補助表示があっても無地のままにする
    } else if (suit === 'z') {
      ctx.fillStyle = '#e9eef8';
      roundRectPath(ctx, 30, 10, CW - 60, 56, 28);
      ctx.fill();
      text(ctx, HONOR_READ[num - 1], CW / 2, 40, 36, NAVY);
    } else {
      ctx.fillStyle = SUIT_COLOR[suit];
      ctx.beginPath();
      ctx.arc(46, 42, 33, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, String(num), 46, 44, 46, '#ffffff');
      if (red) {
        // 赤い5は、丸印の外側に赤い輪を足して見分けられるようにする
        ctx.strokeStyle = RED;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(46, 42, 38, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  return cv;
}

const texCache = new Map<string, THREE.CanvasTexture>();
const dataUrlCache = new Map<string, string>();

export function tileTexture(code: string, assist: boolean): THREE.CanvasTexture {
  const key = `${code}:${assist ? 1 : 0}`;
  let t = texCache.get(key);
  if (!t) {
    t = new THREE.CanvasTexture(drawTileFace(code, assist));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.shared = true;
    texCache.set(key, t);
  }
  return t;
}

/** 2D UI 用の牌画像 data URL(キャッシュして毎回の canvas 描画・PNG 変換を省く) */
export function tileDataUrl(code: string, assist: boolean): string {
  const key = `${code}:${assist ? 1 : 0}`;
  let url = dataUrlCache.get(key);
  if (!url) {
    url = drawTileFace(code, assist).toDataURL();
    dataUrlCache.set(key, url);
  }
  return url;
}

/** フォントの読み込み後などに、図柄を描き直させる */
export function clearTileTextures(): void {
  texCache.forEach((t) => t.dispose());
  texCache.clear();
  dataUrlCache.clear();
}

const TILE_FONT = '800 64px "M PLUS 1"';
const TILE_GLYPHS = KANJI_NUM.join('') + '萬' + HONOR.join('') + HONOR_READ.join('') + '0123456789';

/** 図柄に使う字が、もう読み込めているか */
export function tileFontReady(): boolean {
  try {
    return document.fonts.check(TILE_FONT, TILE_GLYPHS);
  } catch {
    return true;
  }
}

/** 図柄を描く前にフォントを読み込んでおく */
export async function preloadTileFont(): Promise<void> {
  try {
    await Promise.race([document.fonts.load(TILE_FONT, TILE_GLYPHS), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* 読み込めなくても代わりの書体で描く */
  }
}

const bodyGeo = new RoundedBoxGeometry(TW, TH, TD, 5, 0.16);
const backGeo = new RoundedBoxGeometry(TW * 1.004, TH * 1.004, TD * 0.44, 5, 0.16);
const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TH * 0.88);
// 牌の形と図柄は、すべての牌で使い回す。片づけ(disposeTree)で捨てないように印を付ける
for (const g of [bodyGeo, backGeo, faceGeo]) g.userData.shared = true;

/**
 * 卓から外した物の、GPU に載っている形と絵を捨てる。捨てないと、場面を開き直すたびに少しずつ増えていく
 * (スマホでは、増えつづけるとメモリが足りなくなる)。使い回すもの(userData.shared)は残す。
 * 材質は捨てない。材質そのものは GPU に何も載せておらず、捨てると、その材質が最後の1つだったときにシェーダが消えて、
 * 次の場面や次の局で作り直しになる(スマホでは、そこで引っかかる)
 */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map && !map.userData.shared) map.dispose();
    }
  });
}

export const BODY_COLOR = new THREE.Color('#fff8ea');
export const BACK_COLOR = new THREE.Color('#f0a877');

export interface TileObj {
  code: string;
  group: THREE.Group;
  body: THREE.MeshPhysicalMaterial;
  back: THREE.MeshPhysicalMaterial;
  face: THREE.MeshBasicMaterial;
  home: THREE.Vector3;
  dim: number; // 0:通常 1:暗い
  glow: number; // 0..1
  hover: number;
}

export function makeTile(code: string, assist: boolean): TileObj {
  const group = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: BODY_COLOR.clone(), roughness: 0.32, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const back = new THREE.MeshPhysicalMaterial({ color: BACK_COLOR.clone(), roughness: 0.38, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const face = new THREE.MeshBasicMaterial({ map: tileTexture(code, assist), transparent: true, toneMapped: false });
  const b = new THREE.Mesh(bodyGeo, body);
  b.castShadow = true;
  b.receiveShadow = true;
  const k = new THREE.Mesh(backGeo, back);
  k.position.z = -TD * 0.285;
  k.castShadow = true;
  const f = new THREE.Mesh(faceGeo, face);
  f.position.z = TD / 2 + 0.004;
  group.add(b, k, f);
  const obj: TileObj = { code, group, body, back, face, home: new THREE.Vector3(), dim: 0, glow: 0, hover: 0 };
  group.userData.tile = obj;
  return obj;
}
