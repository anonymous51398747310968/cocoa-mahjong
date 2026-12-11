// 対局の補助を画面に出す。数えるのは assist.ts、出す場所は hud.ts。
// 段階(設定の assistLevel):
// ・フル: 捨てるとテンパイになる牌の印と待ち、ねらえる役、テンパイ中の待ちと見えていない枚数、注意、ココアに聞く
// ・ひかえめ: 注意(フリテン、役なし)と、ココアに聞く
// ・なし: 何も出さない
import { iconHtml } from '../chars';
import { save } from '../state';
import { advise, adviseCall, adviceGlyphs, tenpaiDiscards, tenpaiNow, yakuHints, type AssistCtx, type DiscardHint, type WaitInfo } from './assist';
import { tileImg, type MatchHud } from './hud';
import type { CallOptions, TurnOptions } from './seat';
import type { HandSlot, MatchView } from './view';

export interface AssistHost {
  hud: MatchHud;
  view: MatchView;
  /** 牌の補助表示(数字の丸印)がオンか */
  faces: () => boolean;
  /** いまの席の様子。対局していなければ null */
  ctx: () => AssistCtx | null;
  /** 牌を捨てるときの返事の書き方(引いた牌は '_' 付き) */
  dapaiOf: (s: HandSlot) => string;
  /** 席(l)ごとの名前 */
  namesByL: () => string[];
  /** ココアが同卓していれば、その画面の席 */
  cocoaSeat: () => number | null;
}

/** 補助で出す字(先に読ませておき、出したときに字が遅れて出ないようにする)。文を足したら、ここにも足す */
export const ASSIST_GLYPHS = '✓、。「」()〜あいうえおかがきくけこさしすずせそただちつてでとどなにねのはばひへほまみめもゃよらりるれろをんアイオコズソタチッツテトパピフホマモヤリルロンー一三中人先助北南印同回字守対局引形役待意戦手押捨放数方札東枚残注牌番發白私聞色補西見観読赤離順鳴！' + adviceGlyphs();

const NO_YAKU_FOUND: [string, string] = ['役が見つかりません', '鳴いたあとは\n役がないとあがれません'];

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export class AssistUi {
  /** 自分の番の、捨てるとテンパイになる牌(赤を区別した牌の文字。'_' なし) */
  private hints = new Map<string, DiscardHint>();
  private turnOpts: TurnOptions | null = null;
  private riichiPick = false;
  /** ココアのおすすめ(返事の書き方) */
  private best: string | null = null;
  /** ほかの人の捨て牌に、ロン・ポン・チー・カンができるか聞いているところ(そのあいだも「ココアに聞く」を出す) */
  private callOpts: CallOptions | null = null;

  constructor(private h: AssistHost) {}

  private get level(): 'full' | 'light' | 'none' {
    return save.settings.assistLevel;
  }

  /** 待ちの牌と、その下に見えていない枚数(山に残っているとは限らないので「残り」とは書かない) */
  private tiles(waits: WaitInfo[]): string {
    return `<div class="waits">${waits
      .map((w) => `<div class="w${w.left ? '' : ' out'}">${tileImg(w.tile, this.h.faces())}<b>${w.left}枚</b></div>`)
      .join('')}</div><p class="wcap">数字は、見えていない枚数</p>`;
  }

  /** 自分の番が来た(14枚)。riichi はリーチの牌を選んでいるところか */
  turn(opts: TurnOptions, riichi: boolean): void {
    this.turnOpts = opts;
    this.riichiPick = riichi;
    this.best = null;
    this.h.hud.markActs([]);
    this.h.hud.showAdvice(null);
    this.refresh();
  }

  /** ほかの人の捨て牌に、できることを聞きはじめた */
  offer(c: CallOptions): void {
    this.callOpts = c;
    this.h.hud.markActs([]);
    this.h.hud.showAdvice(null);
    // 河底・槍槓など、この牌で初めて役が付く場合は直前の警告を消す。
    if (c.ron) this.refresh();
    else this.h.hud.setAskVisible(this.level !== 'none');
  }

  /** 聞きおわった(押された) */
  endOffer(): void {
    this.callOpts = null;
    this.h.hud.markActs([]);
    this.h.hud.showAdvice(null);
    this.h.hud.setAskVisible(this.level !== 'none' && !!this.turnOpts);
  }

  /** 自分の番が終わった */
  endTurn(): void {
    this.turnOpts = null;
    this.riichiPick = false;
    this.best = null;
    this.h.hud.markActs([]);
    this.hints.clear();
    this.h.hud.showAdvice(null);
    this.h.hud.showTip(0, null);
    this.refresh();
  }

  /** 局の終わりなど。全部隠す */
  clear(): void {
    this.turnOpts = null;
    this.callOpts = null;
    this.h.hud.markActs([]);
    this.hints.clear();
    this.best = null;
    this.h.hud.setInfo('');
    this.h.hud.setTags([]);
    this.h.hud.showTip(0, null);
    this.h.hud.showAdvice(null);
    this.h.hud.setAskVisible(false);
  }

  /** 今の様子で、出しているものを全部描き直す(段階を変えたときも) */
  refresh(): void {
    const ctx = this.h.ctx();
    if (!ctx) return;
    const lv = this.level;
    if (lv === 'none') {
      this.hints.clear();
      this.h.hud.setInfo('');
      this.h.hud.setTags([]);
      this.h.hud.showTip(0, null);
      this.h.hud.showAdvice(null);
      this.h.hud.setAskVisible(false);
      return;
    }
    this.h.hud.setAskVisible(!!this.turnOpts || !!this.callOpts);
    const sp = ctx.shoupai;
    const parts: string[] = [];
    const warns: [string, string][] = [];

    if (this.turnOpts) {
      // 自分の番: 捨てるとテンパイになる牌
      this.hints.clear();
      for (const d of tenpaiDiscards(ctx, this.turnOpts.dapai)) this.hints.set(d.p.replace('_', ''), d);
      const yk = lv === 'full' || (!sp.menqian && !this.hints.size) ? yakuHints(ctx) : [];
      if (lv === 'full') {
        if (yk.length) parts.push(this.yakuHtml(yk));
        if (this.hints.size && !sp.lizhi) parts.push('<div class="sec"><p class="hint">「テンパイ」の牌を捨てると<br>あと1枚であがれる形になります</p></div>');
      }
      if (!sp.menqian && !yk.length && !this.hints.size) warns.push(NO_YAKU_FOUND);
    } else if (sp._zimo) {
      // 捨てた直後で、盤面にはまだ捨てた牌が残っている。捨てた知らせが届いてから描き直す
      this.hints.clear();
      this.drawTags();
      return;
    } else {
      this.hints.clear();
      const t = tenpaiNow(ctx);
      const yk = lv === 'full' || (!t && !sp.menqian) ? yakuHints(ctx) : [];
      if (lv === 'full') {
        if (yk.length) parts.push(this.yakuHtml(yk));
        if (t) parts.push(`<div class="sec line"><div class="hd">待ち</div><div>${this.tiles(t.waits)}</div></div>`);
      }
      // ロンの選択中は、見送った前提のフリテン判定や平時の役判定より実際の選択肢を優先する。
      if (t && !this.callOpts?.ron) {
        // ツモであがれるか(リーチしていれば、どの待ちでも役がある)
        const tsumoOk = t.riichi || t.waits.some((w) => w.yakuTsumo);
        // 次の自分の番でリーチできそうか。リーチは持ち点1000点以上、引いたあとの山が4枚以上のときだけ。
        // 自分の番までにほかの3人も引くので、山は少し多めに見る
        const b = ctx.board;
        const canRiichi = sp.menqian && b.shan.paishu >= 8 && b.defen[b.player_id[ctx.seat]] >= 1000;
        if (t.furiten) warns.push(['フリテン', tsumoOk ? 'ロンはできません。\nツモならあがれます' : 'ロンはできません。\n役もないので\nこのままではあがれません']);
        else if (!t.riichi && !t.waits.some((w) => w.yakuRon)) {
          if (sp.menqian) warns.push(['役なし', canRiichi ? 'ロンはできません。\nリーチかツモならあがれます' : 'ロンはできません。\nツモならあがれます']);
          else if (t.waits.some((w) => w.yakuTsumo)) warns.push(['役なし', 'ロンはできません。\nツモならあがれます']);
          else warns.push(['役なし', 'このままではあがれません']);
        }
      } else if (!this.callOpts?.ron && !sp.menqian && !yk.length) warns.push(NO_YAKU_FOUND);
    }
    for (const [hd, body] of warns) parts.push(`<div class="warn"><b>${esc(hd)}</b>${esc(body).replace(/\n/g, '<br>')}</div>`);
    this.h.hud.setInfo(parts.join(''));
    this.drawTags();
  }

  private yakuHtml(yk: { name: string; done?: boolean }[]): string {
    return `<div class="sec line"><div class="hd">ねらえる役</div><div class="chips">${yk
      .slice(0, 3)
      .map((y) => `<span class="chip${y.done ? ' done' : ''}">${y.done ? '✓ ' : ''}${esc(y.name)}</span>`)
      .join('')}</div></div>`;
  }

  private drawTags(): void {
    if (!this.turnOpts || this.level === 'none') return this.h.hud.setTags([]);
    const tags: { x: number; text: string; kind: string }[] = [];
    let bestDone = false;
    for (const s of this.h.view.handSlots()) {
      const p = this.h.dapaiOf(s);
      if (!bestDone && this.best === p) {
        bestDone = true;
        tags.push({ x: s.x, text: 'おすすめ', kind: 'best' });
      } else if (this.level === 'full' && this.hints.has(s.code) && !s.locked) tags.push({ x: s.x, text: 'テンパイ', kind: 'tenpai' });
    }
    this.h.hud.setTags(tags);
  }

  /** 手牌にマウスが乗った(フルのとき、捨てたあとの待ちを出す) */
  hover(slot: HandSlot | null): void {
    const d = slot && this.turnOpts && this.level === 'full' ? this.hints.get(slot.code) : undefined;
    const ctx = this.h.ctx();
    if (!slot || !d || !ctx) return this.h.hud.showTip(0, null);
    const notes: string[] = [];
    if (d.furiten) notes.push('<p class="warn">捨てるとフリテン(ロンはできません)</p>');
    else if (!d.waits.some((w) => w.yakuRon)) {
      const after = ctx.shoupai.clone().dapai(slot.code);
      // リーチできるか(持ち点や山の残りも含めて)は、進行役が数えた「リーチして捨てられる牌」で見る
      const canRiichi = this.turnOpts!.riichi.includes(this.h.dapaiOf(slot));
      notes.push(after.menqian ? `<p class="note">役なし: ${canRiichi ? 'リーチかツモ' : 'ツモ'}であがれます</p>` : '<p class="warn">役なし: このままではロンできません</p>');
    }
    this.h.hud.showTip(slot.x, `<div class="hd">捨てたときの待ち</div>${this.tiles(d.waits)}${notes.join('')}`);
  }

  /** 「ココアに聞く」。自分の番なら、捨てる牌(やツモ・リーチ・カン)。鳴けるか聞かれているときは、鳴くかどうか */
  async ask(): Promise<void> {
    const ctx = this.h.ctx();
    const o = this.turnOpts;
    const c = this.callOpts;
    if (!ctx || (!o && !c)) return;
    let text: string;
    if (c) {
      const a = adviseCall(ctx, c, this.h.namesByL());
      text = a.text;
      this.h.hud.markActs(a.meld ? [a.pick, 'm:' + a.meld] : [a.pick]);
    } else {
      const a = advise(ctx, { dapai: this.riichiPick ? o!.riichi : o!.dapai, riichi: o!.riichi, tsumo: !this.riichiPick && o!.tsumo, gang: this.riichiPick ? [] : o!.gang, pick: this.riichiPick }, this.h.namesByL());
      text = a.text;
      this.best = a.p;
      // リーチをすすめるときは、ボタンにも印を付ける(リーチの牌を選んでいるところなら、もう押してある)
      this.h.hud.markActs(a.act && !(a.act === 'riichi' && this.riichiPick) ? [a.act] : []);
      this.drawTags();
    }
    const seat = this.h.cocoaSeat();
    const icon = await iconHtml('cocoa', 'smile');
    if (this.turnOpts !== o || this.callOpts !== c) return;
    const tag = seat === null ? '<span class="watch">観戦中</span>' : '';
    this.h.hud.showAdvice(`<div class="who">${icon}${tag}</div><div class="say"><div class="nm">ココア</div><p>${esc(text).replace(/\n/g, '<br>')}</p></div>`);
    if (seat !== null) this.h.hud.setFace(seat, 'smile', 2000);
  }

  /** リーチの牌を選ぶ・やめるとき */
  setRiichiPick(on: boolean): void {
    this.riichiPick = on;
    this.best = null;
    this.h.hud.markActs([]);
    this.h.hud.showAdvice(null);
    this.drawTags();
  }
}
