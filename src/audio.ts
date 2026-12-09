// 効果音はすべてコードで合成する(素材ファイルなし)。
import { save } from './state';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext | null {
  if (!save.settings.sound) return null;
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    // 止まっていたら起こす(スマホでは、ほかのアプリから戻ったあとなどに 'interrupted' になることもある)
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, opt: { type?: OscillatorType; vol?: number; at?: number; to?: number } = {}): void {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (opt.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opt.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
  const v = opt.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, opt: { vol?: number; at?: number; freq?: number; q?: number; type?: BiquadFilterType } = {}): void {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (opt.at ?? 0);
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = opt.type ?? 'bandpass';
  f.frequency.value = opt.freq ?? 1800;
  f.Q.value = opt.q ?? 1;
  const g = c.createGain();
  g.gain.value = opt.vol ?? 0.3;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export type Sfx =
  | 'select' | 'gatan' | 'koton' | 'open' | 'step' | 'pop' | 'tile' | 'tiles'
  | 'ok' | 'ng' | 'fanfare' | 'whoosh' | 'sparkle' | 'page';

/** 効果音を止める(続きからの舞台づくりのあいだ) */
let sfxMuted = false;
export function muteSfx(on: boolean): void {
  sfxMuted = on;
}

export function sfx(name: Sfx): void {
  if (sfxMuted) return;
  switch (name) {
    case 'select':
      tone(880, 0.09, { type: 'triangle', vol: 0.22 });
      tone(1320, 0.12, { type: 'triangle', vol: 0.18, at: 0.05 });
      break;
    case 'page':
      tone(660, 0.05, { type: 'triangle', vol: 0.08 });
      break;
    case 'gatan':
      tone(110, 0.35, { type: 'sine', vol: 0.7, to: 45 });
      noise(0.25, { vol: 0.6, freq: 500, q: 0.6 });
      noise(0.18, { vol: 0.35, freq: 900, q: 0.8, at: 0.16 });
      break;
    case 'koton':
      tone(190, 0.14, { type: 'sine', vol: 0.5, to: 90 });
      noise(0.07, { vol: 0.3, freq: 1200 });
      break;
    case 'open':
      noise(0.12, { vol: 0.25, freq: 2600, q: 2 });
      tone(520, 0.1, { type: 'triangle', vol: 0.2, at: 0.06, to: 780 });
      break;
    case 'step':
      for (let i = 0; i < 3; i++) {
        tone(150, 0.08, { vol: 0.3, at: i * 0.22, to: 90 });
        noise(0.05, { vol: 0.15, freq: 700, at: i * 0.22 });
      }
      break;
    case 'pop':
      tone(520, 0.12, { type: 'sine', vol: 0.3, to: 1040 });
      break;
    case 'tile':
      noise(0.045, { vol: 0.55, freq: 2400, q: 1.4 });
      tone(320, 0.06, { type: 'sine', vol: 0.25, to: 180 });
      break;
    case 'tiles':
      for (let i = 0; i < 7; i++) {
        noise(0.04, { vol: 0.35, freq: 2000 + Math.random() * 900, q: 1.4, at: i * 0.055 });
      }
      break;
    case 'ok':
      tone(784, 0.14, { type: 'triangle', vol: 0.3 });
      tone(1047, 0.14, { type: 'triangle', vol: 0.3, at: 0.1 });
      tone(1568, 0.3, { type: 'triangle', vol: 0.3, at: 0.2 });
      break;
    case 'ng':
      tone(330, 0.16, { type: 'sine', vol: 0.25, to: 262 });
      break;
    case 'fanfare': {
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.6 : 0.16, { type: 'triangle', vol: 0.3, at: i * 0.13 }));
      break;
    }
    case 'whoosh':
      noise(0.3, { vol: 0.2, freq: 900, q: 0.5 });
      break;
    case 'sparkle':
      [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, { type: 'sine', vol: 0.16, at: i * 0.07 }));
      break;
  }
}

// BGMは任意。assets/bgm/ に置かれていれば鳴らす。
let bgm: HTMLAudioElement | null = null;
export function playBgm(name: string): void {
  if (!save.settings.sound) return;
  if (bgm && bgm.dataset.name === name) return;
  stopBgm();
  const a = new Audio(`assets/bgm/${name}.mp3`);
  a.dataset.name = name;
  a.loop = true;
  a.volume = 0.35;
  a.addEventListener('error', () => { if (bgm === a) bgm = null; });
  a.play().catch(() => { /* ファイルが無い、または再生不可 */ });
  bgm = a;
}
// 読み直しのあと、操作なしで会話に戻ったときは、ブラウザが音を鳴らさせない(鳴らせるのは、操作の中だけ)。
// タイトルのボタンを押していないので、効果音の出口(AudioContext)も、操作の中でまだ作られていない。
// メッセージを送るタップでは効果音を鳴らさないため、放っておくと、最初の音が操作の外で鳴ろうとして、
// スマホでは鳴らないままになることがある。そこで、操作のたびに、出口を用意し直し、止まったままの BGM を鳴らし直す。
// 指のタップで「操作」と認められるのは、押したときではなく離したとき(touchend、pointerup、click)
function unlock(): void {
  if (!save.settings.sound) return;
  ac();
  if (bgm && bgm.paused) bgm.play().catch(() => { /* ファイルが無い、または再生不可 */ });
}
for (const ev of ['click', 'keydown', 'pointerup', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
export function stopBgm(): void {
  if (bgm) {
    bgm.pause();
    bgm = null;
  }
}

/** 音の設定をOFFにしたとき、鳴っているBGMとAudioContextを止める */
export function stopAudio(): void {
  stopBgm();
  if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
}
