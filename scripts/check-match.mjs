// 乱数に任せると見落とす分岐を、打ち手が実際に受け取る通知で確認する。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CpuPlayer } from '../src/match/cpu';
import { matchRule } from '../src/match/rules';
import { HumanSeat } from '../src/match/seat';
import { AssistUi } from '../src/match/assist-ui';
import { save } from '../src/state';
import { Shoupai } from '@kobalab/majiang-core';
import { adviseCall, yakuHints } from '../src/match/assist';
import './check-lessons.mjs';
import './check-progress.mjs';

function deal(who, hand) {
  const player = typeof who === 'string' ? new CpuPlayer(who, 'normal', () => 0.99) : who;
  player.action({ kaiju: { id: 0, qijia: 0, player: ['A', 'B', 'C', 'D'], title: '', rule: matchRule() } });
  player.action({ qipai: {
    zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, baopai: 'z5',
    defen: [25000, 25000, 25000, 25000], shoupai: [hand, '', '', ''],
  } });
  return player;
}

test('普段はロンできない手でも、河底でロンを選べる間は「役なし」と出さない', async t => {
  const before = save.settings.assistLevel;
  t.after(() => { save.settings.assistLevel = before; });
  save.settings.assistLevel = 'light';
  let info, call;
  const seat = deal(new HumanSeat(async event => { call = event.call; }), 'm12378p11155s789');
  const ui = new AssistUi({
    ctx: () => seat.assistCtx(),
    hud: { setInfo(html) { info = html; }, markActs() {}, showAdvice() {}, setAskVisible() {}, setTags() {} },
  });
  seat.assistCtx().board.shan.paishu = 1;
  ui.refresh();
  assert.match(info, /ロンはできません/);
  seat.action({ zimo: { l: 3, p: '' } });
  await new Promise(resolve => seat.action({ dapai: { l: 3, p: 'm9' } }, resolve));
  assert.equal(call?.ron, true);
  assert.equal(call.ronTile, 'm9-');
  ui.offer(call);
  assert.doesNotMatch(info, /フリテン|役なし|ロンはできません/);
  ui.refresh();
  assert.doesNotMatch(info, /フリテン|役なし|ロンはできません/);
  ui.endOffer();
  ui.refresh();
  assert.match(info, /フリテン/);
});

function reply(player, event) {
  const replies = [];
  player.action(event, r => replies.push(r));
  assert.equal(replies.length, 1);
  return replies[0];
}

test('ポン直後はトイトイを候補に残し、チーした場合や組が足りない場合は除く', () => {
  const candidates = (hand, call) => yakuHints({
    board: { zhuangfeng: 0 }, seat: 0, shoupai: Shoupai.fromString(hand).fulou(call),
  }).map(y => y.name);
  assert.ok(candidates('m119p229s33788z55', 'z555-').includes('トイトイ'));
  assert.ok(!candidates('m119p229s33788z55', 's6-78').includes('トイトイ'));
  assert.ok(!candidates('m119p229s34578z55', 'z555-').includes('トイトイ'));
});

for (const [who, expected] of [['chino', 'm5'], ['cocoa', 'm5*']]) {
  test('通常の5で同じ待ちにできる場合は赤5を残す（' + who + '）', () => {
    const cpu = deal(who, 'm4056p123s678z114');
    assert.deepEqual(reply(cpu, { zimo: { l: 0, p: 'z4' } }), { dapai: expected });
  });
}

test('リーチ後は普通の5を持っていても、赤5しか捨てられなければツモ切る', () => {
  const cpu = deal('cocoa', 'm456p123s678z1144*');
  assert.deepEqual(reply(cpu, { zimo: { l: 0, p: 'm0' } }), { dapai: 'm0_' });
});

for (const [tile, expected] of [['m1', undefined], ['m4', { fulou: 'm234-' }]]) {
  test('タンヤオ狙いの23萬で上家の' + tile + 'を鳴くか判断する', () => {
    const cpu = deal('rize', 'm238p234567s3388');
    cpu.action({ zimo: { l: 3, p: '' } });
    // 8萬を切ったあとの3索・8索待ち。123萬は両方役なし、234萬なら両方タンヤオ。
    assert.deepEqual(reply(cpu, { dapai: { l: 3, p: tile } }), expected);
  });
}

test('オーラスではロンの相手・本場・リーチ棒まで含む点差を示す。見逃しは勧めない', () => {
  const board = {
    jushu: 3, zhuangfeng: 0, changbang: 0, lizhibang: 1, player_id: [3, 0, 1, 2],
    defen: [33000, 26000, 22000, 18000], shan: { baopai: ['z1'], paishu: 28 },
  };
  const ctx = { board, shoupai: Shoupai.fromString('m234567p345s3466*'), seat: 2, rule: matchRule() };
  function check(ronTile, reason, text) {
    const advice = adviseCall(ctx, { ron: true, ronTile, chi: [], pon: [], kan: [] }, []);
    assert.equal(advice.pick, 'ron');
    assert.equal(advice.reason, reason);
    assert.match(advice.text, text);
  }
  check('s2-', 'ronLead', /1800点差/);
  check('s2+', 'ronShort', /2100点差/);
  ctx.doubleRiichi = true;
  check('s2+', 'ronLead', /1700点差/);
  ctx.doubleRiichi = false;
  board.changbang = 2;
  check('s2+', 'ronShort', /1500点差/);
  board.defen = [31500, 26000, 23500, 18000];
  check('s2+', 'ronTie', /同点/);
  check(undefined, 'ron', /ロン/);
  ctx.rule = matchRule('hanchan');
  check('s2+', 'ron', /ロン/);
  board.zhuangfeng = 1;
  check('s2+', 'ronTie', /同点/);
  board.jushu = 2;
  check('s2+', 'ron', /ロン/);
});

test('誰も鳴いていない最初の捨て牌でリーチするとダブルリーチとして数える。次の局には持ち越さない', () => {
  const seat = deal(new HumanSeat(async () => {}), 'm234567p345s3466');
  seat.action({ zimo: { l: 0, p: 'z1' } });
  seat.action({ dapai: { l: 0, p: 'z1_*' } });
  assert.equal(seat.assistCtx().doubleRiichi, true);
  deal(seat, 'm234567p345s3466');
  assert.equal(seat.assistCtx().doubleRiichi, false);
});
