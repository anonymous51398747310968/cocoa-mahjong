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
}
