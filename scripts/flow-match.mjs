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
//   MATCH_RIG     1 にすると、先に1回始めてメニューからやめ(途中でやめて始め直す確認)、
//                 次の対局の最初の2局に山を仕込む。1局目は主人公がリーチしてツモ、2局目はリーチしてロンになりやすい山
//                 kan にすると、1局目に主人公が暗槓できる山(最初のツモで4枚目。もう1組の4枚目は相手の手に)
//   MATCH_SHOT_TURN  自分の何手目で手番の画面を撮るか(既定 2)
//   MATCH_AGAIN   1 にすると、終局の箱で「もう一度」を押し、2回目の対局を1局打ってから止める
//   MATCH_RAUTO   0 にすると、設定の「リーチ後の打牌」を「自分で」にする
//   MATCH_CUTIN   設定のカットインの頻度(always / win / off)
//   MATCH_PACE    演出の待ち時間の倍率(既定 0.15)。1 にすると、実際に遊ぶときと同じ間で進む
import Majiang from '@kobalab/majiang-core';

const POLICY = process.env.MATCH_POLICY ?? 'accept';
const HANDS = Number(process.env.MATCH_HANDS ?? 0);
const SEED = Number(process.env.MATCH_SEED ?? 1);
const LENGTH = process.env.MATCH_LENGTH ?? 'tonpu';
const RIG = process.env.MATCH_RIG === '1' || process.env.MATCH_RIG === 'kan' ? process.env.MATCH_RIG : null;
const AGAIN = process.env.MATCH_AGAIN === '1';
// 設定「リーチ後の打牌」が「自動」(既定)か
const RAUTO = process.env.MATCH_RAUTO !== '0';
const PACE = Number(process.env.MATCH_PACE ?? 0.15);

// 手牌の位置は舞台の座標。小さい画面で撮影する場合も同じ牌を押す。
export async function clickHand(page, x) {
  const stage = await page.locator('#stage').boundingBox();
  await page.mouse.click(stage.x + stage.width * x / 1920, stage.y + stage.height * 984 / 1080);
}

/** 進行役に、仕込んだ山を使わせる(ページの中で動かす)。主人公の配牌とツモ、相手の配牌、王牌を決め、残りはでたらめ */
export const INSTALL_RIG = (set) => {
  const g = window.__game.match.game;
  const proto = Object.getPrototypeOf(g);
  const Shan = g._model.shan.constructor;
  const orig = proto.qipai;
  // m23456 p234 s234 p88: 1・4・7萬待ち
  const hand = ['m2', 'm3', 'm4', 'm5', 'm6', 'p2', 'p3', 'p4', 's2', 's3', 's4', 'p8', 'p8'];
  // m111 p999 s159 z1234: テンパイしていないので、リーチより先にカンを選べる
  const kanHand = ['m1', 'm1', 'm1', 'p9', 'p9', 'p9', 's1', 's5', 's9', 'z1', 'z2', 'z3', 'z4'];
  window.__rig = Array.isArray(set) ? set : set === 'kan' ? [{ hand: kanHand, draws: ['m1'], opp: ['p9'] }] : [
    // 1回目のツモは中(リーチで捨てる)、2回目のツモであがる。残りのあがり牌と中は王牌へ
    { hand, draws: ['z7', 'm4', 'm1', 'm7'], dead: ['z7', 'z7', 'z7', 'm1', 'm1', 'm1', 'm4', 'm4', 'm7', 'm7', 'm7'] },
    // あがり牌はすべて相手の配牌へ(主人公はツモであがれない)
    { hand, opp: ['m1', 'm1', 'm1', 'm1', 'm4', 'm4', 'm4', 'm7', 'm7', 'm7', 'm7'] },
  ];
  window.__rigUsed = 0;
  proto.qipai = function (shan) {
    const spec = !shan && window.__rig.shift();
    if (spec) {
      const model = this._model;
      // player_id[l] = (qijia + jushu + l) % 4。主人公はプレイヤー 0
      const hl = (4 - ((model.qijia + model.jushu) % 4)) % 4;
      const s = new Shan(this._rule);
      const pool = s._pai.slice();
      const take = (p) => {
        const i = pool.indexOf(p);
        if (i < 0) throw new Error('山に ' + p + ' が無い');
        pool.splice(i, 1);
        return p;
      };
      // P は取る順(配牌 13枚×4人、そのあとツモ)。D は王牌(4 がドラ表示、9 が裏ドラ表示)
      const P = new Array(122).fill(null);
      const D = new Array(14).fill(null);
      if (spec.indicator) D[4] = take(spec.indicator);
      spec.hand.forEach((p, i) => { P[13 * hl + i] = take(p); });
      (spec.draws ?? []).forEach((p, j) => { P[52 + hl + 4 * j] = take(p); });
      const oppSlots = [];
      for (let i = 0; i < 13; i++) for (let l = 0; l < 4; l++) if (l !== hl) oppSlots.push(13 * l + i);
      (spec.opp ?? []).forEach((p, i) => { P[oppSlots[i]] = take(p); });
      const deadSlots = [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13];
      (spec.dead ?? []).forEach((p, i) => { D[deadSlots[i]] = take(p); });
      for (const a of [P, D]) for (let i = 0; i < a.length; i++) if (a[i] === null) a[i] = pool.shift();
      s._pai = D.concat(P.slice().reverse());
      s._baopai = [s._pai[4]];
      if (s._fubaopai) s._fubaopai = [s._pai[9]];
      shan = s;
      window.__rigUsed++;
    }
    return orig.call(this, shan);
  };
};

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
          head: panel.querySelector('.res-head')?.textContent ?? '',
          ids: [...panel.querySelectorAll('.btns button')].map((x) => x.dataset.id),
          after: [...panel.querySelectorAll('.rows .sc.after')].map((x) => Number(x.textContent)),
          html: panel.innerHTML.length,
          height: panel.querySelector('.box')?.getBoundingClientRect().height ?? 0,
          // 前の周回で見た箱か(クリックが効く前にもう一度見ただけなら、数えない)
          seen: panel.querySelector('.box')?.dataset.seen === '1',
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
      // 主人公がリーチの牌のあとに捨てた枚数(鳴かれた牌も数える)
      riichiAfter: (() => {
        const p = b.he[seat]._pai;
        const i = p.findIndex((x) => x.includes('*'));
        return i < 0 ? 0 : p.length - i - 1;
      })(),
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
  await page.evaluate(([seed, length, rauto, cutin, pace]) => {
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
    g.save.name = '俺';
    g.save.free.length = length;
    g.match.pace = pace;
    if (rauto === '0') g.save.settings.riichiAuto = false;
    if (cutin) g.save.settings.cutin = cutin;
  }, [SEED, LENGTH, process.env.MATCH_RAUTO ?? '', process.env.MATCH_CUTIN ?? '', PACE]);

  if (RIG) {
    // 1回目は、始めてすぐメニューからやめる。そのあいだに山を仕込む
    await page.click('#tFree');
    await page.waitForSelector('.fs-char');
    await page.click('#fsStart');
    await page.waitForFunction(() => !!window.__game.match.game?._model?.shan, null, { timeout: 120000 });
    await page.evaluate(INSTALL_RIG, RIG);
    await page.waitForTimeout(2500);
    await page.click('#mtMenu');
    await page.waitForSelector('.overlay.on #mTitle');
    const hint = await page.evaluate(() => document.querySelector('.overlay.on .hint')?.textContent);
    if (hint !== 'この対局は保存されません') fail('対局中のメニューの説明が違う: ' + hint, null);
    await page.click('#mTitle');
    await page.waitForSelector('#title.on');
    await page.waitForTimeout(3000);
    const after = await page.evaluate(() => ({ active: window.__game.match.active, errors: window.__game.match.errors.slice() }));
    if (after.active) fail('メニューからやめても対局が終わらない', null);
    if (after.errors.length) fail('やめたあとにエラー: ' + after.errors[0], null);
    console.log('途中でやめてタイトルへ戻った');
  }

  // カットインと吹き出しを記録する。最初のカットインは、出たらすぐ押して飛ばす(飛ばしても対局が進むか)
  await page.evaluate(() => {
    const w = (window.__watch = { cut: {}, says: [], skipped: 0 });
    const seen = new WeakSet();
    new MutationObserver(() => {
      const cut = document.querySelector('#mtCut.on');
      if (cut && !seen.has(cut.firstElementChild ?? cut)) {
        seen.add(cut.firstElementChild ?? cut);
        const word = cut.querySelector('.word')?.textContent ?? '?';
        w.cut[word] = (w.cut[word] ?? 0) + 1;
        if (!w.skipped) {
          w.skipped = 1;
          cut.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }
      }
      for (const b of document.querySelectorAll('.mt-say')) {
        if (seen.has(b)) continue;
        seen.add(b);
        const seat = b.closest('[id^="mtSeat"]')?.id.slice(6);
        w.says.push(`${seat}:${b.textContent}`);
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });

  // タイトル → 準備の画面 → はじめる
  await page.click('#tFree');
  await page.waitForSelector('.fs-char');
  await page.waitForTimeout(400);
  await shot('match-setup');
  await page.click('#fsStart');

  const stats = { turns: 0, checks: 0, discards: { space: 0, key: 0, mouse: 0 }, acts: {}, panels: {}, reclicks: 0, afterRiichi: 0, autoWaited: 0, postRiichiDiscards: 0, hands: 0, scoreChecks: 0, pauseCheck: false, wins: [], again: false };
  const shotsTaken = new Set();
  let lastAfter = null;
  let lastRound = null;
  let riichiSeen = 0;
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
    // リーチのあとに捨てた枚数を数える(局が変わると 0 に戻る)
    if (s.live) {
      if (s.model.riichiAfter > riichiSeen) stats.postRiichiDiscards += s.model.riichiAfter - riichiSeen;
      riichiSeen = s.model.riichiAfter;
    }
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
    if (s.panel && s.panel.seen) {
      // 同じ箱がまだ出ている。「次へ」を押し直す
      stats.reclicks++;
      await page.click('.mt-end .btns button.primary');
      await page.waitForTimeout(300);
      continue;
    }
    if (s.panel) {
      const t = s.panel.title;
      await page.evaluate(() => { const b = document.querySelector('#mtEnd.on .box'); if (b) b.dataset.seen = '1'; });
      stats.panels[t] = (stats.panels[t] ?? 0) + 1;
      if (s.panel.height > 1060) fail(`結果の箱が画面からはみ出す(高さ ${s.panel.height})`, s);
      if (t === 'あがり') {
        stats.wins.push(s.panel.head);
        console.log('あがり:', s.panel.head);
      }
      const many = RIG && t === 'あがり';
      if (!shotsTaken.has(t) || many) {
        shotsTaken.add(t);
        await page.waitForTimeout(500);
        await shot('match-panel-' + (t === 'あがり' ? 'hule' : t === '流局' ? 'pingju' : t === 'はじめての役' ? 'first' : 'jieju') + (many ? '-' + stats.panels[t] : ''));
      }
      if (t === '終局') {
        const sum = s.panel.after.reduce((a, b) => a + b, 0);
        if (sum !== 100000) fail('終局の点数の合計が 100000 でない: ' + sum, s);
        console.log('終局', s.panel.after.join(' '));
        if (AGAIN && !stats.again) {
          // 「もう一度」: 2回目の対局を1局だけ打つ
          stats.again = true;
          await page.click('.mt-end .btns button[data-id="again"]');
          lastAfter = null;
          lastRound = null;
          stats.hands = 0;
          await page.waitForTimeout(1500);
          continue;
        }
        await page.click('.mt-end .btns button[data-id="title"]');
        await page.waitForTimeout(1500);
        continue;
      }
      // 初めての役の箱は、点数を出さない
      if (t !== 'はじめての役') lastAfter = s.panel.after;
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
        const limit = stats.again ? 1 : HANDS;
        if (limit && stats.hands >= limit) {
          console.log(`${limit} 局で止める`);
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
      if (stats.turns === Number(process.env.MATCH_SHOT_TURN ?? 2)) await shot('match-turn');
      // リーチのあと(盤面の手に * が付く)は、引いた牌だけが選べる
      if (s.model.hand.includes('*') && !s.turn.riichi) {
        const open = s.slots.filter((x) => !x.locked);
        if (open.length !== 1 || !open[0].drawn) fail('リーチのあとに、引いた牌のほかも選べる', s);
        if (!s.acts.includes('tsumo')) stats.afterRiichi++;
        if (!shotsTaken.has('after-riichi')) {
          shotsTaken.add('after-riichi');
          await shot('match-after-riichi');
        }
        // 「自動」のときは、ツモもカンもできなければ手を出さない(引いた牌がひとりでに捨てられるはず)
        if (RAUTO && !s.acts.includes('tsumo') && !s.acts.includes('gang')) {
          const moved = await page.waitForFunction(() => !window.__game.match.turnWait, null, { timeout: 20000 }).then(() => true, () => false);
          if (!moved) fail('リーチのあと、引いた牌が自動で捨てられない', s);
          stats.autoWaited++;
          continue;
        }
      }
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
        await clickHand(page, ok[0].x);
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
            await clickHand(page, slot.x);
            stats.discards.mouse++;
          } else {
            await page.keyboard.press(codes[i]);
            stats.discards.key++;
          }
        } else {
          await clickHand(page, slot.x);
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
    // 鳴くかどうかをきかれた画面(捨てられた牌が卓の上で目立ち、ボタンにも出る)
    if (!shotsTaken.has('offer') && acts.some((x) => x === 'pon' || x === 'chi' || x === 'kan')) {
      shotsTaken.add('offer');
      await page.waitForTimeout(300);
      await shot('match-call-offer');
    }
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
  if (RIG) stats.rigUsed = await page.evaluate(() => window.__rigUsed);
  console.log('結果:', JSON.stringify(stats));
  const watch = await page.evaluate(() => window.__watch);
  console.log('カットイン:', JSON.stringify(watch.cut), '飛ばした:', watch.skipped, '吹き出し:', watch.says.length);
  console.log('吹き出しの例:', watch.says.slice(0, 40).join(' / '));
}
