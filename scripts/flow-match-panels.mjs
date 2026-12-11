// 対局の結果の箱を、めったに出ない形で出して撮る(役の多いあがり、役満、カンの入った手、4人テンパイの流局、終局)。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-match-panels.mjs
// 名札(見出し)の上から箱の下までが画面(1080)に収まらなければ NG を出す。
// 結果を出す関数には、いまの対局の番号(m.run)も渡す(やめた対局の続きは何もしない作りのため)。
import assert from 'node:assert/strict';

export default async function (page, shot) {
  await page.evaluate(() => {
    const g = window.__game;
    g.save.name = '俺';
    g.match.pace = 0.15;
  });
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.click('#fsStart');
  // 最初の入力待ちまで待つ(盤面ができてから箱を出す)
  for (let i = 0; i < 400; i++) {
    const ready = await page.evaluate(() => {
      const m = window.__game.match;
      return !!m.turnWait || document.querySelectorAll('#mtActs button').length > 0;
    });
    if (ready) break;
    await page.waitForTimeout(250);
  }
  // 補助ボタンの小窓
  await page.click('#mtAssist');
  await page.waitForSelector('#mtPop.on');
  await page.waitForTimeout(300);
  await shot('mp-pop');
  await page.click('#mtAssist');
  await page.waitForTimeout(200);

  const overflow = [];
  const check = async (name) => {
    await page.waitForSelector('#mtEnd.on');
    await page.waitForTimeout(600);
    // 箱の上に名札(見出し)が出るので、名札の上から箱の下までが舞台(1080)に収まるかを見る
    const { w, h, top, bottom } = await page.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect();
      const sc = st.width / 1920;
      const b = document.querySelector('#mtEnd .box').getBoundingClientRect();
      const t = document.querySelector('#mtEnd h3').getBoundingClientRect();
      return { w: b.width / sc, h: b.height / sc, top: (t.top - st.top) / sc, bottom: (b.bottom - st.top) / sc };
    });
    if (top < 0 || bottom > 1080) overflow.push(name);
    console.log(`${name}: 箱 ${Math.round(w)}×${Math.round(h)}(名札の上 ${Math.round(top)}、箱の下 ${Math.round(bottom)})`);
    await shot('mp-' + name);
    if (name === 'hule-many') {
      const snapshot = () => page.evaluate(() => {
        const { records, terms, cleared } = window.__game.save;
        return { records, terms, cleared, result: document.querySelector('.mt-res').textContent };
      });
      const before = await snapshot();
      await page.locator('.yaku-help', { hasText: '一発' }).click();
      await page.waitForSelector('.yaku-detail');
      assert.match(await page.textContent('.yaku-detail'), /1巡/);
      await shot('mp-detail');
      await page.click('#mtEnd [data-id="back"]');
      await page.waitForSelector('.mt-res');
      assert.deepEqual(await snapshot(), before, '役の説明を読んでも記録、用語、点数を変えない');
    }
    await page.evaluate(() => document.querySelector('#mtEnd .btns button').click());
    await page.waitForTimeout(300);
  };

  // 役の多いあがり(ツモ。ドラ・裏ドラ5枚ずつ)
  await page.evaluate(() => {
    const m = window.__game.match;
    m.dora = ['m1', 's9', 'z3', 'p4', 'm0'];
    void m.onHule({
      l: m.human.seat, shoupai: 'm234p234s234s0s5m6m6*', baojia: null, fubaopai: ['p1', 'z7', 's5', 'm9', 'p8'],
      fu: 20, fanshu: 13, defen: 48000,
      hupai: [{ name: '立直', fanshu: 1 }, { name: '一発', fanshu: 1 }, { name: '門前清自摸和', fanshu: 1 }, { name: '断幺九', fanshu: 1 }, { name: '平和', fanshu: 1 }, { name: '三色同順', fanshu: 2 },
        { name: '一盃口', fanshu: 1 }, { name: 'ドラ', fanshu: 2 }, { name: '赤ドラ', fanshu: 1 }, { name: '裏ドラ', fanshu: 2 }],
      // 1本場・リーチ棒1本(「リーチ棒・本場 +1300」が出る)
      fenpei: [0, 0, 0, 0].map((_, i) => (i === m.human.seat ? 49300 : -16100)),
    }, m.run);
  });
  await check('hule-many');

  // カンの入った手のロン(暗槓・加槓・チー。点数は満貫)
  await page.evaluate(() => {
    const m = window.__game.match;
    m.dora = ['m1', 's9'];
    const from = (m.human.seat + 2) % 4;
    const f = [0, 0, 0, 0];
    f[(m.human.seat + 1) % 4] = 8000;
    f[from] = -8000;
    void m.onHule({
      l: (m.human.seat + 1) % 4, shoupai: 'm55m5,z111=,p5550,s777=7,m1-23', baojia: from, fubaopai: null,
      fu: 70, fanshu: 3, defen: 8000,
      hupai: [{ name: '役牌 白', fanshu: 1 }, { name: '自風 北', fanshu: 1 }, { name: 'ドラ', fanshu: 1 }],
      fenpei: f,
    }, m.run);
  });
  await check('hule-kan');

  // 役満
  await page.evaluate(() => {
    const m = window.__game.match;
    const f = [0, 0, 0, 0];
    f[(m.human.seat + 3) % 4] = 96000;
    f[m.human.seat] = -96000;
    void m.onHule({
      l: (m.human.seat + 3) % 4, shoupai: 'm19p19s19z1234567m1', baojia: m.human.seat, fubaopai: null,
      damanguan: 2, defen: 96000,
      hupai: [{ name: '国士無双十三面', fanshu: '**' }],
      fenpei: f,
    }, m.run);
  });
  await check('hule-yakuman');

  // 4人テンパイの流局(鳴きあり)
  await page.evaluate(() => {
    const m = window.__game.match;
    void m.onPingju({
      name: '荒牌平局',
      shoupai: ['m123p456s789z11z2', 'm55,z111=,p5550,s777=7', 'p123456789s11s2', 'm1112345678999'],
      fenpei: [0, 0, 0, 0],
    }, m.run);
  });
  await check('pingju-4');

  // 1人テンパイの流局
  await page.evaluate(() => {
    const m = window.__game.match;
    void m.onPingju({ name: '荒牌平局', shoupai: ['', 'm123p456s789z11z2', '', ''], fenpei: [-1000, 3000, -1000, -1000] }, m.run);
  });
  await check('pingju-1');

  // 終局
  await page.evaluate(() => {
    const m = window.__game.match;
    m.onExit = () => {};
    // 1人が0点を下回って途中で終わった形(そのわけが出る)
    void m.onJieju({ rank: [2, 1, 4, 3], defen: [27300, 51200, -1100, 22600], point: [] }, m.run);
  });
  await page.waitForSelector('#mtEnd.on');
  await page.waitForTimeout(600);
  await shot('mp-jieju');
  // 全パターンを撮り終えてから、shot.mjs に失敗を伝える。
  if (overflow.length) throw new Error('結果の箱が画面からはみ出す: ' + overflow.join(', '));
}
