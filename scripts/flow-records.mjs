// フリー対局の準備の画面(卒業前のココアの一言)と、記録の画面を撮る動作確認。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-records.mjs
export default async function (page, shot) {
  const fail = (msg) => {
    console.log('NG:', msg);
    throw new Error(msg);
  };
  // 記録が空のとき
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(500);
  const say = await page.evaluate(() => document.querySelector('.fs-cocoa .say')?.textContent ?? null);
  console.log('ココアの一言:', say);
  if (!say || !say.includes('先に特訓しない？')) fail('卒業前なのに、ココアの一言が無い');
  const fits = await page.evaluate(() => {
    const b = document.querySelector('.panel .body');
    return { scroll: b.scrollHeight, client: b.clientHeight };
  });
  console.log('準備の画面の高さ:', JSON.stringify(fits));
  if (fits.scroll > fits.client + 2) fail('準備の画面がはみ出してスクロールになる');
  await shot('rec-setup');
  // チノを外して千夜を選んでから記録を開き、もどっても選んだ3人が残るか
  await page.click('.fs-char[data-who="chino"]');
  await page.click('.fs-char[data-who="chiya"]');
  await page.click('#fsRec');
  await page.waitForTimeout(400);
  await shot('rec-empty');
  await page.click('#pClose');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(300);
  const sel = await page.evaluate(() => [...document.querySelectorAll('.fs-char.sel')].map((b) => b.dataset.who));
  console.log('もどったあとの3人:', sel.join(','));
  if (sel.join(',') !== 'cocoa,rize,chiya') fail('記録からもどると、選んだ3人が変わる');
  await page.click('#pClose');

  // 記録があるとき(卒業したことにする)
  await page.evaluate(() => {
    const s = window.__game.save;
    s.records = { games: 12, ranks: [4, 3, 3, 2], wins: 19, yaku: { 立直: 9, 門前清自摸和: 5, 断幺九: 7, 平和: 4, '翻牌 中': 2, 場風: 1, 一発: 1, 三色同順: 1, 七対子: 1, 混一色: 2, 純正九蓮宝燈: 1 } };
    s.cleared.push('ch9');
  });
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => !!document.querySelector('.fs-cocoa'));
  if (after) fail('卒業したあとも、ココアの一言が出る');
  await shot('rec-setup-grad');
  await page.click('#fsRec');
  await page.waitForTimeout(400);
  const rec = await page.evaluate(() => {
    const b = document.querySelector('.panel .body');
    return { text: b.textContent.replace(/\s+/g, ' ').slice(0, 200), scroll: b.scrollHeight, client: b.clientHeight };
  });
  console.log('記録:', JSON.stringify(rec));
  if (rec.scroll > rec.client + 2) fail('記録の画面がはみ出してスクロールになる');
  await shot('rec-full');
  await page.click('#pClose');
  await page.waitForSelector('.fs-char');
  await page.click('#pClose');
}
