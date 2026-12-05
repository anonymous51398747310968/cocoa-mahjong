// 対局の補助(テンパイの札、待ちの吹き出し、ココアに聞く、右上の情報、補助ボタンの小窓)を撮る動作確認。
// 山を仕込んで、1手目でテンパイにできる手にする。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-assist.mjs
// 環境変数:
//   ASSIST_CASE  1(既定): タンヤオ・三色の手。1・4・7萬待ち / 2: 役のない手(カンチャン待ち)で「役なし」の注意
//   ASSIST_VIEW  near(既定) / whole
import { INSTALL_RIG } from './flow-match.mjs';

const CASE = process.env.ASSIST_CASE ?? '1';
const VIEW = process.env.ASSIST_VIEW ?? 'near';

const RIGS = {
  // m23456 p234 s234 p88 と中。中を捨てるとテンパイ
  1: [{ hand: ['m2', 'm3', 'm4', 'm5', 'm6', 'p2', 'p3', 'p4', 's2', 's3', 's4', 'p8', 'p8'], draws: ['z7'] }],
  // m123 p456 s789 m99 m57 と中。中を捨てると、6萬のカンチャン待ちで役が無い
  2: [{ hand: ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 's9', 'm9', 'm9', 'm5', 'm7'], draws: ['z7'], dead: ['m6', 'm6', 'm6', 'm6'] }],
};

export default async function (page, shot) {
  const fail = (msg) => {
    console.log('NG:', msg);
    throw new Error(msg);
  };
  await page.evaluate((view) => {
    const g = window.__game;
    g.save.name = 'ゆうき';
    g.save.settings.tableView = view;
    g.save.settings.assistLevel = 'full';
    g.match.pace = 0.3;
  }, VIEW);
  // 1回目は始めてすぐやめる(山を仕込むため。進行役の型は、対局を始めないと手に入らない)
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.click('#fsStart');
  await page.waitForFunction(() => !!window.__game.match.game?._model?.shan, null, { timeout: 120000 });
  await page.evaluate(INSTALL_RIG, RIGS[CASE]);
  await page.waitForTimeout(2000);
  await page.click('#mtMenu');
  await page.waitForSelector('.overlay.on #mTitle');
  await page.click('#mTitle');
  await page.waitForSelector('#title.on');
  await page.waitForTimeout(1500);

  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(300);
  await shot('assist-setup');
  await page.click('#fsStart');
  // 自分の最初の番まで待つ(ほかの人の番で鳴けるときは見送る)
  for (let i = 0; ; i++) {
    const s = await page.evaluate(() => {
      const m = window.__game.match;
      return { turn: !!m.turnWait, acts: [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id), errors: m.errors.slice() };
    });
    if (s.errors.length) fail('エラー: ' + s.errors[0]);
    if (s.turn) break;
    if (s.acts.includes('pass')) await page.click('#mtActs button[data-id="pass"]');
    if (i > 600) fail('自分の番が来ない');
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => ({
    rigUsed: window.__rigUsed,
    hand: window.__game.match.human.shoupai.toString(),
    tags: [...document.querySelectorAll('#mtTags span')].map((t) => t.textContent + '@' + Math.round(parseFloat(t.style.left))),
    info: document.querySelector('#mtInfo')?.textContent,
    ask: !document.querySelector('#mtAsk').hidden,
  }));
  console.log(JSON.stringify(info));
  if (!info.rigUsed) fail('山の仕込みが使われていない');
  if (!info.tags.some((t) => t.startsWith('テンパイ'))) fail('テンパイの札が無い');
  if (!info.ask) fail('ココアに聞くが出ていない');
  await shot('assist-turn');

  // 中にマウスを乗せる
  const z7 = await page.evaluate(() => window.__game.match.view.handSlots().find((s) => s.code === 'z7')?.x);
  await page.mouse.move(z7, 985);
  await page.waitForTimeout(700);
  const tip = await page.evaluate(() => document.querySelector('#mtTip.on')?.textContent ?? null);
  console.log('吹き出し:', tip);
  if (!tip) fail('待ちの吹き出しが出ない');
  await shot('assist-hover');

  await page.mouse.move(960, 500);
  await page.click('#mtAsk');
  await page.waitForTimeout(900);
  const adv = await page.evaluate(() => ({
    text: document.querySelector('#mtAdvice.on p')?.textContent ?? null,
    best: [...document.querySelectorAll('#mtTags span.best')].map((t) => Math.round(parseFloat(t.style.left))),
  }));
  console.log('ココア:', JSON.stringify(adv));
  if (!adv.text || adv.best.length !== 1) fail('ココアの答えか、おすすめの札が出ない');
  await shot('assist-ask');

  await page.click('#mtAssist');
  await page.waitForTimeout(500);
  await shot('assist-pop');
  await page.mouse.click(960, 450);
  await page.waitForTimeout(300);
  const popClosed = await page.evaluate(() => !document.querySelector('#mtPop.on') && !!window.__game.match.turnWait);
  if (!popClosed) fail('小窓の外を押しても閉じない(か、押した場所で牌を捨てた)');

  // 中を捨てる(リーチはしない)
  await page.mouse.click(z7, 985);
  for (let i = 0; i < 100; i++) {
    const t = await page.evaluate(() => document.querySelector('#mtInfo.on')?.textContent ?? '');
    if (/待ち|役なし/.test(t)) break;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({
    info: document.querySelector('#mtInfo.on')?.textContent ?? null,
    tags: document.querySelectorAll('#mtTags span').length,
    ask: !document.querySelector('#mtAsk').hidden,
    errors: window.__game.match.errors.slice(),
  }));
  console.log('捨てたあと:', JSON.stringify(after));
  if (after.errors.length) fail('エラー: ' + after.errors[0]);
  if (after.tags || after.ask) fail('自分の番が終わっても札かボタンが残っている');
  await shot('assist-wait');

  // ひかえめにする
  await page.click('#mtAssist');
  await page.click('#mtPop [data-k="lv"] button[data-v="light"]');
  await page.mouse.click(960, 450);
  await page.waitForTimeout(400);
  const light = await page.evaluate(() => document.querySelector('#mtInfo.on')?.textContent ?? '');
  console.log('ひかえめ:', light);
  await shot('assist-light');
  await page.evaluate(() => { window.__game.save.settings.assistLevel = 'full'; });

  await page.click('#mtMenu');
  await page.waitForSelector('.overlay.on #mTitle');
  await page.click('#mTitle');
  await page.waitForSelector('#title.on');
}
