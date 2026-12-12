// タイトルの6項目を実際に押し、未保存・保存済み・保存不可の各表示を確認する。
import assert from 'node:assert/strict';

export default async function (page, shot) {
  const ready = async () => {
    await page.waitForSelector('#title.on .tb-screen');
    await page.evaluate(async () => {
      await Promise.all([...document.querySelectorAll('.tb-screen img')].map(img => img.decode()));
      await document.fonts.ready;
    });
  };
  await ready();
  const suffix = await page.evaluate(() => window.__lite ? '-lite' : '');
  const files = await page.locator('.tb-screen img').evaluateAll(images => images.map(img => img.getAttribute('src')));
  assert.deepEqual(files, ['poster', 'logo'].map(file => 'props/title-b/' + file + suffix + '.webp'));
  const web = await page.evaluate(() => document.documentElement.dataset.build === 'web');
  assert.equal(await page.locator('.tb-web').count(), Number(web));
  assert.equal(await page.locator('.tb-menu button').count(), 6);
  assert.equal(await page.isDisabled('#tCont'), true);
  await shot('01-title');
  for (const [button, heading] of [['tChap', '章セレクト'], ['tFree', 'フリー対局'], ['tGloss', '役一覧・用語集'], ['tSet', '設定']]) {
    await page.click('#' + button);
    await page.waitForSelector('#overlay.on #pClose');
    assert.equal(await page.textContent('#overlay h2'), heading);
    if (button === 'tSet' && web) assert.ok(await page.isVisible('[data-tab="dev"]'));
    await page.click('#pClose');
    assert.equal(await page.isDisabled('#tCont'), true);
  }
  const fontOk = await page.evaluate(() => document.fonts.check('800 40px "M PLUS 1"', 'まーじゃん萬'));
  console.log('font loaded:', fontOk);
  await page.click('#tNew');
  await page.waitForSelector('#nameInput');
  await page.fill('#nameInput', '俺');
  await shot('02-name');
  await page.click('#nOk');
  // 表示速度にかかわらず1文ずつ進め、オープニングの途中で保存する。
  await page.waitForSelector('#msgNext.on');
  await shot('03-op1');
  for (const name of ['04-op2', '05-op3']) {
    const at = await page.evaluate(() => window.__game.save.progress.at);
    await page.keyboard.press('Enter');
    await page.waitForFunction(previous => window.__game.save.progress.at !== previous, at);
    await page.waitForSelector('#msgNext.on');
    await shot(name);
  }
  const before = await page.evaluate(() => window.__game.save.progress);
  assert.equal(before.chapter, 'op');
  await page.click('#btnMenu');
  await page.click('#mTitle');
  await ready();
  assert.equal(await page.isEnabled('#tCont'), true);
  await page.mouse.move(1, 1);
  await shot('06-title-saved');
  await page.reload();
  await ready();
  await page.click('#tCont');
  await page.waitForSelector('#msgNext.on');
  assert.deepEqual(await page.evaluate(() => window.__game.save.progress), before);
  assert.equal(await page.evaluate(() => window.__game.save.name), '俺');
  await page.click('#btnMenu');
  await page.click('#mTitle');
  await ready();

  // このページの保存可否の確認だけ失敗させる。既存のセーブは残っている。
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === 'cocoa-mahjong-probe') throw new DOMException('保存不可', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  await page.reload();
  await ready();
  assert.match(await page.textContent('.tb-notice .notes'), /保存ができません/);
  assert.equal(await page.locator('.tb-notice .notes').count(), 1);
  assert.ok(await page.evaluate(() => document.querySelector('.tb-notice').getBoundingClientRect().bottom <
    document.querySelector('.tb-menu').getBoundingClientRect().top));
  assert.ok(await page.isEnabled('#tCont'));
  await shot('07-title-notice');
  console.log('タイトルの6項目、再開、保存警告を確認', files, web ? '確認版' : '通常版');
}
