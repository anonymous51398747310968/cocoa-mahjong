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
//   ・「ココアに聞く」を、主人公が決める場面の全部(自分の番、ロン・ポン・チー・カンを聞かれたとき、槍槓)で出させて、
//     おすすめが、その場でできることの中にある / 赤い5を、ふつうの5も捨てられるのにすすめない /
//     セリフが吹き出しに収まる(1行22字まで、4行まで)/ セリフの字が、先に読ませる字の中にある
//     どの理由のセリフが何回出たかを数え、1回も出なかった理由を並べる
//   ・リーチした人が、リーチのあとにだれかが捨てた牌(席が「もうロンされない」と数えた牌)で、ロンしない
//   ・セリフの表(LINES)の全部の言い方に、いちばん長い牌の名前・呼び方を入れても、1行22字・4行に収まる
// 3つめの引数に advice を付けると、主人公がココアのおすすめどおりに打つ(おすすめの鳴きやリーチが、進行にそのまま使われるかを見る)
import { Game, Util, type Reply } from '@kobalab/majiang-core';
import { LINES, LINES_ME, advise, adviseCall, adviceGlyphs, norm, tenpaiDiscards, waitsOf, yakuHints, tenpaiNow, type AdviceReason } from '../src/match/assist';
import { CpuPlayer } from '../src/match/cpu';
import { matchRule } from '../src/match/rules';
import { HumanSeat, type SeatEvent } from '../src/match/seat';

declare const process: { argv: string[]; exit(code: number): never };

const HANDS = Number(process.argv[2] ?? 300);
/** 主人公の打ち方。random は乱数、advice はココアのおすすめどおり */
const MODE = process.argv[4] === 'advice' ? 'advice' : 'random';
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
/** 主人公の成績(おすすめどおりに打つときの、強さの目安) */
const score = { win: 0, dealIn: 0, winPts: 0, rank: [0, 0, 0, 0], pts: 0 };
const ac = { ron: 0, ronYes: 0, tsumo: 0, tsumoYes: 0, furiten: 0, furitenYes: 0, advice: 0, callAdvice: 0, passedRon: 0, passedMax: 0, damaWin: 0, damaMulti: 0 };
/** おすすめどおりに打つとき、その局でいちばん新しい「捨てる牌のおすすめ」の理由(「あがれば1位で終わり」と言ったままあがったかを見る) */
let lastDiscardReason: string | null = null;
const did = new Map<string, number>();
/** 「ココアに聞く」で、理由ごとに出た回数 */
const reasons = new Map<string, number>();
/** 席(l)ごとの呼び方。ココアは「私」 */
const NAMES = ['チノちゃん', 'シャロちゃん', '私', 'リゼちゃん'];
const GLYPHS = new Set(adviceGlyphs() + NAMES.join(''));
/** セリフが吹き出しに収まり、字が先に読ませる字の中にあるか */
function checkText(text: string, reason: string): void {
  reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  const lines = text.split('\n');
  if (lines.length > 4) fail(`セリフが5行以上(${reason}): ${text}`);
  for (const l of lines) if (Array.from(l).length > 22) fail(`セリフの行が長い(${reason}): ${l}`);
  for (const ch of text) if (ch !== '\n' && !GLYPHS.has(ch)) fail(`先に読ませる字に無い字(${reason}): ${ch} / ${text}`);
  if (/\{|undefined|null/.test(text)) fail(`セリフに埋め残し(${reason}): ${text}`);
}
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
    const a = advise(ctx, { dapai: t.dapai, riichi: t.riichi, tsumo: t.tsumo, gang: t.gang }, NAMES);
    ac.advice++;
    checkText(a.text, a.reason);
    if (a.p !== null && !t.dapai.includes(a.p)) fail(`おすすめが捨てられない牌: ${a.p} / ${t.dapai}`);
    if (a.p === null && !a.act && t.dapai.length) fail(`おすすめが無い: ${sp}`);
    if (a.act === 'tsumo' && !t.tsumo) fail(`ツモできないのにツモをすすめた: ${sp}`);
    if (a.act === 'gang' && !t.gang.length) fail(`カンできないのにカンをすすめた: ${sp}`);
    if (a.act === 'riichi' && !(a.p && t.riichi.includes(a.p))) fail(`リーチできない牌でリーチをすすめた: ${a.p} / ${t.riichi}`);
    if (a.reason === 'dama' && (a.act || !(a.p && t.riichi.includes(a.p)))) fail(`リーチしないおすすめが、リーチできない牌か、ボタンのおすすめ: ${a.p} ${a.act} / ${t.riichi}`);
    if (a.p && a.p[1] === '0' && t.dapai.some((p) => p.slice(0, 2) === a.p![0] + '5')) fail(`ふつうの5も捨てられるのに、赤い5をすすめた: ${sp}`);
    // リーチの牌を選んでいるところ(リーチできる牌だけが候補)
    if (t.riichi.length) {
      const r = advise(ctx, { dapai: t.riichi, riichi: t.riichi, tsumo: false, gang: [], pick: true }, NAMES);
      checkText(r.text, r.reason + '(リーチの牌)');
      if (!r.p || !t.riichi.includes(r.p)) fail(`リーチの牌のおすすめが、リーチできない牌: ${r.p} / ${t.riichi}`);
    }
  }
  if (ev.call || ev.chankan) {
    const c = ev.call ?? { ron: true, chi: [], pon: [], kan: [] };
    const a = adviseCall(ctx, c, NAMES);
    ac.callAdvice++;
    checkText(a.text, a.reason);
    const list = a.pick === 'pon' ? c.pon : a.pick === 'chi' ? c.chi : a.pick === 'kan' ? c.kan : [];
    if (a.pick === 'ron' ? !c.ron : a.pick !== 'pass' && !(a.meld && list.includes(a.meld))) fail(`鳴きのおすすめが、できることの外: ${a.pick} ${a.meld} / ${JSON.stringify(c)}`);
    if (c.ron && a.pick !== 'ron') fail(`ロンできるのにロンをすすめない: ${sp}`);
  }
  // カンのあとの「新しいドラ」の知らせ(kaigang)は、返事を待たずに次の捨て牌の知らせと続けて届く。
  // そのときの席は、もう次の捨て牌まで進んでいる(その牌が待ちなら、ロンできる印はもう消えている)。
  // ここで控えると、次の捨て牌の「ロンできるか」を、消えたあとの印で数えてしまう
  if (!m.kaigang) st.neng = ctx.nengRong;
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
    if (ev.msg.qipai) { st.neng = true; st.predicted = null; lastDiscardReason = null; }
    try {
      // 対局の始まり(kaiju)と、局の終わりの知らせでは、手牌が無いか、もう数えることが無い
      if (!ev.msg.kaiju && !ev.msg.hule && !ev.msg.pingju && !ev.msg.jieju) checkAssist(seatRef.seat!, ev, st);
    } catch (e) {
      fail('補助で例外: ' + String((e as Error)?.stack ?? e).slice(0, 300));
    }
    let r: Reply | undefined;
    if (MODE === 'advice') {
      // ココアのおすすめどおりに打つ
      const ctx = seatRef.seat!.assistCtx();
      if (ev.turn) {
        const t = ev.turn;
        const a = advise(ctx, { dapai: t.dapai, riichi: t.riichi, tsumo: t.tsumo, gang: t.gang }, NAMES);
        if (a.act === 'tsumo') { r = { hule: '-' }; tally('ツモ'); }
        else if (a.act === 'gang') { r = { gang: t.gang[0] }; tally(/^[mpsz]\d{4}$/.test(r.gang!) ? '暗槓' : '加槓'); }
        else if (a.act === 'riichi') { r = { dapai: a.p + '*' }; tally('リーチ'); }
        else if (a.p) r = { dapai: a.p };
        // ツモのおすすめでは変えない(その前に捨てたときの理由を残す)
        if (a.act !== 'tsumo') lastDiscardReason = a.reason;
      } else if (ev.call || ev.chankan) {
        const a = adviseCall(ctx, ev.call ?? { ron: true, chi: [], pon: [], kan: [] }, NAMES);
        if (a.pick === 'ron') { r = { hule: '-' }; tally(ev.chankan ? '槍槓' : 'ロン'); }
        else if (a.pick !== 'pass') { r = { fulou: a.meld! }; tally({ pon: 'ポン', chi: 'チー', kan: '大明槓' }[a.pick]); }
      }
    } else if (ev.turn) {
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
      // 「あがれば1位で終わり！」と言ったままあがって終わったなら、主人公が1位のはず
      if (damaWon && wins === 1) {
        ac.damaWin++;
        if (paipu.rank[0] !== 1) fail(`「あがれば1位で終わり」と言ってあがったのに、1位でない: 順位 ${paipu.rank} 点数 ${paipu.defen}`);
      } else if (damaWon) ac.damaMulti++;
      // 主人公は最初の席(起家)。点数と順位は、その席のもの
      score.pts += paipu.defen[0];
      score.rank[paipu.rank[0] - 1]++;
      resolve(null);
      done();
    }, matchRule('tonpu'));
    // 宣言のあとの間(0.5秒)を詰める。試験を速くするためだけ
    (game as unknown as { delay(cb: () => void): void }).delay = (cb) => { setTimeout(cb, 0); };
    const model = game.model as Parameters<typeof tilesOk>[0] & { defen: number[]; lizhibang: number };
    let steps = 0;
    // 捨てられる前の「リーチのあとに通った牌」の控えと、その捨て牌(この知らせは、席に届くより先に来る)
    let before: Set<string>[] | null = null;
    let last = '';
    // 「あがれば1位で終わり！」(dama)と言ったまま主人公があがったか。その局であがった人の数
    // (同時ロンのときは、ほかの人の点数も動く。親も一緒にあがると連荘になる。セリフが数えていない所なので、検査から外す)
    let damaWon = false;
    let wins = 0;
    game.view = {
      kaiju() {}, say() {}, summary() {},
      redraw() {
        resolve(null);
        if (damaWon && wins === 1) fail(`「あがれば1位で終わり」と言ってあがったのに、次の局が始まった: 点数 ${model.defen}`);
        else if (damaWon) ac.damaMulti++;
        damaWon = false;
        wins = 0;
        count.hands++;
        steps = 0;
        if (model.defen.reduce((a, b) => a + b, 0) + model.lizhibang * 1000 !== 100000) fail('配牌: 点数の合計が合わない');
      },
      update(paipu?: Ev) {
        if (!paipu || paipu.kaigang) return;
        resolve(paipu);
        if (paipu.dapai) {
          before = human.assistCtx().passed!.map((s) => new Set(s));
          ac.passedMax = Math.max(ac.passedMax, ...before.map((s) => s.size));
          last = norm(paipu.dapai.p!);
        } else if (!paipu.hule) before = null;
        if (paipu.hule) {
          const h = paipu.hule as unknown as { l: number; baojia: number | null; defen: number };
          if (h.baojia !== null && before) {
            ac.passedRon++;
            if (before[h.l].has(last)) fail(`リーチのあとに通った牌でロンされた: 席 ${h.l} 牌 ${last}`);
          }
          wins++;
          if (h.l === human.seat) { score.win++; score.winPts += h.defen; if (MODE === 'advice' && lastDiscardReason === 'dama') damaWon = true; }
          else if (h.baojia === human.seat) score.dealIn++;
        }
        if (++steps > 400) { fail('1局の手数が 400 を超えた'); throw new Error('stall'); }
        if (!paipu.hule && !paipu.pingju && !tilesOk(model)) fail(`牌の数が合わない: ${Object.keys(paipu)[0]}`);
      },
    };
    game.kaiju();
  });
  if (human.mismatches) fail(`数えたできることの外の返事: ${human.mismatches} 回`);
  count.games++;
}

// セリフの表を、いちばん長い言葉を入れて確かめる(対局で出なかった言い方も、吹き出しに収まるか)
{
  const worst: Record<string, string> = { t: '赤い5のマンズ', who: 'シャロちゃん', d: '赤い5のマンズ', y: 'チートイツ', n: '88', c: 'ポン', n2: 'あいうえおかくん' };
  const all = [...Object.entries(LINES), ...Object.entries(LINES_ME)] as [string, string[]][];
  for (const [reason, list] of all) {
    for (const tpl of list) {
      const text = tpl.replace(/\{(\w+)\}/g, (_, k: string) => worst[k] ?? `{${k}}`);
      const lines = text.split('\n');
      if (lines.length > 4) fail(`セリフの表: 5行以上(${reason}): ${tpl}`);
      for (const l of lines) if (Array.from(l).length > 22) fail(`セリフの表: 行が長い(${reason}): ${l}`);
      if (text.includes('{')) fail(`セリフの表: 知らない置き場所(${reason}): ${tpl}`);
    }
  }
}

const started = Date.now();
while (count.hands < HANDS) await playOne();
console.log(`東風戦 ${count.games} 回 / ${count.hands} 局 / ${((Date.now() - started) / 1000).toFixed(1)} 秒`);
console.log(`主人公の返事 ${count.asked}: そのとおり使われた ${count.used}、鳴きを譲った ${count.yielded}、替えられた ${count.rejected}`);
console.log('主人公がしたこと: ' + [...did].map(([k, v]) => `${k} ${v}`).join('、'));
console.log(`補助の照らし合わせ: ロン ${ac.ron} 回(あがれる ${ac.ronYes})、ツモ ${ac.tsumo} 回(あがれる ${ac.tsumoYes})、捨てたあとのフリテン ${ac.furiten} 回(フリテン ${ac.furitenYes})、おすすめ ${ac.advice} 回`);
console.log(`リーチのあとに通った牌: ロン ${ac.passedRon} 回のうち、通ったと数えた牌でのロンは 0 回のはず(あれば下の「問題」に出る)。1局で数えた牌の種類は、多くて ${ac.passedMax}`);
console.log(`ココアに聞く: 自分の番 ${ac.advice} 回、鳴きを聞かれたとき ${ac.callAdvice} 回(主人公の打ち方: ${MODE === 'advice' ? 'おすすめどおり' : '乱数'})`);
if (MODE === 'advice') console.log(`  「あがれば1位で終わり」と言ったままあがった: ${ac.damaWin} 回(どれも1位で終局のはず。違えば下の「問題」に出る)。同時ロンで検査から外した ${ac.damaMulti} 回`);
console.log('  出た理由: ' + [...reasons].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join('、'));
console.log(`主人公の成績: あがり ${score.win} 回(${(100 * score.win / count.hands).toFixed(1)}%、平均 ${score.win ? Math.round(score.winPts / score.win) : 0} 点)、ロンされた ${score.dealIn} 回(${(100 * score.dealIn / count.hands).toFixed(1)}%)、順位 ${score.rank.join('/')}、終わりの持ち点の平均 ${Math.round(score.pts / count.games)}`);
const never = (Object.keys(LINES) as AdviceReason[]).filter((k) => !reasons.has(k));
console.log('  1回も出なかった理由: ' + (never.length ? never.join('、') : 'なし'));
if (problems.length) {
  console.log('\n問題:');
  for (const p of problems) console.log('  ' + p);
  process.exit(1);
}
console.log('\n問題なし');
