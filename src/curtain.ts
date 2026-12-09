// 章の切り替えの幕。うさぎの形の穴がしぼんで画面をおおい、次の章の絵を読み終えたら(最低でも1.5秒は閉じたまま)、穴が広がって見せる。
// 幕が閉じているあいだ(絵を読んでいるあいだ)は、右下でうさぎが跳ねる。
// 舞台(1920×1080)の中に置く。タイトルより前、設定などの画面より後ろ。

import { shownWidth } from './stage';
import { fastTest } from './testmode';

const W = 1920;
const H = 1080;
/** 穴の大きさ。この倍率で、うさぎの穴が画面をすっかり覆いきる(顔の楕円が画面の四すみを含む) */
const OPEN = 26;
/** うさぎの形がわかる大きさ(一度ここで止めて、形を見せる) */
const PEEK = 1.6;

/** うさぎの顔(200×200 の箱。耳2つと顔)。[中心x, 中心y, 横の半径, 縦の半径, 傾き(度)] */
const BUNNY: [number, number, number, number, number][] = [
  [70, 56, 20, 50, -14],
  [130, 56, 20, 50, 14],
  [100, 134, 66, 56, 0],
];
/** うさぎの穴のふちの太さ(舞台の長さ。外側の半分だけが見える) */
const RIM = 16;

// 幕は canvas に描く。水玉の地は一度だけ描いて取っておき、毎コマは「地を写す → ふちを引く → 穴をくり抜く」だけ。
// 前は SVG の抜き型(mask)で作っていた。穴の大きさが変わるたびに、画面いっぱいの抜き型を作り直すことになり、
// スマホ(とくに Safari)では重かった(2026-12-09 作者「トランジションが重い」)。
let root: HTMLElement | null = null;
let cv: HTMLCanvasElement | null = null;
let g: CanvasRenderingContext2D | null = null;
/** 水玉の地(canvas と同じ大きさ) */
let ground: HTMLCanvasElement | null = null;
let scale = OPEN;
let run = 0;
/** 幕が閉じきった時刻(開けるまでに、最低これだけは閉じたままにする、の起点) */
let closedAt = 0;
/** 幕を閉じたままにする、最低の長さ。絵の読み込みがすぐ終わっても、右下で跳ねるうさぎを見せる(2026-12-09 作者の指示「最低1.5秒くらい」) */
const HOLD_MS = 1500;

const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number): number => t * t * t;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, fastTest() ? 0 : ms));

/** 幕を舞台に置く(最初に1回) */
export function mountCurtain(stage: HTMLElement, before: HTMLElement): void {
  root = document.createElement('div');
  root.id = 'curtain';
  root.className = 'curtain';
  root.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="curtain-load"><i class="ct-bun"></i><b></b><b></b><b></b></div>`;
  stage.insertBefore(root, before);
  cv = root.querySelector('canvas');
  g = cv?.getContext('2d') ?? null;
  window.addEventListener('resize', () => { if (scale < OPEN) draw(); });
  setScale(OPEN);
}

/** canvas の大きさを、画面に出ている大きさに合わせる(大きすぎる絵を毎コマ描かない)。変わったら、水玉の地を描き直す */
function fit(): void {
  if (!root || !cv) return;
  const shown = shownWidth(root) * Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(480, Math.min(W, Math.round(shown)));
  if (cv.width === w && ground) return;
  const h = Math.round((w * H) / W);
  cv.width = w;
  cv.height = h;
  ground = document.createElement('canvas');
  ground.width = w;
  ground.height = h;
  const c = ground.getContext('2d');
  if (!c) return;
  const k = w / W;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = '#ecdff1';
  c.fillRect(0, 0, W, H);
  const dot = (x: number, y: number, r: number): void => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  for (let y = 0; y < H; y += 96) {
    for (let x = 0; x < W; x += 96) {
      c.fillStyle = 'rgba(255,255,255,.75)';
      dot(x + 24, y + 24, 9);
      dot(x + 72, y + 72, 9);
      c.fillStyle = '#d9bfe0';
      dot(x + 72, y + 24, 4);
      dot(x + 24, y + 72, 4);
    }
  }
}

/** いまの穴の大きさで、幕を描く */
function draw(): void {
  fit();
  if (!cv || !g || !ground) return;
  const k = cv.width / W;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'copy';
  g.drawImage(ground, 0, 0);
  if (scale <= 0) return;
  // うさぎの形。点の位置は穴の大きさに合わせ、線の太さは変えない(形を作ってから、もとの物差しに戻して線を引く)
  g.setTransform(k, 0, 0, k, 0, 0);
  g.save();
  g.translate(W / 2, H / 2 + 20);
  g.scale(scale, scale);
  g.translate(-100, -118);
  g.beginPath();
  for (const [cx, cy, rx, ry, deg] of BUNNY) {
    const a = (deg * Math.PI) / 180;
    g.moveTo(cx + rx * Math.cos(a), cy + rx * Math.sin(a));
    g.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2);
    g.closePath();
  }
  g.restore();
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#a47fad';
  g.lineWidth = RIM;
  g.stroke();
  g.globalCompositeOperation = 'destination-out';
  g.fill();
  g.globalCompositeOperation = 'source-over';
}

function setScale(v: number): void {
  scale = v;
  root?.classList.toggle('on', v < OPEN);
  if (v < OPEN) draw();
}

function tween(to: number, ms: number, ease: (t: number) => number, id: number): Promise<void> {
  if (fastTest()) {
    setScale(to);
    return Promise.resolve();
  }
  const from = scale;
  const t0 = performance.now();
  return new Promise((done) => {
    const step = (now: number): void => {
      if (id !== run) return done();
      const p = Math.min(1, (now - t0) / ms);
      setScale(from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

/** 閉じているか(幕が画面をおおっているか) */
export function curtainClosed(): boolean {
  return scale === 0;
}

/** 幕を閉じる。うさぎの形まで縮めて少し止め、それから閉じる */
export async function closeCurtain(): Promise<void> {
  if (!root || scale === 0) return;
  const id = ++run;
  root.classList.add('on');
  await tween(PEEK, 560, easeOut, id);
  if (id !== run) return;
  await sleep(200);
  if (id !== run) return;
  await tween(0, 260, easeIn, id);
  if (id === run) {
    root.classList.add('closed');
    closedAt = performance.now();
  }
}

/** 幕を開ける。うさぎの形の穴があいて、少し止めてから広がる */
export async function openCurtain(): Promise<void> {
  if (!root || scale >= OPEN) return;
  const id = ++run;
  // 閉じきってから HOLD_MS たつまでは、閉じたまま待つ(速い進行では待たない)
  if (scale === 0) {
    const rest = HOLD_MS - (performance.now() - closedAt);
    if (rest > 0) await sleep(rest);
    if (id !== run) return;
  }
  root.classList.remove('closed');
  if (scale < PEEK) {
    await tween(PEEK, 340, easeOut, id);
    if (id !== run) return;
    await sleep(240);
    if (id !== run) return;
  }
  await tween(OPEN, 640, easeIn, id);
}

/** 次に開けるとき、閉じたままの待ちを入れない(ページが読み直されて、同じ場所へ戻すとき。早く戻したい) */
export function skipCurtainHold(): void {
  closedAt = -1e9;
}

/** すぐに開けた状態にもどす(途中でタイトルへもどったときなど) */
export function resetCurtain(): void {
  run++;
  root?.classList.remove('closed');
  setScale(OPEN);
}
