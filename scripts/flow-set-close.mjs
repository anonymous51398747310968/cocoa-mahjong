// 設定の画面: 外(暗いところ)を押したら閉じる。中を押しても、中から外へ引いても閉じない。ほかの画面は閉じない
export default async function (page, shot, { settle }) {
  const fail = (m) => { console.log('NG:', m); throw new Error(m); };
  await page.waitForTimeout(800);
  const open = () => page.evaluate(() => !!document.querySelector('.overlay.on .set-panel'));
  const anyOpen = () => page.evaluate(() => document.getElementById('overlay').classList.contains('on'));
  const toClient = (sx, sy) => page.evaluate(([sx, sy]) => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.left + (sx / 1920) * r.width, y: r.top + (sy / 1080) * r.height }; }, [sx, sy]);
  const out = await toClient(60, 60);
  const inn = await toClient(960, 300);

  // 1. タイトルから
  await page.click('#tSet'); await settle(300);
  if (!(await open())) fail('設定が開かない');
  await page.mouse.click(inn.x, inn.y); await settle(200);
  if (!(await open())) fail('中を押したら閉じた');
  await page.mouse.move(inn.x, inn.y); await page.mouse.down(); await page.mouse.move(out.x, out.y, { steps: 5 }); await page.mouse.up(); await settle(200);
  if (!(await open())) fail('中から外へ引いたら閉じた');
  await page.mouse.click(out.x, out.y); await settle(200);
  if (await anyOpen()) fail('外を押しても閉じない');
  console.log('タイトル: 中 → 開いたまま、中から外へ引く → 開いたまま、外 → 閉じた');

  // 2. 名前を打っている途中で外を押す
  await page.click('#tSet'); await settle(300);
  await page.click('[data-tab="basic"]'); await settle(100);
  await page.fill('#sName', 'テスト');
  await page.mouse.click(out.x, out.y); await settle(300);
  const nm = await page.evaluate(() => window.__game.save.name);
  console.log('名前を打って外を押した:', nm, ' 開いている:', await anyOpen());
  if (nm !== 'テスト' || (await anyOpen())) fail('名前が保存されない');

  // 3. 会話の途中: 外を押しても、メッセージは進まない
  await page.evaluate(() => { const g = window.__game; g.save.settings.textSpeed = 3; void g.startChapter('ch4', 'tanyao'); });
  await page.waitForSelector('#msg.on', { timeout: 40000 }); await settle(800);
  const text = () => page.evaluate(() => document.getElementById('msgText')?.textContent ?? document.querySelector('#msg .text')?.textContent ?? document.getElementById('msg').textContent);
  const t0 = await text();
  await page.click('#btnMenu'); await settle(300);
  await page.click('#mSettings'); await settle(300);
  const mid = await toClient(960, 1040); // メッセージの枠の上あたり(暗いところ)
  const at = await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.id, mid);
  await page.mouse.click(at === 'overlay' ? mid.x : out.x, at === 'overlay' ? mid.y : out.y); await settle(400);
  const t1 = await text();
  console.log('会話の途中: 押した所', at, ' 閉じた:', !(await anyOpen()), ' 文は同じ:', t0 === t1);
  if ((await anyOpen()) || t0 !== t1) fail('会話の途中で外を押したときがおかしい');

  // 4. ログは、外を押しても閉じない
  await page.click('#btnLog'); await settle(300);
  await page.mouse.click(out.x, out.y); await settle(300);
  const logOpen = await page.evaluate(() => !!document.querySelector('.overlay.on #logBody'));
  console.log('ログ: 外を押したあとも開いている:', logOpen);
  if (!logOpen) fail('ログが閉じた');
  await page.click('#pClose'); await settle(200);

  // 5. 対局の途中: 外(手牌の上)を押しても、牌を捨てない
  await page.click('#btnMenu'); await settle(300);
  await page.click('#mTitle'); await page.waitForSelector('#title.on'); await settle(400);
  await page.evaluate(() => { window.__game.match.pace = 0.15; });
  await page.click('#tFree'); await page.waitForSelector('.fs-char'); await settle(300);
  await page.click('#fsStart');
  await page.waitForSelector('#mtMenu', { timeout: 30000 });
  for (let i = 0; i < 600; i++) {
    const s = await page.evaluate(() => { const m = window.__game.match; return { turn: !!m.turnWait, acts: document.querySelectorAll('#mtActs button').length }; });
    if (s.turn) break;
    if (s.acts) await page.evaluate(() => { const b = [...document.querySelectorAll('#mtActs button')]; (b.find((x) => x.dataset.id === 'pass') ?? b[b.length - 1]).click(); });
    await page.waitForTimeout(150);
  }
  const hand = () => page.evaluate(() => window.__game.match.view.handSlots().length);
  const h0 = await hand();
  await page.click('#mtMenu'); await settle(300);
  await page.click('#mSettings'); await settle(300);
  const slot = await page.evaluate(() => window.__game.match.view.handSlots()[3].cx);
  const hp = await toClient(slot, 1050);
  const at2 = await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.id, hp);
  await page.mouse.click(hp.x, hp.y); await settle(500);
  const h1 = await hand();
  console.log('対局の途中: 押した所', at2, ' 閉じた:', !(await anyOpen()), ' 手牌', h0, '→', h1);
  if ((await anyOpen()) || h0 !== h1) fail('対局の途中で外を押したときがおかしい');
  await shot('setclose-match');
}
