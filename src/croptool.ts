// 顔枠の調整(作者用の簡易ツール)。
// 丸い顔枠に、絵のどこを切り抜いて出すかを、ドラッグとホイールで決める。
// 決めた値はこのブラウザにすぐ保存され、ゲームの顔枠にもそのまま使われる。
// 「コピー」で値を写し、チャットに貼ってもらえば、ゲームに組み込む(icon-crops.ts)。
import { CHARS, cropImg, hasImage, iconUrl } from './chars';
import { DEFAULT_CROP, ICON_CROPS, clearDraft, loadDraft, saveDraft, setDraft, type Crop, type CropTable } from './icon-crops';
import type { Face, Who } from './script';
import { localDelta, shownWidth } from './stage';

type CharId = Exclude<Who, 'narr'>;

const WHOS: CharId[] = ['cocoa', 'chino', 'rize', 'chiya', 'sharo'];
const FACES: Face[] = ['normal', 'smile', 'surprise', 'trouble', 'proud'];
const FACE_LABEL: Record<Face, string> = { normal: 'ふつう', smile: '笑顔', surprise: '驚き', trouble: '困り', proud: '得意げ' };

const r1 = (v: number): number => Math.round(v * 10) / 10;

/** 絵の縦横比(高さ÷幅)。ズームの中心を保つのに使う */
const ratio = new Map<string, number>();
function loadRatio(url: string): Promise<number> {
  const got = ratio.get(url);
  if (got) return Promise.resolve(got);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const r = img.naturalHeight / img.naturalWidth || 1;
      ratio.set(url, r);
      resolve(r);
    };
    img.onerror = () => resolve(1);
    img.src = url;
  });
}

interface Cell {
  who: CharId;
  face: Face;
  /** 置かれている絵 */
  has: Record<Crop['src'], boolean>;
}

export async function openCropTool(panel: HTMLElement, onClose: () => void): Promise<void> {
  let draft: CropTable = loadDraft();
  // どの絵が置かれているかを先に調べる
  const cells: Cell[] = [];
  for (const who of WHOS) {
    for (const face of FACES) {
      const [icon, sprite] = await Promise.all([hasImage(iconUrl(who, face, 'icon')), hasImage(iconUrl(who, face, 'sprite'))]);
      cells.push({ who, face, has: { icon, sprite } });
    }
  }
  const cellOf = (who: CharId, face: Face): Cell => cells.find((c) => c.who === who && c.face === face)!;

  /** いま使う値(調整中 → 組み込み済み → 決めていないときの値) */
  const current = (who: CharId, face: Face): Crop | null => {
    const cell = cellOf(who, face);
    const set = draft[who]?.[face] ?? ICON_CROPS[who]?.[face];
    if (set && cell.has[set.src]) return set;
    const src = cell.has.icon ? 'icon' : cell.has.sprite ? 'sprite' : null;
    return src ? { src, ...DEFAULT_CROP[src] } : null;
  };

  const store = (who: CharId, face: Face, c: Crop): void => {
    draft = { ...draft, [who]: { ...draft[who], [face]: { src: c.src, w: r1(c.w), l: r1(c.l), t: r1(c.t) } } };
    setDraft(draft);
    saveDraft(draft);
  };

  let sel = { who: WHOS[0], face: FACES[0] as Face };

  panel.classList.add('ct-panel');
  panel.innerHTML = `
    <h2>顔枠の調整</h2>
    <div class="ct">
      <div class="ct-grid">
        <div class="ct-head"><span></span>${FACES.map((f) => `<span>${FACE_LABEL[f]}</span>`).join('')}</div>
        ${WHOS.map((who) => `<div class="ct-row"><span class="ct-name" style="color:${CHARS[who].dark}">${CHARS[who].name}</span>${FACES.map((f) => `<button class="ct-cell" data-who="${who}" data-face="${f}"></button>`).join('')}</div>`).join('')}
        <p class="ct-how">右の大きな丸の中で、ドラッグで動かす・ホイールで拡大縮小<br>矢印キーで少しずつ動かす(Shift で大きく)・＋/－ で拡大縮小</p>
      </div>
      <div class="ct-edit">
        <div class="ct-title" id="ctTitle"></div>
        <div class="ct-work">
          <div class="ct-left">
            <div class="ct-bigwrap"><div class="icon crop ct-big" id="ctBig"></div><div class="ct-guide"></div></div>
            <div class="ct-zoom"><span>大きさ</span><input type="range" id="ctZoom" min="60" max="420" step="1"></div>
            <div class="ct-val" id="ctVal"></div>
          </div>
          <div class="ct-right">
            <div class="ct-small"><div id="ctS1"></div><div id="ctS2"></div></div>
            <div class="ct-cap">実際の大きさ(会話・対局)</div>
            <div class="ct-src seg" id="ctSrc"><button data-src="icon">顔アイコンの絵</button><button data-src="sprite">立ち絵</button></div>
            <button class="btn" id="ctSame">ほかの表情もこれにそろえる</button>
            <button class="btn" id="ctReset">この絵を元に戻す</button>
          </div>
        </div>
      </div>
    </div>
    <div class="ct-out"><span>調整が終わったら「コピー」を押して、チャットに貼ってください(コピーできないときは、下の枠の中を選んでコピー)</span><textarea id="ctOut" readonly spellcheck="false"></textarea></div>
    <div class="foot"><button class="btn" id="ctClear">調整を全部取り消す</button><button class="btn" id="ctCopy">コピー</button><button class="btn primary" id="ctClose">とじる</button></div>`;

  const $ = <T extends HTMLElement = HTMLElement>(id: string): T => panel.querySelector(`#${id}`) as T;
  const big = $('ctBig');
  const zoom = $<HTMLInputElement>('ctZoom');

  const iconBox = (who: CharId, face: Face, cls = ''): string => {
    const c = current(who, face);
    const ch = CHARS[who];
    const style = `background-color:${ch.color};border-color:${ch.dark}`;
    if (!c) return `<div class="icon ${cls}" style="${style};color:#fff">${Array.from(ch.name)[0]}</div>`;
    return `<div class="icon crop ${cls}" style="${style}">${cropImg(iconUrl(who, face, c.src), c)}</div>`;
  };

  const renderCell = (who: CharId, face: Face): void => {
    const b = panel.querySelector<HTMLElement>(`.ct-cell[data-who="${who}"][data-face="${face}"]`)!;
    b.innerHTML = iconBox(who, face);
    b.classList.toggle('sel', who === sel.who && face === sel.face);
    b.classList.toggle('done', !!draft[who]?.[face]);
    const c = cellOf(who, face);
    b.classList.toggle('none', !c.has.icon && !c.has.sprite);
  };

  // 書き込み済みの値に、このブラウザでの調整を重ねた全体を出す。貼ってもらえば、そのまま全部を差し替えられる
  const renderOut = (): void => {
    const all: CropTable = {};
    for (const who of new Set([...Object.keys(ICON_CROPS), ...Object.keys(draft)]) as Set<CharId>) {
      const merged = { ...ICON_CROPS[who], ...draft[who] };
      if (Object.keys(merged).length) all[who] = merged;
    }
    $<HTMLTextAreaElement>('ctOut').value = `顔枠の調整 ${JSON.stringify(all)}`;
  };

  const renderEdit = (): void => {
    const { who, face } = sel;
    const c = current(who, face);
    const cell = cellOf(who, face);
    const file = c ? iconUrl(who, face, c.src).split('/').pop() : '絵がありません';
    $('ctTitle').innerHTML = `${CHARS[who].name}・${FACE_LABEL[face]}<small>${file}</small>`;
    big.style.backgroundColor = CHARS[who].color;
    big.style.borderColor = CHARS[who].dark;
    big.innerHTML = c ? cropImg(iconUrl(who, face, c.src), c) : '';
    $('ctSrc').querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      const src = b.dataset.src as Crop['src'];
      b.disabled = !cell.has[src];
      b.classList.toggle('sel', c?.src === src);
    });
    if (c) {
      zoom.value = String(Math.round(c.w));
      $('ctVal').textContent = `${r1(c.w)}%　横 ${r1(c.l)}　縦 ${r1(c.t)}`;
    }
    $('ctS1').innerHTML = iconBox(who, face, 's1');
    $('ctS2').innerHTML = iconBox(who, face, 's2');
    renderCell(who, face);
  };

  const renderAll = (): void => {
    for (const c of cells) renderCell(c.who, c.face);
    renderEdit();
    renderOut();
  };

  /** 選んでいる絵の値を変えて、表示を直す */
  const change = (f: (c: Crop, ar: number) => Crop): void => {
    const { who, face } = sel;
    const c = current(who, face);
    if (!c) return;
    const ar = ratio.get(iconUrl(who, face, c.src)) ?? 1.5;
    store(who, face, f({ ...c }, ar));
    renderEdit();
    renderOut();
  };

  /** 丸枠の真ん中を中心に、拡大縮小する */
  const zoomTo = (w: number): void =>
    change((c, ar) => {
      const nw = Math.min(420, Math.max(60, w));
      const u = (50 - c.l) / c.w;
      const v = (50 - c.t) / (c.w * ar);
      return { ...c, w: nw, l: 50 - u * nw, t: 50 - v * nw * ar };
    });

  // 選ぶ
  panel.querySelectorAll<HTMLElement>('.ct-cell').forEach((b) =>
    b.addEventListener('click', () => {
      const prev = sel;
      sel = { who: b.dataset.who as CharId, face: b.dataset.face as Face };
      renderCell(prev.who, prev.face);
      const c = current(sel.who, sel.face);
      if (c) void loadRatio(iconUrl(sel.who, sel.face, c.src));
      renderEdit();
    }),
  );

  // ドラッグで動かす
  let drag: { x: number; y: number } | null = null;
  big.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    big.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  big.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = shownWidth(big) / big.offsetWidth; // 画面の拡縮
    const size = big.clientWidth * k;
    const d = localDelta(e.clientX - drag.x, e.clientY - drag.y);
    const dx = (d.dx / size) * 100;
    const dy = (d.dy / size) * 100;
    drag = { x: e.clientX, y: e.clientY };
    change((c) => ({ ...c, l: c.l + dx, t: c.t + dy }));
  });
  const end = (): void => { drag = null; };
  big.addEventListener('pointerup', end);
  big.addEventListener('pointercancel', end);
  big.addEventListener('wheel', (e) => {
    e.preventDefault();
    const c = current(sel.who, sel.face);
    if (c) zoomTo(c.w * (e.deltaY < 0 ? 1.04 : 1 / 1.04));
  }, { passive: false });
  zoom.addEventListener('input', () => zoomTo(Number(zoom.value)));

  const onKey = (e: KeyboardEvent): void => {
    if (!panel.isConnected) { window.removeEventListener('keydown', onKey); return; }
    const step = e.shiftKey ? 2 : 0.5;
    const c = current(sel.who, sel.face);
    if (!c) return;
    if (e.key === 'ArrowLeft') change((x) => ({ ...x, l: x.l - step }));
    else if (e.key === 'ArrowRight') change((x) => ({ ...x, l: x.l + step }));
    else if (e.key === 'ArrowUp') change((x) => ({ ...x, t: x.t - step }));
    else if (e.key === 'ArrowDown') change((x) => ({ ...x, t: x.t + step }));
    else if (e.key === '+' || e.key === ';' || e.key === '=') zoomTo(c.w * 1.01);
    else if (e.key === '-') zoomTo(c.w / 1.01);
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  // 使う絵を替える
  $('ctSrc').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      const src = b.dataset.src as Crop['src'];
      store(sel.who, sel.face, { src, ...DEFAULT_CROP[src] });
      void loadRatio(iconUrl(sel.who, sel.face, src));
      renderEdit();
      renderOut();
    }),
  );

  $('ctReset').addEventListener('click', () => {
    const d = { ...draft[sel.who] };
    delete d[sel.face];
    draft = { ...draft, [sel.who]: d };
    setDraft(draft);
    saveDraft(draft);
    renderEdit();
    renderOut();
  });

  // ほかの表情も、同じ種類の絵(立ち絵どうし、顔アイコンどうし)だけそろえる。
  // ふつうの顔が顔アイコン(_icon.png)なら、立ち絵の値で上書きしない
  $('ctSame').addEventListener('click', () => {
    const c = current(sel.who, sel.face);
    if (!c) return;
    for (const face of FACES) {
      if (face === sel.face || current(sel.who, face)?.src !== c.src) continue;
      store(sel.who, face, { ...c });
      renderCell(sel.who, face);
    }
    renderOut();
  });

  // 全部取り消すときは、もう一度押してもらう(ページによっては確認の窓が出せないため、ボタンで確かめる)
  let clearArmed = 0;
  $('ctClear').addEventListener('click', () => {
    const b = $('ctClear');
    if (!clearArmed) {
      b.textContent = 'もう一度押すと全部取り消します';
      b.classList.add('warn');
      clearArmed = window.setTimeout(() => {
        clearArmed = 0;
        if (panel.isConnected) { b.textContent = '調整を全部取り消す'; b.classList.remove('warn'); }
      }, 3000);
      return;
    }
    clearTimeout(clearArmed);
    clearArmed = 0;
    b.textContent = '調整を全部取り消す';
    b.classList.remove('warn');
    draft = {};
    clearDraft();
    setDraft(draft);
    renderAll();
  });

  $('ctCopy').addEventListener('click', () => {
    const out = $<HTMLTextAreaElement>('ctOut');
    const done = (ok: boolean): void => {
      $('ctCopy').textContent = ok ? 'コピーしました' : '下の枠を選んでコピーしてください';
      window.setTimeout(() => { if (panel.isConnected) $('ctCopy').textContent = 'コピー'; }, 2200);
    };
    const fallback = (): void => {
      out.focus();
      out.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      done(ok);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(out.value).then(() => done(true), fallback);
    else fallback();
  });

  $('ctClose').addEventListener('click', () => {
    window.removeEventListener('keydown', onKey);
    onClose();
  });

  // 絵の縦横比を読んでから、表示する
  await Promise.all(cells.flatMap((c) => (['icon', 'sprite'] as const).filter((s) => c.has[s]).map((s) => loadRatio(iconUrl(c.who, c.face, s)))));
  renderAll();
}
