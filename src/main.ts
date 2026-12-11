import './style.css';
import { alignProgress } from './progress';
import { sfx, stopAudio } from './audio';
import { CHARS, LITE, bgImage, iconHtml } from './chars';
import { CALL_GROUPS, rubyHtml, EXTRA_YAKU_LUCKY, EXTRA_YAKU_OTHER, TERMS, YAKU_HAN, YAKU_IDS } from './glossary';
import { Novel, formatText, preloadChapter } from './novel';
import { closeCurtain, mountCurtain, openCurtain, resetCurtain, skipCurtainHold } from './curtain';
import { applyDecoVars } from './deco';
import { CHAPTERS, COMING } from './scenario';
import type { Cmd } from './script';
import { DEFAULT_NAME, persist, save, saveError } from './state';
import { isTurned, setTurned } from './stage';
import type { CpuStyle } from './match/cpu';
import { MatchGame, type MatchSetup } from './match/game';
import { Table } from './table';
import { openCropTool } from './croptool';
import { openWinTool } from './wintool';
import { warmGlyphs, waitGlyphs } from './fonts';
import { ASSIST_GLYPHS } from './match/assist-ui';
import { LINE_GLYPHS } from './match/lines';
import { RECORD_GLYPHS, recordsHtml } from './match/records';
import { clearTileTextures, preloadTileFont, tileDataUrl, tileFontReady } from './tiles';
import { BUILD, boot, clearLog, logEvents, mark, noteError, noteLost, storage, takeTitleNote, type LogEvent } from './runlog';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

$('app').innerHTML = `
<div id="stage">
  <div id="world">
    <div id="shaker">
      <div id="bg" class="bg"></div>
      <div id="bg3d" class="bg3d"></div>
      <canvas id="three"></canvas>
      <div id="vignette" class="vignette"></div>
      <div id="chars" class="chars"></div>
      <div id="front" class="front"></div>
      <div id="prop" class="prop"></div>
    </div>
    <div id="seats" class="seats"></div>
    <div id="match" class="match"></div>
    <div id="pickBanner" class="pick-banner"></div>
    <div id="msg" class="msg">
      <svg class="sr-filter" aria-hidden="true"><defs><filter id="bunnyFlat" color-interpolation-filters="sRGB"><feFlood class="bunny-flood" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter></defs></svg>
      <div class="msg-icon"><div id="msgIcon"></div><div id="msgEmote" class="emote"></div></div>
      <div id="msgName" class="name"><span></span></div>
      <div id="msgText" class="text"></div>
      <div id="msgNext" class="next"></div>
    </div>
    <div id="choices" class="choices"></div>
    <div id="topbar" class="topbar">
      <button id="btnLog"><svg viewBox="0 0 32 32"><path d="M6 8h20M6 16h20M6 24h13"/></svg>ログ</button>
      <button id="btnAuto"><svg viewBox="0 0 32 32"><path d="M10 6l16 10-16 10z"/></svg>オート</button>
      <button id="btnSkip"><svg viewBox="0 0 32 32"><path d="M5 7l11 9-11 9zM17 7l11 9-11 9z"/></svg>スキップ</button>
      <button id="btnMenu"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4.5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25"/></svg>メニュー</button>
    </div>
    <div id="fx" class="fx"></div>
    <div id="toasts" class="toasts"></div>
    <div id="card" class="card"></div>
    <div id="fade" class="fade"></div>
  </div>
  <div id="title" class="title"></div>
  <div id="overlay" class="overlay"></div>
</div>`;

const stage = $('stage');
applyDecoVars();
mountCurtain(stage, $('overlay'));
/** 3D が使えないブラウザでは、真っ黒な画面のまま止まらないよう、理由と直し方を出して止める */
function makeTable(): Table {
  try {
    return new Table($<HTMLCanvasElement>('three'));
  } catch (e) {
    $('app').innerHTML = `<div class="nogl"><b>3Dの表示が使えないため、ゲームを始められません。</b>
<p>ブラウザの設定で「ハードウェア アクセラレーション」(グラフィック アクセラレーション)をオンにしてから、開き直してください。</p></div>`;
    throw e;
  }
}
const table = makeTable();
// 前のページが遊んでいる途中で終わっていたら(スマホでの読み直しなど)、同じ場所へ戻す
alignProgress(save, CHAPTERS);
const booted = boot();
table.onContextLost = noteLost;
window.addEventListener('error', (e) => noteError(`${e.message} (${(e.filename ?? '').split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => noteError(String((e.reason as Error | undefined)?.message ?? e.reason)));
const novel = new Novel(table);
const match = new MatchGame(table, $('match'));

/** 指で操作する端末か(スマホ、タブレット)。指も使える PC は入れない */
const TOUCH_DEVICE = !!window.matchMedia && matchMedia('(pointer: coarse)').matches;
/**
 * 字を打つ欄にいるか。スマホでは、このあいだキーボードが出ている。
 * キーボードは回らない(縦のまま出る)ので、このあいだは舞台も回さない。3Dの絵の大きさも変えない(下の sizeTable)
 */
function typing(): boolean {
  const a = document.activeElement;
  if (!TOUCH_DEVICE || !a) return false;
  return a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && !/^(range|checkbox|radio|color|button|submit|file)$/.test(a.type));
}
/**
 * 3Dの絵の大きさは、画面の大きさが落ち着いてから1回だけ合わせる。
 * キーボードやブラウザの帯が出入りするあいだ、画面の大きさは毎コマ変わる。そのたびに WebGL の絵を作り直すと、
 * スマホではメモリが足りなくなってページが落ちるおそれがある(2026-12-09 作者の報告: 名前を打つ欄でキーボードが出るときに落ちる)。
 * 舞台の拡縮(CSS)はすぐ合わせるので、待つあいだは絵が少し粗い・細かいだけで、位置はずれない
 */
let bufTimer = 0;
let bufSized = false;
function sizeTable(s: number): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const apply = (): void => { bufTimer = 0; table.resize(1920 * s * dpr, 1080 * s * dpr); };
  window.clearTimeout(bufTimer);
  if (!bufSized) { bufSized = true; apply(); return; }
  bufTimer = window.setTimeout(apply, 250);
}
function fit(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const kb = typing();
  // スマホを縦に持っているときは、舞台を右へ 90 度回して、横長のまま大きく出す(2026-12-09 作者の依頼。設定で切れる)。
  // ブラウザは画面の向きを変えさせてくれない(iPhone)ので、絵のほうを回す。横に持ち直せば、回さない。
  // 字を打っているあいだは回さない(キーボードと同じ向きで、字を読めるように)
  const turn = TOUCH_DEVICE && save.settings.turnPortrait && vh > vw && !kb;
  setTurned(turn);
  const s = turn ? Math.min(vh / 1920, vw / 1080) : Math.min(vw / 1920, vh / 1080);
  stage.style.transform = `${turn ? 'rotate(90deg) ' : ''}scale(${s}) translate(-50%, -50%)`;
  // キーボードが出ているあいだは、3Dの絵の大きさを変えない(閉じたら、もとの大きさに戻るだけなので)
  if (!kb || !bufSized) sizeTable(s);
}
let fitRaf = 0;
function scheduleFit(): void {
  if (fitRaf) return;
  fitRaf = requestAnimationFrame(() => {
    fitRaf = 0;
    fit();
  });
}
// 字を打つ欄に入った・出た。入ったときは、ブラウザが欄を見える所へ動かす前に向きを直しておきたいので、その場で合わせる
let wasTyping = false;
function onFocusMove(): void {
  const now = typing();
  if (now === wasTyping) return;
  wasTyping = now;
  fit();
}
document.addEventListener('focusin', onFocusMove);
document.addEventListener('focusout', () => requestAnimationFrame(onFocusMove));
window.addEventListener('resize', scheduleFit);
window.addEventListener('orientationchange', scheduleFit);
fit();

// ---- 重ねる画面 ----

const overlay = $('overlay');
/**
 * 重ねる画面の中身を入れ替える・消す前に、字を打つ欄から出ておく。
 * 欄を画面から消しても、ブラウザは「欄から出た」と知らせてこない。知らせが無いと、舞台が「字を打っている向き」のまま残る
 */
function leaveField(): void {
  const a = document.activeElement as HTMLElement | null;
  if (a && a !== document.body && overlay.contains(a)) a.blur();
}
function openPanel(html: string, small = false): HTMLElement {
  leaveField();
  overlay.innerHTML = `<div class="panel ${small ? 'small' : ''}">${html}</div>`;
  overlay.classList.add('on');
  onFocusMove();
  return overlay.firstElementChild as HTMLElement;
}
function closePanel(): void {
  leaveField();
  overlay.classList.remove('on');
  overlay.innerHTML = '';
  onFocusMove();
}
// 重ねる画面は、外(暗いところ)を押しても閉じる(2026-12-09 作者の依頼。はじめは設定だけ、あとで、ほかの似た画面にも)。
// 閉じるボタン(#pClose。「とじる」「もどる」)のある画面だけで、そのボタンを押したのと同じことをする。
// 閉じない画面: 名前を聞く画面(data-modal。答えが要る)、終わりの挨拶(data-stay。自分で開く画面ではないので、
// 送りの続きで押して読まずに消してしまわないように)、作者用の調整の画面(閉じるボタンが別にある)。
// 押しはじめも外だったときだけ(中で押して外で離したときは閉じない)。閉じるのは離したとき(click)なので、
// 同じ操作が、下のメッセージや手牌に届くことはない
let downOnBackdrop = false;
overlay.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === overlay; });
overlay.addEventListener('click', (e) => {
  const btn = overlay.querySelector('[data-modal], [data-stay]') ? null : overlay.querySelector<HTMLElement>('#pClose');
  const ok = downOnBackdrop && e.target === overlay && !!btn;
  downOnBackdrop = false;
  if (!ok) return;
  // 名前を打っている途中なら、先に確定させる(入力を終えたときに保存する作りのため)
  leaveField();
  btn!.click();
});
novel.blocked = () => overlay.classList.contains('on') || $('title').classList.contains('on') || match.active;
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.classList.contains('on') && !overlay.querySelector('[data-modal]')) closePanel();
});

function seg(id: string, options: [string, string][], current: string): string {
  return `<div class="seg" data-seg="${id}">${options.map(([v, l]) => `<button data-v="${v}" class="${v === current ? 'sel' : ''}">${l}</button>`).join('')}</div>`;
}

let settingsTab: 'basic' | 'match' | 'sound' | 'dev' = 'basic';
/** 開発用の道具を出すか。確認版ではいつも出す。公開版では、URL に ?dev=1 か #dev を付けたときだけ(スマホで「動作の記録」を見るため。2026-12-09 作者が別のセッションで入れた) */
const WEB_BUILD = document.documentElement.dataset.build === 'web' || /[?&]dev=1(&|$)/.test(location.search) || /dev/.test(location.hash);
function openSettings(): void {
  const s = save.settings;
  // 調整の道具は、本物のメッセージ枠や顔枠を見本に使うので、会話や対局の途中では開かせない
  const atTitle = $('title').classList.contains('on');
  if (settingsTab === 'dev' && !WEB_BUILD) settingsTab = 'basic';
  const p = openPanel(`
    <h2>設定</h2>
    <div class="tabs seg"><button data-tab="basic">全般</button><button data-tab="match">対局・見た目</button><button data-tab="sound">サウンド</button>${WEB_BUILD ? '<button data-tab="dev">開発用</button>' : ''}</div>
    <div class="body">
      <div class="tabpage" data-page="basic">
        <div class="row"><div><div class="label">あなたの名前</div><div class="note">6文字まで。みんながこの名前で呼んでくれます</div></div><input class="name-input" id="sName" maxlength="6" value="${escAttr(save.name)}"></div>
        <div class="row"><div class="label">文字の速さ</div>${seg('speed', [['0', 'おそい'], ['1', 'ふつう'], ['2', 'はやい'], ['3', '一瞬']], String(s.textSpeed))}</div>
        <div class="row"><div><div class="label">牌の補助表示</div><div class="note">牌に数字や読み方を小さく表示します</div></div>${seg('assist', [['1', 'オン'], ['0', 'オフ']], s.tileAssist ? '1' : '0')}</div>
        <div class="row"><div class="label">ココアからの呼び方</div>${seg('call', [['ちゃん', 'ちゃん'], ['くん', 'くん'], ['さん', 'さん']], s.cocoaCall)}</div>
        ${TOUCH_DEVICE ? `<div class="row"><div><div class="label">縦に持ったとき</div><div class="note">「横向きに回す」は、スマホを縦に持っていても、画面を横長に大きく出します</div></div>${seg('turn', [['1', '横向きに回す'], ['0', 'そのまま']], s.turnPortrait ? '1' : '0')}</div>` : ''}
        <div class="row"><div><div class="label">全画面表示</div><div class="note">キーボードの F11 で切り替えできます</div></div></div>
        <div class="row"><div><div class="label">ウィンドウを隠す</div><div class="note">会話中に右クリック(または H キー)で切り替えできます。スマホでは、画面を長押しします</div></div></div>
      </div>
      <div class="tabpage" data-page="match">
        <div class="row"><div><div class="label">卓の見え方</div><div class="note">「大きく」は捨て牌が読みやすく、向かいの手牌の上が少し切れます</div></div>${seg('view', [['near', '大きく'], ['whole', '全体']], s.tableView)}</div>
        <div class="row"><div><div class="label">真ん中の点数の向き</div><div class="note">「各席向き」は本物の卓と同じく、それぞれの席の方を向きます</div></div>${seg('facing', [['me', '自分向き'], ['seat', '各席向き']], s.scoreFacing)}</div>
        <div class="row"><div><div class="label">相手の打牌の速さ</div><div class="note">「ふつう」は1手1秒ほどで、ときどき考えこみます。「はやい」は0.5秒ほどです</div></div>${seg('cpu', [['normal', 'ふつう'], ['fast', 'はやい']], s.cpuSpeed)}</div>
        <div class="row"><div><div class="label">リーチ後の打牌</div><div class="note">「自動」でもツモやカンができるときは止まります</div></div>${seg('rauto', [['1', '自動'], ['0', '自分で']], s.riichiAuto ? '1' : '0')}</div>
        <div class="row"><div><div class="label">対局中の補助</div><div class="note">「ひかえめ」は注意と「ココアに聞く」だけを出します</div></div>${seg('alevel', [['full', 'フル'], ['light', 'ひかえめ'], ['none', 'なし']], s.assistLevel)}</div>
        <div class="row"><div><div class="label">卓の名前</div><div class="note">卓のまわりの顔のアイコンの横に、名前を出します</div></div>${seg('snames', [['1', '出す'], ['0', '出さない']], s.seatNames ? '1' : '0')}</div>
        <div class="row"><div><div class="label">カットイン</div><div class="note">「あがりだけ」はリーチのカットインを出しません</div></div>${seg('cutin', [['always', 'いつも'], ['win', 'あがりだけ'], ['off', 'なし']], s.cutin)}</div>
        <div class="row"><div><div class="label">卓の影</div><div class="note">「かるい」は影を粗くします。スマホで動きが重いときや、熱くなるときに</div></div>${seg('shadow', [['fine', 'きれい'], ['light', 'かるい']], s.shadow)}</div>
      </div>
      <div class="tabpage" data-page="sound">
        <div class="row"><div><div class="label">音</div><div class="note">効果音と BGM を鳴らします</div></div>${seg('sound', [['1', 'オン'], ['0', 'オフ']], s.sound ? '1' : '0')}</div>
      </div>
      ${WEB_BUILD ? `<div class="tabpage" data-page="dev">
        <div class="row"><div><div class="label">動作の記録</div><div class="note">ページを開いた、読み直された、エラーが出た、などの記録を見ます</div></div><button class="btn dev" id="sDiag">ひらく</button></div>
        <div class="row"><div><div class="label">ウィンドウの調整</div><div class="note">メッセージ枠の位置や色を、本物の枠を見ながら変えます</div></div><button class="btn dev" id="sWin" ${atTitle ? '' : 'disabled'}>ひらく</button></div>
        <div class="row"><div><div class="label">顔枠の調整</div><div class="note">丸い顔枠の切り抜き位置を変えます</div></div><button class="btn dev" id="sCrop" ${atTitle ? '' : 'disabled'}>ひらく</button></div>
        ${atTitle ? '' : '<div class="row"><div class="note">2つの調整は、タイトル画面から設定を開いたときに使えます</div></div>'}
      </div>` : ''}
    </div>
    <div class="foot"><button class="btn primary" id="pClose">とじる</button></div>`);
  // タブを替えても、タブの列と「とじる」が動かないように、いちばん高いタブの高さで止める
  p.classList.add('set-panel');
  p.querySelector('#sDiag')?.addEventListener('click', () => { sfx('select'); openDiag(); });
  p.querySelector('#sWin')?.addEventListener('click', () => { sfx('select'); openWin(); });
  p.querySelector('#sCrop')?.addEventListener('click', () => { sfx('select'); openCrop(); });
  const showTab = (t: typeof settingsTab): void => {
    settingsTab = t;
    p.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('sel', b.dataset.tab === t));
    p.querySelectorAll<HTMLElement>('.tabpage').forEach((g) => { g.hidden = g.dataset.page !== t; });
    p.querySelector<HTMLElement>('.body')!.scrollTop = 0;
  };
  showTab(settingsTab);
  p.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    showTab(b.dataset.tab as typeof settingsTab);
    sfx('select');
  }));
  p.querySelectorAll<HTMLElement>('[data-seg]').forEach((g) => {
    g.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      const v = b.dataset.v!;
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
      switch (g.dataset.seg) {
        case 'speed': s.textSpeed = Number(v); break;
        case 'assist': s.tileAssist = v === '1'; table.setAssist(s.tileAssist); break;
        case 'call': s.cocoaCall = v as typeof s.cocoaCall; break;
        case 'sound': s.sound = v === '1'; if (!s.sound) stopAudio(); break;
        case 'view': s.tableView = v as typeof s.tableView; match.applyPrefs(); break;
        case 'facing': s.scoreFacing = v as typeof s.scoreFacing; match.applyPrefs(); break;
        case 'cpu': s.cpuSpeed = v as typeof s.cpuSpeed; break;
        case 'rauto': s.riichiAuto = v === '1'; break;
        case 'alevel': s.assistLevel = v as typeof s.assistLevel; match.applyPrefs(); break;
        case 'cutin': s.cutin = v as typeof s.cutin; break;
        case 'snames': s.seatNames = v === '1'; applySeatNames(); break;
        case 'shadow': s.shadow = v as typeof s.shadow; table.setShadow(s.shadow); break;
        case 'turn': s.turnPortrait = v === '1'; fit(); break;
      }
      persist();
      sfx('select');
    });
  });
  // 名前: 入力を終えたとき(Enter か、ほかを押したとき)に保存する。空にしたら元に戻す
  const nameBox = p.querySelector('#sName') as HTMLInputElement;
  nameBox.addEventListener('change', () => {
    const v = Array.from(nameBox.value.trim()).slice(0, 6).join('');
    if (!v) {
      nameBox.value = save.name;
      return;
    }
    if (v === save.name) return;
    save.name = v;
    nameBox.value = v;
    persist();
    renameSelf(v);
    sfx('select');
  });
  nameBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) nameBox.blur(); });
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

/** 属性の値に入れる文字をエスケープする */
/** 卓のまわりの名前(会話の卓と対局)を、設定に合わせて出したり隠したりする */
function applySeatNames(): void {
  stage.classList.toggle('hide-seat-names', !save.settings.seatNames);
}
applySeatNames();

function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** 名前を変えたら、卓のまわりに出ている自分の名札と顔枠の字も変える */
function renameSelf(name: string): void {
  const seat = document.querySelector('#seats .seat.self');
  if (seat) {
    const nm = seat.querySelector('.seat-name');
    if (nm) nm.textContent = name;
    const icon = seat.querySelector('.icon.you');
    if (icon) icon.textContent = Array.from(name)[0] ?? '★';
  }
}

/** 応用編が開いているか(エピローグを終えた。応用編の章を終えた・読んでいる途中・章セレクトで自分で開いた) */
function advOpened(): boolean {
  return save.cleared.includes('epilogue')
    || CHAPTERS.some((c) => c.group === 'adv' && (save.cleared.includes(c.id) || save.progress?.chapter === c.id || save.unlocked.includes(c.id)));
}

/** その章の本文が用語集に入れる用語(選択肢の先も数える) */
function termIdsOf(cmds: Cmd[]): string[] {
  return cmds.flatMap((c) => (c.t === 'term' ? [c.id] : c.t === 'choice' ? c.options.flatMap((o) => termIdsOf(o.then)) : []));
}

/** 授業で使う比較表。未習の章や役の解放状態には触れない。 */
function callChart(): string {
  const groups = CALL_GROUPS.map(({ label, kind, roles }) => {
    const rows = Object.entries(roles).map(([id, n]) => {
      const han = kind === 'lower' ? `${n} → ${n - 1}翻` : `${n}翻`;
      return `<li><span>${TERMS[id].word}</span><b>${han}</b></li>`;
    });
    return `<section class="${kind}"><h3>${label}</h3><ul>${rows.join('')}</ul></section>`;
  });
  return `<div class="call-chart"><p>鳴く前に、手の中の役をチェックしよう！</p>
    <div class="call-groups">${groups.join('')}</div>
    <p>左の列は鳴く前の翻数。右の列は「鳴く前 → 鳴いた後」だよ。</p>
    <p class="call-example">たとえば、チーしたら　タンヤオ 1翻 ＋ 三色同順 1翻 ＝ 2翻</p></div>`;
}

type GlossaryTab = 'terms' | 'yaku' | 'calls';
function openGlossary(tab: GlossaryTab = 'terms'): void {
  const known = new Set(save.terms);
  for (const ch of CHAPTERS) {
    if (!save.cleared.includes(ch.id)) continue;
    for (const tid of ch.extraTerms ?? []) known.add(tid);
    // 終えた章で習う用語は、あとから章に足したものも出す(応用1の「トイツ」。足す前に応用1を終えたセーブには、控えが無いため)
    for (const tid of termIdsOf(ch.script)) known.add(tid);
  }
  const advOpen = advOpened();
  const ids = Object.keys(TERMS);
  const mainIds = ids.filter((id) => !TERMS[id].adv);
  const advIds = ids.filter((id) => TERMS[id].adv);
  const renderTerm = (id: string): string => {
    const t = TERMS[id];
    return known.has(id)
      ? `<div class="term"><span class="w">${t.word}</span><span class="r">${t.read}</span><div class="d">${rubyHtml(t.desc)}</div></div>`
      : '<div class="term locked">？？？　(まだ習っていません)</div>';
  };
  const terms = mainIds.map(renderTerm).join('') +
    (advIds.length
      ? `<div class="term-head">応用編の用語${advOpen ? '' : '<span class="sub">エピローグのあとに開く応用編で習います</span>'}</div>` +
        (advOpen || advIds.some((id) => known.has(id))
          ? advIds.map(renderTerm).join('')
          : '<div class="term locked">？？？　(応用編で習います)</div>')
      : '');
  // 役一覧は、習った役だけを並べる(まだなら、いつ出てくるかを書く)
  const learned = YAKU_IDS.filter((id) => known.has(id));
  // 足した役は、応用編を進めてから出す(はじめから全部並んでいると、用語集の「？？？」と合わないため。2026-12-10 作者の指摘)。
  // 「ほかの役」は、役の翻と食い下がりを整理する応用4を終えてから。「ねらって作らない役」は、一発を習う応用5を終えてから
  const otherOpen = save.cleared.includes('adv4');
  const luckyOpen = save.cleared.includes('adv5');
  const showHan = known.has('han');
  const canReviewCalls = known.has('kuisagari');
  if (tab === 'calls' && !canReviewCalls) tab = 'terms';
  const renderExtraYaku = (list: typeof EXTRA_YAKU_LUCKY): string =>
    list.map((y) => `<div class="term"><span class="w">${y.word}</span><span class="han-badge">${y.han}</span><div class="d">${rubyHtml(y.desc)}</div></div>`).join('');
  // 章セレクトで本編を飛ばしても、応用編で習った役は各章のクリア時に表示する。
  let yaku = learned.map((id) => {
    const t = TERMS[id];
    const read = t.read !== t.word ? `<span class="r">${t.read}</span>` : '';
    const han = showHan && YAKU_HAN[id] ? `<span class="han-badge">${YAKU_HAN[id]}</span>` : '';
    return `<div class="term"><span class="w">${t.word}</span>${read}${han}<div class="d">${rubyHtml(t.desc)}</div></div>`;
  }).join('');
  if (!learned.length && !otherOpen && !luckyOpen) {
    yaku = '<div class="center" style="padding:60px 0">役は第4章から登場します。<br>習った役がここに並びます。</div>';
  } else if (learned.length < YAKU_IDS.length) {
    yaku += '<div class="term locked">本編の役は第4章と第7章で習います</div>';
  }
  if (luckyOpen) yaku += `<div class="term-head">ねらって作らない役<span class="sub">あがったときに、たまたま付く役</span></div>${renderExtraYaku(EXTRA_YAKU_LUCKY)}`;
  if (otherOpen) yaku += `<div class="term-head">ほかの役<span class="sub">フリー対局であがると「記録」に名前が残ります</span></div>${renderExtraYaku(EXTRA_YAKU_OTHER)}`;
  if (learned.length === YAKU_IDS.length && !(luckyOpen && otherOpen)) {
    yaku += advOpen
      ? '<div class="term locked">？？？　(応用編を進めると、ここに役が増えます)</div>'
      : '<div class="term locked">ほかの役は、フリー対局であがると「記録」に名前が残ります</div>';
  }
  const p = openPanel(`
    <h2>役一覧・用語集</h2>
    <div class="tabs seg"><button data-tab="terms" class="${tab === 'terms' ? 'sel' : ''}">用語集</button><button data-tab="yaku" class="${tab === 'yaku' ? 'sel' : ''}">役一覧</button>
      ${canReviewCalls ? `<button data-tab="calls" class="${tab === 'calls' ? 'sel' : ''}">鳴きと翻</button>` : ''}</div>
    <div class="body">${tab === 'calls' ? callChart() : tab === 'terms' ? terms : yaku}</div>
    <div class="foot"><button class="btn primary" id="pClose">とじる</button></div>`);
  // 用語集と役一覧で、画面の大きさを変えない(設定と同じ。タブを替えたときに、タブの列が上下に動かないように)
  p.classList.add('tall');
  p.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => openGlossary(b.dataset.tab as GlossaryTab)));
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

function openLog(): void {
  const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const items = novel.log.map((l) => `<div class="log-item"><span class="who" style="color:${l.color}">${esc(l.who)}</span>${esc(l.text).replace(/\n/g, '\n' + '　'.repeat(0))}</div>`).join('');
  const p = openPanel(`<h2>ログ</h2><div class="body" id="logBody">${items || '<div class="center">まだ何もありません</div>'}</div><div class="foot"><button class="btn primary" id="pClose">とじる</button></div>`);
  const body = p.querySelector('#logBody') as HTMLElement;
  body.scrollTop = body.scrollHeight;
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

function saveWarning(): string {
  if (saveError === 'conflict') return 'ほかのタブで保存内容が変わりました。このタブの変更は保存されません。';
  if (saveError === 'write') return '進行を保存できませんでした。ブラウザの空き容量や設定を確認してください。';
  return '';
}

function openMenu(): void {
  const p = openPanel(`
    <h2>メニュー</h2>
    <div class="body center">
      <button class="chap mid" id="mSettings">設定</button>
      <button class="chap mid" id="mGloss">役一覧・用語集</button>
      <button class="chap mid" id="mTitle">タイトルへもどる</button>
      <div class="hint">${saveWarning() || (match.active ? 'この対局は保存されません' : 'ここまでの進行は自動で保存されています')}</div>
    </div>
    <div class="foot"><button class="btn primary" id="pClose">とじる</button></div>`, true);
  p.querySelector('#mSettings')!.addEventListener('click', openSettings);
  p.querySelector('#mGloss')!.addEventListener('click', () =>
    openGlossary(!match.active && save.progress?.chapter === 'adv4' && save.progress.scene === 'kuisagari' ? 'calls' : 'terms'));
  p.querySelector('#mTitle')!.addEventListener('click', () => { closePanel(); novel.abort(); resetCurtain(); endMatch(); showTitle(); });
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

function askName(): Promise<boolean> {
  return new Promise((resolve) => {
    const p = openPanel(`
      <h2>あなたの名前を教えてください</h2>
      <div class="body center" data-modal>
        <input class="name-input" id="nameInput" maxlength="6" placeholder="6文字まで" value="${(save.name || DEFAULT_NAME).replace(/"/g, '')}">
        <div class="note" style="margin-top:18px;font-size:26px;color:#8a6a55">みんながこの名前で呼んでくれます</div>
      </div>
      <div class="foot"><button class="btn" id="nCancel">もどる</button><button class="btn primary" id="nOk">けってい</button></div>`, true);
    const input = p.querySelector('#nameInput') as HTMLInputElement;
    const ok = p.querySelector('#nOk') as HTMLButtonElement;
    const upd = (): void => { ok.disabled = input.value.trim().length === 0; };
    input.addEventListener('input', upd);
    input.addEventListener('keydown', (e) => {
      // 日本語入力の確定の Enter では決めない(Safari は確定の Enter を isComposing でなく keyCode 229 で知らせる)
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && !ok.disabled) ok.click();
    });
    upd();
    // スマホでは、開いたときに欄へ入らない(キーボードを勝手に出さない。名前は入っているので、そのまま「けってい」を押せる)
    if (!TOUCH_DEVICE) input.focus();
    ok.addEventListener('click', () => {
      save.name = Array.from(input.value.trim()).slice(0, 6).join('');
      persist();
      sfx('select');
      closePanel();
      resolve(true);
    });
    p.querySelector('#nCancel')!.addEventListener('click', () => { closePanel(); resolve(false); });
  });
}

function openChapters(): void {
  // 開いている章: 1つめ、前の章を終えた、その章を終えた・読んでいる途中、章セレクトで自分で開いた
  const isOpen = (c: (typeof CHAPTERS)[number], i: number): boolean =>
    i === 0 || save.cleared.includes(CHAPTERS[i - 1].id) || save.cleared.includes(c.id) || save.progress?.chapter === c.id || save.unlocked.includes(c.id);
  // 開いていない章も押せる(押すと、開くかどうかを聞く。2026-12-10 作者の依頼)。見た目は薄いまま
  const rowOf = (c: (typeof CHAPTERS)[number], i: number): string => {
    const open = isOpen(c, i);
    const st = save.cleared.includes(c.id) ? 'クリア' : open ? 'あそべます' : 'まだ開いていません';
    return `<button class="chap${open ? '' : ' locked'}" data-ch="${c.id}">${c.title}<span class="st">${st}</span></button>`;
  };
  const mainRows = CHAPTERS.map((c, i) => (c.group === 'adv' ? '' : rowOf(c, i))).join('');
  const advRows = CHAPTERS.map((c, i) => (c.group === 'adv' ? rowOf(c, i) : '')).join('');
  const advOpen = advOpened();
  const advBlock = advRows
    ? `<div class="chap-head">応用編${advOpen ? '' : '<span class="sub">エピローグをクリアすると開きます</span>'}</div>${advRows}`
    : '';
  const coming = COMING.map((t) => `<button class="chap" disabled>${t}<span class="st">準備中</span></button>`).join('');
  const locked = CHAPTERS.some((c, i) => !isOpen(c, i));
  const hint = locked ? '<div class="hint chap-hint">まだ開いていない章も、押すと開けます</div>' : '';
  const p = openPanel(`<h2>章セレクト</h2><div class="body">${mainRows}${advBlock}${coming}</div>${hint}<div class="foot"><button class="btn primary" id="pClose">とじる</button></div>`);
  p.querySelectorAll<HTMLElement>('[data-ch]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.ch!;
    if (b.classList.contains('locked')) { sfx('select'); askUnlock(id); return; }
    closePanel();
    if (!save.name && !(await askName())) return;
    void startChapter(id);
  }));
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

/**
 * まだ開いていない章を押したとき: 開いて遊ぶかを聞く(2026-12-10 作者の依頼)。
 * 開いた章は save.unlocked に控える(ほかの章を始めても、開いたまま)。終えた章(cleared)には入れないので、
 * 用語集と役一覧は、とばした章のぶんが「まだ習っていません」のまま。「やめる」と外を押したときは、章セレクトへ戻る
 */
function askUnlock(id: string): void {
  const ch = CHAPTERS.find((c) => c.id === id);
  if (!ch) return;
  const p = openPanel(`
    <h2>章をひらく</h2>
    <div class="body center">
      <div class="unlock-name">${ch.title}</div>
      <div class="unlock-note">この章は、まだ開いていません。<br>前の章をとばして、ここから遊びますか？${save.progress ? '<br>「つづきから」はこの章に変わります。' : ''}</div>
    </div>
    <div class="foot"><button class="btn" id="pClose">やめる</button><button class="btn primary" id="uOk">ひらいて遊ぶ</button></div>`, true);
  p.querySelector('#pClose')!.addEventListener('click', openChapters);
  p.querySelector('#uOk')!.addEventListener('click', async () => {
    if (!save.unlocked.includes(id)) save.unlocked.push(id);
    persist();
    sfx('select');
    closePanel();
    if (!save.name && !(await askName())) return;
    void startChapter(id);
  });
}

// ---- タイトル ----

let titleRun = 0;

function showTitle(): void {
  const tr = ++titleRun;
  mark('title');
  const t = $('title');
  const face = (c: string): string => tileDataUrl(c, false);
  const codes = ['m1', 'p1', 's1', 'z1', 'z5', 'z6', 'z7', 'p5', 's3', 'm9', 'z2', 'p8', 's7', 'z4'];
  const floats = codes.map((c, i) => {
    const w = 70 + ((i * 37) % 60);
    const left = (i * 7.1 + 3) % 100;
    const d = 16 + ((i * 5) % 14);
    const dl = -((i * 3.7) % 24);
    const r0 = -20 + ((i * 23) % 40);
    return `<div class="ft" style="left:${left}%;--w:${w}px;--d:${d}s;--dl:${dl}s;--r0:${r0}deg;--r1:${r0 + (i % 2 ? 50 : -50)}deg"><img src="${face(c)}" alt=""></div>`;
  }).join('');
  const letters = Array.from('まーじゃん教室').map((c) => `<span>${c}</span>`).join('');
  // ロゴのまわりの星: [横, 縦, 大きさ, 色, 出る時間]
  const twinkles = ([[-650, -40, 64, '#f48aa8', 0.7], [-560, 120, 40, '#f0b429', 0.85], [640, -70, 54, '#f0b429', 0.75], [700, 90, 38, '#f48aa8', 0.9], [-300, -150, 34, '#9fdcb4', 0.95], [330, -150, 40, '#9fdcb4', 1.0]] as const)
    .map(([x, y, sz, c, d]) => `<i class="tw" style="--x:${x}px;--y:${y}px;--s:${sz}px;--c:${c};--d:${d}s">✦</i>`).join('');
  const ic = (d: string): string => `<svg viewBox="0 0 32 32">${d}</svg>`;
  const html = `
    <div class="rays"></div>
    <div class="float-tiles">${floats}</div>
    <div class="logo">${twinkles}<div class="small">ココア先生の</div><div class="big">${letters}</div><div class="tag">はじめての麻雀レッスン</div></div>
    <div class="menu">
      <button class="main" id="tNew">${ic('<path d="M10 6l16 10-16 10z"/>')}はじめから</button>
      <button id="tCont" ${save.progress ? '' : 'disabled'}>${ic('<path d="M9 4h14v24l-7-6-7 6z"/>')}つづきから</button>
      <button id="tChap">${ic('<path d="M5 7h9a3 3 0 013 3v16a3 3 0 00-3-3H5zM27 7h-7a3 3 0 00-3 3v16a3 3 0 013-3h7z"/>')}章セレクト</button>
      <button id="tFree">${ic('<rect x="8" y="4" width="16" height="24" rx="4"/><circle cx="16" cy="16" r="4"/>')}フリー対局</button>
      <button id="tGloss">${ic('<path d="M7 5h16a2 2 0 012 2v20H9a2 2 0 01-2-2zM12 11h8M12 16h8"/>')}役一覧・用語集</button>
      <button id="tSet">${ic('<circle cx="16" cy="16" r="4.5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25"/>')}設定</button>
    </div>
    <div class="foot">${document.documentElement.dataset.build === 'web' ? '確認版　' : ''}オープニング〜エピローグ・応用編、フリー対局(東風戦・半荘戦)を遊べます</div>
    ${titleNotes()}`;
  // 字を読み終えてから出す(読み終わる前に出すと、代わりの字から入れ替わって見える)
  const probe = document.createElement('div');
  probe.innerHTML = html;
  const deco = (probe.querySelector('.logo')?.textContent ?? '') + (probe.querySelector('.menu')?.textContent ?? '');
  const small = ['.foot', '.notes'].map((q) => probe.querySelector(q)?.textContent ?? '').join('');
  void waitGlyphs(small, deco).then(() => { if (tr === titleRun) showTitleNow(t, html); });
}

/** タイトルに出す知らせ。保存ができない環境と、読み直しでタイトルに戻ったとき */
function titleNotes(): string {
  const list: string[] = [];
  const note = takeTitleNote();
  if (note) list.push(note);
  if (!storage.local) list.push('このアプリ(ブラウザ)では保存ができません。ページを閉じると、進み具合が消えます。');
  else if (saveError) list.push(saveWarning());
  return list.length ? `<div class="notes">${list.map((x) => `<div>${x}</div>`).join('')}</div>` : '';
}

/** 章と場面の呼び方(記録用) */
function placeLabel(e: LogEvent): string {
  if (e.where === 'match') return '対局';
  if (!e.where) return '(記録なし)';
  if (e.where === 'title' || !e.place) return 'タイトル';
  const ch = CHAPTERS.find((c) => c.id === e.place!.chapter);
  return `${ch ? ch.title.split('　')[0] : e.place.chapter}(${e.place.scene}${e.place.at === undefined ? '' : ' ' + e.place.at})`;
}

function logLine(e: LogEvent): string {
  const d = new Date(e.t);
  const p2 = (n: number): string => String(n).padStart(2, '0');
  const when = `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const where = placeLabel(e);
  const text = e.kind === 'reload' ? `${where}の途中で、ページが読み直された(その前の3D: ${e.lost ? '止まった' : '動いていた'}。最後の操作から${e.gap ?? '?'}秒)。${e.resumed ? '同じ場所に戻した' : 'タイトルを出した'}`
    : e.kind === 'loop' ? `${where}に戻したあと、進まないうちにまた読み直された。タイトルを出した`
    : e.kind === 'lost' ? `${where}で、3Dが止まった(WebGL が消えた)`
    : e.kind === 'error' ? `${where}で、エラー: ${e.msg ?? ''}`
    : e.kind === 'start' ? `ページを開いた。このタブの控え: ${e.marker ? 'あり' : 'なし'}。前回いたのは ${where}${e.gap === undefined ? '' : `(${e.gap}秒前)`}`
    : `版が替わった(${e.msg ?? ''})`;
  return `<div class="diag-ev"><b>${when}</b>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</div>`;
}

/** 動作の記録(作者用、確認版だけ。設定の「開発用」から開く)。スマホで試したときに、何が起きたかを見分けるためのもの */
function openDiag(): void {
  const st = table.stats;
  const ev = logEvents();
  const p = openPanel(`
    <h2>動作の記録</h2>
    <div class="body diag">
      <div>版: ${BUILD}　保存: ${storage.local ? 'できる' : 'できない'}　このタブの控え: ${storage.session ? 'できる' : 'できない'}</div>
      <div>画面: ${window.innerWidth}×${window.innerHeight}　倍率: ${window.devicePixelRatio}　3Dの大きさ: ${table.renderer.domElement.width}×${table.renderer.domElement.height}</div>
      <div>絵: ${LITE ? '小さい絵(スマホ向け)' : 'もとの大きさ'}　舞台: ${isTurned() ? '横向きに回している' : 'そのまま'}　端末の画面: ${screen.width}×${screen.height}</div>
      <div>3D: ${st.ticks}コマのうち、描いたのは${st.draws}回(念のための描き直し${st.safety}回)</div>
      <div class="diag-list">${ev.length ? ev.slice().reverse().map(logLine).join('') : '<div class="diag-ev">記録はありません(ページを開いた、読み直された、3Dが止まった、エラー、版の入れ替わりが、ここに残ります)</div>'}</div>
    </div>
    <div class="foot"><button class="btn" id="pClear">記録を消す</button><button class="btn primary" id="pClose">とじる</button></div>`);
  p.querySelector('#pClear')!.addEventListener('click', () => { sfx('select'); clearLog(); openDiag(); });
  p.querySelector('#pClose')!.addEventListener('click', () => { sfx('select'); closePanel(); });
}

function showTitleNow(t: HTMLElement, html: string): void {
  t.innerHTML = html;
  void bgImage('title').then((url) => {
    t.style.backgroundImage = url ? `url("${url}")` : '';
    t.classList.toggle('has-image', !!url);
  });
  t.classList.add('on');
  $('world').classList.remove('playing');
  // 次に遊ぶ章の絵を、タイトルを見ているあいだに読んでおく
  void preloadChapter(CHAPTERS.find((c) => c.id === save.progress?.chapter) ?? CHAPTERS[0]);
  t.querySelector('#tNew')!.addEventListener('click', async () => {
    sfx('select');
    if (!(await askName())) return;
    save.progress = null;
    persist();
    void startChapter(CHAPTERS[0].id);
  });
  t.querySelector('#tCont')!.addEventListener('click', () => {
    if (!save.progress) return;
    sfx('select');
    void startChapter(save.progress.chapter, save.progress.scene, save.progress.at);
  });
  t.querySelector('#tChap')!.addEventListener('click', () => { sfx('select'); openChapters(); });
  t.querySelector('#tFree')!.addEventListener('click', () => { sfx('select'); void openFreeSetup(); });
  t.querySelector('#tGloss')!.addEventListener('click', () => { sfx('select'); openGlossary(); });
  t.querySelector('#tSet')!.addEventListener('click', () => { sfx('select'); openSettings(); });
}

/** 顔枠の調整(作者用。確認版の、タイトルから開いた設定の「開発用」から開く) */
function openCrop(): void {
  const p = openPanel('<h2>顔枠の調整</h2><div class="body center">絵を読み込んでいます…</div>');
  void openCropTool(p, closePanel);
}

/** ウィンドウの調整(作者用。確認版の、タイトルから開いた設定の「開発用」から開く)。本物のメッセージ枠を見ながら変える */
function openWin(): void {
  const p = openPanel('');
  void openWinTool(p, closePanel);
}

// ---- フリー対局 ----

const FREE_CHARS: CpuStyle[] = ['cocoa', 'chino', 'rize', 'chiya', 'sharo'];

/** 対局の前に、相手3人・長さ・強さを選ぶ。前回選んだものが初期値 */
async function openFreeSetup(keep?: CpuStyle[]): Promise<void> {
  const f = save.free;
  let picked = (keep ?? f.opponents).filter((w) => FREE_CHARS.includes(w)).slice(0, 3);
  const cards = await Promise.all(FREE_CHARS.map(async (w) => `<button class="fs-char" data-who="${w}" style="--c:${CHARS[w].dark}">${await iconHtml(w)}<span class="nm">${CHARS[w].name}</span><span class="ck">✓</span></button>`));
  const opt = (label: string, note: string, html: string): string => `<div class="fs-opt"><div class="label">${label}</div>${html}<div class="note">${note}</div></div>`;
  const p = openPanel(`
    <h2>フリー対局</h2>
    <div class="body">
      <div class="fs-head">いっしょに打つ人を3人えらんでね<span class="fs-count" id="fsCount"></span></div>
      <div class="fs-chars">${cards.join('')}</div>
      <div class="fs-opts">
        ${opt('対局の長さ', '東風戦は4局ほど、半荘戦は8局ほど', seg('len', [['tonpu', '東風戦'], ['hanchan', '半荘戦']], f.length))}
        ${opt('相手の強さ', '「やさしい」はときどきミスをします', seg('lv', [['easy', 'やさしい'], ['normal', 'ふつう']], f.level))}
        ${opt('補助', '対局中も左の「補助」ボタンで変えられます', seg('al', [['full', 'フル'], ['light', 'ひかえめ'], ['none', 'なし']], save.settings.assistLevel))}
      </div>
    </div>
    <div class="foot"><button class="btn" id="pClose">もどる</button><button class="btn" id="fsRec">記録</button><button class="btn primary" id="fsStart">はじめる</button></div>`);
  const sync = (): void => {
    p.querySelectorAll<HTMLElement>('.fs-char').forEach((b) => b.classList.toggle('sel', picked.includes(b.dataset.who as CpuStyle)));
    const left = 3 - picked.length;
    $('fsCount').textContent = left > 0 ? `あと${left}人` : '';
    (p.querySelector('#fsStart') as HTMLButtonElement).disabled = left > 0;
  };
  sync();
  p.querySelectorAll<HTMLElement>('.fs-char').forEach((b) => b.addEventListener('click', () => {
    const w = b.dataset.who as CpuStyle;
    // 4人目を選んだら、いちばん前に選んだ人と入れ替える
    if (picked.includes(w)) picked = picked.filter((x) => x !== w);
    else picked = [...picked, w].slice(-3);
    sfx('select');
    sync();
  }));
  p.querySelectorAll<HTMLElement>('[data-seg]').forEach((g) => g.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    g.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
    if (g.dataset.seg === 'len') f.length = b.dataset.v as typeof f.length;
    else if (g.dataset.seg === 'al') save.settings.assistLevel = b.dataset.v as typeof save.settings.assistLevel;
    else f.level = b.dataset.v as typeof f.level;
    persist();
    sfx('select');
  }));
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
  p.querySelector('#fsRec')!.addEventListener('click', () => {
    sfx('select');
    openRecords(picked);
  });
  p.querySelector('#fsStart')!.addEventListener('click', () => {
    if (picked.length !== 3) return;
    f.opponents = picked;
    persist();
    sfx('ok');
    closePanel();
    startMatch({ opponents: picked, length: f.length, level: f.level });
  });
}

/** フリー対局の記録。もどると準備の画面へ(選んでいた3人はそのまま) */
function openRecords(keep: CpuStyle[]): void {
  const p = openPanel(`<h2>記録</h2><div class="body">${recordsHtml()}</div><div class="foot"><button class="btn primary" id="pClose">もどる</button></div>`);
  p.querySelector('#pClose')!.addEventListener('click', () => {
    sfx('select');
    void openFreeSetup(keep);
  });
}

function startMatch(setup: MatchSetup = { opponents: save.free.opponents, length: save.free.length, level: save.free.level }): void {
  titleRun++;
  mark('match');
  $('title').classList.remove('on');
  const w = $('world');
  w.classList.add('mode3d', 'matching');
  table.active = true;
  void match.start(setup);
}

function endMatch(): void {
  if (!match.active) return;
  match.stop();
  $('world').classList.remove('mode3d', 'matching');
  table.active = false;
}
match.onMenu = openMenu;
match.onExit = () => { endMatch(); showTitle(); };

async function startChapter(id: string, sceneId?: string, at?: number, quick = false): Promise<void> {
  let idx = CHAPTERS.findIndex((c) => c.id === id);
  if (idx < 0) idx = 0;
  const group = CHAPTERS[idx].group ?? 'main';
  // 切り替えの幕(うさぎの形)を閉じてから始める。タイトルは、舞台ができて絵を読み終えてから下げ、幕を開ける
  titleRun++;
  const run = ++startRun;
  await closeCurtain();
  if (run !== startRun) return;
  // 読み直しから戻すとき(quick)は、幕を閉じたままの待ち(最低1.5秒)を入れない
  if (quick) skipCurtainHold();
  let from = sceneId;
  let fromAt = at;
  for (;;) {
    const ch = CHAPTERS[idx];
    // 幕が開ききる約束を返す(章の札と最初のメッセージは、それを待って出る)
    novel.onStageReady = () => {
      novel.onStageReady = null;
      if (run !== startRun) return;
      $('title').classList.remove('on');
      return openCurtain();
    };
    // 章を最後まで進めたら、片づける前に幕を閉じる(次の章も、タイトルも、幕が開いて見える)
    novel.onChapterEnd = () => closeCurtain();
    const finished = await novel.play(ch, from, fromAt);
    novel.onChapterEnd = null;
    if (!finished) return;
    if (!save.cleared.includes(ch.id)) save.cleared.push(ch.id);
    // 章を終えたときに用語集へ添える用語(まとめには入れない用語)を足す
    for (const tid of ch.extraTerms ?? []) {
      if (!save.terms.includes(tid)) save.terms.push(tid);
    }
    from = undefined;
    fromAt = undefined;
    idx++;
    // エピローグを終えても応用編へは続けず、いったん本編の卒業として区切る
    if (idx >= CHAPTERS.length || (CHAPTERS[idx].group ?? 'main') !== group) break;
    save.progress = { chapter: CHAPTERS[idx].id, scene: 'start' };
    persist();
  }
  save.progress = null;
  persist();
  showTitle();
  // 幕が開ききってから、おしまいの札を出す(暗い下じきが幕に重なって見えないように)
  await openCurtain();
  if (run !== startRun) return;
  const hasAdv = CHAPTERS.some((c) => c.group === 'adv');
  const p = openPanel(group === 'adv' ? `
    <h2>応用編クリアおめでとうございます！</h2>
    <div class="body center" data-stay>「ココア先生のまーじゃん教室」応用編を<br>最後までおつかれさまでした！<br>これからは「フリー対局」の補助を<br>「ひかえめ」か「なし」にして、<br>自分の判断で打ってみましょう！</div>
    <div class="foot"><button class="btn primary" id="pClose">タイトルへ</button></div>` : COMING.length ? `
    <h2>いまの版はここまでです</h2>
    <div class="body center" data-stay>${CHAPTERS[CHAPTERS.length - 1].title.split('　')[0]}までおつかれさまでした。<br>つづきの「${COMING[0]}」は制作中です。</div>
    <div class="foot"><button class="btn primary" id="pClose">タイトルへ</button></div>` : `
    <h2>ご卒業おめでとうございます！</h2>
    <div class="body center" data-stay>「ココア先生のまーじゃん教室」本編を<br>最後までおつかれさまでした！${hasAdv ? '<br>章セレクトに「応用編」が開きました。' : ''}<br>「フリー対局」でもみんなと何度でも遊べます。</div>
    <div class="foot"><button class="btn primary" id="pClose">タイトルへ</button></div>`, true);
  p.querySelector('#pClose')!.addEventListener('click', closePanel);
}

/** 章を始めた回数(続きからを2回押したときに、前の分がタイトルを下げないように) */
let startRun = 0;

// ボタンを押したあとも Enter や Space でメッセージを送れるよう、フォーカスを外す
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b) b.blur();
});

// ---- 上のボタン ----

$('btnLog').addEventListener('click', openLog);
$('btnAuto').addEventListener('click', () => novel.setAuto(!novel.auto));
$('btnSkip').addEventListener('click', () => novel.setSkip(!novel.skip));
$('btnMenu').addEventListener('click', openMenu);
novel.onOpenLog = openLog;
novel.onStateChange = () => {
  $('btnAuto').classList.toggle('active', novel.auto);
  $('btnSkip').classList.toggle('active', novel.skip);
};

void preloadTileFont().then(() => {
  clearTileTextures();
  table.setAssist(save.settings.tileAssist);
  table.setShadow(save.settings.shadow);
  // 会話の途中でページが読み直されたときは、タイトルを挟まずに同じ場所へ戻す
  if (booted.resume && save.progress) void startChapter(save.progress.chapter, save.progress.scene, save.progress.at, true);
  else showTitle();
  // 画面の見出しやボタン、対局の宣言の字を、裏で先に読ませておく
  warmGlyphs(
    'メニューログ設定章セレクト役一覧・用語集あなたの名前を教えてください山の牌がなくなりました。テンパイしていない人がテンパイの人に点数を払いますいっしょに打つ人を3人えらんでねあと人位！おつかれさま！トップ！おめでとう！よくがんばったね！次は巻き返そう！いい練習になったね！からこの対局は保存されませんの持ち点が0点を下回ったため、ここで終わりです流し満貫です！(捨てた牌がすべて1・9・字牌で、一度も鳴かれませんでした)東風戦は4局ほど、半荘戦は8局ほど応用編エピローグをクリアすると開きます' + ASSIST_GLYPHS + RECORD_GLYPHS + LINE_GLYPHS,
    'あなたの名前を教えてくださいここまでが縦切り版ですメニューログ役一覧・用語集章セレクト設定けっていとじるタイトルへもどるサウンド開発用ひらく全般対局・見た目応用編クリアおめでとうございます！' +
      'ドラ表示裏リーチロンツモポンチーカンパスやめるもどるあがり流局終局次へもう一度タイトルへフリー対局東風戦半荘戦やさしいふつうはじめる東南西北局本場位' + Object.values(CHARS).map((c) => c.name).join(''),
  );
  // 確認版はフォントをネットから読むので、待ち時間を過ぎてから届くことがある。届いたら一度だけ牌の図柄を描き直す
  if (!tileFontReady()) {
    const redo = (): void => {
      if (!tileFontReady()) return;
      document.fonts.removeEventListener('loadingdone', redo);
      clearTileTextures();
      table.refreshFaces();
    };
    document.fonts.addEventListener('loadingdone', redo);
  }
  // 対局の真ん中の板(canvas)は、かざりと数字の字が届いたら描き直す
  document.fonts.addEventListener('loadingdone', (e) => {
    const faces = (e as FontFaceSetLoadEvent).fontfaces ?? [];
    if (!faces.length || faces.some((f) => /Mochiy|Fredoka|M PLUS/.test(f.family))) match.redrawPanel();
  });
});

// 動作確認用
(window as unknown as Record<string, unknown>).__game = { novel, table, save, startChapter, match, startMatch, openCrop, openWin, openGlossary, formatText, chapters: CHAPTERS };
