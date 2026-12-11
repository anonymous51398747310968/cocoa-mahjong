// 「ココアに聞く」のおすすめを、仕込んだ手で撮る動作確認。
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-advice.mjs
// 環境変数:
//   ADVICE_CASE  red(既定): 赤い5とふつうの5を両方捨てられる手(作者の報告の手)。赤い5をすすめないこと
//                call: 対子の多い手で、鳴きを聞かれるまで進める。聞かれたときに「ココアに聞く」が出て、
//                      おすすめのボタンに印が付くこと(鳴くおすすめと、パスのおすすめを1枚ずつ撮る)
//                fold: あと1枚でテンパイの手。聞く前に、主人公の席から見た卓だけを書きかえる(相手がリーチ、山の残り10枚)。
//                      「守ろう」と言って、現物に印が付くこと
//                dama: テンパイにできる、役のある手。聞く前に、席から見た卓だけを書きかえる(東4局、自分が1位)。
//                      リーチのボタンに印を付けず、「リーチはなしでいいよ」と言うこと。「リーチ」を押したあとは言わないこと
//                ron: オーラスで自分だけがロンした場合の点差と、ロンボタンの印を確認する。
//                (fold・dama・ron は、画面に出ている局や持ち点と、ヒントの見ている卓が合っていない。セリフと印を見るための仕込み)
import { clickHand, INSTALL_RIG } from './flow-match.mjs';

const CASE = process.env.ADVICE_CASE ?? 'red';

const RIGS = {
  // m45赤5 p444 s22 s666 s99 に 5索を引く
  red: [{ hand: ['m4', 'm5', 'm0', 'p4', 'p4', 'p4', 's2', 's2', 's6', 's6', 's6', 's9', 's9'], draws: ['s5'] }],
  // 白の対子と、数牌の対子が1つ。残りの白は相手の配牌へ(早めに出てくる)
  call: [{ hand: ['z5', 'z5', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 'm7', 'm7', 's2', 'p9'], opp: ['z5', 'z5'] }],
  // m1238 p4578 s22456 に 7萬を引く。ドラ南は手にない(応用編の方針の、守る側の手)
  fold: [{ hand: ['m1', 'm2', 'm3', 'm8', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's4', 's5', 's6'], draws: ['m7'], indicator: 'z1' }],
  ron: [{ hand: ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'p3', 'p4', 'p5', 's3', 's4', 's6', 's6'], draws: ['z4'], indicator: 'z1' }],
  // m345678 p234 s56 s77 に 北を引く(リーチしない理由のある例の手)
  dama: [{ hand: ['m3', 'm4', 'm5', 'm6', 'm7', 'm8', 'p2', 'p3', 'p4', 's5', 's6', 's7', 's7'], draws: ['z4'] }],
};

/** 主人公の席から見た卓だけを書きかえる(進行役の卓は、そのまま)。ページの中で動かす */
const STAGE = (kind) => {
  const h = window.__game.match.human;
  const b = h._model;
  if (kind === 'fold') {
    // 下家がリーチ。捨て牌は、南、9萬、1筒、4索、白、6萬。山の残りは10枚
    const l = (h.seat + 1) % 4;
    if (h.shoupai._zimo !== 'm7' || b.he[l]._pai.length || b.shan.baopai[0] !== 'z1') {
      throw new Error('守る例題の初ツモ・捨て牌・ドラ表示が想定と違う');
    }
    for (const p of ['z2', 'm9', 'p1', 's4', 'z5', 'm6']) b.he[l].dapai(p);
    b.shoupai[l]._lizhi = true;
    b.shan.paishu = 10;
  } else {
    // 東4局。自分が34000点の1位、ほかは30000・20000・16000
    b.jushu = 3;
    const me = b.player_id[h.seat];
    const rest = [30000, 20000, 16000];
    b.defen = b.defen.map((_, id) => (id === me ? 34000 : rest.shift()));
  }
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
  if (CASE === 'fold') await page.evaluate(() => {
    // 主人公が最初にツモる。先にCPUが鳴くと山がずれ、リーチ役の河にも別の現物が混ざる。
    const proto = Object.getPrototypeOf(window.__game.match.game);
    const start = proto.kaiju;
    proto.kaiju = function () { return start.call(this, 0); };
  });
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
      if (CASE === 'ron') {
        await page.evaluate(() => {
          const m = window.__game.match;
          const h = m.human;
          m.assist.endTurn();
          const b = h._model;
          b.jushu = 3;
          b.lizhibang = 1;
          h._menfeng = 2;
          b.player_id = [3, 0, 1, 2];
          b.defen = [33000, 26000, 22000, 18000];
          h.shoupai.fromString('m234567p345s3466*');
          void m.offerCall({ ron: true, ronTile: 's2+', pon: [], chi: [], kan: [] });
        });
        const a = await ask();
        if (!a.bestActs.includes('ron') || !/2100点差/.test(a.text) || overlap(a)) fail('ロンの助言: ' + JSON.stringify(a));
        console.log('ロンの助言:', a.text);
        await shot('advice-ron');
        return;
      }
      if (CASE === 'fold' || CASE === 'dama') await page.evaluate(STAGE, CASE);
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
      if (CASE === 'fold') {
        const s4 = slots.find((x) => x[0] === 's4');
        // リーチした人がココア自身のときは言い回しが変わる。
        if (!/あと少しだけど/.test(a.text) || !/4のソーズを捨てて守(ろう|るのがおすすめ)/.test(a.text)) fail('現物の4索で守る助言がない: ' + a.text);
        if (!s4 || !a.bestTag.some((x) => Math.abs(x - s4[1]) < 30)) fail('現物(4のソーズ)に印が無い: ' + JSON.stringify(a.bestTag));
        if (a.bestActs.length) fail('ボタンに印がある: ' + a.bestActs.join(','));
        await shot('advice-fold');
        return;
      }
      if (CASE === 'dama') {
        const z4 = slots.find((x) => x[0] === 'z4');
        if (!s.acts.includes('riichi')) fail('リーチのボタンが出ていない(仕込みが合っていない): ' + s.acts.join(','));
        if (!/リーチはなしでいいよ/.test(a.text)) fail('「リーチはなしでいいよ」と言わない: ' + a.text);
        if (a.bestActs.includes('riichi')) fail('リーチのボタンに印がある');
        if (!z4 || !a.bestTag.some((x) => Math.abs(x - z4[1]) < 30)) fail('北に印が無い: ' + JSON.stringify(a.bestTag));
        await shot('advice-dama');
        // 「リーチ」を押して、リーチの牌を選んでいるところでは、言わない
        await page.click('#mtActs button[data-id="riichi"]');
        await page.waitForTimeout(500);
        const r = await ask();
        console.log('リーチの牌:', JSON.stringify({ text: r.text, bestTag: r.bestTag }));
        if (!r.text || /リーチはなしでいいよ/.test(r.text)) fail('リーチの牌を選んでいるところで、「リーチはなしでいいよ」と言った: ' + r.text);
        await shot('advice-dama-pick');
        return;
      }
      if (a.bestActs.includes('tsumo')) { await page.click('#mtActs button[data-id="tsumo"]'); break; }
      // おすすめの牌を捨てる(ボタンのおすすめのときは、引いた牌を捨てる)
      const x = a.bestTag[0] ?? slots[slots.length - 1][1];
      await clickHand(page, x);
      await page.waitForTimeout(400);
      continue;
    }
    if (s.acts.includes('pass')) {
      // 手を仕込んだ場面(自分の番)まで、鳴きはパスで進める
      if (CASE !== 'call') { await page.click('#mtActs button[data-id="pass"]'); await page.waitForTimeout(400); continue; }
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
  if (CASE !== 'call') fail('自分の番が来なかった');
  if (!gotYes || !gotPass) fail(`鳴きのおすすめを撮りきれなかった(鳴く ${gotYes} / パス ${gotPass})`);
  const end = await state();
  if (end.errors.length) fail('エラー: ' + end.errors[0]);
}
