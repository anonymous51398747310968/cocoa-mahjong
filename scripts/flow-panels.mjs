export default async function (page, shot) {
  await page.waitForTimeout(1600);
  await shot('p0-title');
  await page.click('#tSet'); await page.waitForTimeout(500); await shot('p1-settings'); await page.click('#pClose');
  await page.click('#tGloss'); await page.waitForTimeout(500); await shot('p2-gloss'); await page.click('#pClose');
  await page.click('#tChap'); await page.waitForTimeout(500); await shot('p3-chapters');
  // まだ開いていない章を押すと出る、開くかどうかを聞く画面(「やめる」で章セレクトへ戻る)
  await page.click('#overlay [data-ch="ch3"]'); await page.waitForTimeout(400); await shot('p3b-unlock'); await page.click('#pClose'); await page.waitForTimeout(300);
  await page.click('#pClose');
  await page.click('#tNew'); await page.waitForTimeout(500); await page.fill('#nameInput', '俺'); await shot('p4-name'); await page.click('#nOk');
  await page.evaluate(() => { window.__game.save.settings.textSpeed = 3; });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(450); }
  await shot('p5-cafe');
  await page.click('#btnMenu'); await page.waitForTimeout(500); await shot('p6-menu'); await page.click('#pClose');
  await page.click('#btnLog'); await page.waitForTimeout(500); await shot('p7-log'); await page.click('#pClose');
}
