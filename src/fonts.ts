// 字の決まりごと。
//   本文 … M PLUS 1p(500 と 800)
//   文字のかざり … Mochiy Pop One(400)。見出し・名札・ボタン・宣言の字
//   点数の数字 … Fredoka(600)
// どれも build.mjs が本番用(dist/)に同梱する。確認版(dist-web/)は CDN から読む。
//
// 日本語の字は、使う字の分だけ小分けのファイルを後から読む(unicode-range)。
// 読み終わる前に字を出すと、いったん代わりの字(細い)で出てから入れ替わって見える。
// そこで、文を出す前に waitGlyphs() でその文の字を読んでおく。

const MAIN = '"M PLUS 1p", "Yu Gothic", "Meiryo", sans-serif';

/** canvas に描くときに使う字 */
export const canvasFont = {
  deco: `"Mochiy Pop One", ${MAIN}`,
  decoW: 400,
  num: `"Fredoka", ${MAIN}`,
  numW: 600,
};

const BODY = ['500 40px "M PLUS 1p"', '800 40px "M PLUS 1p"'];
const DECO = ['400 40px "Mochiy Pop One"'];

/** 読み終わるまで待つのは長くてもこれだけ。ネットが遅くても止まらないようにする */
const LIMIT_MS = 1000;

/**
 * 文の字を読み終わるまで待つ。body は本文の字(500/800)、deco はかざりの字で書く文。
 * もう読んである字だけなら、すぐ戻る。
 */
export async function waitGlyphs(body: string, deco = ''): Promise<void> {
  const want = [...(body ? BODY.map((f) => [f, body]) : []), ...(deco ? DECO.map((f) => [f, deco]) : [])];
  const need = want.filter(([f, t]) => {
    try {
      return !document.fonts.check(f, t);
    } catch {
      return false;
    }
  });
  if (!need.length) return;
  await Promise.race([
    Promise.all(need.map(([f, t]) => document.fonts.load(f, t).catch(() => []))),
    new Promise((r) => setTimeout(r, LIMIT_MS)),
  ]);
}

/** 先読み。待たずに、後で使う字を読ませておく */
export function warmGlyphs(body: string, deco = ''): void {
  if (body) for (const f of BODY) void document.fonts.load(f, body).catch(() => {});
  if (deco) for (const f of DECO) void document.fonts.load(f, deco).catch(() => {});
}
