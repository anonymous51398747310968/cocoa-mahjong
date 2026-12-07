// 最後まで(または章を1つ)通して遊び、目印のメッセージで画面を撮る。目印は shot-keys.mjs にある。
// 答えは進行役が出している window.__game.novel.answer を使う。
// 環境変数 FULL_START=ch2 か ch2:scene で、その章(場面)から始める。
// CHAPTER=ch4 なら、その章だけを頭から終わりまで通す(npm run play:chapter)。
// 通した章の目印を1つでも撮れなかったら、失敗で終わる(場面の途中から始めたときは、数えるだけ)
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
  for (let i = 0; i < 20000; i++) {
    const st = await player.read();
    if (st.title) { console.log('reached title at step', i); break; }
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
