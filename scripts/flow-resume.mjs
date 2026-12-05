// 章の各場面から「つづきから」で始めたときに、舞台(キャラ、卓、牌)が整うかを撮る。
// 使い方: RESUME_CH=ch2 node scripts/shot.mjs dist/index.html x ./flow-resume.mjs
export default async function (page, shot) {
  const ch = process.env.RESUME_CH ?? 'ch2';
  const scenes = await page.evaluate((id) => {
    const out = [];
    const walk = (list) => list.forEach((c) => { if (c.t === 'scene') out.push(c.id); });
    walk(window.__game.chapters.find((c) => c.id === id).script);
    return out;
  }, ch);
  await page.evaluate(() => { window.__game.save.name = 'ゆうき'; window.__game.save.settings.textSpeed = 3; });
  for (const sc of scenes) {
    const before = await page.evaluate(() => document.getElementById('msgText').textContent);
    await page.evaluate(([c, s]) => { void window.__game.startChapter(c, s); }, [ch, sc]);
    // 新しい最初のメッセージが出きるまで待つ
    await page.waitForFunction((b) => document.getElementById('msgText').textContent !== b && document.getElementById('msgNext').classList.contains('on'), before, { timeout: 120000 });
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => ({
      text: document.getElementById('msgText').textContent.slice(0, 24),
      chars: [...window.__game.novel.slots.keys()],
      mode3d: document.getElementById('world').classList.contains('mode3d'),
      tiles: window.__game.table.tiles.map((t) => t.code).join(' '),
      progress: window.__game.save.progress,
    }));
    console.log(sc, JSON.stringify(st));
    await shot(`resume-${sc}`);
  }
}
