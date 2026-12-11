// タイトル → はじめから → 名前 → オープニングを実際に操作し、まだ出ない立ち絵をスマホが読まないことを確かめる。
// PHONE=1 VIEWPORT=390x844 node scripts/shot.mjs dist/index.html x ./flow-lite-assets.mjs
// PHONE を外して同じ流れを走らせると、PC の章先読みを確かめる。
import assert from 'node:assert/strict';

export default async function (page) {
  const requested = new Set();
  page.on('request', (req) => {
    const path = new URL(req.url()).pathname;
    if (/\/assets\/characters\//.test(path)) requested.add(path.split('/').pop());
  });
  // shot.mjs の初期表示より前からの要求も含めるため、計測開始後に開き直す。
  await page.reload();
  await page.locator('#tNew').waitFor();
  const lite = await page.evaluate(() => window.__lite);
  assert.equal(lite, !!process.env.PHONE);
  await page.locator('#tNew').click();
  await page.locator('#nameInput').waitFor();
  if (!lite) {
    assert.ok([...requested].some((s) => s.startsWith('rize')), 'PCはタイトルで章を先読みする');
    return;
  }
  assert.deepEqual([...requested], [], 'スマホのタイトル・名前入力で立ち絵を読まない');
  await page.evaluate(() => { window.__game.save.settings.textSpeed = 3; });
  await page.locator('#nOk').click();
  for (const line of ['木組みの街', '今日もいつもの席']) {
    await page.waitForFunction((text) => document.querySelector('#msgNext.on') && document.querySelector('#msgText').textContent.includes(text), line);
    assert.deepEqual([...requested], [], '冒頭のナレーションで立ち絵を読まない');
    await page.locator('#msgNext').click();
  }
  await page.waitForFunction(() =>
    ['#chars img', '#msgIcon img'].every((selector) => {
      const im = document.querySelector(selector);
      return im?.complete && im.naturalWidth > 0 && /cocoa_smile\.webp$/.test(im.src);
    }));
  assert.deepEqual([...requested], ['cocoa_smile.webp'], '最初のココアの台詞で使う小さい絵だけを読む');
}
