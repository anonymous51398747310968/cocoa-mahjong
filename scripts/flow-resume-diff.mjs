// メッセージの途中でやめて、読み込み直して「つづきから」を押したとき、
// タイトルが下がった瞬間にもう舞台(背景、立ち絵、卓、場、メッセージ)ができていて、やめたときと同じかを確かめる。
// その前に、ページを読み直しただけのとき(スマホでメモリが足りなくなったときに起きる)も確かめる:
// タイトルを挟まずに同じ画面に戻ること、進まないうちにもう一度読み直されたらタイトルが出ること。
// 使い方: CASES='ch4:riichi:3,ch4:riichi:>riichiRon' npm run play:resume
//   章:場面:数 = 場面の頭から、その数だけ進めてやめる(問題で止まったら、そこでやめる)
//   章:場面:数+ = 問題で止まらず、正解して進める(テストの途中の問題まで行って、そこでやめる)
//   章:場面:>次の場面 = 次の場面に入るまで進めてやめる(場面をまたいだ状態を確かめる)
const CASES = (process.env.CASES ?? 'ch3:yama:7,ch3:tsumo:99,ch3:mine:99,ch3:order:3,ch3:agari:99,ch3:kyoku:12,ch3:ron:99,ch3:dora:9,ch3:dorarule:99,ch3:matome:9')
  .split(',').map((c) => { const [a, b, n] = c.split(':'); return [a, b, n]; });

const state = () => {
  const g = window.__game;
  const world = document.getElementById('world');
  return {
    text: document.getElementById('msgText').textContent.slice(0, 30),
    next: document.getElementById('msgNext').classList.contains('on'),
    name: document.getElementById('msgName').style.display === 'none' ? '' : document.getElementById('msgName').textContent,
    chars: [...g.novel.slots.entries()].map(([w, s]) => `${w}:${s.pos}:${s.face}${s.el.classList.contains('in') ? '' : '(not in)'}`).join(' '),
    mode3d: world.classList.contains('mode3d'),
    seats: document.getElementById('seats').classList.contains('on'),
    prop: document.getElementById('prop').classList.contains('on') ? document.getElementById('prop').className : '',
    fade: document.getElementById('fade').classList.contains('on'),
    tiles: g.table.tiles.map((t) => t.code).join(' '),
    choices: [...document.querySelectorAll('#choices .choice')].map((b) => b.textContent).join('/'),
    banner: document.getElementById('pickBanner').classList.contains('on') ? document.getElementById('pickBanner').textContent : '',
    answer: JSON.stringify(g.novel.answer),
    bg: getComputedStyle(document.getElementById('bg')).backgroundImage.slice(0, 40),
    field: (() => { const f = g.table.field; return f && f.wall.length ? `${f.round}|${f.remaining}|` + f.hands.map((h) => h.length).join(',') + '|' + f.ponds.map((p) => p.map((t) => t.code).join('')).join('/') + '|' + f.drawn.map((d) => (d ? d.code : '-')).join(',') : ''; })(),
    // 真ん中の本場とリーチ棒の数、とっておく14枚の牌(ドラ表示と裏ドラ表示をめくると、その牌に替わり、置き場所も変わる)
    meta: (() => { const f = g.table.field; return f && f.wall.length ? `${f.honba ?? '-'}本場|棒${f.kyotaku ?? '-'}|` + f.deadStacks.flatMap((st) => [f.wall[st * 2 + 1], f.wall[st * 2]]).map((s) => (s?.tile ? s.tile.code + (s.tile.home.distanceTo(s.pos) > 0.01 ? '*' : '') : '-')).join('') : ''; })(),
    riichi: (() => { const f = g.table.field; return f ? `${f.scores.join(',')}|${f.sideways.map((x) => [...x].join('.')).join('/')}|arrows:${f.arrows ? (f.arrows.visible === false ? 'hidden' : f.arrows.material.opacity.toFixed(2)) : '-'}` : ''; })(),
    winds: [...document.querySelectorAll('#seats .seat')].map((s) => (s.querySelector('.seat-wind')?.textContent ?? '') + (s.classList.contains('turn') ? '*' : '')).join(','),
    cam: g.table.camera.position.toArray().map((v) => v.toFixed(1)).join(','),
    // 卓の札と、光らせている牌(並び順の番号)
    labels: g.table.labels.children.map((s) => s.userData.text ?? '?').join('/'),
    lit: g.table.tiles.map((t, i) => (t.glow > 0.5 ? i : -1)).filter((i) => i >= 0).join(','),
  };
};

const KEYS = ['text', 'name', 'chars', 'mode3d', 'seats', 'prop', 'fade', 'tiles', 'bg', 'choices', 'banner', 'answer', 'field', 'meta', 'riichi', 'winds', 'cam', 'labels', 'lit'];

// 会話の画面が出て、操作を待っている
const revealed = () => {
  const on = (id) => document.getElementById(id).classList.contains('on');
  return !on('title') && !on('curtain') && (on('msgNext') || document.querySelectorAll('#choices .choice').length > 0 || on('pickBanner'));
};

// 閉じて開き直す。読み直すだけだと「同じ場所へ戻る」が働くので、このタブの控え(閉じると消えるもの)を消してから読み直す
async function reopen(page) {
  await page.evaluate(() => sessionStorage.removeItem('cocoa-mahjong-run-v1'));
  await page.reload();
  await page.waitForSelector('#title.on', { timeout: 15000 });
}

export default async function (page, shot, { settle = (ms) => page.waitForTimeout(ms) } = {}) {
  const bad = [];
  for (const [ch, sc, stepArg] of CASES) {
    const target = stepArg.startsWith('>') ? stepArg.slice(1) : null;
    const through = stepArg.endsWith('+');
    const steps = parseInt(stepArg, 10);
    await page.evaluate(() => { window.__game.save.name = '俺'; window.__game.save.settings.textSpeed = 3; });
    const before = await page.evaluate(() => document.getElementById('msgText').textContent);
    await page.evaluate(([c, s]) => { void window.__game.startChapter(c, s); }, [ch, sc]);
    await page.waitForFunction((b) => document.getElementById('msgText').textContent !== b && document.getElementById('msgNext').classList.contains('on'), before, { timeout: 120000 });
    for (let i = 0; i < (target ? 400 : steps); i++) {
      const t = await page.evaluate(() => document.getElementById('msgText').textContent);
      if (target && (await page.evaluate(() => window.__game.save.progress?.scene)) === target) break;
      const busy = await page.evaluate(() => !!window.__game.novel.answer || !!document.querySelector('#choices .choice'));
      if (busy && !target && !through) break;
      if (busy) {
        // 正解を選んで先へ(場面をまたいで進めるとき)
        await page.evaluate(() => {
          const g = window.__game;
          const a = g.novel.answer;
          if (a?.quiz) [...document.querySelectorAll('#choices .choice')].find((b) => b.textContent === a.quiz)?.click();
          else if (a?.pick) g.table.onPick?.(g.table.select(a.pick)[0]);
          else document.querySelector('#choices .choice')?.click();
        });
      } else await page.keyboard.press('Enter');
      await page.waitForFunction((b) => (document.getElementById('msgText').textContent !== b && document.getElementById('msgNext').classList.contains('on')) || !!window.__game.novel.answer || !!document.querySelector('#choices .choice'), t, { timeout: 120000 });
      await settle(300);
    }
    await settle(1500);
    const was = await page.evaluate(state);
    const progress = await page.evaluate(() => JSON.stringify(window.__game.save.progress));
    await shot(`r3-${ch}-${sc}-${stepArg.replace('>', 'to-')}-before`);
    // 読み直されたとき(スマホでメモリが足りなくなったときなど)。タイトルを挟まずに、同じ画面に戻る
    await page.reload();
    await page.waitForFunction(revealed, null, { timeout: 120000 });
    await settle(1500);
    const auto = await page.evaluate(state);
    const autoDiff = KEYS.filter((k) => JSON.stringify(was[k]) !== JSON.stringify(auto[k]));
    await shot(`r3-${ch}-${sc}-${stepArg.replace('>', 'to-')}-auto`);
    // 戻した場所から進まないうちに、また読み直されたとき。今度はタイトルが出る(戻しつづけて抜けられなくならないように)
    await page.reload();
    await page.waitForSelector('#title.on', { timeout: 15000 });
    const loopNote = await page.evaluate(() => document.querySelector('#title .notes')?.textContent ?? '');
    // 閉じて開き直したとき(タイトルから、つづきから)
    await reopen(page);
    await settle(800);
    await page.evaluate((fn) => {
      const read = new Function(`return (${fn})()`);
      window.__atReveal = null;
      const t = document.getElementById('title');
      const mo = new MutationObserver(() => {
        if (!t.classList.contains('on') && !window.__atReveal) {
          const anims = document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.target && document.getElementById('world').contains(a.effect.target));
          window.__atReveal = { ...read(), anims: anims.map((a) => `${a.effect.target.id || a.effect.target.className}:${a.transitionProperty ?? a.animationName}`) };
        }
      });
      mo.observe(t, { attributes: true });
    }, state.toString());
    await page.evaluate(() => {
      window.__snd = [];
      const t0 = performance.now();
      for (const m of ['createOscillator', 'createBufferSource']) {
        const orig = AudioContext.prototype[m];
        AudioContext.prototype[m] = function (...a) { window.__snd.push({ m, t: Math.round(performance.now() - t0) }); return orig.apply(this, a); };
      }
      window.__t0 = t0;
    });
    await page.click('#tCont');
    await page.waitForFunction(() => !!window.__atReveal, null, { timeout: 120000 });
    const at = await page.evaluate(() => window.__atReveal);
    await settle(1500);
    const after = await page.evaluate(state);
    const snd = await page.evaluate(() => window.__snd);
    await shot(`r3-${ch}-${sc}-${stepArg.replace('>', 'to-')}-after`);
    console.log(`== ${ch}/${sc} +${stepArg} progress=${progress}`);
    console.log(' やめたとき :', JSON.stringify(was));
    console.log(' 見せた瞬間:', JSON.stringify(at));
    console.log(' 少しあと  :', JSON.stringify(after));
    const diff = KEYS.filter((k) => JSON.stringify(was[k]) !== JSON.stringify(at[k]));
    console.log(' 読み直し  :', JSON.stringify(auto));
    console.log(' 読み直しのちがい:', autoDiff.length ? autoDiff.join(', ') : 'なし', ' 続けて読み直すとタイトル:', loopNote ? 'はい' : 'いいえ(知らせが無い)');
    if (autoDiff.length || !loopNote) bad.push(`${ch}/${sc} +${stepArg}: 読み直し ${autoDiff.join(',') || 'タイトルの知らせが無い'}`);
    console.log(' 音(つづきからのクリック後。select の2つは押した音):', snd.length, JSON.stringify(snd.slice(0, 12)));
    console.log(' ちがい:', diff.length ? diff.join(', ') : 'なし', ' 見せた瞬間に全文:', at.next);
    // 次へ進めることを確かめる(問題などで止まっているときは、そのまま)
    if (after.choices || after.banner) { console.log(' 次へ: (問題・選択肢で待っている)'); await page.evaluate(() => { window.__game.novel.abort(); }); await reopen(page); await settle(800); continue; }
    const t = await page.evaluate(() => document.getElementById('msgText').textContent);
    await page.keyboard.press('Enter');
    await page.waitForFunction((b) => document.getElementById('msgText').textContent !== b || !!window.__game.novel.answer || !!document.querySelector('#choices .choice'), t, { timeout: 120000 });
    console.log(' 次へ:', (await page.evaluate(() => document.getElementById('msgText').textContent)).slice(0, 30));
    // タイトルへ戻す
    await page.evaluate(() => { window.__game.novel.abort(); });
    await reopen(page);
    await settle(800);
  }
  if (bad.length) throw new Error('読み直しで同じ場所に戻らない: ' + bad.join(' / '));
}
