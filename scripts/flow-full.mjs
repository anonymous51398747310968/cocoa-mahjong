const KEYS = [
  ['湯気の立つ', 'a-coffee'], ['――ガタン', 'b-gatan'], ['両手で木の箱', 'c-box-prop'], ['みんなで、箱を', 'd-box3d'],
  ['ぎっしり並んで', 'e-box-open'], ['麻雀牌', 'f-box-pick'], ['まっかせなさ', 'g-proud'], ['これで全部の種類', 'h-lay'],
  ['まずは一番上', 'i-man'], ['次は2列目', 'j-pin'], ['……鳥ですね', 'k-bird'], ['ここまでの3つ', 'l-suhai'],
  ['左の4つは', 'm-kaze'], ['不良品', 'n-haku'], ['抜き打ち', 'n2-recall'], ['4枚ずつ', 'o-four'], ['準備はいい', 'p2-test'], ['1から順に', 'p-yomi'], ['全問正解', 'q-clear'],
  ['壁みたいに', 'r-tableau'], ['ある形にそろえた', 's-tableau2'], ['はーい', 't-end'],
];
const CORRECT = ['7のピンズ', '36枚', '136枚'];
function codeOf(prompt) {
  const m = prompt.match(/「(\d)の(マンズ|ピンズ|ソーズ)」/);
  if (m) return ({ マンズ: 'm', ピンズ: 'p', ソーズ: 's' })[m[2]] + m[1];
  if (prompt.includes('三元牌')) return 'z6';
  if (prompt.includes('白')) return 'z5';
  if (prompt.includes('東')) return 'z1';
  if (prompt.includes('中')) return 'z7';
  throw new Error('unknown prompt ' + prompt);
}
export default async function (page, shot) {
  await page.click('#tNew');
  await page.fill('#nameInput', 'ゆうき');
  await page.click('#nOk');
  await page.evaluate(() => { window.__game.save.settings.textSpeed = 3; });
  const seen = new Set();
  let picks = 0, quizzes = 0, msgs = 0, last = '';
  let wrongPickDone = false, wrongQuizDone = false;
  for (let i = 0; i < 4000; i++) {
    const st = await page.evaluate(() => ({
      title: document.getElementById('title').classList.contains('on'),
      overlay: document.getElementById('overlay').classList.contains('on'),
      choices: Array.from(document.querySelectorAll('#choices .choice')).map((b) => b.textContent),
      glow: Array.from(document.querySelectorAll('#choices .choice.glow')).length,
      pick: document.getElementById('pickBanner').classList.contains('on') ? document.getElementById('pickBanner').textContent : '',
      text: document.getElementById('msgText').textContent,
      next: document.getElementById('msgNext').classList.contains('on'),
    }));
    if (st.title) { console.log('reached title at step', i); break; }
    if (st.text !== last) { last = st.text; msgs++; }
    for (const [k, name] of KEYS) {
      if (!seen.has(name) && st.text.includes(k) && st.next) { seen.add(name); await page.waitForTimeout(700); await shot(name); }
    }
    if (st.choices.length) {
      const ci = st.choices.findIndex((c) => CORRECT.includes(c));
      if (ci >= 0) {
        quizzes++;
        if (!wrongQuizDone) {
          // わざと2回まちがえて、ヒントと正解の強調を確かめる
          wrongQuizDone = true;
          const wi = ci === 0 ? 1 : 0;
          await page.click(`#choices .choice:nth-child(${wi + 1})`);
          await page.waitForTimeout(300); await shot('x-quiz-hint');
          await page.keyboard.press('Enter'); await page.waitForTimeout(300);
          await page.click(`#choices .choice:nth-child(${wi + 1})`);
          await page.waitForTimeout(400); await shot('x-quiz-glow');
          const g = await page.evaluate(() => document.querySelectorAll('#choices .choice.glow').length);
          console.log('quiz glow after 2 wrong:', g);
        }
        await page.click(`#choices .choice:nth-child(${ci + 1})`);
      } else {
        await page.click('#choices .choice:nth-child(1)');
      }
      await page.waitForTimeout(150);
      continue;
    }
    if (st.pick) {
      picks++;
      const code = codeOf(st.pick);
      await page.waitForTimeout(900);
      if (!wrongPickDone) {
        wrongPickDone = true;
        await shot('x-pick-banner');
        const w = await page.evaluate(() => window.__game.table.screenOf('m1'));
        await page.mouse.click(w.x, w.y);
        await page.waitForTimeout(400); await shot('x-pick-hint');
        await page.keyboard.press('Enter'); await page.waitForTimeout(500);
        const w2 = await page.evaluate(() => window.__game.table.screenOf('m2'));
        await page.mouse.click(w2.x, w2.y);
        await page.waitForTimeout(700); await shot('x-pick-glow');
      }
      const p = await page.evaluate((c) => window.__game.table.screenOf(c), code);
      if (!p) throw new Error('no tile ' + code);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(300);
      continue;
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(500);
  await shot('z-final');
  const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('cocoa-mahjong-save-v1')));
  console.log('messages:', msgs, 'picks:', picks, 'quizzes:', quizzes, 'shots:', [...seen].length + '/' + KEYS.length);
  console.log('missing shots:', KEYS.filter(([, n]) => !seen.has(n)).map(([, n]) => n).join(',') || 'none');
  console.log('cleared:', sv.cleared, 'terms:', sv.terms.length, 'progress:', sv.progress, 'read:', Object.keys(sv.read).length);
}
