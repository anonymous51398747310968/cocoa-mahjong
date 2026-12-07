// ノベルを画面の操作だけで進めるための共通の部品(通しの flow-full と、場面だけの flow-scene が使う)。
// 問題と牌えらびの答えは、進行役が出している window.__game.novel.answer を使う。
// 答えが選択肢に無い、答えの牌が卓に無い、というときは、その場で失敗にする。

/**
 * @param page   ブラウザのページ
 * @param shot   スクリーンショットを撮る関数(名前を渡す)
 * @param opt    fast: 速い進行か。settle: 「少し待つ」関数
 */
export function makePlayer(page, shot, { fast = true, settle = (ms) => page.waitForTimeout(ms) } = {}) {
  /** いまの画面の状態 */
  const read = () => page.evaluate(() => {
    const g = window.__game;
    const on = (id) => !!document.getElementById(id)?.classList.contains('on');
    const ans = g.novel.answer;
    return {
      chapter: g.novel.chapterId,
      scene: g.novel.sceneId,
      cleared: g.save.cleared.slice(),
      // 章の切り替えの幕が動いているあいだは、タイトルが出ていても、まだ遊んでいる途中
      title: on('title') && !on('curtain'),
      choices: Array.from(document.querySelectorAll('#choices .choice')).map((b) => b.textContent),
      quiz: ans && 'quiz' in ans ? ans.quiz : null,
      pick: on('pickBanner') ? document.getElementById('pickBanner').textContent : '',
      pickByAt: !!ans?.pick?.at,
      text: document.getElementById('msgText').textContent,
      next: on('msgNext'),
      card: on('card'),
    };
  });

  // 止まったまま(画面が何も変わらないまま)になったら、回り続けずに失敗にする
  const limit = fast ? 30000 : 180000;
  let sig = '';
  let changed = Date.now();
  const watch = (st) => {
    const s = JSON.stringify([st.chapter, st.scene, st.text, st.next, st.choices, st.pick, st.card, st.cleared.length]);
    if (s !== sig) { sig = s; changed = Date.now(); return; }
    if (Date.now() - changed > limit) {
      throw new Error(`止まった(${limit / 1000}秒、画面が変わらない): ${st.chapter}:${st.scene} 「${st.text.slice(0, 30)}」 next=${st.next} choices=${st.choices.length} pick=${!!st.pick}`);
    }
  };
  /** 操作をしたあとに呼ぶ(止まったかどうかの時計を戻す) */
  const touched = () => { changed = Date.now(); };

  /** メッセージが出きっていたら送る。まだなら、少し待つだけ */
  const advance = async (st) => {
    if (st.next) { await page.keyboard.press('Enter'); touched(); }
    await settle(90);
  };
  /**
   * まちがえたあとのヒント(メッセージが何枚か続くことがある)を、1枚ずつ出きるのを待って送り、
   * もう一度きかれる(選択肢か、牌えらびの札が出る)ところまで進める
   */
  const passHint = async (until) => {
    const t0 = Date.now();
    for (;;) {
      const s = await page.evaluate(() => ({
        choices: document.querySelectorAll('#choices .choice').length,
        pick: document.getElementById('pickBanner').classList.contains('on') && window.__game.table.pickable,
        next: document.getElementById('msgNext').classList.contains('on'),
      }));
      if (until === 'choices' ? s.choices > 0 : s.pick) break;
      if (s.next) await page.keyboard.press('Enter');
      if (Date.now() - t0 > 30000) throw new Error('ヒントのあと、もう一度きかれるところまで進まない');
      await settle(90);
    }
    touched();
  };

  /** ふつうの選択肢(答えの無いもの)を選ぶ */
  const choose = async (index) => {
    await page.click(`#choices .choice:nth-child(${index + 1})`);
    touched();
    await settle(150);
  };

  /**
   * 問題に答える。wrongTag を渡すと、先にわざと2回まちがえて、ヒント(<tag>-hint)と、正解が光るところ(<tag>-glow)を撮る。
   * 2回まちがえたあとに正解が光っていなければ失敗にする
   */
  const answerQuiz = async (st, wrongTag) => {
    const ci = st.choices.indexOf(st.quiz);
    if (ci < 0) throw new Error(`答えが選択肢に無い: ${st.quiz} (${st.chapter}:${st.scene} ${JSON.stringify(st.choices)})`);
    if (wrongTag) {
      const wi = ci === 0 ? 1 : 0;
      await page.click(`#choices .choice:nth-child(${wi + 1})`);
      await settle(300); await shot(`${wrongTag}-hint`);
      await passHint('choices'); await settle(300);
      await page.click(`#choices .choice:nth-child(${wi + 1})`);
      await settle(400); await shot(`${wrongTag}-glow`);
      const g = await page.evaluate(() => document.querySelectorAll('#choices .choice.glow').length);
      console.log(`${wrongTag}: 2回まちがえたあとに光っている選択肢`, g);
      if (g !== 1) throw new Error(`2回まちがえても正解が光らない: ${st.chapter}:${st.scene} ${st.quiz}`);
    }
    await page.click(`#choices .choice:nth-child(${ci + 1})`);
    touched();
    await settle(150);
  };

  /** 牌えらびに答える。wrongTag を渡すと、先にわざと2回まちがえて、札・ヒント・光り方を撮る */
  const answerPick = async (st, wrongTag) => {
    await settle(900);
    if (wrongTag) {
      await shot(`${wrongTag}-banner`);
      const wrongTile = () => page.evaluate(() => {
        const g = window.__game;
        const right = g.table.select(g.novel.answer.pick);
        const bad = g.table.tiles.find((t) => !right.includes(t));
        return bad ? g.table.screenOfTile(bad) : null;
      });
      let w = await wrongTile();
      if (w) {
        await page.mouse.click(w.x, w.y);
        await settle(400); await shot(`${wrongTag}-hint`);
        await passHint('pick'); await settle(500);
        w = await wrongTile();
        await page.mouse.click(w.x, w.y);
        await settle(700); await shot(`${wrongTag}-glow`);
        const lit = await page.evaluate(() => window.__game.table.tiles.filter((t) => t.glow > 0.5).length);
        console.log(`${wrongTag}: 2回まちがえたあとに光っている牌`, lit);
        if (lit < 1) throw new Error(`2回まちがえても正解の牌が光らない: ${st.chapter}:${st.scene} ${st.pick}`);
      } else {
        console.log(`${wrongTag}: まちがいの牌が無い(どれを選んでも正解)`);
      }
    }
    const p = await page.evaluate(() => {
      const a = window.__game.novel.answer;
      return a && a.pick ? window.__game.table.screenOfSel(a.pick) : null;
    });
    if (!p) throw new Error(`答えの牌が見つからない: ${st.pick} (${st.chapter}:${st.scene})`);
    await page.mouse.click(p.x, p.y);
    touched();
    await settle(300);
  };

  return { read, watch, advance, choose, answerQuiz, answerPick };
}
