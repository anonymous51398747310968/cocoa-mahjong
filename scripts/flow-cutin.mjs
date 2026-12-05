// カットインと一言(吹き出し)を撮る動作確認。対局を始めて、画面の部品を直接呼ぶ。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-cutin.mjs
// 環境変数: CUTIN_VIEW near(既定) / whole
export default async function (page, shot) {
  await page.evaluate((view) => {
    const g = window.__game;
    g.save.name = 'ゆうき';
    g.save.settings.tableView = view;
    g.save.free.opponents = ['chino', 'rize', 'sharo'];
    g.match.pace = 0.3;
  }, process.env.CUTIN_VIEW ?? 'near');
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.click('#fsStart');
  // 開局のあいさつ(3人が順に)を撮る
  await page.waitForFunction(() => document.querySelectorAll('.mt-say').length >= 3, null, { timeout: 120000 });
  await page.waitForTimeout(250);
  await shot('cut-start');
  // 自分の番まで待つ(鳴けるときは見送る)
  for (let i = 0; i < 600; i++) {
    const s = await page.evaluate(() => ({ turn: !!window.__game.match.turnWait, pass: !!document.querySelector('#mtActs button[data-id="pass"]') }));
    if (s.turn) break;
    if (s.pass) await page.click('#mtActs button[data-id="pass"]');
    await page.waitForTimeout(200);
  }
  for (const [who, word, face] of [['cocoa', 'ロン', 'smile'], ['chiya', 'リーチ', 'proud'], ['sharo', 'ツモ', 'smile']]) {
    await page.evaluate(([who, word, face]) => {
      const m = window.__game.match;
      void m.hud.cutin({ who, face, word, text: word === 'リーチ' ? 'リーチ。何が来るかしら' : word === 'ロン' ? 'ごめんね、それロンだよ！' : 'ツモよ！ 見てた？', ms: 6000 });
    }, [who, word, face]);
    // 出たらすぐ、動きを半分の所で止めて撮る(ソフトウェア描画では、1コマが遅く、待つと終わってしまうため)
    await page.waitForSelector('#mtCut.on');
    await page.waitForFunction(() => [...document.querySelectorAll('#mtCut img')].every((i) => i.complete));
    await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('#mtCut')).forEach((a) => { a.pause(); a.currentTime = a.effect.getComputedTiming().duration * 0.5; }));
    await shot(`cut-${who}`);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    // 押すと飛ばせる。押しても手牌は捨てない
    await page.mouse.click(960, 540);
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => ({ on: !!document.querySelector('#mtCut.on'), turn: !!window.__game.match.turnWait }));
    console.log(who, JSON.stringify(st));
    if (st.on) throw new Error('押してもカットインが消えない');
  }
  // 吹き出しを3席に
  await page.evaluate(() => {
    const h = window.__game.match.hud;
    h.say(1, 'それ、いただきます', 8000);
    h.say(2, 'その牌、もらうぞ！', 8000);
    h.say(3, 'ううっ、点棒が……', 8000);
  });
  await page.waitForTimeout(500);
  await shot('cut-say');
  await page.click('#mtMenu');
  await page.waitForSelector('.overlay.on #mTitle');
  await page.click('#mTitle');
  await page.waitForSelector('#title.on');
}
