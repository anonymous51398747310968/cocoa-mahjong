// 「ココアに聞く」のおすすめを、仕込んだ手で撮る動作確認。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-advice.mjs
// 環境変数:
//   ADVICE_CASE  red(既定): 赤い5とふつうの5を両方捨てられる手(作者の報告の手)。赤い5をすすめないこと
//                call: 対子の多い手で、鳴きを聞かれるまで進める。聞かれたときに「ココアに聞く」が出て、
//                      おすすめのボタンに印が付くこと(鳴くおすすめと、パスのおすすめを1枚ずつ撮る)
import { INSTALL_RIG } from './flow-match.mjs';

const CASE = process.env.ADVICE_CASE ?? 'red';

const RIGS = {
  // m45赤5 p444 s22 s666 s99 に 5索を引く
  red: [{ hand: ['m4', 'm5', 'm0', 'p4', 'p4', 'p4', 's2', 's2', 's6', 's6', 's6', 's9', 's9'], draws: ['s5'] }],
  // 白の対子と、数牌の対子が1つ。残りの白は相手の配牌へ(早めに出てくる)
  call: [{ hand: ['z5', 'z5', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 'm7', 'm7', 's2', 'p9'], opp: ['z5', 'z5'] }],
};

export default async function (page, shot) {
  const fail = (msg) => {
    console.log('NG:', msg);
    throw new Error(msg);
  };
  await page.evaluate(() => {
    const g = window.__game;
    g.save.name = '俺';
    g.save.settings.tableView = 'near';
    g.save.settings.assistLevel = 'full';
    g.match.pace = 0.3;
  });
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
  await page.click('#fsStart');

  const state = () => page.evaluate(() => {
    const m = window.__game.match;
    return {
      turn: !!m.turnWait,
      acts: [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id),
      ask: !document.querySelector('#mtAsk').hidden,
      over: !!document.querySelector('.mt-result.on, #mtResult.on'),
      errors: m.errors.slice(),
    };
  });
  const ask = async () => {
    await page.click('#mtAsk');
    await page.waitForTimeout(700);
    return page.evaluate(() => {
      const say = document.querySelector('#mtAdvice.on .say');
      const r = say?.getBoundingClientRect();
      return {
        text: document.querySelector('#mtAdvice.on p')?.innerText ?? null,
        box: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null,
        bestTag: [...document.querySelectorAll('#mtTags span.best')].map((t) => Math.round(parseFloat(t.style.left))),
        bestActs: [...document.querySelectorAll('#mtActs button.best')].map((b) => b.dataset.id),
        acts: [...document.querySelectorAll('#mtActs button')].map((b) => {
          const q = b.getBoundingClientRect();
          return [b.dataset.id, Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)];
        }),
      };
    });
  };
  /** 吹き出しが、ボタンに重なっていないか */
  const overlap = (a) => a.box && a.acts.some(([, l, t, r, b]) => l < a.box[2] && r > a.box[0] && t < a.box[3] && b > a.box[1]);

  let gotYes = false;
  let gotPass = false;
  for (let i = 0; i < 2000; i++) {
    const s = await state();
    if (s.errors.length) fail('エラー: ' + s.errors[0]);
    if (s.over) break;
    if (s.turn) {
      if (!s.ask) fail('自分の番に「ココアに聞く」が出ていない');
      const stale = await page.evaluate(() => [...document.querySelectorAll('#mtActs button.best')].map((x) => x.dataset.id));
      if (stale.length) fail('聞く前から、ボタンに「おすすめ」の印がある: ' + stale.join(','));
      const a = await ask();
      const slots = await page.evaluate(() => window.__game.match.view.handSlots().map((x) => [x.code, Math.round(x.x)]));
      console.log('自分の番:', JSON.stringify({ text: a.text, bestTag: a.bestTag, bestActs: a.bestActs, hand: slots.map((x) => x[0]).join(' ') }));
      if (!a.text) fail('ココアの答えが出ない');
      if (overlap(a)) fail('吹き出しがボタンに重なっている: ' + JSON.stringify(a));
      if (CASE === 'red') {
        const red = slots.find((x) => x[0] === 'm0');
        if (/赤い5のマンズを捨て/.test(a.text) || (red && a.bestTag.some((x) => Math.abs(x - red[1]) < 30))) fail('赤い5をすすめた');
        await shot('advice-red');
        return;
      }
      if (a.bestActs.includes('tsumo')) { await page.click('#mtActs button[data-id="tsumo"]'); break; }
      // おすすめの牌を捨てる(ボタンのおすすめのときは、引いた牌を捨てる)
      const x = a.bestTag[0] ?? slots[slots.length - 1][1];
      await page.mouse.click(x, 985);
      await page.waitForTimeout(400);
      continue;
    }
    if (s.acts.includes('pass')) {
      if (!s.ask) fail('鳴きを聞かれたときに「ココアに聞く」が出ていない');
      // 聞く前は、どのボタンにも印が無い(前に聞いたときの印が残っていない)
      const stale = await page.evaluate(() => [...document.querySelectorAll('#mtActs button.best')].map((x) => x.dataset.id));
      if (stale.length) fail('聞く前から、ボタンに「おすすめ」の印がある: ' + stale.join(','));
      const a = await ask();
      console.log('聞かれた:', JSON.stringify({ acts: s.acts, text: a.text, bestActs: a.bestActs }));
      if (!a.text || !a.bestActs.length) fail('鳴きのおすすめか、ボタンの印が出ない');
      if (overlap(a)) fail('吹き出しがボタンに重なっている: ' + JSON.stringify(a));
      const pick = a.bestActs[0];
      if (pick === 'pass' && !gotPass) { gotPass = true; await shot('advice-call-pass'); }
      if (pick !== 'pass' && !gotYes) { gotYes = true; await shot('advice-call-yes'); }
      await page.click(`#mtActs button[data-id="${pick}"]`);
      await page.waitForTimeout(400);
      // チーの組み合わせを選ぶボタンが出たら、印の付いたほうを押す
      const sub = await page.evaluate(() => document.querySelector('#mtActs button.best')?.dataset.id ?? null);
      if (sub && sub.startsWith('m:')) await page.click(`#mtActs button[data-id="${sub}"]`);
      if (gotYes && gotPass) break;
      continue;
    }
    await page.waitForTimeout(200);
  }
  if (CASE === 'red') fail('自分の番が来なかった');
  if (!gotYes || !gotPass) fail(`鳴きのおすすめを撮りきれなかった(鳴く ${gotYes} / パス ${gotPass})`);
  const end = await state();
  if (end.errors.length) fail('エラー: ' + end.errors[0]);
}
