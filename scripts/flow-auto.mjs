const text = (page) => page.evaluate(() => document.getElementById('msgText').textContent);
export default async function (page, shot) {
  await page.click('#tNew');
  await page.fill('#nameInput', '俺');
  await page.click('#nOk');
  await page.evaluate(() => { window.__game.save.settings.textSpeed = 2; });
  await page.waitForTimeout(1500);
  const t0 = await text(page);
  await page.click('#btnAuto');
  const seen = new Set([t0]);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(500); seen.add(await text(page)); if (await page.evaluate(() => document.querySelectorAll('#choices .choice').length)) break; }
  console.log('auto: messages seen before first choice =', seen.size, '(expect 6)');
  await page.click('#choices .choice:nth-child(2)');
  await page.waitForTimeout(300);
  // 非表示(右クリック) → クリックで戻る
  await page.click('#btnAuto');
  await page.mouse.click(600, 400, { button: 'right' });
  await page.waitForTimeout(350);
  const hid = await page.evaluate(() => getComputedStyle(document.getElementById('msg')).opacity);
  await page.mouse.click(600, 400);
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => getComputedStyle(document.getElementById('msg')).opacity);
  console.log('hide: opacity hidden =', hid, ', after click =', back);
  // タイトルへ戻って最初から。既読スキップで最初の選択肢まで一気に進むか
  await page.click('#btnMenu'); await page.click('#mTitle');
  await page.click('#tNew'); await page.click('#nOk');
  await page.waitForTimeout(1200);
  await page.click('#btnSkip');
  let ms = 0;
  for (; ms < 8000; ms += 200) { await page.waitForTimeout(200); if (await page.evaluate(() => document.querySelectorAll('#choices .choice').length)) break; }
  console.log('skip: reached first choice in', ms, 'ms; skip still on =', await page.evaluate(() => window.__game.novel.skip));
  await page.click('#choices .choice:nth-child(1)');
  await page.waitForTimeout(600);
  // 1つ目の選択肢の先は未読なので、スキップしても止まるはず
  await page.click('#btnSkip');
  await page.waitForTimeout(1500);
  console.log('skip on unread: text =', await text(page), '| skip =', await page.evaluate(() => window.__game.novel.skip));
}
