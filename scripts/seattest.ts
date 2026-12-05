// 主人公の席(src/match/seat.ts)を、画面なしで、本番と同じ「待つ」進め方の進行役で打たせて確かめる。
// 主人公は、その場でできることの中から乱数で選ぶ(チーの選び分け、加槓、槍槓、ロンの見送りも起こるように)。
// 使い方: npm run seattest -- [局数(既定 300)] [乱数の種(既定 1)]
// 確かめること:
//   ・止まらずに最後まで進む(本番と同じく、返事を待ってから進む作り)
//   ・主人公の返事が、数えたできることの中にある(mismatches が 0)
//   ・主人公の返事が、そのとおり進行に使われる(替えられない)
//   ・牌の数と点数の合計が合う
//   ・補助(src/match/assist.ts)の数えたことが、ライブラリの判定と合う:
//     「この牌であがれる」とロン・ツモのボタンが出るか、捨てたあとのフリテン、ココアのおすすめが捨てられる牌か
import { Game, Util, type Reply } from '@kobalab/majiang-core';
import { advise, norm, tenpaiDiscards, waitsOf, yakuHints, tenpaiNow } from '../src/match/assist';
import { CpuPlayer } from '../src/match/cpu';
import { matchRule } from '../src/match/rules';
import { HumanSeat, type SeatEvent } from '../src/match/seat';

declare const process: { argv: string[]; exit(code: number): never };

const HANDS = Number(process.argv[2] ?? 300);
let seed = Number(process.argv[3] ?? 1) >>> 0;
function rand(): number {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
Math.random = rand;
const pick = <T>(a: T[]): T => a[Math.floor(rand() * a.length)];

const problems: string[] = [];
const fail = (m: string): void => { if (problems.length < 20) problems.push(m); };
const count = { hands: 0, games: 0, asked: 0, used: 0, yielded: 0, rejected: 0 };
const ac = { ron: 0, ronYes: 0, tsumo: 0, tsumoYes: 0, furiten: 0, furitenYes: 0, advice: 0 };
const did = new Map<string, number>();
const tally = (k: string): void => { did.set(k, (did.get(k) ?? 0) + 1); };

/** 乱数で、できることの中から選ぶ。少し待ってから返す(本番の画面と同じく、あとから返事が来る) */
/** 補助の数えたことと、ライブラリの判定を照らし合わせる。st は席ごとの、前の知らせのあとの様子 */
function checkAssist(seat: HumanSeat, ev: SeatEvent, st: { neng: boolean; predicted: boolean | null }): void {
  const ctx = seat.assistCtx();
  const sp = ctx.shoupai;
  const m = ev.msg;
  // 13枚の手の補助(右上の表示)が、どの場面でも数えられる
  if (!sp._zimo) {
    tenpaiNow(ctx);
    yakuHints(ctx);
  }
  const d = m.dapai;
  if (d && d.l !== ctx.seat) {
    // ほかの人の捨て牌: 補助の「この牌であがれる」と、ロンのボタン
    const w = waitsOf(ctx, sp)?.find((x) => x.tile === norm(d.p.slice(0, 2)));
    const expect = st.neng && !!w && (w.yakuRon || sp.lizhi || ctx.board.shan.paishu === 0);
    ac.ron++;
    if (expect) ac.ronYes++;
    if (expect !== !!ev.call?.ron) fail(`ロンの判定が違う: 補助 ${expect} / ライブラリ ${!!ev.call?.ron} 手 ${sp} 牌 ${d.p}`);
  }
  const z = m.zimo ?? m.gangzimo;
  if (z && z.l === ctx.seat && ev.turn) {
    // 自分のツモ: 引く前の13枚の待ちと、ツモのボタン
    const before = sp.clone().dapai(z.p);
    const w = waitsOf(ctx, before)?.find((x) => x.tile === norm(z.p));
    const expect = !!w && (w.yakuTsumo || sp.lizhi || ctx.board.shan.paishu === 0 || !!m.gangzimo);
    ac.tsumo++;
    if (expect) ac.tsumoYes++;
    if (expect !== ev.turn.tsumo) fail(`ツモの判定が違う: 補助 ${expect} / ライブラリ ${ev.turn.tsumo} 手 ${sp} 牌 ${z.p}`);
  }
  if (d && d.l === ctx.seat && st.predicted !== null) {
    // 自分の捨て牌: 捨てる前に数えたフリテンと、ライブラリの印
    ac.furiten++;
    if (st.predicted) ac.furitenYes++;
    if (st.predicted !== !ctx.nengRong) fail(`フリテンの判定が違う: 補助 ${st.predicted} / ライブラリ ${!ctx.nengRong} 手 ${sp} 牌 ${d.p}`);
  }
  st.predicted = null;
  if (ev.turn) {
    // ココアのおすすめは、いつも捨てられる牌
    const t = ev.turn;
    const a = advise(ctx, { dapai: t.dapai, riichi: t.riichi, tsumo: t.tsumo }, ['東', '南', '西', '北']);
    ac.advice++;
    if (a.p !== null && !t.dapai.includes(a.p)) fail(`おすすめが捨てられない牌: ${a.p} / ${t.dapai}`);
    if (a.p === null && !t.tsumo && t.dapai.length) fail(`おすすめが無い: ${sp}`);
  }
  st.neng = ctx.nengRong;
}

/** 捨てる牌を決めたあと、その牌のフリテンを数えておく(次の知らせで照らし合わせる) */
function predictFuriten(seat: HumanSeat, ev: SeatEvent, r: Reply | undefined, st: { neng: boolean; predicted: boolean | null }): void {
  if (!ev.turn || !r?.dapai || seat.shoupai.lizhi) return;
  const p = r.dapai.replace('*', '');
  const ctx = seat.assistCtx();
  const h = tenpaiDiscards(ctx, [p])[0];
  st.predicted = h ? h.furiten : false;
}

function randomUi(seatRef: { seat: HumanSeat | null }): (ev: SeatEvent) => Promise<Reply | undefined> {
  const st = { neng: true, predicted: null as boolean | null };
  return (ev) => new Promise((resolve) => setTimeout(() => {
    if (ev.msg.qipai) { st.neng = true; st.predicted = null; }
    try {
      // 対局の始まり(kaiju)と、局の終わりの知らせでは、手牌が無いか、もう数えることが無い
      if (!ev.msg.kaiju && !ev.msg.hule && !ev.msg.pingju && !ev.msg.jieju) checkAssist(seatRef.seat!, ev, st);
    } catch (e) {
      fail('補助で例外: ' + String((e as Error)?.stack ?? e).slice(0, 300));
    }
    let r: Reply | undefined;
    if (ev.turn) {
      const t = ev.turn;
      if (t.tsumo && rand() < 0.8) { r = { hule: '-' }; tally('ツモ'); }
      else if (t.gang.length && rand() < 0.6) { r = { gang: pick(t.gang) }; tally(/^[mpsz]\d{4}$/.test(r.gang!) ? '暗槓' : '加槓'); }
      else if (t.riichi.length && rand() < 0.6) { r = { dapai: pick(t.riichi) + '*' }; tally('リーチ'); }
      else {
        // 捨てる牌は、たいていはあがりに近づく牌(テンパイして、リーチ・ツモ・ロンも起こるように)。ときどき乱数で
        const sp = seatRef.seat!.shoupai;
        const scored = t.dapai.map((p) => ({ p, x: Util.xiangting(sp.clone().dapai(p)) }));
        const best = Math.min(...scored.map((c) => c.x));
        r = { dapai: rand() < 0.85 ? pick(scored.filter((c) => c.x === best)).p : pick(t.dapai) };
      }
    } else if (ev.call) {
      const c = ev.call;
      if (c.ron && rand() < 0.75) { r = { hule: '-' }; tally('ロン'); }
      else if (c.ron) tally('ロンを見送り');
      else if (c.kan.length && rand() < 0.3) { r = { fulou: pick(c.kan) }; tally('大明槓'); }
      else if (c.pon.length && rand() < 0.2) { r = { fulou: pick(c.pon) }; tally('ポン'); }
      else if (c.chi.length && rand() < 0.2) { r = { fulou: pick(c.chi) }; tally(c.chi.length > 1 ? 'チー(選び分け)' : 'チー'); }
    } else if (ev.chankan) {
      if (rand() < 0.8) { r = { hule: '-' }; tally('槍槓'); }
    }
    if (r) { count.asked++; pending = { r, seat: seatRef.seat!.seat }; }
    predictFuriten(seatRef.seat!, ev, r, st);
    resolve(r);
  }, 0));
}

let pending: { r: Reply; seat: number } | null = null;
type Ev = Record<string, { l: number; p?: string; m?: string }>;
/** ひとつ前の返事と、いま起きた出来事を照らし合わせる(進行役は、出来事を伝えてから返事を集める) */
function resolve(ev: Ev | null): void {
  if (!pending) return;
  const { r, seat } = pending;
  pending = null;
  const kind = ev ? Object.keys(ev)[0] : 'end';
  const e = ev?.[kind];
  const ok = r.dapai ? kind === 'dapai' && e!.l === seat && e!.p === r.dapai
    : r.gang ? kind === 'gang' && e!.l === seat && e!.m === r.gang
    : r.hule ? kind === 'hule' && e!.l === seat
    : r.fulou ? kind === 'fulou' && e!.l === seat && e!.m === r.fulou
    : true;
  if (ok) count.used++;
  else if (r.fulou && (kind === 'hule' || (kind === 'fulou' && e!.l !== seat))) count.yielded++;
  else if (r.hule && kind === 'hule') { pending = { r, seat }; } // 同時ロンで、ほかの人のあがりが先に来た
  else { count.rejected++; fail(`返事 ${JSON.stringify(r)} → ${kind} ${JSON.stringify(e)}`); }
}

function tilesOk(m: { shan: { _pai: string[] }; shoupai: { toString(): string }[]; he: { _pai: string[] }[] }): boolean {
  let n = 0;
  const add = (str: string): void => { for (const seg of str.split(',')) { let suit = ''; for (const ch of seg) { if ('mpsz'.includes(ch)) suit = ch; else if (suit && ch >= '0' && ch <= '9') n++; } } };
  for (const p of m.shan._pai) add(p);
  for (const s of m.shoupai) add(s.toString());
  for (const h of m.he) for (const p of h._pai) if (!/[+=-]$/.test(p)) add(p);
  return n === 136;
}

async function playOne(): Promise<void> {
  const ref: { seat: HumanSeat | null } = { seat: null };
  const human = new HumanSeat(randomUi(ref));
  ref.seat = human;
  const cpus = (['cocoa', 'chino', 'rize'] as const).map((w) => new CpuPlayer(w, 'normal'));
  await new Promise<void>((done) => {
    const game = new Game([human, ...cpus], (paipu) => {
      if (paipu.defen.reduce((a, b) => a + b, 0) !== 100000) fail(`終局: 点数の合計 ${paipu.defen}`);
      resolve(null);
      done();
    }, matchRule('tonpu'));
    // 宣言のあとの間(0.5秒)を詰める。試験を速くするためだけ
    (game as unknown as { delay(cb: () => void): void }).delay = (cb) => { setTimeout(cb, 0); };
    const model = game.model as Parameters<typeof tilesOk>[0] & { defen: number[]; lizhibang: number };
    let steps = 0;
    game.view = {
      kaiju() {}, say() {}, summary() {},
      redraw() {
        resolve(null);
        count.hands++;
        steps = 0;
        if (model.defen.reduce((a, b) => a + b, 0) + model.lizhibang * 1000 !== 100000) fail('配牌: 点数の合計が合わない');
      },
      update(paipu?: Ev) {
        if (!paipu || paipu.kaigang) return;
        resolve(paipu);
        if (++steps > 400) { fail('1局の手数が 400 を超えた'); throw new Error('stall'); }
        if (!paipu.hule && !paipu.pingju && !tilesOk(model)) fail(`牌の数が合わない: ${Object.keys(paipu)[0]}`);
      },
    };
    game.kaiju();
  });
  if (human.mismatches) fail(`数えたできることの外の返事: ${human.mismatches} 回`);
  count.games++;
}

const started = Date.now();
while (count.hands < HANDS) await playOne();
console.log(`東風戦 ${count.games} 回 / ${count.hands} 局 / ${((Date.now() - started) / 1000).toFixed(1)} 秒`);
console.log(`主人公の返事 ${count.asked}: そのとおり使われた ${count.used}、鳴きを譲った ${count.yielded}、替えられた ${count.rejected}`);
console.log('主人公がしたこと: ' + [...did].map(([k, v]) => `${k} ${v}`).join('、'));
console.log(`補助の照らし合わせ: ロン ${ac.ron} 回(あがれる ${ac.ronYes})、ツモ ${ac.tsumo} 回(あがれる ${ac.tsumoYes})、捨てたあとのフリテン ${ac.furiten} 回(フリテン ${ac.furitenYes})、おすすめ ${ac.advice} 回`);
if (problems.length) {
  console.log('\n問題:');
  for (const p of problems) console.log('  ' + p);
  process.exit(1);
}
console.log('\n問題なし');
