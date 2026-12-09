// 重ねる画面(設定、役一覧・用語集、章セレクト、フリー対局、記録、メニュー、ログ): 外(暗いところ)を押したら閉じる。
// 中を押しても、中から外へ引いても閉じない。名前を聞く画面は閉じない。役一覧・用語集は、タブを替えても大きさが同じ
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

  // 2b. タイトルから開く、ほかの画面
  const panelH = () => page.evaluate(() => { const p = document.querySelector('.overlay.on .panel'); return p ? p.offsetHeight : 0; });
  await page.click('#tGloss'); await settle(300);
  const gh1 = await panelH();
  await page.mouse.click(inn.x, inn.y); await settle(200);
  if (!(await anyOpen())) fail('役一覧・用語集: 中を押したら閉じた');
  await page.click('[data-tab="yaku"]'); await settle(200);
  const gh2 = await panelH();
  await shot('setclose-yaku');
  console.log('役一覧・用語集の高さ: 用語集', gh1, ' 役一覧', gh2);
  if (gh1 !== 940 || gh2 !== 940) fail('役一覧・用語集の大きさが、タブで変わる');
  await page.mouse.click(out.x, out.y); await settle(200);
  if (await anyOpen()) fail('役一覧・用語集が、外を押しても閉じない');
  await page.click('#tChap'); await settle(300);
  if (!(await anyOpen())) fail('章セレクトが開かない');
  await page.mouse.click(out.x, out.y); await settle(200);
  if (await anyOpen()) fail('章セレクトが、外を押しても閉じない');
  await page.click('#tFree'); await page.waitForSelector('.fs-char'); await settle(200);
  await page.click('#fsRec'); await settle(300);
  await page.mouse.click(out.x, out.y); await settle(400);
  if (!(await page.evaluate(() => !!document.querySelector('.overlay.on .fs-char')))) fail('記録: 外を押したら、フリー対局の準備へ戻るはず(「もどる」と同じ)');
  await page.mouse.click(out.x, out.y); await settle(300);
  if (await anyOpen()) fail('フリー対局の準備が、外を押しても閉じない');
  console.log('役一覧・用語集、章セレクト、記録(→準備へ戻る)、フリー対局の準備: 外で閉じた');
  // 名前を聞く画面は、外を押しても閉じない
  await page.click('#tNew'); await settle(300);
  await page.mouse.click(out.x, out.y); await settle(300);
  const askOpen = await page.evaluate(() => !!document.querySelector('.overlay.on #nameInput'));
  console.log('名前を聞く画面: 外を押したあとも開いている:', askOpen);
  if (!askOpen) fail('名前を聞く画面が閉じた');
  await page.click('#nCancel'); await settle(200);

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

  // 4. ログとメニューも、外を押すと閉じる。文は進まない
  await page.click('#btnLog'); await settle(300);
  if (!(await page.evaluate(() => !!document.querySelector('.overlay.on #logBody')))) fail('ログが開かない');
  await page.mouse.click(out.x, out.y); await settle(300);
  if (await anyOpen()) fail('ログが、外を押しても閉じない');
  await page.click('#btnMenu'); await settle(300);
  await page.mouse.click(out.x, out.y); await settle(300);
  if (await anyOpen()) fail('メニューが、外を押しても閉じない');
  console.log('ログ、メニュー: 外で閉じた。文は同じ:', (await text()) === t0);
  if ((await text()) !== t0) fail('ログやメニューを外で閉じたら、文が進んだ');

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
