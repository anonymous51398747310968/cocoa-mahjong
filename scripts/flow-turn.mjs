// スマホを縦に持ったとき(VIEWPORT=390x844 PHONE=1): 舞台が回って出るか、指で押した場所が合うか、指でスクロールできるか
export default async function (page, shot, { settle }) {
  const fail = (m) => { console.log('NG:', m); throw new Error(m); };
  if (!process.env.PHONE) fail('PHONE=1 を付けて動かす');
  const VW = 390, VH = 844;
  await page.waitForTimeout(800);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(400); };
  const has = (q) => page.evaluate((s) => !!document.querySelector(s), q);
  const rect = () => page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, tf: document.getElementById('stage').style.transform, lite: window.__lite }; });
  const setTurn = async (on) => { await page.evaluate((on) => { window.__game.save.settings.turnPortrait = on; window.dispatchEvent(new Event('resize')); }, on); await page.waitForTimeout(300); };
  // 回した舞台の中の場所(1920×1080)を、画面の座標に直す。ゲームの計算は使わず、ここで計算する
  const S = Math.min(VH / 1920, VW / 1080);
  const turned = (sx, sy) => ({ x: VW / 2 - (sy - 540) * S, y: VH / 2 + (sx - 960) * S });
  // 回していないときの、画面の座標 → 舞台の中の場所(前からある道)
  const toStage = (p) => page.evaluate((p) => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: ((p.x - r.left) / r.width) * 1920, y: ((p.y - r.top) / r.height) * 1080 }; }, p);

  const r0 = await rect();
  console.log('縦持ち:', JSON.stringify(r0));
  if (!/rotate\(90deg\)/.test(r0.tf) || Math.abs(r0.w - 1080 * S) > 1 || Math.abs(r0.h - 1920 * S) > 1) fail('縦持ちで舞台が回っていない');
  await shot('turn-title');

  // 1. 会話の牌えらび
  await page.evaluate(() => { const g = window.__game; g.save.name = '俺'; g.save.settings.textSpeed = 3; void g.startChapter('ch4', 'tanyao'); });
  await page.waitForSelector('#msg.on', { timeout: 40000 }); await page.waitForTimeout(500);
  let picked = false;
  for (let i = 0; i < 300 && !picked; i++) {
    const pk = await page.evaluate(() => { const a = window.__game.novel.answer; return !!(a && a.pick && window.__game.table.pickable); });
    if (pk) {
      await page.waitForTimeout(600);
      await shot('turn-pick-before');
      // 回さない向きにして、牌の場所を舞台の座標で取る
      await setTurn(false);
      const flat = await page.evaluate(() => window.__game.table.screenOfSel(window.__game.novel.answer.pick));
      const sp = await toStage(flat);
      await setTurn(true);
      const c = turned(sp.x, sp.y);
      console.log('牌の場所: 舞台', JSON.stringify(sp), '→ 回した画面', JSON.stringify(c));
      await tap(c.x, c.y);
      const rip = await page.evaluate(() => { const e = document.querySelector('.bunny-ripple'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.waitForTimeout(600);
      const still = await page.evaluate(() => !!(window.__game.novel.answer && window.__game.novel.answer.pick && window.__game.table.pickable));
      console.log('牌えらび: 押したあと、まだ選ぶ待ち:', still, ' 波紋の真ん中:', JSON.stringify(rip));
      if (still) fail('回した画面で、指で牌を選べない');
      if (!rip || Math.hypot(rip.x - c.x, rip.y - c.y) > 12) fail('波紋が、押した所から出ていない');
      picked = true;
      break;
    }
    if (await has('#choices .choice')) { const b = await page.evaluate(() => { const r = document.querySelector('#choices .choice').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await tap(b.x, b.y); continue; }
    const c = turned(960, 300);
    await tap(c.x, c.y);
    await settle(100);
  }
  if (!picked) fail('牌えらびまで進めなかった');
  await shot('turn-pick');

  // 2. ログを指でスクロール(画面の右へ指を動かす = 回した舞台では上へ動かす = 下の行が出る)
  await page.evaluate(() => document.getElementById('btnLog').click());
  await page.waitForSelector('#logBody'); await page.waitForTimeout(300);
  const sc = () => page.evaluate(() => { const b = document.getElementById('logBody'); return { top: b.scrollTop, max: b.scrollHeight - b.clientHeight }; });
  await page.evaluate(() => { document.getElementById('logBody').scrollTop = 0; });
  const s0 = await sc();
  const mid = turned(960, 560);
  await touch('touchStart', mid.x - 60, mid.y);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', mid.x - 60 + i * 15, mid.y); await page.waitForTimeout(30); }
  await touch('touchEnd'); await page.waitForTimeout(500);
  const s1 = await sc();
  console.log('ログのスクロール(画面の右へ):', JSON.stringify(s0), '→', JSON.stringify(s1));
  await page.evaluate(() => { document.getElementById('logBody').scrollTop = 0; });
  await touch('touchStart', mid.x, mid.y + 60);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', mid.x, mid.y + 60 - i * 15); await page.waitForTimeout(30); }
  await touch('touchEnd'); await page.waitForTimeout(500);
  const s2 = await sc();
  console.log('ログのスクロール(画面の上へ):', JSON.stringify(s2));
  await shot('turn-log');
  if (s0.max > 20 && s1.top <= s0.top && s2.top <= 0) fail('回した画面で、ログを指でスクロールできない');
  await page.evaluate(() => document.getElementById('pClose').click());

  // 3. 対局: 手牌を指で捨てる
  await page.evaluate(() => { document.getElementById('btnMenu').click(); });
  await page.waitForSelector('.overlay.on #mTitle'); await page.evaluate(() => document.getElementById('mTitle').click());
  await page.waitForSelector('#title.on'); await page.waitForTimeout(400);
  await page.evaluate(() => { window.__game.match.pace = 0.15; document.getElementById('tFree').click(); });
  await page.waitForSelector('.fs-char'); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('fsStart').click());
  await page.waitForSelector('#mtMenu', { timeout: 30000 });
  const st = () => page.evaluate(() => { const m = window.__game.match; return { turn: !!m.turnWait, hand: m.view.handSlots().length, acts: [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id), hovered: !!m.view.hoveredSlot }; });
  const waitTurn = async () => {
    for (let i = 0; i < 600; i++) {
      const s = await st();
      if (s.acts.length && !s.turn) { await page.evaluate(() => { const b = [...document.querySelectorAll('#mtActs button')]; (b.find((x) => x.dataset.id === 'pass') ?? b[b.length - 1]).click(); }); await page.waitForTimeout(200); continue; }
      if (s.turn) return s;
      await page.waitForTimeout(150);
    }
    fail('自分の番が来ない');
  };
  for (let k = 0; k < 3; k++) {
    const before = await waitTurn();
    const slot = await page.evaluate((k) => { const m = window.__game.match; const s = m.view.handSlots().filter((x) => !x.locked)[k * 3 + 1]; return { x: s.cx, code: s.code, codes: m.view.handSlots().map((x) => x.code) }; }, k);
    const c = turned(slot.x, 984);
    await tap(c.x, c.y);
    await page.waitForTimeout(500);
    const after = await st();
    const codes = await page.evaluate(() => window.__game.match.view.handSlots().map((x) => x.code));
    const gone = slot.codes.filter((x) => x === slot.code).length - codes.filter((x) => x === slot.code).length;
    console.log(`手牌 ${slot.code} を押した: 手牌 ${before.hand} → ${after.hand}、その牌が減った ${gone}、浮いたまま ${after.hovered}`);
    if (after.hand !== before.hand - 1 || gone !== 1) fail('回した画面で、押した牌を捨てられない');
  }
  await shot('turn-match');

  // 4. 設定で「そのまま」にすると回らない。横に持ち直すと回らない
  await setTurn(false);
  const r1 = await rect();
  console.log('そのまま:', JSON.stringify(r1));
  if (/rotate/.test(r1.tf)) fail('設定を切っても回っている');
  await setTurn(true);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
  const r2 = await rect();
  console.log('横持ち:', JSON.stringify(r2));
  if (/rotate/.test(r2.tf)) fail('横持ちなのに回っている');
  await shot('turn-landscape');
}
