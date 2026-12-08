// 遊ぶときと同じ進み方で、止まっている画面のあいだに3Dを何回描くかを数える(SLOW=1 npm run play:draw-idle)。
// 止まっている画面で描くのは、1.5秒に1回の念のための描き直しだけのはず(6秒で4回ほど)。
// あわせて、描かずに残っている絵が、いま描き直した絵と同じかを比べる。
export default async function (page, shot, { fast }) {
  if (fast) throw new Error('遊ぶときと同じ進み方で数えるので、SLOW=1 を付けて動かす: SLOW=1 npm run play:draw-idle');
  const stats = () => page.evaluate(() => ({ ...window.__game.table.stats }));
  await page.evaluate(() => { const g = window.__game; g.save.name = '俺'; g.save.settings.textSpeed = 3; });
  const waiting = () => {
    const on = (id) => document.getElementById(id).classList.contains('on');
    return !on('title') && !on('curtain') && on('msgNext') && document.getElementById('world').classList.contains('mode3d');
  };
  const clip = { x: 380, y: 120, width: 1160, height: 560 };
  const idle = async (label, secs = 6) => {
    const a = await stats();
    await page.waitForTimeout(secs * 1000);
    const b = await stats();
    console.log(`${label}: ${secs}秒のあいだに コマ ${b.ticks - a.ticks}、描いた ${b.draws - a.draws} 回(うち念のため ${b.safety - a.safety} 回)`);
    const p1 = await page.screenshot({ clip });
    await page.evaluate(() => { window.__game.table.redraw = true; });
    await page.waitForTimeout(2500);
    const p2 = await page.screenshot({ clip });
    console.log(`${label}: 描かずに残っていた絵と、描き直した絵は ${Buffer.compare(p1, p2) === 0 ? '同じ' : 'ちがう'}`);
    await shot(label);
  };
  for (const [ch, sc, steps] of [['ch2', 'shuntsu', 2], ['ch3', 'kyoku', 3]]) {
    await page.evaluate(([c, s]) => { void window.__game.startChapter(c, s); }, [ch, sc]);
    await page.waitForFunction(waiting, null, { timeout: 300000 });
    for (let i = 0; i < steps; i++) {
      const t = await page.evaluate(() => document.getElementById('msgText').textContent);
      await page.keyboard.press('Enter');
      await page.waitForFunction((b) => document.getElementById('msgText').textContent !== b && document.getElementById('msgNext').classList.contains('on'), t, { timeout: 300000 });
    }
    await page.waitForTimeout(4000);
    const lit = await page.evaluate(() => window.__game.table.tiles.filter((t) => t.glow > 0.01).length);
    console.log(`${ch}:${sc} 光っている牌 ${lit} 枚、文「${(await page.evaluate(() => document.getElementById('msgText').textContent)).slice(0, 20)}」`);
    await idle(`idle-${ch}-${sc}`);
    await page.evaluate(() => { window.__game.novel.abort(); });
  }
  // 対局: 自分の番で止まっているあいだ
  await page.evaluate(() => { const g = window.__game; g.save.settings.cpuSpeed = 'fast'; g.startMatch(); });
  await page.waitForFunction(() => !!window.__game.match.turnWait || document.querySelectorAll('#mtActs button').length > 0, null, { timeout: 600000 });
  await page.waitForTimeout(5000);
  await idle('idle-match');
  // 手牌に指を乗せたとき(浮き上がる動き)は、描く
  const a = await stats();
  await page.mouse.move(700, 1000);
  await page.waitForTimeout(3000);
  await page.mouse.move(900, 1000);
  await page.waitForTimeout(3000);
  const b = await stats();
  console.log(`対局で手牌の上を動かした: 描いた ${b.draws - a.draws} 回`);
  await shot('idle-match-hover');
}
