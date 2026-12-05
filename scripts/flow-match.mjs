// フリー対局を、画面の操作(キー、クリック)だけで最後まで打つ動作確認。
// 主人公の入力待ちになるたびに、画面(手牌・河・相手の牌の数・ドラ)が進行役の盤面と合っているかを確かめる。
// 局が変わったら、前の局の結果の箱に出した「あとの点数」が、進行役の点数と合っているかも確かめる。
//
// 使い方: node scripts/shot.mjs dist/index.html x ./flow-match.mjs
// 環境変数:
//   MATCH_POLICY  accept(鳴き・リーチ・カンを受ける。既定) / riichi(鳴かずに、リーチとカンはする) / pass(あがり以外は見送る)
//   MATCH_HANDS   この局数で止める(既定は終局まで)
//   MATCH_SEED    乱数の種(既定 1)。同じ種なら同じ配牌になる
//   MATCH_LENGTH  tonpu(既定) / hanchan
import Majiang from '@kobalab/majiang-core';

const POLICY = process.env.MATCH_POLICY ?? 'accept';
const HANDS = Number(process.env.MATCH_HANDS ?? 0);
const SEED = Number(process.env.MATCH_SEED ?? 1);
const LENGTH = process.env.MATCH_LENGTH ?? 'tonpu';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tilesOf = (str) => {
  const out = [];
  let suit = '';
  for (const ch of str) {
    if ('mpsz'.includes(ch)) suit = ch;
    else if (suit && ch >= '0' && ch <= '9') out.push(suit + ch);
  }
  return out;
};
const sorted = (a) => [...a].sort().join(',');

/** 向聴数が最も小さくなる打牌(同じなら先頭) */
function bestDiscard(hand, options) {
  let best = options[0];
  let bestN = 99;
  for (const p of options) {
    const sp = Majiang.Shoupai.fromString(hand);
    try {
      sp.dapai(p.replace('*', ''));
    } catch {
      continue;
    }
    const n = Majiang.Util.xiangting(sp);
    if (n < bestN) {
      bestN = n;
      best = p;
    }
  }
  return best;
}

const SNAP = () => {
  const g = window.__game;
  const m = g.match;
  const h = m.human;
  const panel = document.querySelector('#mtEnd.on');
  const acts = [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id);
  const base = {
    title: document.getElementById('title').classList.contains('on'),
    overlay: !!document.querySelector('.overlay.on'),
    errors: m.errors.slice(),
    acts,
    panel: panel
      ? {
          title: panel.querySelector('h3')?.textContent,
          ids: [...panel.querySelectorAll('.btns button')].map((x) => x.dataset.id),
          after: [...panel.querySelectorAll('.rows .sc.after')].map((x) => Number(x.textContent)),
          html: panel.innerHTML.length,
          height: panel.querySelector('.box')?.getBoundingClientRect().height ?? 0,
        }
      : null,
  };
  // 最初の配牌までは盤面が無い(shoupai を読むと例外になる)
  let ready = false;
  try {
    ready = !!h && !!h.shoupai && m.seats.length > 0;
  } catch {
    ready = false;
  }
  if (!ready) return { ...base, live: false };
  const b = h.model;
  const v = m.view;
  const seat = h.seat;
  return {
    ...base,
    live: true,
    mism: h.mismatches,
    turn: m.turnWait ? { opts: m.turnWait.opts, riichi: m.turnWait.riichi } : null,
    slots: v.handSlots().map((s) => ({ code: s.code, x: s.x, locked: s.locked, drawn: s === v.drawnSlot })),
    model: {
      hand: h.shoupai.toString(),
      seat,
      // 画面の席の順に並べ直す
      ponds: [0, 1, 2, 3].map((o) => b.he[(seat + o) % 4]._pai.filter((p) => !/[+=-]$/.test(p)).length),
      counts: [0, 1, 2, 3].map((o) => {
        const conc = b.shoupai[(seat + o) % 4].toString().split(',')[0];
        return (conc.match(/[_\d]/g) ?? []).length;
      }),
      melds: [0, 1, 2, 3].map((o) => b.shoupai[(seat + o) % 4]._fulou.length),
      defen: b.defen.slice(),
      lizhibang: b.lizhibang,
      round: `${b.zhuangfeng}-${b.jushu}-${b.changbang}`,
      baopai: b.shan.baopai.slice(),
      paishu: b.shan.paishu,
    },
    view: {
      ponds: v.pondCount.map((l) => l.length),
      counts: m.seats.map((s, o) => (o === 0 ? -1 : s.handCount + (s.drawn ? 1 : 0))),
      melds: m.seats.map((s) => s.melds.length),
      dora: m.dora.slice(),
    },
  };
};

export default async function (page, shot) {
  const r = rng(SEED * 7919);
  const fail = (msg, snap) => {
    console.log('NG:', msg);
    if (snap) console.log(JSON.stringify(snap).slice(0, 3000));
    throw new Error(msg);
  };
  await page.evaluate(([seed, length]) => {
    // 進行役の山の並びも Math.random で決まるので、種を固定すると同じ対局になる
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const g = window.__game;
    g.save.name = 'ゆうき';
    g.save.free.length = length;
    g.match.pace = 0.15;
  }, [SEED, LENGTH]);

  // タイトル → 準備の画面 → はじめる
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(400);
  await shot('match-setup');
  await page.click('#fsStart');

  const stats = { turns: 0, checks: 0, discards: { space: 0, key: 0, mouse: 0 }, acts: {}, panels: {}, hands: 0, scoreChecks: 0, pauseCheck: false };
  const shotsTaken = new Set();
  let lastAfter = null;
  let lastRound = null;
  let lastChange = Date.now();
  let lastKey = '';

  const press = async (id) => {
    stats.acts[id] = (stats.acts[id] ?? 0) + 1;
    await page.click(`#mtActs button[data-id="${CSS_ESCAPE(id)}"]`);
  };
  const CSS_ESCAPE = (s) => s.replace(/["\\]/g, '\\$&');

  for (;;) {
    const s = await page.evaluate(SNAP);
    if (s.errors.length) fail('画面の側のエラー: ' + s.errors[0], null);
    if (s.live && s.mism) fail('出せない返事を送った', s);
    const key = JSON.stringify([s.acts, s.panel?.title, s.turn?.riichi, s.slots?.length, s.model?.paishu, s.view?.ponds]);
    if (key !== lastKey) {
      lastKey = key;
      lastChange = Date.now();
    } else if (Date.now() - lastChange > 90000) {
      fail('90秒のあいだ画面が進まない', s);
    }

    if (s.title && !s.live) {
      console.log('タイトルへ戻った');
      break;
    }

    // 結果の箱
    if (s.panel) {
      const t = s.panel.title;
      stats.panels[t] = (stats.panels[t] ?? 0) + 1;
      if (s.panel.height > 1060) fail(`結果の箱が画面からはみ出す(高さ ${s.panel.height})`, s);
      if (!shotsTaken.has(t)) {
        shotsTaken.add(t);
        await page.waitForTimeout(500);
        await shot('match-panel-' + (t === 'あがり' ? 'hule' : t === '流局' ? 'pingju' : 'jieju'));
      }
      if (t === '終局') {
        const sum = s.panel.after.reduce((a, b) => a + b, 0);
        if (sum !== 100000) fail('終局の点数の合計が 100000 でない: ' + sum, s);
        console.log('終局', s.panel.after.join(' '));
        await page.click('.mt-end .btns button[data-id="title"]');
        await page.waitForTimeout(1500);
        continue;
      }
      lastAfter = s.panel.after;
      await page.click('.mt-end .btns button[data-id="next"]');
      await page.waitForTimeout(300);
      continue;
    }
    if (!s.live) {
      await page.waitForTimeout(300);
      continue;
    }

    // 局が変わった: 前の結果の箱の「あとの点数」と、進行役の点数が合うか
    if (s.model.round !== lastRound && (s.turn || s.acts.length)) {
      if (lastRound !== null) {
        stats.hands++;
        if (lastAfter) {
          const got = s.model.defen.join(' ');
          if (got !== lastAfter.join(' ')) fail(`前の局の結果の点数 ${lastAfter.join(' ')} と、進行役の点数 ${got} が合わない`, s);
          stats.scoreChecks++;
        }
        if (HANDS && stats.hands >= HANDS) {
          console.log(`${HANDS} 局で止める`);
          break;
        }
      }
      lastRound = s.model.round;
      lastAfter = null;
    }

    const waiting = s.turn || s.acts.length;
    if (!waiting) {
      await page.waitForTimeout(150);
      continue;
    }

    // 入力待ち: 画面と盤面が合うか
    const conc = tilesOf(s.model.hand.split(',')[0]);
    const shown = s.slots.map((x) => x.code);
    if (sorted(conc) !== sorted(shown)) fail(`手牌が合わない 画面 ${shown.join('')} / 盤面 ${s.model.hand}`, s);
    for (let o = 0; o < 4; o++) {
      if (s.view.ponds[o] !== s.model.ponds[o]) fail(`席${o}の河の枚数が合わない 画面 ${s.view.ponds[o]} / 盤面 ${s.model.ponds[o]}`, s);
      if (s.view.melds[o] !== s.model.melds[o]) fail(`席${o}の鳴きの数が合わない`, s);
      if (o > 0 && s.view.counts[o] !== s.model.counts[o]) fail(`席${o}の手牌の枚数が合わない 画面 ${s.view.counts[o]} / 盤面 ${s.model.counts[o]}`, s);
    }
    if (s.view.dora.join() !== s.model.baopai.join()) fail(`ドラ表示が合わない 画面 ${s.view.dora} / 盤面 ${s.model.baopai}`, s);
    const sum = s.model.defen.reduce((a, b) => a + b, 0) + s.model.lizhibang * 1000;
    if (sum !== 100000) fail('点数とリーチ棒の合計が 100000 でない: ' + sum, s);
    stats.checks++;

    if (s.turn) {
      stats.turns++;
      if (stats.turns === 2) await shot('match-turn');
      const o = s.turn.opts;
      const accept = POLICY !== 'pass';
      if (s.acts.includes('tsumo')) {
        await press('tsumo');
      } else if (s.turn.riichi) {
        // リーチの牌えらび: 暗くなっていない牌から
        const ok = s.slots.filter((x) => !x.locked);
        if (!ok.length) fail('リーチで捨てられる牌が無い', s);
        if (!shotsTaken.has('riichi')) {
          shotsTaken.add('riichi');
          await shot('match-riichi-pick');
        }
        await page.mouse.click(ok[0].x, 984);
        stats.discards.mouse++;
      } else if (accept && s.acts.includes('riichi')) {
        await press('riichi');
      } else if (accept && s.acts.includes('gang') && r() < 0.8) {
        await press('gang');
        await page.waitForTimeout(200);
        const sub = await page.evaluate(() => [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id));
        const g = sub.find((x) => x.startsWith('g:'));
        if (g) await press(g);
      } else {
        // 向聴数が小さくなる牌を捨てる。キー(Space、数字)とマウスを混ぜる
        const want = bestDiscard(s.model.hand, o.dapai);
        const slot = s.slots.find((x) => (x.drawn ? x.code + '_' : x.code) === want) ?? s.slots.find((x) => !x.locked);
        const how = r();
        if (slot.drawn && how < 0.5) {
          await page.keyboard.press('Space');
          stats.discards.space++;
        } else if (!slot.drawn && how < 0.75) {
          const i = s.slots.filter((x) => !x.drawn).indexOf(slot);
          const codes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'IntlYen'];
          if (codes[i] === 'IntlYen') {
            await page.mouse.click(slot.x, 984);
            stats.discards.mouse++;
          } else {
            await page.keyboard.press(codes[i]);
            stats.discards.key++;
          }
        } else {
          await page.mouse.click(slot.x, 984);
          stats.discards.mouse++;
        }
        // 一度だけ、相手の番にメニューを開いて、進行が止まるかを見る
        if (!stats.pauseCheck && stats.turns >= 3) {
          await page.waitForTimeout(150);
          await page.click('#mtMenu');
          await page.waitForSelector('.overlay.on');
          const p0 = await page.evaluate(() => window.__game.match.human.model.shan.paishu);
          await page.waitForTimeout(4000);
          const p1 = await page.evaluate(() => window.__game.match.human.model.shan.paishu);
          if (p0 - p1 > 1) fail(`メニューを開いているあいだに進んだ(${p0} → ${p1})`, null);
          await shot('match-menu');
          await page.click('#pClose');
          stats.pauseCheck = true;
        }
      }
      await page.waitForTimeout(250);
      continue;
    }

    // ほかの人の捨て牌への応答
    const acts = s.acts;
    if (acts.includes('ron')) await press('ron');
    else if (POLICY === 'accept' && acts.some((a) => a === 'pon' || a === 'chi' || a === 'kan') && r() < 0.6) {
      const a = ['kan', 'pon', 'chi'].find((x) => acts.includes(x));
      await press(a);
      await page.waitForTimeout(200);
      const sub = await page.evaluate(() => [...document.querySelectorAll('#mtActs button')].map((b) => b.dataset.id));
      const m = sub.find((x) => x.startsWith('m:'));
      if (m) {
        if (!shotsTaken.has('choose')) {
          shotsTaken.add('choose');
          await shot('match-call-choose');
        }
        await press(m);
      }
      if (!shotsTaken.has('call')) {
        shotsTaken.add('call');
        await page.waitForTimeout(700);
        await shot('match-after-call');
      }
    } else if (acts.includes('pass')) await press('pass');
    else if (acts.includes('cancel')) await press('cancel');
    else if (acts.includes('back')) await press('back');
    await page.waitForTimeout(250);
  }
  console.log('結果:', JSON.stringify(stats));
}
