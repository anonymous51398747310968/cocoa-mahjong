import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../src/scenario';
import { n, scene, quiz, choice, pick, cocoa } from '../src/script';
import { storyIndex, alignProgress } from '../src/progress';
import { CALL_GROUPS, YAKU_HAN, YAKU_IDS } from '../src/glossary';
import { yakuDescription } from '../src/match/yaku';
import { YAKU_ORDER } from '../src/match/records';

const chapter = (...script) => ({ id: 'test', title: '', script: [scene('s'), ...script] });
function saved(ch, at) {
  const key = storyIndex(ch).get('test:' + at);
  assert.ok(key);
  return { progress: { chapter: 'test', scene: 's', at, anchor: key }, read: { [key]: 1 } };
}

test('台詞・クイズ・牌選択・会話の前に1行足しても、再開位置と既読が一致する', () => {
  const cmds = [n('一行目'), cocoa('次へ'), quiz(['◎はい', 'いいえ'], [n('補足')]), pick('選ぶ', ['s3'], []), choice(['返事', [n('返答')]])];
  const ch = chapter(...cmds), next = chapter(n('新しい行'), ...cmds);
  for (let i = 1; i <= cmds.length; i++) {
    const data = saved(ch, i);
    alignProgress(data, [next]);
    assert.equal(data.progress.at, i + 1);
    assert.equal(data.read[storyIndex(next).get('test:' + (i + 1))], 1);
    assert.ok(!data.read[storyIndex(next).get('test:1')]);
  }
  assert.equal(storyIndex(ch).get('test:5.0.0'), storyIndex(next).get('test:6.0.0'));
  assert.equal(storyIndex(ch).get('test:3.h.0'), storyIndex(next).get('test:4.h.0'));
});

test('同じ台詞が複数、別の場面に移動、保存した問題が削除された場合は場面先頭に戻す', () => {
  for (const ch of [chapter(n('同じ'), n('同じ')), chapter(n('別'), scene('other'), n('同じ'))]) {
    const data = saved(chapter(n('同じ')), 1);
    alignProgress(data, [ch]);
    assert.equal(data.progress.at, undefined);
    assert.equal(data.progress.scene, 's');
  }
  const q = saved(chapter(quiz(['◎A', 'B'], [])), 1);
  alignProgress(q, [chapter(n('別の台詞'))]);
  assert.equal(q.progress.at, undefined);
});

test('改行や強調の調整では同じ位置に戻り、書き直した文はスキップしない', () => {
  const data = saved(chapter(cocoa('まずはピンフ！')), 1);
  const formatted = chapter(n('導入'), cocoa('まずは\n*ピンフ*！'));
  alignProgress(data, [formatted]);
  assert.equal(data.progress.at, 2);
  const revised = chapter(n('導入'), cocoa('まずはタンヤオ！'));
  alignProgress(data, [revised]);
  assert.equal(data.progress.at, undefined);
  assert.equal(data.progress.anchor, undefined);
  assert.ok(!data.read[storyIndex(revised).get('test:2')]);
});

test('全章で保存位置の目印が重複せず、現在の入力待ちすべてに対応する', () => {
  for (const ch of CHAPTERS) {
    const idx = storyIndex(ch);
    for (const [i, c] of ch.script.entries()) {
      if (['say', 'choice', 'pick', 'quiz'].includes(c.t)) assert.ok(idx.get(ch.id + ':' + i), ch.id + ':' + i);
    }
  }
});

test('従来の確認版のセーブと既読を移し、今回の新しい問題を飛ばさず、再読み込みでも二重補正しない', () => {
  const data = { progress: { chapter: 'adv5', scene: 'oorasu', at: 159 }, read: { 'adv5:159': 1 } };
  for (let i = 0; i < 2; i++) {
    alignProgress(data, CHAPTERS);
    const ch = CHAPTERS.find(c => c.id === 'adv5');
    const idx = storyIndex(ch);
    assert.match(ch.script[data.progress.at].text, /30900.*29100/);
    assert.ok(data.progress.anchor);
    assert.equal(data.read[idx.get('adv5:' + data.progress.at)], 1);
    assert.equal(ch.script[data.progress.at - 1].t, 'quiz');
    assert.ok(!data.read[idx.get('adv5:' + (data.progress.at - 1))]);
  }
});

test('鳴きと翻の表は12役を一度ずつ扱い、各役の翻数と対応する', () => {
  const all = CALL_GROUPS.flatMap(g => Object.keys(g.roles));
  assert.deepEqual(all.sort(), [...YAKU_IDS].sort());
  assert.equal(YAKU_HAN.pinfu, '1翻・門前のみ');
  assert.equal(YAKU_HAN.tanyao, '1翻(鳴いても1翻)');
  assert.equal(YAKU_HAN.sanshoku, '2翻(鳴くと1翻)');
  assert.equal(YAKU_HAN.chinitsu, '6翻(鳴くと5翻)');
});

test('記録の全役・風牌・ボーナス牌に、結果から読める説明がある', () => {
  for (const name of [...YAKU_ORDER, '自風 東', '場風 南', 'ドラ', '赤ドラ', '裏ドラ']) {
    assert.ok(yakuDescription(name), name);
  }
  assert.match(yakuDescription('一発'), /1巡/);
  assert.match(yakuDescription('平和'), /両面待ち/);
  assert.match(yakuDescription('国士無双十三面'), /13/);
});