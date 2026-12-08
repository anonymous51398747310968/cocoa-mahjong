// 「見えているものの印が同じなら、絵も同じ」を確かめる(npm run play:draw-sig)。卓は、印が変わったコマだけ描く(table.ts)。
// 印に入っていない変化があると、そこだけ絵が古いまま残るので、描く・描かないを変えたときに回す。
// 使い方: CHAPTER=ch3 npm run play:draw-sig(章を付けないと全章。描かせながら進むので、ふつうの通しの数倍かかる)
//         INNER=./flow-match.mjs MATCH_HANDS=1 npm run play:draw-sig(対局の1局)
// 通しを進めながら、0.15秒ごとに描かせて、印と、描いた絵(画素)のハッシュを取る。
// 前の回と印が同じなのに絵がちがえば、印に入っていない変化がある。
const inner = process.env.INNER ?? './flow-full.mjs';
const run = (await import(inner)).default;

export default async function (page, shot, opt) {
  await page.evaluate(() => {
    const g = window.__game;
    const t = g.table;
    const gl = t.renderer.getContext();
    window.__sig = { samples: 0, same: 0, bad: [] };
    let lastSig = null, lastPix = null, buf = null;
    const sample = () => {
      t.drawNext();
      const before = t.stats.draws;
      // 卓のコマより後に登録したので、同じコマの中で、描いた直後に呼ばれる
      requestAnimationFrame(() => {
        if (t.stats.draws === before) return; // 卓が出ていない
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        if (!buf || buf.length !== w * h * 4) buf = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const u = new Uint32Array(buf.buffer);
        let x = 0x811c9dc5;
        for (let i = 0; i < u.length; i++) x = Math.imul(x ^ u[i], 0x01000193);
        const sig = t.drawnSig;
        const s = window.__sig;
        s.samples++;
        if (sig === lastSig) {
          s.same++;
          if (x !== lastPix && s.bad.length < 30) s.bad.push((g.save.progress ? g.save.progress.chapter + ':' + g.save.progress.scene : 'match') + ' ' + document.getElementById('msgText').textContent.slice(0, 24));
        }
        lastSig = sig; lastPix = x;
      });
    };
    setInterval(sample, 150);
  });
  let err = null;
  try { await run(page, shot, opt); } catch (e) { err = e; }
  const s = await page.evaluate(() => window.__sig);
  console.log(`印の確かめ: 取った回数 ${s.samples}、前の回と印が同じ ${s.same}、そのうち絵がちがった ${s.bad.length}`);
  for (const b of s.bad) console.log('  絵がちがった:', b);
  if (err) throw err;
  if (s.bad.length) throw new Error('印が同じなのに絵がちがう');
}
