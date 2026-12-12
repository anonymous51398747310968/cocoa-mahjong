import './title-b.css';

// クリック処理は main.ts の showTitleNow が登録する。ID と順序は従来どおり。
const actions = [
  ['tNew', 'はじめから',
    '<path fill="currentColor" stroke="none" d="M11 8.7Q11 4.1 15 6.8L33.2 18q3.4 2 0 4L15 33.3Q11 36 11 31.3Z"/>'],
  ['tCont', 'つづきから',
    '<path d="M10 7a2 2 0 012-2h16a2 2 0 012 2v28l-10-6.2L10 35Z" fill="currentColor"/><path d="M16 12.5h8" stroke="#fffbf3" stroke-width="2.9"/>'],
  ['tChap', '章セレクト',
    '<path d="M20 11C15 7 10 6 3 7.5v23C10 29 15 30 20 34C25 30 30 29 37 30.5v-23C30 6 25 7 20 11Zm0 0v23M8.3 14q3.7-.3 6.3 1.3m-6.3 5q3.7-.3 6.3 1.3M25 15.3q3-1.5 6.7-1.3M25 21.6q3-1.5 6.7-1.3"/>'],
  ['tFree', 'フリー対局',
    '<g transform="rotate(12,20,20)"><rect x="8.5" y="3" width="23" height="34" rx="4"/><path d="M9 30q1 3 4 3h14q3 0 4-3" stroke-width="2.2"/><circle cx="20" cy="17.8" r="5.8"/><circle cx="20" cy="17.8" r="1.6" stroke-width=".8" fill="currentColor"/></g>'],
  ['tGloss', '役一覧・用語集',
    '<path d="M32 28H11a4 4 0 0 0-4 4V9a4 4 0 0 1 4-4h21zM32 35H11a3.5 3.5 0 0 1 0-7M29 29v5M13 6v21m6-14h7m-7 6h5"/>'],
  ['tSet', '設定',
    '<path d="M16.8 3.7H23l1.2 4.1 3 1.3L31 7.2l4 4.3-2 3.7 1.2 3.2 4 .9v5.9l-4.3 1.1-1.4 3 2 3.7-4.3 4.1-3.8-2-3.1 1.3-1 4h-6l-1.1-4-3-1.3-4.1 2-4-4.2 2.1-3.8-1.3-3-4-1.2v-6l4-1 1.5-3-2.1-3.9 4.3-4.1 3.7 2 3.3-1.3Z" transform="translate(2 0) scale(.91)" fill="currentColor" stroke-width="1"/><circle cx="20" cy="20" r="6.5" stroke="#fff7e2" stroke-width="3.6"/>'],
] as const;

const caption = 'はじめての麻雀レッスン';
const gameTitle = 'ココア先生のまーじゃん教室';
const textForFont = caption + actions.map(([, label]) => label).join('');

type TitleOptions = {
  canContinue: boolean;
  lite: boolean;
  web: boolean;
  /** main.ts の titleNotes() が作った通知欄。外部入力は渡さない。 */
  notes: string;
};
type WaitGlyphs = (body: string, deco: string) => Promise<void>;

function menu(canContinue: boolean): string {
  return actions.map(([id, label, path]) => {
    const disabled = id === 'tCont' && !canContinue ? ' disabled' : '';
    const stars = id === 'tNew' ? '<i></i><i></i><i></i>' : '';
    return `<button type="button" id="${id}"${disabled}>
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none"
           stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${path}</svg>
      <span>${label}</span>${stars}
    </button>`;
  }).join('');
}

/** 軽量版がないときだけ通常版を試す。どちらも無いときもメニューは使える。 */
function artwork(img: HTMLImageElement, name: 'poster' | 'logo', lite: boolean): Promise<void> {
  const load = async (small: boolean): Promise<void> => {
    img.src = `props/title-b/${name}${small ? '-lite' : ''}.webp`;
    try {
      await img.decode();
    } catch {
      if (small) return load(false);
      img.hidden = true;
      if (name === 'logo') img.parentElement?.classList.add('tb-text-logo');
    }
  };
  return load(lite);
}

/** ゲームの 1920×1080 ステージに載せる。画面の回転・拡大と保存の管理は本体に任せる。 */
export async function createTitleB(opts: TitleOptions, waitGlyphs: WaitGlyphs): Promise<HTMLElement> {
  const root = document.createElement('section');
  root.className = 'tb-screen';
  root.setAttribute('aria-label', gameTitle);
  root.innerHTML = `
    <img class="tb-poster" width="1920" height="1080" alt="" draggable="false" fetchpriority="high">
    <h1 class="tb-brand"><img alt="${gameTitle}" width="1881" height="836" draggable="false" fetchpriority="high"><span>${gameTitle}</span></h1>
    <div class="tb-caption"><span>${caption}</span></div>
    <nav class="tb-menu" aria-label="メインメニュー">${menu(opts.canContinue)}</nav>
    <span class="tb-summary">オープニング〜エピローグ・応用編、フリー対局(東風戦・半荘戦)を遊べます</span>
    ${opts.web ? '<span class="tb-web">確認版</span>' : ''}
    ${opts.notes ? `<div class="tb-notice" role="status">${opts.notes}</div>` : ''}`;

  const small = (root.querySelector('.tb-notice')?.textContent ?? '') + (opts.web ? '確認版' : '');
  const pictures = Promise.all([
    artwork(root.querySelector<HTMLImageElement>('.tb-poster')!, 'poster', opts.lite),
    artwork(root.querySelector<HTMLImageElement>('.tb-brand img')!, 'logo', opts.lite),
  ]);
  // 画像で起動を止めない。遅い回線ではメニューを先に出す。
  let timeout = 0;
  try {
    await Promise.all([
      waitGlyphs(small, textForFont),
      Promise.race([pictures, new Promise<void>(resolve => { timeout = window.setTimeout(resolve, 1000); })]),
    ]);
  } finally {
    window.clearTimeout(timeout);
  }
  return root;
}

