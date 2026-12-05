export default async function (page, shot) {
  await page.evaluate(() => { const g = window.__game; g.save.name = 'ゆうき'; g.save.settings.textSpeed = 3; void g.startChapter('ch1', 'table'); });
  for (let i = 0; i < 200; i++) {
    const t = await page.evaluate(() => document.getElementById('msgText').textContent);
    if (t.includes('ある形にそろえた')) break;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(800);
  await shot('table');
}
