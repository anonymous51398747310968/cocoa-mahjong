// 最後まで(または章を1つ)通して遊び、目印のメッセージで画面を撮る。目印は shot-keys.mjs にある。
// 答えは進行役が出している window.__game.novel.answer を使う。
// 環境変数 FULL_START=ch2 か ch2:scene で、その章(場面)から始める。
// CHAPTER=ch4 なら、その章だけを頭から終わりまで通す(npm run play:chapter)。
// 通した章の目印を1つでも撮れなかったら、失敗で終わる(場面の途中から始めたときは、数えるだけ)
// 「はじめから」の通しは、本編を卒業したあと、章セレクトから応用編を開いて最後まで続ける
// (応用編が開くこと、応用編の終わりの札が出ることも、ここで見る)。通していない章が1つでもあれば、失敗で終わる
import { makePlayer } from './play-lib.mjs';
import { KEYS } from './shot-keys.mjs';

const ORDER = Object.keys(KEYS);

export default async function (page, shot, { fast = true, settle = (ms) => page.waitForTimeout(ms) } = {}) {
  const only = process.env.CHAPTER;
  const start = only ?? process.env.FULL_START;
  if (only && !KEYS[only]) throw new Error('CHAPTER の章が無い: ' + only);
  if (start) {
    await page.evaluate(([ch, sc]) => {
      const g = window.__game;
      g.save.name = '俺';
      g.save.settings.textSpeed = 3;
      void g.startChapter(ch, sc || undefined);
    }, start.split(':'));
  } else {
    await page.click('#tNew');
    await page.fill('#nameInput', '俺');
    await page.click('#nOk');
    await page.evaluate(() => { window.__game.save.settings.textSpeed = 3; });
  }
  // 章の切り替えの幕が閉じ、絵を読み終えて、タイトルが下がるまで待つ
  await page.waitForFunction(() => !document.getElementById('title').classList.contains('on'), null, { timeout: 120000 });
  const player = makePlayer(page, shot, { fast, settle });
  const seen = new Set();
  const played = new Set();
  let picks = 0, quizzes = 0, msgs = 0, last = '';
  let wrongPickDone = false, wrongQuizDone = false, wrongAtDone = false;
  let advStarted = false;
  const endCards = [];
  // タイトルに戻ったときの、おしまいの札の見出し
  const endCard = async () => {
    await page.waitForSelector('#pClose', { timeout: 15000 });
    const head = await page.evaluate(() => document.querySelector('#overlay .panel h2')?.textContent ?? '');
    endCards.push(head);
    return head;
  };
  for (let i = 0; i < 40000; i++) {
    const st = await player.read();
    if (st.title) {
      console.log('reached title at step', i);
      if (only) break;
      const head = await endCard();
      // 本編を終えたところ。札を閉じ、章セレクトから応用編の1つめを開いて続ける
      if (!advStarted && ORDER.includes('adv1') && st.cleared.includes('epilogue') && !st.cleared.includes('adv1')) {
        advStarted = true;
        if (!head.includes('卒業')) throw new Error('本編の終わりの札が出ていない: ' + head);
        await shot('z-graduate');
        await page.click('#pClose');
        await page.click('#tChap');
        const row = page.locator('#overlay [data-ch="adv1"]');
        if (await row.evaluate((el) => el.classList.contains('locked'))) throw new Error('エピローグを終えても、章セレクトの応用編が開いていない');
        await shot('z-chapters-adv');
        await row.click();
        await page.waitForFunction(() => !document.getElementById('title').classList.contains('on'), null, { timeout: 120000 });
        continue;
      }
      break;
    }
    if (only && st.cleared.includes(only)) { console.log('chapter cleared at step', i); break; }
    player.watch(st);
    if (st.chapter) played.add(st.chapter);
    if (st.text !== last) { last = st.text; msgs++; }
    for (const [k, name] of KEYS[st.chapter] ?? []) {
      if (!seen.has(name) && st.text.includes(k) && st.next) { seen.add(name); await settle(700); await shot(name); }
    }
    if (st.choices.length) {
      if (st.quiz) {
        quizzes++;
        // 最初の問題では、わざと2回まちがえて、ヒントと正解の強調を確かめる
        await player.answerQuiz(st, wrongQuizDone ? null : 'x-quiz');
        wrongQuizDone = true;
      } else {
        await player.choose(0);
      }
      continue;
    }
    if (st.pick) {
      picks++;
      // 最初の牌えらびと、最初の「組で答える」牌えらびでは、わざと2回まちがえてヒントと光り方を確かめる
      const tag = st.pickByAt ? (wrongAtDone ? null : 'x-at') : (wrongPickDone ? null : 'x-pick');
      if (st.pickByAt) wrongAtDone = true; else wrongPickDone = true;
      await player.answerPick(st, tag);
      continue;
    }
    // メッセージを出しきったのを見てから送る(出しきる前に押すと、目印を撮る前に進んでしまう)
    await player.advance(st);
  }
  await settle(500);
  await shot('z-final');
  const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('cocoa-mahjong-save-v1')));
  // 「はじめから」の通しは、全部の章を通っていること(本編の卒業で止まっていないこと)
  if (!only && !start) {
    const skipped = ORDER.filter((c) => !played.has(c));
    if (skipped.length) throw new Error('通していない章がある: ' + skipped.join(','));
    if (ORDER.includes('adv5') && !(endCards[endCards.length - 1] ?? '').includes('応用編クリア')) throw new Error('応用編の終わりの札が出ていない: ' + endCards.join(' / '));
  }
  // 数えるのは、通した章の目印だけ
  const chapters = only ? [only] : ORDER.filter((c) => played.has(c));
  const want = chapters.flatMap((c) => KEYS[c]);
  const missing = want.filter(([, n]) => !seen.has(n)).map(([, n]) => n);
  console.log('messages:', msgs, 'picks:', picks, 'quizzes:', quizzes, 'shots:', (want.length - missing.length) + '/' + want.length, '(' + chapters.join(',') + ')');
  console.log('missing shots:', missing.join(',') || 'none');
  console.log('cleared:', sv.cleared, 'terms:', sv.terms.length, 'progress:', sv.progress, 'read:', Object.keys(sv.read).length);
  // 場面の途中から始めたときは、その前の目印は通らないので、数えるだけにする
  const partial = !!start && start.includes(':');
  if (missing.length && !partial) throw new Error('撮れなかった目印がある: ' + missing.join(','));
}
