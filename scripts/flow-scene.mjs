// 場面だけを動かす(npm run play:scene)。問題・牌えらび・卓に並べる牌を変えたときに、その場面だけを確かめる。
//   SCENES='ch4:tanyao,ch4:test' npm run play:scene
// 場面の頭から次の場面に入るまでを、画面の操作だけで進める。問題と牌えらびは、どれも先にわざと2回まちがえて、
// ヒントと、正解が光るところを撮ってから、正解する。答えが選択肢に無い、答えの牌が卓に無い、
// 2回まちがえても正解が光らない、画面が止まった、というときは失敗で終わる。
// 環境変数:
//   SHOTS=all  メッセージを1枚ずつ撮る(既定は、場面の最初・問題・ヒント・光り方・答えた直後だけ)
//   CHOICE=2   答えの無い選択肢で、2つめを選ぶ(既定は1つめ)
//   WRONG=0    わざとまちがえない
import { makePlayer } from './play-lib.mjs';

export default async function (page, shot, { fast = true, settle = (ms) => page.waitForTimeout(ms) } = {}) {
  const cases = (process.env.SCENES ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.split(':'));
  if (!cases.length) throw new Error("場面を指定する: SCENES='ch4:tanyao,ch4:test' npm run play:scene");
  const all = process.env.SHOTS === 'all';
  const choice = Math.max(1, Number(process.env.CHOICE ?? 1)) - 1;
  const wrong = process.env.WRONG !== '0';
  const player = makePlayer(page, shot, { fast, settle });
  await page.evaluate(() => {
    const g = window.__game;
    g.save.name = '俺';
    g.save.settings.textSpeed = 3;
  });
  for (const [ch, sc] of cases) {
    const found = await page.evaluate(([c, s]) => !!window.__game.chapters.find((x) => x.id === c)?.script.some((k) => k.t === 'scene' && k.id === s), [ch, sc]);
    if (!found) throw new Error(`場面が無い: ${ch}:${sc}`);
    // 前の場面の続きではなく、開き直した場面で始まったのを確かめてから進める
    const before = await page.evaluate(() => window.__game.novel.runId);
    await page.evaluate(([c, s]) => { void window.__game.startChapter(c, s); }, [ch, sc]);
    await page.waitForFunction((b) => {
      const g = window.__game;
      const on = (id) => document.getElementById(id).classList.contains('on');
      return g.novel.runId !== b && !on('title') && !on('curtain') && (on('msgNext') || document.querySelectorAll('#choices .choice').length > 0 || on('pickBanner'));
    }, before, { timeout: 120000 });
    const tag = `${ch}-${sc}`;
    let n = 0;
    const name = (kind) => `${tag}-${String(++n).padStart(2, '0')}${kind ? '-' + kind : ''}`;
    let msgs = 0, quizzes = 0, picks = 0, choices = 0, last = null, afterAsk = true;
    for (let i = 0; i < 4000; i++) {
      const st = await player.read();
      if (st.chapter !== ch || st.scene !== sc || st.title || st.cleared.includes(ch)) break;
      player.watch(st);
      if (st.next && st.text !== last) {
        last = st.text;
        msgs++;
        // 場面の最初と、答えた直後のメッセージ(答えたあとの卓の形)を撮る
        if (all || afterAsk) { await settle(300); await shot(name(all ? '' : 'msg')); }
        afterAsk = false;
      }
      if (st.choices.length) {
        if (st.quiz) {
          quizzes++;
          const q = name('quiz');
          await settle(300); await shot(q);
          await player.answerQuiz(st, wrong ? q : null);
        } else {
          choices++;
          await settle(300); await shot(name('choice'));
          await player.choose(Math.min(choice, st.choices.length - 1));
        }
        afterAsk = true;
        continue;
      }
      if (st.pick) {
        picks++;
        const q = name('pick');
        if (!wrong) { await settle(900); await shot(q); }
        await player.answerPick(st, wrong ? q : null);
        afterAsk = true;
        continue;
      }
      await player.advance(st);
    }
    console.log(`${tag}: messages ${msgs}, quizzes ${quizzes}, picks ${picks}, choices ${choices}, shots ${n}`);
    if (!msgs && !quizzes && !picks && !choices) throw new Error(`場面が進まなかった: ${tag}`);
  }
}
