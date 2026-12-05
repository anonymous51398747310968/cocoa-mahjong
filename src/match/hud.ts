// 対局画面の、3Dの上に重ねる表示(ドラ表示、顔枠、ボタン、キーの案内、宣言の文字)。
import { CHARS, iconHtml } from '../chars';
import type { Face, Who } from '../script';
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
  /** ボタンの中に小さく並べる牌(チーの組み合わせを選ぶときなど) */
  tiles?: string[];
}

export interface PanelButton {
  id: string;
  label: string;
  primary?: boolean;
}

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T => root.querySelector(sel) as T;

/** 牌の絵(画面の上に重ねる小さな牌)。code が null なら裏向き。cls で横向き(side)などを足す */
export function tileImg(code: string | null, assist: boolean, cls = ''): string {
  if (!code) return `<div class="mt-tile back ${cls}"></div>`;
  return `<div class="mt-tile ${cls}"><img src="${drawTileFace(code, assist).toDataURL()}" alt=""></div>`;
}

export class MatchHud {
  constructor(private root: HTMLElement) {}

  private seats: SeatInfo[] = [];
  /** 顔枠にいま出している顔と、ふつうの顔に戻すタイマー */
  private shown: Face[] = [];
  private timers: number[] = [];

  async build(seats: SeatInfo[], note: string): Promise<void> {
    this.timers.forEach((t) => clearTimeout(t));
    this.seats = seats;
    this.shown = seats.map(() => 'normal');
    this.timers = [];
    const frames = await Promise.all(seats.map((s, i) => this.seatHtml(s, i)));
    this.root.innerHTML = `
      <div class="mt-dora"><div class="lbl">ドラ表示</div><div class="tiles" id="mtDora"></div></div>
      ${frames.join('')}
      <div class="mt-info" id="mtInfo"></div>
      <div class="mt-tags" id="mtTags"></div>
      <div class="mt-side">
        <button id="mtAssist"><svg viewBox="0 0 32 32"><circle cx="11" cy="11" r="6"/><path d="M9 11h4M11 9v4M18 22h9M18 27h6"/></svg><span>補助</span></button>
        <button id="mtMenu"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4.5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25"/></svg><span>メニュー</span></button>
        <button id="mtAsk" class="ask" hidden><svg viewBox="0 0 32 32"><path d="M6 7h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H15l-6 5v-5H6a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z"/><path d="M13.5 12.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5M16 19.5v.1"/></svg><span>ココアに<br>聞く</span></button>
      </div>
      <div class="mt-pop" id="mtPop"></div>
      <div class="mt-advice" id="mtAdvice"></div>
      <div class="mt-keys" id="mtKeys"></div>
      <div class="mt-acts" id="mtActs"></div>
      <div class="mt-tip" id="mtTip"></div>
      ${note ? `<div class="mt-note">${note}</div>` : ''}
      <div class="mt-flash" id="mtFlash"></div>
      <div class="mt-end" id="mtEnd"></div>`;
  }

  private async seatHtml(s: SeatInfo, i: number): Promise<string> {
    const icon = !s.who || s.who === 'narr' ? `<div class="icon you">${Array.from(s.name)[0] ?? '★'}</div>` : await iconHtml(s.who);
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

  /** 局ごとに、各席の風(0:東 1:南 2:西 3:北)を書き替える。東が親 */
  setWinds(winds: number[]): void {
    winds.forEach((w, i) => {
      const el = this.root.querySelector<HTMLElement>(`#mtSeat${i} .wind`);
      if (!el) return;
      el.textContent = WIND[w];
      el.classList.toggle('oya', w === 0);
    });
  }

  /** 顔枠の横に、短い吹き出し(ポン、チー、カンなど) */
  callout(seat: number, text: string): void {
    const seatEl = this.root.querySelector(`#mtSeat${seat}`);
    if (!seatEl) return;
    seatEl.querySelector('.mt-call')?.remove();
    const b = document.createElement('div');
    b.className = 'mt-call';
    b.textContent = text;
    seatEl.appendChild(b);
    window.setTimeout(() => b.remove(), 1500);
  }

  setTurn(seat: number): void {
    this.root.querySelectorAll('.mt-seat').forEach((el, i) => el.classList.toggle('turn', i === seat));
  }

  /** 顔枠の表情を変える。holdMs を渡すと、その時間のあとふつうの顔に戻す */
  setFace(seat: number, face: Face, holdMs = 0): void {
    const who = this.seats[seat]?.who;
    if (!who || who === 'narr') return;
    clearTimeout(this.timers[seat]);
    if (holdMs > 0) this.timers[seat] = window.setTimeout(() => this.setFace(seat, 'normal'), holdMs);
    if (this.shown[seat] === face) return;
    this.shown[seat] = face;
    void iconHtml(who, face).then((html) => {
      if (this.shown[seat] !== face) return;
      const old = this.root.querySelector(`#mtSeat${seat} .face .icon`);
      if (!old) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = html;
      const icon = tmp.firstElementChild!;
      icon.classList.add('pop');
      old.replaceWith(icon);
    });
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
    el.innerHTML = list
      .map((b) => {
        const tiles = b.tiles ? `<span class="tiles">${b.tiles.map((c) => tileImg(c, this.assist)).join('')}</span>` : '';
        return `<button class="mt-act ${b.kind}${b.tiles ? ' with-tiles' : ''}" data-id="${b.id}">${b.label}${tiles}</button>`;
      })
      .join('');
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

  // ---- 補助 ----

  /** 右上の、補助の情報の枠。html が空なら隠す */
  setInfo(html: string): void {
    const el = $(this.root, '#mtInfo');
    if (el.dataset.html === html) return;
    el.dataset.html = html;
    el.innerHTML = html;
    el.classList.toggle('on', !!html);
  }

  /** 手牌の上の小さな札(「テンパイ」「おすすめ」)。x は牌の中心(画面の座標) */
  setTags(tags: { x: number; text: string; kind: string }[]): void {
    $(this.root, '#mtTags').innerHTML = tags.map((t) => `<span class="${t.kind}" style="left:${t.x}px">${t.text}</span>`).join('');
  }

  /** マウスを乗せた手牌の上に出す吹き出し。html が null なら隠す */
  showTip(x: number, html: string | null): void {
    const el = $(this.root, '#mtTip');
    if (!html) {
      el.classList.remove('on');
      return;
    }
    el.innerHTML = html;
    el.style.left = `${Math.min(1700, Math.max(220, x))}px`;
    el.style.setProperty('--tail', `${x - Math.min(1700, Math.max(220, x))}px`);
    el.classList.add('on');
  }

  /** 「ココアに聞く」の答え。html が null なら隠す */
  showAdvice(html: string | null): void {
    const el = $(this.root, '#mtAdvice');
    if (!html) {
      el.classList.remove('on');
      return;
    }
    el.innerHTML = html;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  setAskVisible(on: boolean): void {
    $(this.root, '#mtAsk').hidden = !on;
  }

  /** 補助ボタンの小窓。html が null なら閉じる */
  showPop(html: string | null): HTMLElement {
    const el = $(this.root, '#mtPop');
    if (html === null) el.classList.remove('on');
    else {
      el.innerHTML = html;
      el.classList.add('on');
    }
    return el;
  }

  get popOpen(): boolean {
    return $(this.root, '#mtPop').classList.contains('on');
  }

  /** 牌の補助表示がオンか(ボタンや結果の牌の絵に使う) */
  assist = true;

  /** 局の結果などを、画面の真ん中の箱に出す。押されたボタンの id を返す */
  showPanel(title: string, body: string, buttons: PanelButton[], cls = ''): Promise<string> {
    const el = $(this.root, '#mtEnd');
    el.innerHTML = `<div class="box ${cls}"><h3>${title}</h3>${body}<div class="btns">${buttons
      .map((b) => `<button class="btn ${b.primary ? 'primary' : ''}" data-id="${b.id}">${b.label}</button>`)
      .join('')}</div></div>`;
    el.classList.add('on');
    return new Promise((resolve) => {
      el.querySelectorAll<HTMLElement>('.btns button').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        el.classList.remove('on');
        resolve(b.dataset.id!);
      }));
    });
  }

  hidePanel(): void {
    $(this.root, '#mtEnd').classList.remove('on');
  }

  on(id: string, fn: () => void): void {
    $(this.root, `#${id}`).addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
  }
}
