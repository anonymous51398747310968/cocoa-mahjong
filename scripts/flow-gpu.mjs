// 同じ場面を何度も開き直して、GPUに載っているテクスチャと図形の数が増えつづけないかを見る(npm run play:gpu)。
// 増えつづけると、スマホではメモリが足りなくなる。卓に新しい物(形や絵を自分で作るもの)を足したときに回す。
// あわせて、WebGL を止めて戻したとき(スマホでメモリが足りないときに起きる)に、絵が元どおりに戻るかを見る。
export default async function (page, shot) {
  const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const waiting = () => {
    const on = (id) => document.getElementById(id).classList.contains('on');
    return !on('title') && !on('curtain') && (on('msgNext') || document.querySelectorAll('#choices .choice').length > 0);
  };
  const mem = async () => {
    await page.evaluate(() => window.__game.table.drawNext());
    await frames();
    return page.evaluate(() => { const i = window.__game.table.renderer.info; return `図形 ${i.memory.geometries} テクスチャ ${i.memory.textures} シェーダを作った回数 ${window.__links}`; });
  };
  // シェーダを作り直していないかも数える(開き直すたびに増えるなら、スマホでは場面の変わり目で引っかかる)
  await page.evaluate(() => {
    const gl = window.__game.table.renderer.getContext();
    window.__links = 0;
    const orig = gl.linkProgram.bind(gl);
    gl.linkProgram = (p) => { window.__links++; return orig(p); };
  });
  await page.evaluate(() => { const g = window.__game; g.save.name = '俺'; g.save.settings.textSpeed = 3; });
  for (const [ch, sc] of [['ch3', 'kyoku'], ['ch6', 'start'], ['ch8', 'ryukyoku']]) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const before = await page.evaluate(() => window.__game.novel.runId);
      await page.evaluate(([c, s]) => { void window.__game.startChapter(c, s); }, [ch, sc]);
      await page.waitForFunction((b) => window.__game.novel.runId !== b, before, { timeout: 60000 });
      await page.waitForFunction(waiting, null, { timeout: 120000 });
      for (let k = 0; k < 4; k++) {
        const t = await page.evaluate(() => document.getElementById('msgText').textContent);
        await page.keyboard.press('Enter');
        await page.waitForFunction((b) => document.getElementById('msgText').textContent !== b || document.querySelectorAll('#choices .choice').length > 0, t, { timeout: 60000 }).catch(() => {});
      }
      out.push(await mem());
    }
    console.log(`${ch}:${sc} を4回開き直した:`, out.join(' / '));
  }
  // 対局を3回始めてやめる
  const out = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { window.__game.novel.abort(); window.__game.startMatch(); });
    await page.waitForFunction(() => !!window.__game.match.turnWait || document.querySelectorAll('#mtActs button').length > 0, null, { timeout: 120000 });
    out.push(await mem());
    await page.evaluate(() => { window.__game.match.onExit(); });
    await page.waitForSelector('#title.on', { timeout: 15000 });
  }
  console.log('対局を3回始めてやめた:', out.join(' / '));

  // WebGL を止めて、戻す
  await page.evaluate(() => { void window.__game.startChapter('ch3', 'kyoku'); });
  await page.waitForFunction(waiting, null, { timeout: 120000 });
  await shot('lost-0-before');
  const clip = { x: 380, y: 120, width: 1160, height: 560 };
  await page.evaluate(() => window.__game.table.drawNext()); await frames();
  const p1 = await page.screenshot({ clip });
  await page.evaluate(() => window.__game.table.renderer.forceContextLoss());
  await page.waitForTimeout(500);
  const lost = await page.evaluate(() => window.__game.table.lost);
  await shot('lost-1-lost');
  await page.evaluate(() => window.__game.table.renderer.forceContextRestore());
  await page.waitForTimeout(1500);
  const back = await page.evaluate(() => !window.__game.table.lost);
  await page.evaluate(() => window.__game.table.drawNext()); await frames(); await frames();
  const p2 = await page.screenshot({ clip });
  await shot('lost-2-restored');
  console.log(`WebGL を止めた: 止まったと分かった ${lost}、戻ったと分かった ${back}、戻ったあとの絵は止める前と ${Buffer.compare(p1, p2) === 0 ? '同じ' : 'ちがう'}`);
  const ev = await page.evaluate(() => JSON.parse(localStorage.getItem('cocoa-mahjong-log-v1') ?? '[]').map((e) => e.kind).join(','));
  console.log('記録:', ev);
}
