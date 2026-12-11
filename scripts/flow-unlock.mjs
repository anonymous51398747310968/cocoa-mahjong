// 章セレクト: まだ開いていない章を押すと、開くかどうかを聞く画面が出て、開いて遊べる(2026-12-10 作者の依頼)。
// 「やめる」・外を押す → 章セレクトへ戻り、開かない。「ひらいて遊ぶ」 → その章が始まり、ほかの章を始めても、
// ページを読み直しても、開いたまま。終えた章(cleared)は増えない。前のセーブ(unlocked の控えが無い)でも動く
export default async function (page, shot, { settle }) {
  const fail = (m) => { console.log('NG:', m); throw new Error(m); };
  await page.waitForTimeout(800);
  const toClient = (sx, sy) => page.evaluate(([sx, sy]) => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.left + (sx / 1920) * r.width, y: r.top + (sy / 1080) * r.height }; }, [sx, sy]);
  const out = await toClient(60, 60);
  const inn = await toClient(960, 420);
  const rows = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#overlay [data-ch]')].map((b) => [b.dataset.ch, { locked: b.classList.contains('locked'), st: b.querySelector('.st').textContent }])));
  const head = () => page.evaluate(() => document.querySelector('.overlay.on .panel h2')?.textContent ?? '');
  const sv = () => page.evaluate(() => { const s = window.__game.save; return { unlocked: [...s.unlocked], cleared: [...s.cleared], progress: s.progress?.chapter ?? null, name: s.name }; });
  const titleOn = () => page.evaluate(() => document.getElementById('title').classList.contains('on'));
  const overlayOn = () => page.evaluate(() => document.getElementById('overlay').classList.contains('on'));
  const started = (id) => page.waitForFunction((id) => !document.getElementById('title').classList.contains('on') && window.__game.novel.chapterId === id && window.__game.save.progress?.chapter === id, id, { timeout: 60000 });
  const toTitle = async () => {
    await page.click('#btnMenu'); await settle(300);
    await page.click('#mTitle');
    await page.waitForFunction(() => document.getElementById('title').classList.contains('on'), null, { timeout: 30000 });
    await settle(500);
  };
  const openChapters = async () => { await page.click('#tChap'); await settle(300); if ((await head()) !== '章セレクト') fail('章セレクトが開かない'); };
  const row = (id) => `#overlay [data-ch="${id}"]`;

  // 1. はじめてのセーブ: 1つめだけ開いていて、ほかは「まだ開いていません」。案内の1行が出る
  await openChapters();
  let r = await rows();
  const ids = Object.keys(r);
  console.log('章の数:', ids.length, ' 開いている:', ids.filter((i) => !r[i].locked).join(','));
  if (r.op.locked || r.op.st !== 'あそべます') fail('1つめの章が開いていない');
  for (const id of ids.slice(1)) if (!r[id].locked || r[id].st !== 'まだ開いていません') fail('開いているはずのない章: ' + id + ' ' + JSON.stringify(r[id]));
  const hint = await page.evaluate(() => document.querySelector('#overlay .chap-hint')?.textContent ?? '');
  const sub = await page.evaluate(() => document.querySelector('#overlay .chap-head .sub')?.textContent ?? '');
  console.log('案内:', hint, ' 応用編の見出し:', sub);
  if (!hint.includes('押すと開けます')) fail('案内の1行が出ていない');
  if (!sub.includes('エピローグをクリア')) fail('応用編の見出しの文が出ていない');
  await page.evaluate(() => { const b = document.querySelector('#overlay .panel .body'); b.scrollTop = 0; });
  await shot('u1-chapters');

  // 2. 開いていない章を押す → 聞く画面。中を押しても開いたまま。外を押す・「やめる」 → 章セレクトへ戻り、開かない
  await page.click(row('ch5')); await settle(300);
  if ((await head()) !== '章をひらく') fail('聞く画面が出ない: ' + (await head()));
  const asked = await page.evaluate(() => document.querySelector('#overlay .unlock-name')?.textContent ?? '');
  console.log('聞く画面:', asked);
  if (!asked.includes('第5章')) fail('聞く画面に章の名前が出ていない');
  await shot('u2-ask');
  await page.mouse.click(inn.x, inn.y); await settle(200);
  if ((await head()) !== '章をひらく') fail('中を押したら閉じた');
  await page.mouse.click(out.x, out.y); await settle(300);
  if ((await head()) !== '章セレクト') fail('外を押したら、章セレクトへ戻るはず: ' + (await head()));
  await page.click(row('ch5')); await settle(300);
  await page.click('#pClose'); await settle(300);
  if ((await head()) !== '章セレクト') fail('「やめる」で、章セレクトへ戻るはず');
  r = await rows();
  let s = await sv();
  if (!r.ch5.locked || s.unlocked.length) fail('やめたのに開いた: ' + JSON.stringify(s));
  console.log('やめる・外: 章セレクトへ戻り、開いていない');

  // 3. 「ひらいて遊ぶ」 → 名前がまだなので名前を聞く。そこでもどっても、章は開いたまま
  await page.click(row('ch5')); await settle(300);
  await page.click('#uOk'); await settle(300);
  if (!(await page.evaluate(() => !!document.querySelector('.overlay.on #nameInput')))) fail('名前を聞く画面が出ない');
  s = await sv();
  if (s.unlocked.join() !== 'ch5') fail('開いた章が控えられていない: ' + JSON.stringify(s));
  await page.click('#nCancel'); await settle(300);
  if ((await overlayOn()) || !(await titleOn())) fail('名前の画面でもどったら、タイトルにいるはず');
  await openChapters();
  r = await rows();
  if (r.ch5.locked || r.ch5.st !== 'あそべます' || !r.ch4.locked || !r.ch6.locked) fail('開いた章だけが開いているはず: ' + JSON.stringify({ ch4: r.ch4, ch5: r.ch5, ch6: r.ch6 }));
  await shot('u3-opened');
  // 開いた章は、もう聞かれずに始まる
  await page.click(row('ch5')); await settle(300);
  await page.fill('#nameInput', '俺'); await page.click('#nOk');
  await started('ch5');
  console.log('ひらいて遊ぶ: 第5章が始まった');

  // 4. ほかの章を始めても、開いたまま
  await toTitle();
  await openChapters();
  await page.click(row('op'));
  await started('op');
  await toTitle();
  await openChapters();
  r = await rows();
  s = await sv();
  console.log('ほかの章を始めたあと:', JSON.stringify(s), ' ch5:', JSON.stringify(r.ch5));
  if (r.ch5.locked || s.progress !== 'op') fail('ほかの章を始めたら、開いた章が閉じた');
  if (s.cleared.length) fail('終えた章が増えた: ' + s.cleared.join());
  await page.click('#pClose'); await settle(200);

  // 5. ページを読み直しても、開いたまま
  await page.reload(); await page.waitForTimeout(1500);
  if (!(await titleOn())) await toTitle();
  await openChapters();
  r = await rows();
  if (r.ch5.locked) fail('読み直したら、開いた章が閉じた');
  console.log('読み直したあと: 第5章は開いたまま');

  // 6. 応用編の章を開く → 応用編の見出しの文が消え、用語集の応用編の見出しの文も消える。終えた章は増えない
  await page.click(row('adv3')); await settle(300);
  if ((await head()) !== '章をひらく') fail('応用編の章で、聞く画面が出ない');
  if (!(await page.textContent('.unlock-note')).includes('「つづきから」はこの章に変わります')) fail('再開場所が変わることを案内していない');
  await shot('u4-progress');
  await page.click('#uOk');
  await started('adv3');
  await toTitle();
  await openChapters();
  r = await rows();
  const sub2 = await page.evaluate(() => document.querySelector('#overlay .chap-head .sub')?.textContent ?? '');
  if (r.adv3.locked || !r.adv2.locked || sub2) fail('応用3だけが開き、見出しの文は消えるはず: ' + JSON.stringify({ adv2: r.adv2, adv3: r.adv3, sub2 }));
  await page.evaluate(() => { const b = document.querySelector('#overlay .panel .body'); b.scrollTop = b.scrollHeight; });
  await settle(200);
  await shot('u4-adv');
  await page.click('#pClose'); await settle(200);
  await page.click('#tGloss'); await settle(300);
  const gsub = await page.evaluate(() => document.querySelector('#overlay .term-head .sub')?.textContent ?? '');
  const known = await page.evaluate(() => document.querySelectorAll('#overlay .term:not(.locked)').length);
  await page.click('#pClose'); await settle(200);
  s = await sv();
  console.log('応用3を開いたあと:', JSON.stringify(s), ' 用語集の習った用語:', known, ' 応用編の見出しの文:', JSON.stringify(gsub));
  if (gsub) fail('用語集の応用編の見出しの文が残っている');
  if (s.cleared.length) fail('終えた章が増えた: ' + s.cleared.join());
  if (s.unlocked.join() !== 'ch5,adv3') fail('開いた章の控えがちがう: ' + s.unlocked.join());

  // 7. 前のセーブ(unlocked の控えが無い)を読んでも動く
  await page.evaluate(() => { const k = 'cocoa-mahjong-save-v1'; const o = JSON.parse(localStorage.getItem(k)); delete o.unlocked; localStorage.setItem(k, JSON.stringify(o)); });
  await page.reload(); await page.waitForTimeout(1500);
  if (!(await titleOn())) await toTitle();
  s = await sv();
  if (!Array.isArray(s.unlocked) || s.unlocked.length) fail('前のセーブの読み方がちがう: ' + JSON.stringify(s));
  await openChapters();
  r = await rows();
  if (!r.ch5.locked || r.adv3.locked) fail('前のセーブ: 第5章は閉じ、読んでいる途中の応用3は開いているはず');
  await page.click('#pClose'); await settle(200);
  console.log('前のセーブ(控えなし): 動いた');
}
