// 進行役(@kobalab/majiang-core の Game)と相手キャラの打ち方を、画面なしで何局も打たせて確かめる。
// 使い方: npm run sim -- [局数(既定 1000)] [乱数の種(既定 1)]
// 確かめること:
//   ・止まらずに最後まで進む(例外が出ない、1局の手数が多すぎない)
//   ・牌が増えも減りもしない(山・手牌・鳴いた牌・捨て牌を足すと136枚。各牌4枚、赤5は各色1枚)
//   ・点数の合計が合う(局のはじめ: 持ち点の合計 + 場のリーチ棒 = 100000。終局: 100000)
//   ・相手キャラの返事が、そのとおりに進行に使われている(進行役は、出せない返事を黙ってツモ切りなどに替えるため)
import { Game, type Msg, type Reply } from '@kobalab/majiang-core';

declare const process: { argv: string[]; exit(code: number): never };
import { CpuPlayer, type CpuLevel, type CpuStyle } from '../src/match/cpu';
import { matchRule } from '../src/match/rules';

const HANDS = Number(process.argv[2] ?? 1000);
let seed = Number(process.argv[3] ?? 1) >>> 0;

// Game は山を Math.random で混ぜる。毎回同じ結果になるよう、種から作る乱数に替える
function mulberry32(): number {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
Math.random = mulberry32;

// 仕様書「麻雀ルール」。対局画面と同じもの
const RULE = matchRule('tonpu');

interface Model {
  shan: { _pai: string[] };
  shoupai: { toString(): string }[];
  he: { _pai: string[] }[];
  defen: number[];
  lizhibang: number;
  player_id: number[];
}

function count(str: string, into: Map<string, number>): void {
  for (const seg of str.split(',')) {
    let suit = '';
    for (const ch of seg) {
      if ('mpsz'.includes(ch)) suit = ch;
      else if (suit && ch >= '0' && ch <= '9') into.set(suit + ch, (into.get(suit + ch) ?? 0) + 1);
    }
  }
}

const problems: string[] = [];
const fail = (msg: string): void => {
  if (problems.length < 20) problems.push(msg);
};

let tileChecks = 0;
let pointChecks = 0;

/** 卓の上の牌を数えて、136枚・各4枚・赤1枚ずつになっているか */
function checkTiles(m: Model, where: string): void {
  tileChecks++;
  const c = new Map<string, number>();
  for (const p of m.shan._pai) count(p, c);
  for (const s of m.shoupai) count(s.toString(), c);
  for (const h of m.he) for (const p of h._pai) if (!/[+=-]$/.test(p)) count(p, c);
  let total = 0;
  for (const n of c.values()) total += n;
  if (total !== 136) return fail(`${where}: 牌の数が ${total}`);
  for (const s of 'mpsz') {
    for (let n = 1; n <= (s === 'z' ? 7 : 9); n++) {
      const k = (c.get(s + n) ?? 0) + (n === 5 && s !== 'z' ? c.get(s + 0) ?? 0 : 0);
      if (k !== 4) return fail(`${where}: ${s}${n} が ${k} 枚`);
    }
    if (s !== 'z' && c.get(s + 0) !== 1) return fail(`${where}: 赤の ${s}5 が ${c.get(s + 0) ?? 0} 枚`);
  }
}

const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);

// 集計
const stat = {
  hands: 0,
  games: 0,
  win: 0,
  tsumo: 0,
  ron: 0,
  multiRon: 0,
  draw: 0,
  drawNames: new Map<string, number>(),
  riichi: 0,
  calls: 0,
  kan: 0,
  maxSteps: 0,
  byWho: new Map<string, { games: number; hands: number; win: number; dealIn: number; riichi: number; calls: number; score: number }>(),
};

// ---- 相手キャラの返事が、そのとおりに使われたか ----
// 自分の番の返事(打牌・リーチ・カン・ツモ)は、次の出来事がそのとおりでなければ「使われなかった」。
// 鳴きは、ほかの人のロンや、優先される鳴き(ポン > チー)に負けたなら「譲った」で、使われなかったとは数えない。
// ロンは、その局が終わるまでにその人のあがりが出なければ「使われなかった」。
// 進行役は、先に全員へ知らせて返事を受け取り、そのあとで画面(view)に出来事を伝える。
// なので、画面に出来事 A が届いた時点で A への返事はそろっていて、その返事の結果は次の出来事 B として届く。
interface Intent { seat: number; kind: 'dapai' | 'gang' | 'tsumo' | 'fulou'; value: string; who: string }
let freshTurn: Intent[] = []; // いま届いた出来事への返事
let freshRon: Intent[] = [];
let turnIntents: Intent[] = []; // ひとつ前の出来事への返事(いま届いた出来事が、その結果)
let ronIntents: Intent[] = [];
const intentStat = { asked: 0, used: 0, yielded: 0, rejected: 0 };
const rejectedSamples: string[] = [];
const reject = (i: Intent, got: string): void => {
  intentStat.rejected++;
  if (rejectedSamples.length < 10) rejectedSamples.push(`${i.who} 席${i.seat}: ${i.kind} ${i.value} → ${got}`);
};

class WatchedCpu extends CpuPlayer {
  constructor(who: CpuStyle, level: CpuLevel, private tag: string) {
    super(who, level);
  }
  action(msg: Msg, callback?: (reply?: Reply) => void): void {
    super.action(msg, (r?: Reply) => {
      if (r) {
        const seat = this._menfeng;
        const base = { seat, who: this.tag };
        if (r.hule) (msg.zimo || msg.gangzimo ? freshTurn : freshRon).push({ ...base, kind: msg.zimo || msg.gangzimo ? 'tsumo' : 'fulou', value: 'hule' });
        else if (r.dapai) freshTurn.push({ ...base, kind: 'dapai', value: r.dapai });
        else if (r.gang) freshTurn.push({ ...base, kind: 'gang', value: r.gang });
        else if (r.fulou) freshTurn.push({ ...base, kind: 'fulou', value: r.fulou });
        if (r.hule || r.dapai || r.gang || r.fulou) intentStat.asked++;
      }
      callback?.(r);
    });
  }
}

type Ev = Record<string, { l: number; p?: string; m?: string; baojia?: number; name?: string }>;

/** 出来事が1つ起きたら、その前に出ていた返事と照らし合わせる */
function resolveIntents(ev: Ev | null): void {
  const kind = ev ? Object.keys(ev)[0] : 'end';
  const e = ev?.[kind];
  for (const i of turnIntents) {
    if (i.kind === 'dapai') {
      if (kind === 'dapai' && e!.l === i.seat && e!.p === i.value) intentStat.used++;
      else reject(i, `${kind} ${e?.p ?? e?.m ?? ''}`);
    } else if (i.kind === 'gang') {
      if (kind === 'gang' && e!.l === i.seat && e!.m === i.value) intentStat.used++;
      else reject(i, `${kind} ${e?.m ?? ''}`);
    } else if (i.kind === 'tsumo') {
      if (kind === 'hule' && e!.l === i.seat) intentStat.used++;
      else reject(i, kind);
    } else {
      if (kind === 'fulou' && e!.l === i.seat && e!.m === i.value) intentStat.used++;
      else if (kind === 'hule' || (kind === 'fulou' && e!.l !== i.seat)) intentStat.yielded++;
      else reject(i, `${kind} ${e?.m ?? e?.p ?? ''}`);
    }
  }
  if (kind === 'hule') {
    // 同時ロンは、あがりが1人ずつ続けて届く。ほかの出来事が来るまで待つ
    const before = ronIntents.length;
    ronIntents = ronIntents.filter((i) => i.seat !== e!.l);
    intentStat.used += before - ronIntents.length;
  } else {
    for (const i of ronIntents) reject({ ...i, kind: 'fulou', value: 'ロン' }, kind);
    ronIntents = [];
  }
  turnIntents = freshTurn;
  ronIntents = [...ronIntents, ...freshRon];
  freshTurn = [];
  freshRon = [];
}

const LINEUPS: CpuStyle[][] = [
  ['cocoa', 'chino', 'rize', 'chiya'],
  ['cocoa', 'rize', 'sharo', 'chino'],
  ['chiya', 'sharo', 'cocoa', 'rize'],
  ['chino', 'chiya', 'sharo', 'cocoa'],
];

// 確かめる仕組み自体が働くか: 牌を1枚抜いた卓は、問題として見つかること
{
  const fake: Model = { shan: { _pai: [] }, shoupai: [], he: [], defen: [], lizhibang: 0, player_id: [] };
  for (const s of 'mpsz') for (let n = 1; n <= (s === 'z' ? 7 : 9); n++) for (let i = 0; i < 4; i++) fake.shan._pai.push(s + (n === 5 && i === 0 && s !== 'z' ? 0 : n));
  checkTiles(fake, 'self-test');
  if (problems.length) throw new Error('正しい卓を問題にしてしまう: ' + problems.join(' / '));
  fake.shan._pai.pop();
  checkTiles(fake, 'self-test');
  if (problems.length !== 1) throw new Error('1枚足りない卓を見つけられない');
  problems.length = 0;
  tileChecks = 0;
}

const started = Date.now();
while (stat.hands < HANDS) {
  const lineup = LINEUPS[stat.games % LINEUPS.length];
  // 同じ卓に easy と normal を2人ずつ座らせる。並びを1周するごとに入れ替え、同じキャラが両方の強さで打つようにする
  // (全員が同じ強さだと、あがり率や放銃率は取り合いで均されて、強さの差が見えない)
  const levelOf = (id: number): CpuLevel => ((id + Math.floor(stat.games / LINEUPS.length)) % 2 ? 'normal' : 'easy');
  const players = lineup.map((w, id) => new WatchedCpu(w, levelOf(id), `${w}(${levelOf(id)}) id${id}`));
  const label = (id: number): string => `${lineup[id]}(${levelOf(id)})`;
  for (const id of [0, 1, 2, 3]) {
    if (!stat.byWho.has(label(id))) stat.byWho.set(label(id), { games: 0, hands: 0, win: 0, dealIn: 0, riichi: 0, calls: 0, score: 0 });
    stat.byWho.get(label(id))!.games++;
  }
  let steps = 0;
  let handNo = 0;
  let lastDapai = -1;
  let ronThisHand = 0;
  const game = new Game(
    players,
    (paipu) => {
      pointChecks++;
      if (sum(paipu.defen) !== 100000) fail(`終局 game${stat.games}: 点数の合計が ${sum(paipu.defen)}`);
      paipu.defen.forEach((d, id) => { stat.byWho.get(label(id))!.score += d; });
    },
    RULE,
  );
  const model = game.model as Model;
  const whoAt = (l: number): string => label(model.player_id[l]);
  game.view = {
    kaiju() {},
    say() {},
    summary() {},
    redraw() {
      // 配牌のたびに呼ばれる
      resolveIntents(null);
      if (steps > stat.maxSteps) stat.maxSteps = steps;
      steps = 0;
      handNo++;
      stat.hands++;
      ronThisHand = 0;
      for (const l of [0, 1, 2, 3]) stat.byWho.get(whoAt(l))!.hands++;
      pointChecks++;
      if (sum(model.defen) + model.lizhibang * 1000 !== 100000) fail(`game${stat.games} 局${handNo}: 点数の合計 ${sum(model.defen)} + 棒 ${model.lizhibang}`);
      checkTiles(model, `game${stat.games} 局${handNo} 配牌`);
    },
    update(paipu?: Record<string, { l: number; p?: string; m?: string; baojia?: number; name?: string }>) {
      if (!paipu) return;
      // ドラが増えた知らせには返事が無く、返事とその結果のあいだに挟まることがあるので、照らし合わせに使わない
      if (!paipu.kaigang) resolveIntents(paipu as Ev);
      steps++;
      if (steps > 400) {
        fail(`game${stat.games} 局${handNo}: 手数が 400 を超えた`);
        throw new Error('stall');
      }
      const where = `game${stat.games} 局${handNo} ${Object.keys(paipu)[0]}`;
      if (paipu.dapai) {
        lastDapai = paipu.dapai.l;
        if (paipu.dapai.p!.endsWith('*')) { stat.riichi++; stat.byWho.get(whoAt(paipu.dapai.l))!.riichi++; }
      }
      if (paipu.fulou) {
        stat.calls++;
        stat.byWho.get(whoAt(paipu.fulou.l))!.calls++;
        if (/\d{4}/.test(paipu.fulou.m!.replace(/[+=-]/g, ''))) stat.kan++;
      }
      if (paipu.gang) stat.kan++;
      if (paipu.hule) {
        stat.win++;
        stat.byWho.get(whoAt(paipu.hule.l))!.win++;
        if (paipu.hule.baojia == null) stat.tsumo++;
        else {
          stat.ron++;
          ronThisHand++;
          if (ronThisHand === 2) stat.multiRon++;
          if (ronThisHand === 1) stat.byWho.get(whoAt(paipu.hule.baojia))!.dealIn++;
        }
        return; // あがった牌は、捨て牌と手牌の両方に入るので、ここでは数えない
      }
      if (paipu.pingju) {
        stat.draw++;
        const n = paipu.pingju.name || '荒牌平局';
        stat.drawNames.set(n, (stat.drawNames.get(n) ?? 0) + 1);
        return;
      }
      checkTiles(model, where);
      void lastDapai;
    },
  };
  try {
    game.do_sync();
    resolveIntents(null);
  } catch (e) {
    fail(`game${stat.games} 局${handNo}: 例外 ${(e as Error).stack?.split('\n').slice(0, 3).join(' / ')}`);
  }
  stat.games++;
}

const pct = (a: number, b: number): string => `${((a / Math.max(1, b)) * 100).toFixed(1)}%`;
console.log(`東風戦 ${stat.games} 回 / ${stat.hands} 局 / ${((Date.now() - started) / 1000).toFixed(1)} 秒`);
console.log(`あがり ${stat.win}(ツモ ${stat.tsumo}、ロン ${stat.ron}、同時ロン ${stat.multiRon} 回)、流局 ${stat.draw}: ${[...stat.drawNames].map(([k, v]) => `${k} ${v}`).join('、')}`);
console.log(`牌の数を確かめた回数 ${tileChecks}、点数の合計を確かめた回数 ${pointChecks}`);
console.log(`リーチ ${stat.riichi}、鳴き ${stat.calls}、カン ${stat.kan}、1局の最大手数 ${stat.maxSteps}`);
console.log(`相手の返事 ${intentStat.asked}: そのとおり使われた ${intentStat.used}、鳴きをほかの人に譲った ${intentStat.yielded}、使われなかった ${intentStat.rejected}`);
if (intentStat.rejected) fail(`相手の返事が使われなかった: ${intentStat.rejected} 回。例: ${rejectedSamples.join(' / ')}`);
if (intentStat.asked !== intentStat.used + intentStat.yielded + intentStat.rejected) fail('返事の数え漏れがある');
{
  const lv = { easy: { hands: 0, win: 0, dealIn: 0, score: 0, games: 0 }, normal: { hands: 0, win: 0, dealIn: 0, score: 0, games: 0 } };
  for (const [k, v] of stat.byWho) {
    const t = lv[k.includes('(normal)') ? 'normal' : 'easy'];
    t.hands += v.hands; t.win += v.win; t.dealIn += v.dealIn; t.score += v.score; t.games += v.games;
  }
  for (const [k, t] of Object.entries(lv)) console.log(`強さ ${k}: あがり率 ${pct(t.win, t.hands)}、放銃率 ${pct(t.dealIn, t.hands)}、平均の持ち点 ${Math.round(t.score / Math.max(1, t.games))}`);
}
console.log('キャラ(強さ)       局数   あがり率  放銃率  リーチ率  鳴き/局  平均の持ち点');
for (const [k, v] of [...stat.byWho].sort()) {
  console.log(`${k.padEnd(18)} ${String(v.hands).padStart(5)}  ${pct(v.win, v.hands).padStart(7)}  ${pct(v.dealIn, v.hands).padStart(6)}  ${pct(v.riichi, v.hands).padStart(7)}  ${(v.calls / Math.max(1, v.hands)).toFixed(2).padStart(7)}  ${Math.round(v.score / Math.max(1, v.games)).toString().padStart(10)}`);
}
if (problems.length) {
  console.log('\n問題:');
  for (const p of problems) console.log('  ' + p);
  process.exit(1);
}
console.log('\n問題なし: 止まらず、牌の数と点数の合計はずっと合っていた');
