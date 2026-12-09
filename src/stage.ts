// 舞台の向き。スマホを縦に持っているときは、舞台(1920×1080)を右へ 90 度回して出す(main.ts の fit)。
// 回しているあいだは、ブラウザの座標(clientX/Y、getBoundingClientRect)と、舞台の中の向きが合わない。
// 押した場所を舞台や卓の中の場所に直すとき、その逆のときは、かならずここを通す。

let turned = false;
/** 舞台を回して出しているか */
export const isTurned = (): boolean => turned;
export function setTurned(on: boolean): void {
  turned = on;
}

/** ブラウザの座標を、要素の中の割合(左上が 0,0、右下が 1,1。回す前の向き)に直す */
export function localOf(el: Element, clientX: number, clientY: number): { u: number; v: number } {
  const r = el.getBoundingClientRect();
  // 右へ 90 度回すと、要素の左上は画面の右上に来る。要素の横は画面の縦、要素の縦は画面の右から左
  if (turned) return { u: (clientY - r.top) / r.height, v: (r.right - clientX) / r.width };
  return { u: (clientX - r.left) / r.width, v: (clientY - r.top) / r.height };
}

/** 要素の中の割合を、ブラウザの座標に直す(localOf の逆) */
export function clientOf(el: Element, u: number, v: number): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  if (turned) return { x: r.right - v * r.width, y: r.top + u * r.height };
  return { x: r.left + u * r.width, y: r.top + v * r.height };
}

/** 画面に出ている、要素の横の長さ(回す前の向きでの横) */
export function shownWidth(el: Element): number {
  const r = el.getBoundingClientRect();
  return turned ? r.height : r.width;
}

/** ブラウザの座標での動きを、舞台の向きでの動きに直す */
export function localDelta(dx: number, dy: number): { dx: number; dy: number } {
  return turned ? { dx: dy, dy: -dx } : { dx, dy };
}
