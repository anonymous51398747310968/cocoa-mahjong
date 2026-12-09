// 縦持ち(PHONE=1 390x844): 設定の「縦に持ったとき」を指で替える。暗いところを指で押して閉じる。PHONE なしの縦長の窓では回らない
export default async function (page, shot, { settle }) {
  const fail = (m) => { console.log('NG:', m); throw new Error(m); };
  await page.waitForTimeout(800);
  const tf = () => page.evaluate(() => document.getElementById('stage').style.transform);
  if (!process.env.PHONE) {
    const t = await tf(); console.log('PC の縦長の窓:', t, ' 設定に行が出る:', await page.evaluate(() => { document.getElementById('tSet').click(); return !!document.querySelector('[data-seg="turn"]'); }));
    if (/rotate/.test(t)) fail('PC の縦長の窓で回っている');
    if (await page.evaluate(() => !!document.querySelector('[data-seg="turn"]'))) fail('PC で「縦に持ったとき」が出ている');
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(500); };
  const center = (q) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, q);
  let c = await center('#tSet'); await tap(c.x, c.y);
  if (!(await page.evaluate(() => !!document.querySelector('.set-panel')))) fail('設定が開かない');
  await shot('turnset-basic');
  c = await center('[data-seg="turn"] button[data-v="0"]'); await tap(c.x, c.y);
  const t0 = await tf(); console.log('「そのまま」を指で押した:', t0);
  if (/rotate/.test(t0)) fail('「そのまま」にしても回っている');
  await shot('turnset-flat');
  c = await center('[data-seg="turn"] button[data-v="1"]'); await tap(c.x, c.y);
  const t1 = await tf(); console.log('「横向きに回す」を指で押した:', t1);
  if (!/rotate/.test(t1)) fail('「横向きに回す」で回らない');
  // 暗いところ(舞台の左上のすみ。回した画面では右上)を指で押す
  const r = await page.evaluate(() => { const b = document.getElementById('stage').getBoundingClientRect(); return { x: b.right - 12, y: b.top + 12 }; });
  console.log('押す所にある物:', await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.id, r));
  await tap(r.x, r.y);
  const open = await page.evaluate(() => document.getElementById('overlay').classList.contains('on'));
  console.log('暗いところを指で押した: 閉じた', !open);
  if (open) fail('指で外を押しても閉じない');

  // ---- 字を打つ欄(キーボードが出るところ)。打っているあいだは回さない。3Dの絵の大きさも変えない。出たら、また回る ----
  const state = () => page.evaluate(() => ({
    tf: document.getElementById('stage').style.transform, w: window.__game.table.renderer.domElement.width,
    focus: document.activeElement?.id ?? '', set: JSON.stringify(window.__game.save.settings), name: window.__game.save.name,
    panel: !!document.querySelector('.overlay.on .panel'), setPanel: !!document.querySelector('.overlay.on .set-panel'),
  }));
  // 設定の名前の欄を、回した画面のまま指で押す
  c = await center('#tSet'); await tap(c.x, c.y);
  const s0 = await state();
  c = await center('#sName'); await tap(c.x, c.y);
  await page.waitForTimeout(500);
  const s1 = await state();
  console.log('設定の名前の欄を指で押した:', s1.tf, ' 欄にいる:', s1.focus, ' 3Dの幅:', s0.w, '→', s1.w);
  if (!s1.setPanel) fail('名前の欄を押したら、設定が閉じた');
  if (s1.focus !== 'sName') fail('名前の欄に入れていない');
  if (/rotate/.test(s1.tf)) fail('字を打つあいだも回っている');
  if (s1.set !== s0.set) fail('名前の欄を押したら、設定の値が変わった');
  if (s1.w !== s0.w) fail('字を打つあいだに、3Dの絵の大きさが変わった');
  await shot('turnset-typing');
  await page.keyboard.press('Control+A'); await page.keyboard.insertText('テスト');
  const b2 = await page.evaluate(() => { const b = document.getElementById('stage').getBoundingClientRect(); return { x: b.left + 8, y: b.top + 8 }; });
  await tap(b2.x, b2.y);
  await page.waitForTimeout(500);
  const s2 = await state();
  console.log('打ってから外を指で押した: 閉じた', !s2.panel, ' 名前:', s2.name, ' ', s2.tf, ' 3Dの幅:', s2.w);
  if (s2.panel) fail('外を押しても閉じない');
  if (s2.name !== 'テスト') fail('名前が保存されていない');
  if (!/rotate/.test(s2.tf)) fail('欄から出たのに、回らない');
  if (s2.w !== s0.w) fail('欄から出たあと、3Dの絵の大きさが前と違う');
  // 「はじめから」: 開いただけでは欄に入らない(キーボードを勝手に出さない)。欄を押すと回らなくなり、Enter で決めると、また回る
  c = await center('#tNew'); await tap(c.x, c.y);
  const n0 = await state();
  console.log('「はじめから」を指で押した: 欄にいる', JSON.stringify(n0.focus), ' ', n0.tf);
  if (!n0.panel) fail('名前を聞く画面が出ない');
  if (n0.focus === 'nameInput') fail('開いただけで欄に入っている');
  if (!/rotate/.test(n0.tf)) fail('名前を聞く画面で回っていない');
  await shot('turnset-askname');
  c = await center('#nameInput'); await tap(c.x, c.y);
  await page.waitForTimeout(400);
  const n1 = await state();
  console.log('名前の欄を指で押した:', n1.tf, ' 欄にいる:', n1.focus);
  if (n1.focus !== 'nameInput' || /rotate/.test(n1.tf)) fail('名前の欄に入ったのに、回ったまま(か、入れていない)');
  await shot('turnset-askname-typing');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const n2 = await state();
  console.log('Enter で決めた: 画面が閉じた', !n2.panel, ' ', n2.tf, ' 3Dの幅:', n2.w);
  if (n2.panel) fail('Enter で決まらない');
  if (!/rotate/.test(n2.tf)) fail('名前を決めたあと、回らない(欄を消しただけでは、向きが戻らない)');
}
