// 章の切り替えの幕。うさぎの形の穴がしぼんで画面をおおい、次の章の絵を読み終えたら、穴が広がって見せる。
// 幕が閉じているあいだ(絵を読んでいるあいだ)は、右下でうさぎが跳ねる。
// 舞台(1920×1080)の中に置く。タイトルより前、設定などの画面より後ろ。

import { fastTest } from './testmode';

const W = 1920;
const H = 1080;
/** 穴の大きさ。この倍率で、うさぎの穴が画面をすっかり覆いきる(顔の楕円が画面の四すみを含む) */
const OPEN = 26;
/** うさぎの形がわかる大きさ(一度ここで止めて、形を見せる) */
const PEEK = 1.6;

/** うさぎの顔(200×200 の箱。耳2つと顔) */
const BUNNY = `
  <ellipse cx="70" cy="56" rx="20" ry="50" transform="rotate(-14 70 56)"/>
  <ellipse cx="130" cy="56" rx="20" ry="50" transform="rotate(14 130 56)"/>
  <ellipse cx="100" cy="134" rx="66" ry="56"/>`;

let root: HTMLElement | null = null;
let hole: SVGGElement | null = null;
let rim: SVGGElement | null = null;
let scale = OPEN;
let run = 0;

const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number): number => t * t * t;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, fastTest() ? 0 : ms));

/** 幕を舞台に置く(最初に1回) */
export function mountCurtain(stage: HTMLElement, before: HTMLElement): void {
  root = document.createElement('div');
  root.id = 'curtain';
  root.className = 'curtain';
  root.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="ctDots" width="96" height="96" patternUnits="userSpaceOnUse">
          <rect width="96" height="96" fill="#ecdff1"/>
          <circle cx="24" cy="24" r="9" fill="#fff" opacity=".75"/>
          <circle cx="72" cy="72" r="9" fill="#fff" opacity=".75"/>
          <circle cx="72" cy="24" r="4" fill="#d9bfe0"/>
          <circle cx="24" cy="72" r="4" fill="#d9bfe0"/>
        </pattern>
        <mask id="ctMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
          <rect width="${W}" height="${H}" fill="#fff"/>
          <g id="ctHole" fill="#000">${BUNNY}</g>
        </mask>
      </defs>
      <g mask="url(#ctMask)">
        <rect width="${W}" height="${H}" fill="url(#ctDots)"/>
        <g id="ctRim" fill="none" stroke="#a47fad" stroke-width="16" vector-effect="non-scaling-stroke">${BUNNY.replace(/"\/>/g, '" vector-effect="non-scaling-stroke"/>')}</g>
      </g>
    </svg>
    <div class="curtain-load"><i class="ct-bun"></i><b></b><b></b><b></b></div>`;
  stage.insertBefore(root, before);
  hole = root.querySelector('#ctHole');
  rim = root.querySelector('#ctRim');
  setScale(OPEN);
}

function setScale(v: number): void {
  scale = v;
  const tf = `translate(${W / 2} ${H / 2 + 20}) scale(${v}) translate(-100 -118)`;
  hole?.setAttribute('transform', tf);
  rim?.setAttribute('transform', tf);
  root?.classList.toggle('on', v < OPEN);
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
  if (id === run) root.classList.add('closed');
}

/** 幕を開ける。うさぎの形の穴があいて、少し止めてから広がる */
export async function openCurtain(): Promise<void> {
  if (!root || scale >= OPEN) return;
  const id = ++run;
  root.classList.remove('closed');
  if (scale < PEEK) {
    await tween(PEEK, 340, easeOut, id);
    if (id !== run) return;
    await sleep(240);
    if (id !== run) return;
  }
  await tween(OPEN, 640, easeIn, id);
}

/** すぐに開けた状態にもどす(途中でタイトルへもどったときなど) */
export function resetCurtain(): void {
  run++;
  root?.classList.remove('closed');
  setScale(OPEN);
}
