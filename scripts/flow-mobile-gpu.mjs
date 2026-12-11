// PHONE=1 VIEWPORT=390x844: 実際のタイトル・名前入力を通り、3D が要るときだけ作ることを確認する。
import assert from 'node:assert/strict';

export default async function (page) {
  const buffers = () => page.evaluate(() => {
    const { table } = window.__game;
    const { width, height } = table.renderer.domElement;
    return { width, height, env: !!table.scene3d.environment, lite: window.__lite };
  });
  const title = await buffers();
  console.log('title:', title);
  assert.equal(title.lite, true, 'PHONE=1 で実行する');
  assert.equal(title.env, false, 'タイトルで3D用の環境光を作らない');
  assert.ok(title.width <= 300 && title.height <= 150, 'タイトルでは卓の大きなバッファを作らない');
  await page.locator('#tNew').tap();
  await page.locator('#nameInput').tap();
  await page.setViewportSize({ width: 390, height: 420 });
  await page.waitForTimeout(400);
  assert.deepEqual(await buffers(), title, '名前入力で3Dバッファが変わらない');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#msg.on');
  assert.deepEqual(await buffers(), title, '最初の会話も3Dが不要');
  // 卓を出す入口では最初の描画に間に合い、影や立体表示が戻る。
  await page.evaluate(() => {
    window.__game.table.active = true;
    window.__game.table.drawNext();
  });
  await page.waitForFunction(() => !!window.__game.table.scene3d.environment && window.__game.table.renderer.info.render.calls > 0);
  const table = await buffers();
  console.log('first 3D frame:', table);
  assert.ok(table.width > 300 && table.height > 150, '卓は実際に描かれる');
  assert.ok(table.width <= Math.round(390 * 16 / 9 * 1.5) && table.height <= 585, 'スマホの3D描画は倍率1.5まで');
}
