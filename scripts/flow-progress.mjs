// 章を飛ばしたときの役一覧と、起動後に自動セーブが失敗したときの表示。
import assert from 'node:assert/strict';

export default async function (page) {
  const checklist = [
    [[], 0, false, false],
    [['adv4'], 8, true, false],
    [['adv5'], 7, false, true],
    [['ch4', 'adv5'], 11, false, true],
    [['ch7', 'adv4'], 16, true, false],
    [['ch4', 'ch7', 'adv4', 'adv5'], 27, true, true],
  ];
  const results = [];
  for (const [cleared] of checklist) {
    const words = await page.evaluate(cleared => {
      const g = window.__game;
      g.save.cleared = cleared;
      g.openGlossary('yaku');
      const names = Array.from(document.querySelectorAll('#overlay .term .w'), e => e.textContent);
      document.querySelector('#pClose').click();
      return names;
    }, cleared);
    results.push([cleared, words.length, words.includes('サンアンコー'), words.includes('一発')]);
  }

  // 起動時の小さな書き込みは成功していても、本体が容量制限で失敗する場合がある。
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    window.restoreStorage = () => { Storage.prototype.setItem = original; };
    Storage.prototype.setItem = function (k, v) {
      if (k === 'cocoa-mahjong-save-v1') throw new DOMException('容量不足', 'QuotaExceededError');
      return original.call(this, k, v);
    };
    window.__game.save.settings.textSpeed = 3;
    void window.__game.startChapter('op');
  });
  await page.waitForSelector('#msgNext.on');
  await page.click('#btnMenu');
  const note = await page.textContent('#overlay .hint');
  console.log('章別の役一覧', JSON.stringify(results), '書き込み失敗時', note);
  assert.deepEqual(results, checklist, 'クリアした章の役だけを表示する');
  assert.match(note, /保存できません|保存に失敗/);

  await page.evaluate(() => window.restoreStorage());
  await page.click('#pClose');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('cocoa-mahjong-save-v1'))?.progress?.chapter === 'op');
  await page.click('#btnMenu');
  assert.match(await page.textContent('#overlay .hint'), /保存されています/);

  // 別タブでクリアと対局記録が増えたあと、このタブの古いセーブを自動保存しようとする。
  await page.click('#pClose');
  const latest = await page.evaluate(() => {
    const key = 'cocoa-mahjong-save-v1';
    const data = JSON.parse(localStorage.getItem(key));
    data.cleared.push('ch9');
    data.records.games++;
    const text = JSON.stringify(data);
    localStorage.setItem(key, text);
    return { text, at: window.__game.save.progress.at };
  });
  await page.waitForSelector('#msgNext.on');
  await page.keyboard.press('Enter');
  await page.waitForFunction(i => window.__game.save.progress.at !== i, latest.at);
  await page.click('#btnMenu');
  assert.ok(await page.evaluate(text => localStorage.getItem('cocoa-mahjong-save-v1') === text, latest.text),
    '他のタブで更新されたセーブを上書きしない');
  assert.match(await page.textContent('#overlay .hint'), /別のタブ|ほかのタブ/);
}
