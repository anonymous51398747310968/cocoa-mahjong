// 対局画面の、3Dの上に重ねる表示(ドラ表示、顔枠、ボタン、キーの案内、宣言の文字)。
import { CHARS, charIcon } from '../chars';
import type { Who } from '../script';
import { drawTileFace } from '../tiles';

const WIND = ['東', '南', '西', '北'];

export interface SeatInfo {
  who: Who | null; // null は主人公
  name: string;
  wind: number;
}

export interface ActButton {
  id: string;
  label: string;
  kind: 'riichi' | 'win' | 'call' | 'pass';
}

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T => root.querySelector(sel) as T;

function tileImg(code: string | null, assist: boolean): string {
  if (!code) return '<div class="mt-tile back"></div>';
  return `<div class="mt-tile"><img src="${drawTileFace(code, assist).toDataURL()}" alt=""></div>`;
}

export class MatchHud {
  constructor(private root: HTMLElement) {}

  async build(seats: SeatInfo[], note: string): Promise<void> {
    const frames = await Promise.all(seats.map((s, i) => this.seatHtml(s, i)));
    this.root.innerHTML = `
      <div class="mt-dora"><div class="lbl">ドラ表示</div><div class="tiles" id="mtDora"></div></div>
      ${frames.join('')}
      <div class="mt-side">
        <button id="mtAssist"><svg viewBox="0 0 32 32"><circle cx="11" cy="11" r="6"/><path d="M9 11h4M11 9v4M18 22h9M18 27h6"/></svg><span>補助</span></button>
        <button id="mtMenu"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4.5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25"/></svg><span>メニュー</span></button>
      </div>
      <div class="mt-keys" id="mtKeys"></div>
      <div class="mt-acts" id="mtActs"></div>
      <div class="mt-note">${note}</div>
      <div class="mt-flash" id="mtFlash"></div>
      <div class="mt-end" id="mtEnd"></div>`;
  }

  private async seatHtml(s: SeatInfo, i: number): Promise<string> {
    let icon: string;
    if (!s.who || s.who === 'narr') {
      icon = `<div class="icon you">${Array.from(s.name)[0] ?? '★'}</div>`;
    } else {
      const c = CHARS[s.who];
      const ic = await charIcon(s.who);
      icon = ic
        ? `<div class="icon ${ic.crop ? 'crop' : ''}" style="background-color:${c.color};border-color:${c.dark}"><img src="${ic.url}" alt=""></div>`
        : `<div class="icon" style="background-color:${c.color};border-color:${c.dark}">${Array.from(c.name)[0]}</div>`;
    }
    const color = s.who && s.who !== 'narr' ? CHARS[s.who].dark : '#d9822b';
    return `<div class="mt-seat s${i}" id="mtSeat${i}" style="--c:${color}">
      <div class="face">${icon}<div class="wind ${s.wind === 0 ? 'oya' : ''}">${WIND[s.wind]}</div><div class="rii">リーチ</div></div>
      <div class="nm">${s.name}</div>
    </div>`;
  }

  setDora(indicators: string[], assist: boolean): void {
    const slots = [0, 1, 2, 3, 4].map((i) => tileImg(indicators[i] ?? null, assist));
    $(this.root, '#mtDora').innerHTML = slots.join('');
  }

  setTurn(seat: number): void {
    this.root.querySelectorAll('.mt-seat').forEach((el, i) => el.classList.toggle('turn', i === seat));
  }

  setRiichi(seat: number, on: boolean): void {
    $(this.root, `#mtSeat${seat}`).classList.toggle('riichi', on);
  }

  /** 手牌の下に、打牌に使うキーを並べる。xs は牌の中心(画面の座標) */
  setKeys(xs: number[], drawnX: number | null): void {
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '^', '¥'];
    const keys = xs.map((x, i) => `<span style="left:${x}px">${labels[i] ?? ''}</span>`);
    if (drawnX !== null) keys.push(`<span class="space" style="left:${drawnX}px">Space</span>`);
    $(this.root, '#mtKeys').innerHTML = keys.join('');
  }

  setActs(list: ActButton[], onPress: (id: string) => void): void {
    const el = $(this.root, '#mtActs');
    el.innerHTML = list.map((b) => `<button class="mt-act ${b.kind}" data-id="${b.id}">${b.label}</button>`).join('');
    el.querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      onPress(b.dataset.id!);
    }));
  }

  /** 「リーチ」などの宣言を、画面の真ん中に大きく出す */
  flash(text: string, color: string): void {
    const el = $(this.root, '#mtFlash');
    // 後ろに光の筋と帯、まわりに星を散らす
    const stars = [[-520, -120, 0], [500, -150, 0.06], [-430, 140, 0.12], [560, 110, 0.04], [-90, -200, 0.1], [120, 190, 0.16]]
      .map(([x, y, d]) => `<i style="--x:${x}px;--y:${y}px;animation-delay:${d}s">✦</i>`)
      .join('');
    el.style.setProperty('--c', color);
    el.innerHTML = `<div class="burst"></div><div class="band"></div>${stars}<span>${text}</span>`;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  showEnd(title: string, body: string, button: string, onPress: () => void): void {
    const el = $(this.root, '#mtEnd');
    el.innerHTML = `<div class="box"><h3>${title}</h3><p>${body}</p><button class="btn primary">${button}</button></div>`;
    el.classList.add('on');
    $(this.root, '#mtEnd button').addEventListener('click', (e) => {
      e.stopPropagation();
      el.classList.remove('on');
      onPress();
    });
  }

  on(id: string, fn: () => void): void {
    $(this.root, `#${id}`).addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
  }
}
