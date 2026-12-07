// オープニングで開ける麻雀セット(木の箱)。牌136枚(34種類が4枚ずつ)を、トレー4枚に1組ずつ並べ、
// 右の仕切りに付属品(点棒、サイコロ、親の目印)を入れる。絵はどれも自前で描く(canvas と立体)。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ALL_CODES, TD, makeTile, tileTexture, type TileObj } from './tiles';

/** 牌の並びの間隔(牌は幅1、高さ1.32) */
const PX = 1.04;
const PZ = 1.36;
/** トレー1枚に、横17枚×2列(=34枚。全部の種類が1枚ずつ) */
const COLS = 17;
const TRAYS = 4;
/** トレーの外寸と、奥行きの間隔 */
const TRAY_W = COLS * PX + 0.32;
const TRAY_D = 2 * PZ + 0.28;
const TRAY_PITCH = TRAY_D + 0.06;
/** 付属品の仕切りの幅と、牌の側との間の板の厚み */
const ACC_W = 4.3;
const DIV = 0.25;
/** 箱の内寸・板の厚み・高さ */
export const BOX_W = 0.1 + TRAY_W + DIV + ACC_W;
export const BOX_D = TRAYS * TRAY_PITCH - 0.06 + 0.12;
const TH_WALL = 0.5;
const WALL_H = 1.9;
/** 箱の外寸 */
export const BOX_OUT_W = BOX_W + TH_WALL * 2;
export const BOX_OUT_D = BOX_D + TH_WALL * 2;
/** 牌の上面の高さ(カメラが見る高さの目安) */
export const BOX_TOP_Y = 0.75 + 0.1 + 0.7;
/** 底の布の上面(上げ底。箱に厚みを出しつつ、牌が板のかげに沈まないように) */
const FLOOR_Y = 0.75;

export interface BoxSet {
  /** ふた(奥の辺を軸に開く。rotation.x を負に回す) */
  lid: THREE.Group;
  /** つまみ上げる牌(手前から2枚目のトレーの「中」) */
  pick: TileObj;
  /** 親の目印の「東」の字(字を読み終えたあとに、描き直した図柄を貼り直す) */
  mark: THREE.MeshBasicMaterial;
  /** 付属品の仕切りの真ん中(カメラを寄せる先) */
  accCenter: THREE.Vector3;
}

/** 点棒の模様。細長い面に、点を並べる(u は長さ方向 -1〜1、v は幅方向 -1〜1、r は半径で、棒の幅の半分を1とする) */
type Dot = [u: number, v: number, r: number, color: string];
const RED = '#d9344f';
const BLACK = '#2f2a33';
const STICK_DOTS: Record<string, Dot[]> = {
  // 1万点: 真ん中に大きな赤、両わきに黒2つと赤2つ
  s10000: [[0, 0, 0.5, RED], ...[-1, 1].flatMap((s): Dot[] => [[s * 0.16, -0.42, 0.24, BLACK], [s * 0.16, 0.42, 0.24, BLACK], [s * 0.3, -0.42, 0.24, RED], [s * 0.3, 0.42, 0.24, RED]])],
  // 5000点: 赤が5つ
  s5000: [-2, -1, 0, 1, 2].map((i): Dot => [i * 0.12, 0, 0.34, RED]),
  // 1000点: 赤が1つ(リーチで出す棒)
  s1000: [[0, 0, 0.42, RED]],
  // 100点: 黒が8つ
  s100: [-1, 1].flatMap((s) => [0, 1].flatMap((i): Dot[] => [[s * (0.1 + i * 0.13), -0.4, 0.24, BLACK], [s * (0.1 + i * 0.13), 0.4, 0.24, BLACK]])),
};
const STICK_LEN = 3.3;
const STICK_W = 0.3;
const STICK_T = 0.13;

function stickTexture(kind: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 48;
  cv.height = 528;
  const c = cv.getContext('2d')!;
  for (const [u, v, r, color] of STICK_DOTS[kind]) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(24 + v * 24, 264 + u * 264, r * 24, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** サイコロの面(1は赤い大きな目) */
function diceTexture(n: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 96;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fbf7ee';
  c.fillRect(0, 0, 96, 96);
  const at: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  for (const [x, y] of at[n]) {
    c.fillStyle = n === 1 ? RED : BLACK;
    c.beginPath();
    c.arc(48 + x * 24, 48 + y * 24, n === 1 ? 16 : 8.5, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 麻雀セットを組み立てて、group に入れる。箱の中心が原点、底が y=0。
 * wood は木目の絵を作る関数(卓のカウンターと同じもの)
 */
export function buildBoxSet(group: THREE.Group, wood: (base: string, line: string, repeat: number) => THREE.CanvasTexture, assist: boolean): BoxSet {
  const woodMat = new THREE.MeshPhysicalMaterial({ map: wood('#c08a5e', '#8a5a3c', 1), roughness: 0.5, clearcoat: 0.3 });
  const felt = new THREE.MeshStandardMaterial({ color: '#7d4f8a', roughness: 0.95 });
  const trayMat = new THREE.MeshStandardMaterial({ color: '#c9b0d2', roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d2a84e', roughness: 0.38, metalness: 0.75 });
  const add = (m: THREE.Mesh, cast = true): THREE.Mesh => {
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.06): THREE.Mesh => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat);
    m.position.set(x, y, z);
    return m;
  };

  // 底の布と、まわりの板
  add(box(BOX_W + 0.1, FLOOR_Y, BOX_D + 0.1, felt, 0, FLOOR_Y / 2, 0, 0.02), false);
  add(box(BOX_OUT_W, WALL_H, TH_WALL, woodMat, 0, WALL_H / 2, -(BOX_D + TH_WALL) / 2, 0.12));
  add(box(BOX_OUT_W, WALL_H, TH_WALL, woodMat, 0, WALL_H / 2, (BOX_D + TH_WALL) / 2, 0.12));
  add(box(TH_WALL, WALL_H, BOX_D, woodMat, -(BOX_W + TH_WALL) / 2, WALL_H / 2, 0, 0.12));
  add(box(TH_WALL, WALL_H, BOX_D, woodMat, (BOX_W + TH_WALL) / 2, WALL_H / 2, 0, 0.12));

  // 牌の側と付属品の側を分ける板
  const x0 = -BOX_W / 2 + 0.05;
  const divX = x0 + TRAY_W + DIV / 2;
  add(box(DIV, 1.0, BOX_D, woodMat, divX, FLOOR_Y + 0.5, 0));

  // トレー4枚。1枚に34種類が1枚ずつ(上の列: マンズ1〜9、ピンズ1〜8。下の列: ピンズ9、ソーズ1〜9、字牌7種)
  const rows = [ALL_CODES.slice(0, COLS), ALL_CODES.slice(COLS, COLS * 2)];
  const trayX = x0 + TRAY_W / 2;
  let pick: TileObj | null = null;
  for (let k = 0; k < TRAYS; k++) {
    const tz = -BOX_D / 2 + 0.06 + TRAY_D / 2 + k * TRAY_PITCH;
    add(box(TRAY_W, 0.1, TRAY_D, trayMat, trayX, FLOOR_Y + 0.05, tz, 0.03), false);
    // トレーのふち(手前と奥、左右)
    for (const s of [-1, 1]) {
      add(box(TRAY_W, 0.34, 0.08, trayMat, trayX, FLOOR_Y + 0.17, tz + s * (TRAY_D / 2 - 0.04), 0.03), false);
      add(box(0.08, 0.34, TRAY_D, trayMat, trayX + s * (TRAY_W / 2 - 0.04), FLOOR_Y + 0.17, tz, 0.03), false);
    }
    rows.forEach((row, ri) => row.forEach((code, ci) => {
      const t = makeTile(code, assist);
      t.group.rotation.x = -Math.PI / 2;
      t.group.position.set(trayX - ((COLS - 1) / 2) * PX + ci * PX, FLOOR_Y + 0.1 + TD / 2, tz + (ri - 0.5) * PZ);
      t.home.copy(t.group.position);
      group.add(t.group);
      if (code === 'z7' && k === TRAYS - 2) pick = t;
    }));
  }

  // 付属品の仕切り。奥から、1万点と5000点の棒、1000点と100点の棒、サイコロと親の目印
  const ax0 = divX + DIV / 2;
  const ax = ax0 + ACC_W / 2;
  const zBack = -BOX_D / 2 + 0.06;
  const secD = (BOX_D - 0.12 - 0.3) / 3;
  for (const i of [1, 2]) add(box(ACC_W, 0.7, 0.15, woodMat, ax, FLOOR_Y + 0.35, zBack + i * (secD + 0.15) - 0.075));
  const stickMat = new THREE.MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.45 });
  const stickGeo = new RoundedBoxGeometry(STICK_W, STICK_T, STICK_LEN, 2, 0.05);
  const dotGeo = new THREE.PlaneGeometry(STICK_W, STICK_LEN);
  /** 棒の束。横に4本ずつ、layers 段に積む。いちばん上の段にだけ模様を貼る */
  const bundle = (kind: string, layers: number, cx: number, cz: number): void => {
    const dots = new THREE.MeshBasicMaterial({ map: stickTexture(kind), transparent: true, toneMapped: false });
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(stickGeo, stickMat);
        // 手で入れたように、ほんの少しずつずらす(決まった乱れ。毎回同じ形)
        const j = Math.sin((l * 4 + i + cx) * 12.9898) * 0.5;
        s.position.set(cx + (i - 1.5) * (STICK_W + 0.045), FLOOR_Y + STICK_T / 2 + l * STICK_T, cz + j * 0.07);
        s.rotation.y = j * 0.012;
        add(s);
        if (l === layers - 1) {
          const d = new THREE.Mesh(dotGeo, dots);
          d.rotation.x = -Math.PI / 2;
          d.position.set(0, STICK_T / 2 + 0.004, 0);
          s.add(d);
        }
      }
    }
  };
  const zA = zBack + secD / 2;
  const zB = zBack + secD + 0.15 + secD / 2;
  const zC = zBack + (secD + 0.15) * 2 + secD / 2;
  bundle('s10000', 1, ax - 1.05, zA);
  bundle('s5000', 2, ax + 1.05, zA);
  bundle('s1000', 4, ax - 1.05, zB);
  bundle('s100', 4, ax + 1.05, zB);

  // サイコロ2つ(向かい合う面の目を足すと7)
  const face = [1, 2, 3, 4, 5, 6].map((n) => new THREE.MeshStandardMaterial({ map: diceTexture(n), roughness: 0.4 }));
  const diceGeo = new THREE.BoxGeometry(0.56, 0.56, 0.56);
  // BoxGeometry の面の順は +x, -x, +y, -y, +z, -z
  const dice = (order: number[], x: number, z: number, turn: number): void => {
    const m = new THREE.Mesh(diceGeo, order.map((n) => face[n - 1]));
    m.position.set(x, FLOOR_Y + 0.28, z);
    m.rotation.y = turn;
    add(m);
  };
  dice([3, 4, 1, 6, 2, 5], ax - 0.9, zC + 1.15, 0.3);
  dice([2, 5, 4, 3, 1, 6], ax + 0.2, zC + 0.95, -0.4);

  // 親の目印(オレンジの札に「東」)
  const plate = add(box(1.5, 0.2, 1.9, new THREE.MeshStandardMaterial({ color: '#f2a65a', roughness: 0.5 }), ax, FLOOR_Y + 0.1, zC - 0.75, 0.08));
  // 右からのぞきこんだときに「東」がまっすぐ読める向きに置く
  plate.rotation.y = Math.PI / 2 - 0.1;
  const mark = new THREE.MeshBasicMaterial({ map: tileTexture('z1', false), transparent: true, toneMapped: false });
  const markMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.584), mark);
  markMesh.rotation.x = -Math.PI / 2;
  markMesh.position.y = 0.104;
  plate.add(markMesh);

  // ふた。奥の辺を軸に開く。内側に布、角と留め具は真ちゅう
  const lid = new THREE.Group();
  lid.position.set(0, WALL_H, -BOX_OUT_D / 2);
  const lidT = 0.5;
  const lidMesh = box(BOX_OUT_W + 0.2, lidT, BOX_OUT_D + 0.2, woodMat, 0, lidT / 2, BOX_OUT_D / 2, 0.14);
  lidMesh.castShadow = true;
  const lining = box(BOX_W - 0.3, 0.06, BOX_D - 0.3, felt, 0, -0.02, BOX_OUT_D / 2, 0.02);
  lid.add(lidMesh, lining);
  for (const sx of [-1, 1]) {
    for (const sz of [0, 1]) {
      // ふたの角の金具(上の面に薄い板)
      lid.add(box(1.2, 0.1, 1.2, brass, sx * (BOX_OUT_W / 2 - 0.46), lidT, sz ? BOX_OUT_D - 0.46 : 0.46, 0.04));
    }
  }
  // 留め具(ふたの側と、箱の側)
  const clasp = box(1.5, 0.5, 0.14, brass, 0, lidT / 2 - 0.1, BOX_OUT_D + 0.12, 0.05);
  const tongue = box(0.5, 0.85, 0.16, brass, 0, -0.25, BOX_OUT_D + 0.17, 0.05);
  lid.add(clasp, tongue);
  add(box(1.3, 0.6, 0.12, brass, 0, WALL_H - 0.55, BOX_OUT_D / 2 + 0.05, 0.05));
  // 箱の角の金具(外の面に薄い板を2枚ずつ)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(box(1.1, 0.95, 0.08, brass, sx * (BOX_OUT_W / 2 - 0.53), 0.5, sz * (BOX_OUT_D / 2 + 0.02), 0.03));
      add(box(0.08, 0.95, 1.1, brass, sx * (BOX_OUT_W / 2 + 0.02), 0.5, sz * (BOX_OUT_D / 2 - 0.53), 0.03));
    }
  }
  group.add(lid);

  return { lid, pick: pick!, mark, accCenter: new THREE.Vector3(ax, FLOOR_Y + 0.3, 0) };
}
