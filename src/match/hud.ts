// 対局画面の、3Dの上に重ねる表示(ドラ表示、顔枠、ボタン、キーの案内、宣言の文字)。
import { CHARS, charImage, hasImage, iconHtml, placeholderSvg } from '../chars';
import { DEFAULT_CROP, cropOf } from '../icon-crops';
import type { Face, Who } from '../script';
import { tileDataUrl } from '../tiles';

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
  /** もらう牌(いま捨てられた牌)。黄色のふちを付けて、ボタンの中に出す */
  got?: string[];
}

export interface PanelButton {
  id: string;
  label: string;
  primary?: boolean;
}

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T | null => root.querySelector<T>(sel);

/** 牌の絵(画面の上に重ねる小さな牌)。code が null なら裏向き。cls で横向き(side)などを足す */
export function tileImg(code: string | null, assist: boolean, cls = ''): string {
  if (!code) return `<div class="mt-tile back ${cls}"></div>`;
  return `<div class="mt-tile ${cls}"><img src="${tileDataUrl(code, assist)}" alt=""></div>`;
}

export class MatchHud {
  constructor(private root: HTMLElement) {}

  private seats: SeatInfo[] = [];
  /** 顔枠にいま出している顔と、ふつうの顔に戻すタイマー */
  private shown: Face[] = [];
  private timers: number[] = [];
  private cutinEnd: (() => void) | null = null;

  /** 対局の終了時にタイマーやカットインを片づける */
  reset(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.cutinEnd?.();
    this.cutinEnd = null;
    this.bestActs = [];
    this.seats = [];
    this.shown = [];
  }

  async build(seats: SeatInfo[], note: string): Promise<void> {
    this.reset();
    this.seats = seats;
    this.shown = seats.map(() => 'normal');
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
      <div class="mt-cut" id="mtCut"></div>
      <div class="mt-end" id="mtEnd"></div>`;
  }

  private async seatHtml(s: SeatInfo, i: number): Promise<string> {
    const icon = !s.who || s.who === 'narr' ? `<div class="icon you">${Array.from(s.name)[0] ?? '★'}</div>` : await iconHtml(s.who);
    const color = s.who && s.who !== 'narr' ? CHARS[s.who].dark : '#d9822b';
    // 名前の色は、その人のメッセージ枠の名札と同じ(主人公は --tab-you)
    const tab = s.who && s.who !== 'narr' ? `;--seat-tab:var(--tab-${s.who})` : '';
    return `<div class="mt-seat s${i}" id="mtSeat${i}" style="--c:${color}${tab}">
      <div class="face">${icon}<div class="wind ${s.wind === 0 ? 'oya' : ''}">${WIND[s.wind]}</div><div class="rii">リーチ</div></div>
      <div class="nm">${s.name}</div>
    </div>`;
  }

  setDora(indicators: string[], assist: boolean): void {
    const el = $(this.root, '#mtDora');
    if (!el) return;
    const slots = [0, 1, 2, 3, 4].map((i) => tileImg(indicators[i] ?? null, assist));
    el.innerHTML = slots.join('');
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

  /** 顔枠の横に、キャラの一言(吹き出し)。ms のあいだ出す。考えている吹き出しは消す */
  say(seat: number, text: string, ms = 2600): void {
    const seatEl = this.root.querySelector(`#mtSeat${seat}`);
    if (!seatEl) return;
    seatEl.querySelector('.mt-say')?.remove();
    seatEl.querySelector('.mt-think')?.remove();
    const b = document.createElement('div');
    b.className = 'mt-say';
    b.textContent = text;
    b.style.setProperty('--life', `${ms}ms`);
    seatEl.appendChild(b);
    window.setTimeout(() => b.remove(), ms);
  }

  /**
   * 考えている吹き出し(雲の形)。text が無ければ「・・・」が動く。stopThink で消すまで出しておく
   */
  think(seat: number, text: string | null): void {
    const seatEl = this.root.querySelector(`#mtSeat${seat}`);
    if (!seatEl) return;
    seatEl.querySelector('.mt-think')?.remove();
    const b = document.createElement('div');
    b.className = 'mt-think';
    if (text) b.textContent = text;
    else b.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>';
    seatEl.appendChild(b);
  }

  stopThink(seat: number): void {
    this.root.querySelector(`#mtSeat${seat} .mt-think`)?.remove();
  }

  /** その席に一言の吹き出しが出ているか、カットインが出ているか(重ねて出さないため) */
  busy(seat: number): boolean {
    return !!this.root.querySelector(`#mtSeat${seat} .mt-say, #mtCut.on`);
  }

  /**
   * カットイン(相手のリーチ・ツモ・ロン)。帯が画面を横切り、立ち絵とセリフが出る。
   * ms たつか、押されたら終わる。絵は {who}_cutin.png があればそれを、無ければ立ち絵の顔のあたりを拡大して使う
   */
  async cutin(o: { who: Exclude<Who, 'narr'>; face: Face; word: string; text: string; ms: number }): Promise<void> {
    const el = $(this.root, '#mtCut');
    if (!el) return;
    const c = CHARS[o.who];
    const special = `assets/characters/${o.who}_cutin.png`;
    let art: string;
    if (await hasImage(special)) art = `<img class="wide" src="${special}" alt="">`;
    else {
      const url = await charImage(o.who, o.face);
      if (url) {
        // 顔枠の切り抜き値から、立ち絵の中の顔の位置と大きさを出す(絵の幅に対する割合)
        const set = cropOf(o.who, o.face);
        const cr = set && set.src === 'sprite' ? set : DEFAULT_CROP.sprite;
        const dia = 100 / cr.w;
        const width = 340 / dia;
        const left = 430 - (-cr.l / cr.w) * width - 170;
        const top = 200 - (-cr.t / cr.w) * width - 170;
        art = `<img src="${url}" alt="" style="width:${width}px;left:${left}px;top:${top}px">`;
      } else art = `<div class="ph">${placeholderSvg(o.who, o.face)}</div>`;
    }
    // 絵を読んでいる間に対局が終わっていたら出さない
    if (!el.isConnected) return;
    el.style.setProperty('--c', c.color);
    el.style.setProperty('--d', c.dark);
    el.style.setProperty('--dur', `${o.ms}ms`);
    el.innerHTML = `<div class="band"><div class="in"><div class="art">${art}</div><div class="word">${o.word}</div><div class="text">${o.text}</div></div></div>`;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    await new Promise<void>((resolve) => {
      let done = false;
      let timer = 0;
      const end = (): void => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (this.cutinEnd === end) this.cutinEnd = null;
        el.removeEventListener('pointerdown', skip);
        el.classList.remove('on');
        el.innerHTML = '';
        resolve();
      };
      const skip = (e: Event): void => {
        e.stopPropagation();
        end();
      };
      this.cutinEnd = end;
      el.addEventListener('pointerdown', skip);
      timer = window.setTimeout(end, o.ms);
    });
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
    $(this.root, `#mtSeat${seat}`)?.classList.toggle('riichi', on);
  }

  /** 手牌の下に、打牌に使うキーを並べる。xs は牌の中心(画面の座標) */
  setKeys(xs: number[], drawnX: number | null): void {
    const el = $(this.root, '#mtKeys');
    if (!el) return;
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '^', '¥'];
    const keys = xs.map((x, i) => `<span style="left:${x}px">${labels[i] ?? ''}</span>`);
    if (drawnX !== null) keys.push(`<span class="space" style="left:${drawnX}px">Space</span>`);
    el.innerHTML = keys.join('');
  }

  /** ココアのおすすめのボタン(id の並び。鳴きは、種類のボタンと、組み合わせのボタンの両方) */
  private bestActs: string[] = [];

  /** おすすめのボタンに印を付ける。空なら外す。ボタンを出し直しても、印は残る */
  markActs(ids: string[]): void {
    this.bestActs = ids;
    $(this.root, '#mtActs')?.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('best', ids.includes(b.dataset.id!)));
  }

  setActs(list: ActButton[], onPress: (id: string) => void): void {
    const el = $(this.root, '#mtActs');
    if (!el) return;
    el.innerHTML = list
      .map((b) => {
        const own = (b.tiles ?? []).map((c) => tileImg(c, this.assist));
        const got = (b.got ?? []).map((c) => tileImg(c, this.assist, 'got'));
        // 手から出す牌と、もらう牌を並べるときは、あいだに「+」を置く
        const all = [...own, ...(own.length && got.length ? ['<i class="plus">+</i>'] : []), ...got];
        const tiles = all.length ? `<span class="tiles">${all.join('')}</span>` : '';
        return `<button class="mt-act ${b.kind}${all.length ? ' with-tiles' : ''}${this.bestActs.includes(b.id) ? ' best' : ''}" data-id="${b.id}">${b.label}${tiles}</button>`;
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
    if (!el) return;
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
    if (!el || el.dataset.html === html) return;
    el.dataset.html = html;
    el.innerHTML = html;
    el.classList.toggle('on', !!html);
  }

  /** 手牌の上の小さな札(「テンパイ」「おすすめ」)。x は牌の中心(画面の座標) */
  setTags(tags: { x: number; text: string; kind: string }[]): void {
    const el = $(this.root, '#mtTags');
    if (!el) return;
    el.innerHTML = tags.map((t) => `<span class="${t.kind}" style="left:${t.x}px">${t.text}</span>`).join('');
  }

  /** マウスを乗せた手牌の上に出す吹き出し。html が null なら隠す */
  showTip(x: number, html: string | null): void {
    const el = $(this.root, '#mtTip');
    if (!el) return;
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
    if (!el) return;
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
    const el = $(this.root, '#mtAsk');
    if (el) el.hidden = !on;
  }

  /** 補助ボタンの小窓。html が null なら閉じる */
  showPop(html: string | null): HTMLElement | null {
    const el = $(this.root, '#mtPop');
    if (!el) return null;
    if (html === null) el.classList.remove('on');
    else {
      el.innerHTML = html;
      el.classList.add('on');
    }
    return el;
  }

  get popOpen(): boolean {
    return !!$(this.root, '#mtPop')?.classList.contains('on');
  }

  get modalOpen(): boolean {
    return !!($(this.root, '#mtEnd')?.classList.contains('on') || $(this.root, '#mtCut')?.classList.contains('on'));
  }

  /** 牌の補助表示がオンか(ボタンや結果の牌の絵に使う) */
  assist = true;

  /** 局の結果などを、画面の真ん中の箱に出す。押されたボタンの id を返す */
  showPanel(title: string, body: string, buttons: PanelButton[], cls = ''): Promise<string> {
    const el = $(this.root, '#mtEnd');
    if (!el) return new Promise(() => undefined);
    el.innerHTML = `<div class="box ${cls}"><h3>${title}</h3>${body}<div class="btns">${buttons
      .map((b) => `<button class="btn ${b.primary ? 'primary' : ''}" data-id="${b.id}">${b.label}</button>`)
      .join('')}</div></div>`;
    el.classList.add('on');
    return new Promise((resolve) => {
      el.querySelectorAll<HTMLElement>('button[data-id]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        el.classList.remove('on');
        resolve(b.dataset.id!);
      }));
    });
  }

  hidePanel(): void {
    $(this.root, '#mtEnd')?.classList.remove('on');
  }

  on(id: string, fn: () => void): void {
    $(this.root, `#${id}`)?.addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
  }
}
