// 例題の配牌をシナリオからそのまま取り、本文の点数をフリー対局と同じルールで確かめる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shoupai, Util } from '@kobalab/majiang-core';
import { CHAPTERS } from '../src/scenario';
import { matchRule } from '../src/match/rules';

function actions(chapter, scene) {
  const script = CHAPTERS.find(ch => ch.id === chapter).script;
  const start = script.findIndex(c => c.t === 'scene' && c.id === scene);
  assert.ok(start >= 0, chapter + ' / ' + scene);
  const end = script.findIndex((c, i) => i > start && c.t === 'scene');
  return script.slice(start, end < 0 ? undefined : end).filter(c => c.t === 'three');
}

test('応用4の例と練習で、チーするとピンフが消え、タンヤオと三色同順で合計2翻になる', () => {
  const param = Util.hule_param({ rule: matchRule(), menfeng: 1, baopai: ['z1'] });
  for (const scene of ['kuisagari', 'test']) {
    const tiles = actions('adv4', scene).find(c => c.act === 'lay').args.rows[0].filter(p => p !== '_');
    const ron = tiles.pop() + '+';
    const hand = new Shoupai(tiles);
    const closed = Util.hule(hand, ron, param);
    assert.equal(closed.fanshu, 4);
    assert.ok(closed.hupai.some(y => y.name === '平和'));
    const [a, b, c] = tiles;
    const meld = a + '-' + b[1] + c[1];
    const open = Shoupai.fromString(new Shoupai(tiles.slice(3)).toString() + ',' + meld);
    const result = Util.hule(open, ron, param);
    assert.equal(result.fanshu, 2);
    assert.deepEqual(result.hupai.map(y => y.name).sort(), ['三色同順', '断幺九']);
  }
});

test('応用5のオーラスで、ダマ・リーチ・赤5の有無で変わる点数を照合する', () => {
  for (const [scene, index, waits, riichi, ron, tsumo] of [
    ['oorasu', 0, ['s2', 's5'], true, 3900, 5200],
    ['oorasu', 1, ['s2', 's5'], true, 7700, 8000],
    ['dama', 0, ['s4', 's7'], false, 2000, 2700],
    ['pracOorasu', 0, ['s4', 's7'], true, 3900, 5200],
    ['pracOorasu', 1, ['s4', 's7'], true, 7700, 8000],
  ]) {
    const board = actions('adv5', scene);
    const { hand, dealer } = board.filter(c => c.act === 'deal')[index].args;
    const baopai = board.filter(c => c.act === 'dora')[index].args.code;
    const param = Util.hule_param({ rule: matchRule(), menfeng: (4 - dealer) % 4, baopai, lizhi: +riichi });
    const sp = new Shoupai(hand);
    assert.deepEqual(Util.tingpai(sp), waits, scene);
    for (const tile of waits) {
      assert.equal(Util.hule(sp, tile + '=', param).defen, ron, scene + ' ロン ' + tile);
      assert.equal(Util.hule(sp.clone().zimo(tile), null, param).defen, tsumo, scene + ' ツモ ' + tile);
    }
  }
});

// どちらの対局も鳴きなし。実際のツモ・打牌を順にたどり、リーチ直後の一発も区別する。
for (const [chapter, name, expected] of [
  ['ch9', '卒業対局', [30, 7, 18000]],
  ['adv5', '締めの一局', [20, 5, 8000]],
]) {
  test(name + 'の符・翻・点数とリーチ棒の受け渡しを照合する', () => {
    let sp, ron = null, menfeng, baopai, fubaopai, riichi = false, first = false;
    let scores = [25000, 25000, 25000, 25000], result;
    const bets = new Set(), returned = new Set();
    const river = [];
    for (const c of CHAPTERS.find(ch => ch.id === chapter).script) {
      if (c.t !== 'three') continue;
      const a = c.args;
      if (c.act === 'field') { sp = null; baopai = fubaopai = null; }
      if (c.act === 'scores') {
        if (!sp) scores = a.values.slice();
        else result = a.values;
      }
      if (c.act === 'deal') {
        sp = new Shoupai(a.hand);
        menfeng = (4 - a.dealer) % 4;
      }
      if (!sp) continue;
      if (c.act === 'dora') baopai = a.code;
      if (c.act === 'uradora') fubaopai = a.code;
      if (c.act === 'draw' && a.seat === 0) sp.zimo(a.code);
      if (c.act === 'discard') {
        river[a.seat] = a.code;
        if (a.seat === 0) {
          sp.dapai(a.code);
          first = bets.has(0) && !riichi;
          riichi = bets.has(0);
        }
      }
      if (c.act === 'riichi') { bets.add(a.seat); scores[a.seat] -= 1000; }
      if (c.act === 'ron') ron = river[a.from] + ['', '+', '=', '-'][a.from];
      if (c.act === 'riichiBack') {
        assert.equal(a.to ?? a.seat, 0);
        returned.add(a.seat);
      }
    }
    const param = Util.hule_param({
      rule: matchRule(), menfeng, baopai, fubaopai, lizhi: +riichi, yifa: first, lizhibang: bets.size,
    });
    const win = Util.hule(sp, ron, param);
    assert.deepEqual([win.fu, win.fanshu, win.defen], expected);
    assert.deepEqual(returned, bets);
    assert.equal(bets.size, 2);
    if (chapter === 'adv5') {
      // シナリオは主人公から右回り、点数計算は東家からの席順。
      assert.deepEqual(result, scores.map((score, i) => score + win.fenpei[(i + menfeng) % 4]));
      assert.deepEqual(result, [35000, 18000, 15000, 32000]);
    }
  });
}
