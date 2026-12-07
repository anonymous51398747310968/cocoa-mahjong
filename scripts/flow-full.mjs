const KEYS = [
  ['湯気の立つ', 'a-coffee'], ['――ガタン', 'b-gatan'], ['両手で木の箱', 'c-box-prop'], ['みんなで箱を', 'd-box3d'],
  ['ぎっしり並んで', 'e-box-open'], ['麻雀牌', 'f-box-pick'], ['まっかせなさ', 'g-proud'], ['これで全部の種類', 'h-lay'],
  ['まずは一番上', 'i-man'], ['次は2列目', 'j-pin'], ['……鳥ですね', 'k-bird'], ['ここまでの3つ', 'l-suhai'],
  ['左の4つは', 'm-kaze'], ['不良品', 'n-haku'], ['抜き打ち', 'n2-recall'], ['4枚ずつ', 'o-four'], ['準備はいい', 'p2-test'], ['1から順に', 'p-yomi'], ['全問クリア', 'q-clear'],
  ['壁みたいに', 'r-tableau'], ['ある形にそろえた', 's-tableau2'], ['はーい', 't-end'],
  // 第2章
  ['四角い跡', 'u01-face'], ['ばらばらに見えます', 'u02-hand'], ['5つに分かれた', 'u03-arrange'], ['数字が順番に並んで', 'u04-shuntsu'],
  ['種類が混ざって', 'u05-mixed'], ['9の次は', 'u06-wrap'], ['上の2枚と順子になる牌は', 'u07-practice'], ['同じ牌が3枚', 'u08-koutsu'],
  ['この3枚は面子に', 'u09-tonnan'], ['雀頭はどこか', 'u10-hand2'], ['ぴったりですね', 'u11-labels'], ['腹話術です', 'u12-break'],
  ['「順子」はどれ', 'u13-recall'], ['右の2枚が', 'u14-split'], ['あがりの形になったよ', 'u15-fixed'], ['同じ順子が2つ', 'u16-puzzle'],
  ['第1問！', 'u17-test1'], ['刻子をえらんで', 'u18-test3'], ['ラスト問題', 'u19-test5'], ['開店の時間', 'u20-end'],
  // 第3章
  ['城壁みたい', 'v01-yama'], ['手前に立っているのが', 'v02-deal'], ['新しい牌の補給', 'v03-tsumo'], ['右のはしに来たのが', 'v04-mine'],
  ['この矢印のとおり', 'v04b-arrows'], ['最初の授業で聞いた順番', 'v05-winds'], ['その手牌よーく見て', 'v06-agari'], ['13枚×4人で52枚', 'v07-remain'], ['一晩で百局', 'v08-break'],
  ['あと1枚であがりの形', 'v09-ron-wait'], ['チノちゃんが捨てたの', 'v10-ron'], ['やられました', 'v11-ron-done'], ['ドラ表示の数字を', 'v12-dora'],
  ['たった3枚だけ', 'v13-aka'], ['1局を通して戦える', 'v14-clear'], ['これで1局の流れは完璧', 'v15-matome'], ['その秘密は次回にしましょう', 'v16-end'],
  // 第4章
  ['チノが捨てたのは', 'w01-m6'], ['ロンできないの', 'w02-nashi'], ['ボーナスで、役じゃない', 'w03-dora'], ['大好きな', 'w04-riichi'],
  ['横にして置く', 'w05-sideways'], ['24000', 'w06-score'], ['今度はあがれた', 'w07-ron'], ['メンゼンツモ」', 'w08-tsumo'],
  ['あがれるのはどれかな', 'w09-tsumoQ'], ['3つめの役', 'w10-tanyao'], ['じゃまをしている牌を', 'w11-tanyaoQ'], ['4つめは', 'w12-yakuhai'],
  ['風牌はちょっと特別', 'w13-kaze'], ['南の席。', 'w14-kazeQ'], ['じっと見ている', 'w15-break'], ['形がそろっていても役が', 'w16-test'],
  ['西の席', 'w17-test4'], ['あがれるかどうか', 'w18-clear'], ['最初の4役、ぜんぶバッチリ', 'w19-matome'], ['次回の特別授業', 'w20-end'],
  // 第5章
  ['麻雀教室に混ぜてもらい', 'y01-entry'], ['リゼ先輩！', 'y02-senpai'], ['お豆腐みたいな', 'y03-pon-start'], ['お嫁に行ってしまった', 'y04-pon-done'],
  ['飛ばされた', 'y05-skip'], ['チーできない', 'y06-chi-no'], ['左の人だけ！', 'y07-arrows'], ['左はしを横向き', 'y08-chi-done'],
  ['あっという間に決められた', 'y09-chi-ron'], ['もう白が3枚', 'y10-kan-start'], ['ドラ表示がもう1枚', 'y11-kan-dora'], ['さっき増えたドラごと', 'y12-kan-ron'],
  ['ポンチーカン餅', 'y13-break'], ['役が1つもない', 'y14-noyaku'], ['鳴いても役があるか？', 'y15-tanyao'], ['發をポンすれば', 'y16-pracA'],
  ['チーするべきでしょうか', 'y17-pracB'], ['役がつくペア', 'y18-test3'], ['チーするべきか？', 'y19-test6'], ['合言葉だよ！', 'y20-matome'],
  ['テンパイと待ち、フリテン', 'y21-end'],
  // 第6章
  ['きれいなノート', 'z01-start'], ['リゼ先輩に褒められる', 'z02-senpai'], ['並んだ2枚の両側を待つ形', 'z03-ryanmen'], ['カンチャン待ち」！', 'z04-kanchan'],
  ['ペンチャン待ち」って', 'z05-penchan'], ['下の4枚のうちどれかな', 'z06-prac1'], ['シャンポン待ち」だよ', 'z07-shanpon'], ['残る1枚と同じ牌を引いて', 'z08-tanki'],
  ['いちばん広い待ちになる牌は', 'z09-choose'], ['4・5・6を順子と見ると', 'z10-multiA'], ['そうすると残るのは5・6', 'z11-multiB'], ['両翼の白うさぎ', 'z12-break'],
  ['シャンポン待ちでテンパイしよう', 'z13-f1-p3'], ['5のピンズを捨てれば', 'z14-f1-p5'], ['さっき自分で捨てた3のピンズ', 'z15-furiten-hl'], ['自分で6のピンズを引いた', 'z16-tsumo'],
  ['リーチしたあとに見逃すと', 'z17-furiten2'], ['下の4枚から待ち牌を', 'z18-test2'], ['いちばん広い両面待ちに', 'z19-test4'], ['ツモならあがれる！　これも', 'z20-matome'],
  ['役を増やそう', 'z21-end'],
];
// 第1章の問題(この3つは、わざとまちがえてヒントと光り方を確かめる)
// 答えは進行役が出している window.__game.novel.answer を使う。
// 環境変数 FULL_START=ch2 か ch2:scene で、その章(場面)から始める。
// CHAPTER=ch4 なら、その章だけを頭から終わりまで通す(npm run play:chapter)
export default async function (page, shot, { settle = (ms) => page.waitForTimeout(ms) } = {}) {
  const only = process.env.CHAPTER;
  const start = only ?? process.env.FULL_START;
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
  const seen = new Set();
  let picks = 0, quizzes = 0, msgs = 0, last = '';
  let wrongPickDone = false, wrongQuizDone = false, wrongAtDone = false;
  for (let i = 0; i < 9000; i++) {
    const st = await page.evaluate(() => ({
      // 章の切り替えの幕が動いているあいだは、タイトルが出ていても、まだ遊んでいる途中
      cleared: window.__game.save.cleared.slice(),
      title: document.getElementById('title').classList.contains('on') && !document.getElementById('curtain')?.classList.contains('on'),
      overlay: document.getElementById('overlay').classList.contains('on'),
      choices: Array.from(document.querySelectorAll('#choices .choice')).map((b) => b.textContent),
      glow: Array.from(document.querySelectorAll('#choices .choice.glow')).length,
      pick: document.getElementById('pickBanner').classList.contains('on') ? document.getElementById('pickBanner').textContent : '',
      text: document.getElementById('msgText').textContent,
      next: document.getElementById('msgNext').classList.contains('on'),
    }));
    if (st.title) { console.log('reached title at step', i); break; }
    if (only && st.cleared.includes(only)) { console.log('chapter cleared at step', i); break; }
    if (st.text !== last) { last = st.text; msgs++; }
    for (const [k, name] of KEYS) {
      if (!seen.has(name) && st.text.includes(k) && st.next) { seen.add(name); await settle(700); await shot(name); }
    }
    if (st.choices.length) {
      const ans = await page.evaluate(() => window.__game.novel.answer);
      const ci = ans && 'quiz' in ans ? st.choices.indexOf(ans.quiz) : -1;
      if (ans && 'quiz' in ans && ci < 0) throw new Error('答えが選択肢に無い: ' + ans.quiz);
      if (ci >= 0) {
        quizzes++;
        if (!wrongQuizDone) {
          // わざと2回まちがえて、ヒントと正解の強調を確かめる
          wrongQuizDone = true;
          const wi = ci === 0 ? 1 : 0;
          await page.click(`#choices .choice:nth-child(${wi + 1})`);
          await settle(300); await shot('x-quiz-hint');
          await page.keyboard.press('Enter'); await settle(300);
          await page.click(`#choices .choice:nth-child(${wi + 1})`);
          await settle(400); await shot('x-quiz-glow');
          const g = await page.evaluate(() => document.querySelectorAll('#choices .choice.glow').length);
          console.log('quiz glow after 2 wrong:', g);
        }
        await page.click(`#choices .choice:nth-child(${ci + 1})`);
      } else {
        await page.click('#choices .choice:nth-child(1)');
      }
      await settle(150);
      continue;
    }
    if (st.pick) {
      picks++;
      await settle(900);
      // 最初の牌えらびと、最初の「組で答える」牌えらびでは、わざと2回まちがえてヒントと光り方を確かめる
      const byAt = await page.evaluate(() => !!window.__game.novel.answer?.pick?.at);
      if (!wrongPickDone || (byAt && !wrongAtDone)) {
        const tag = byAt ? 'x-at' : 'x-pick';
        if (byAt) wrongAtDone = true; else wrongPickDone = true;
        await shot(`${tag}-banner`);
        const wrongTile = () => page.evaluate(() => {
          const g = window.__game;
          const right = g.table.select(g.novel.answer.pick);
          const bad = g.table.tiles.find((t) => !right.includes(t));
          return g.table.screenOfTile(bad);
        });
        let w = await wrongTile();
        await page.mouse.click(w.x, w.y);
        await settle(400); await shot(`${tag}-hint`);
        await page.keyboard.press('Enter'); await settle(500);
        w = await wrongTile();
        await page.mouse.click(w.x, w.y);
        await settle(700); await shot(`${tag}-glow`);
        const lit = await page.evaluate(() => window.__game.table.tiles.filter((t) => t.glow > 0.5).length);
        console.log(`${tag}: 2回まちがえたあとに光っている牌`, lit);
      }
      const p = await page.evaluate(() => {
        const a = window.__game.novel.answer;
        return a && a.pick ? window.__game.table.screenOfSel(a.pick) : null;
      });
      if (!p) throw new Error('答えの牌が見つからない: ' + st.pick);
      await page.mouse.click(p.x, p.y);
      await settle(300);
      continue;
    }
    await page.keyboard.press('Enter');
    await settle(90);
  }
  await settle(500);
  await shot('z-final');
  const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('cocoa-mahjong-save-v1')));
  console.log('messages:', msgs, 'picks:', picks, 'quizzes:', quizzes, 'shots:', [...seen].length + '/' + KEYS.length);
  console.log('missing shots:', KEYS.filter(([, n]) => !seen.has(n)).map(([, n]) => n).join(',') || 'none');
  console.log('cleared:', sv.cleared, 'terms:', sv.terms.length, 'progress:', sv.progress, 'read:', Object.keys(sv.read).length);
}
