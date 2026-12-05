export default async function (page, shot) {
  await shot('01-title');
  const fontOk = await page.evaluate(() => document.fonts.check('800 40px "M PLUS 1p"', 'まーじゃん萬'));
  console.log('font loaded:', fontOk);
  await page.click('#tNew');
  await page.waitForSelector('#nameInput');
  await page.fill('#nameInput', 'ゆうき');
  await shot('02-name');
  await page.click('#nOk');
  await page.waitForTimeout(1500);
  await shot('03-op1');
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
  await shot('04-op2');
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
  await shot('05-op3');
}
