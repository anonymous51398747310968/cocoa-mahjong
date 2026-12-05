export default async function (page, shot) {
  await page.click('#tSet');
  await page.waitForTimeout(300);
  await page.click('[data-seg="assist"] button[data-v="0"]');
  await shot('m1-settings');
  await page.click('#pClose');
  await page.evaluate(() => { const g = window.__game; g.save.name = 'ゆうき'; g.save.settings.textSpeed = 3; void g.startChapter('ch1', 'sou'); });
  await page.waitForTimeout(2500);
  await shot('m2-resume-sou');
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(350); }
  await page.waitForTimeout(600);
  await shot('m3-bird-noassist');
  await page.click('#btnLog');
  await page.waitForTimeout(300);
  await shot('m4-log');
  await page.click('#pClose');
  await page.click('#btnMenu');
  await page.waitForTimeout(200);
  await page.click('#mGloss');
  await page.waitForTimeout(300);
  await shot('m5-glossary');
  await page.click('#pClose');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(500);
  await shot('m6-small');
  await page.setViewportSize({ width: 1920, height: 1080 });
  // タイトルへ戻り、つづきからが有効になっているか
  await page.click('#btnMenu');
  await page.click('#mTitle');
  await page.waitForTimeout(400);
  const cont = await page.evaluate(() => !document.getElementById('tCont').disabled);
  const prog = await page.evaluate(() => JSON.stringify(window.__game.save.progress));
  console.log('continue enabled:', cont, 'progress:', prog);
  await page.click('#tChap');
  await page.waitForTimeout(300);
  await shot('m7-chapters');
  await page.click('#pClose');
  await page.click('#tCont');
  await page.waitForTimeout(2500);
  await shot('m8-continued');
}
