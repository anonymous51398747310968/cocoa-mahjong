// ウィンドウの調整(作者用の簡易ツール。確認版のタイトルから開く)。
// 本物のメッセージ枠に見本の文を出し、上のパネルで大きさ・位置・話す人ごとの色を変える。
// 変えた値はこのブラウザにすぐ保存され、ゲームの枠にもそのまま使われる。
// 「コピー」で値を写し、チャットに貼ってもらえば、ゲームに組み込む(window-design.ts の WIN_DESIGN)。
import { CHARS, bgImage, charImage, iconHtml, placeholderSvg } from './chars';
import { applyWinDesign, winVars } from './deco';
import { formatText } from './novel';
import type { Who } from './script';
import { playerName } from './state';
import {
  COLOR_KEYS, COLOR_LABEL, LAYOUT_SPEC, WIN_DESIGN, WIN_WHOS, clearWinDraft, currentDesign, loadWinDraft, saveWinDraft, setWinDraft,
  type WinDraft, type WinWho,
} from './window-design';

const WHO_LABEL: Record<WinWho, string> = { cocoa: 'ココア', chino: 'チノ', rize: 'リゼ', chiya: '千夜', sharo: 'シャロ', tippy: 'ティッピー', narr: '地の文' };
const GROUPS = [...new Set(LAYOUT_SPEC.map((s) => s.group)), '色'];

/**
 * 見本の文。「3行」は、決まりの上限いっぱいで、ふりがなと強調を含む。
 * 会話は1行26字・3行。卓は3行目を25字にする(check:text の MAX_LAST_3D。卓では右下の ▼ と重なるため)
 */
const LONG12 = '[山|やま]から[牌|パイ]を一枚引いて、一枚捨てる。これが一回の番だよ\n同じ牌を三枚そろえたら、それはひとかたまりになるの！\n';
const SAMPLE = {
  short: 'よーし、今日も一緒に練習しようね！',
  long: LONG12 + '四つのかたまりと、頭がひとつ。これで*あがり*の形だね！',
  long3d: LONG12 + '四つのかたまりと、頭がひとつ。これで*あがり*の形だね',
};

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export async function openWinTool(panel: HTMLElement, onClose: () => void): Promise<void> {
  let draft: WinDraft = loadWinDraft();
  const view = { who: 'cocoa' as WinWho, scene: 'talk' as 'talk' | 'table', sample: 'long' as 'short' | 'long', group: GROUPS[0], folded: false };

  // ---- 舞台を、見本を出す形にする(とじるときに元へ戻す) ----
  const stage = $('stage');
  const world = $('world');
  const msg = $('msg');
  const saved = {
    mode3d: world.classList.contains('mode3d'),
    msgClass: msg.className,
    msgStyle: msg.getAttribute('style'),
    name: $('msgName').querySelector('span')!.textContent,
    nameStyle: $('msgName').getAttribute('style'),
    text: $('msgText').innerHTML,
    icon: $('msgIcon').innerHTML,
    next: $('msgNext').className,
  };
  const back = document.createElement('div');
  back.className = 'wt-back';
  world.insertBefore(back, $('seats'));
  stage.classList.add('wintool');
  const roomBg = await bgImage('rabbithouse');

  /** 卓のまわりの顔枠(見本)。本物と同じ形で、主人公の席も出す */
  const seatsHtml = async (): Promise<string> => {
    const seat = async (cls: string, who: Exclude<Who, 'narr'> | null, name: string, wind: string): Promise<string> => {
      const icon = who ? await iconHtml(who) : `<div class="icon you">${Array.from(name)[0] ?? '★'}</div>`;
      const tab = who ? ` style="--seat-tab:var(--tab-${who})"` : '';
      return `<div class="seat ${cls}"${tab}>${icon}<div class="seat-name">${name}</div><div class="seat-wind${wind === '東' ? ' oya' : ''}">${wind}</div></div>`;
    };
    return `<div class="seats on">${await seat('top', 'cocoa', CHARS.cocoa.name, '西')}${await seat('left', 'chino', CHARS.chino.name, '北')}${await seat('right', 'rize', CHARS.rize.name, '南')}${await seat('self', null, playerName(), '東')}</div>`;
  };

  /** うしろの絵(会話は店の背景と立ち絵、卓は卓の色と顔枠) */
  let backRun = 0;
  const renderBack = async (): Promise<void> => {
    const run = ++backRun;
    let html = '';
    if (view.scene === 'table') html = await seatsHtml();
    else if (view.who !== 'narr') {
      const url = await charImage(view.who, 'normal');
      const body = url ? `<img src="${url}" alt="">` : placeholderSvg(view.who, 'normal');
      html = `<div class="chr pos-center in"><div class="chr-body">${body}</div></div>`;
    }
    if (run !== backRun) return;
    back.classList.toggle('table', view.scene === 'table');
    back.style.backgroundImage = view.scene === 'talk' && roomBg ? `url("${roomBg}")` : '';
    back.innerHTML = html;
  };

  /** 本物のメッセージ枠に、見本の文を出す */
  let msgRun = 0;
  const renderMsg = async (): Promise<void> => {
    const run = ++msgRun;
    const who = view.who;
    world.classList.toggle('mode3d', view.scene === 'table');
    msg.classList.toggle('narr', who === 'narr');
    for (const [k, v] of Object.entries(winVars(who))) msg.style.setProperty(k, v);
    // 地の文は名札を出さない(本物と同じく display で消す)
    $('msgName').style.display = who === 'narr' ? 'none' : '';
    $('msgName').querySelector('span')!.textContent = who === 'narr' ? '' : CHARS[who].name;
    const raw = who === 'narr' ? 'カウンターの奥で、コーヒーの香りがふわりと広がった。' : view.sample === 'long' && view.scene === 'table' ? SAMPLE.long3d : SAMPLE[view.sample];
    $('msgText').innerHTML = formatText(raw, who).html.replace(/class="ch/g, 'class="ch v').replace(/<rt>/g, '<rt class="v">');
    const icon = who === 'narr' ? '' : await iconHtml(who);
    if (run !== msgRun) return;
    $('msgIcon').innerHTML = icon;
    $('msgNext').classList.add('on');
    msg.classList.add('on');
  };

  // ---- パネル ----
  panel.classList.add('wt-panel');
  panel.dataset.modal = '1';
  const seg = (id: string, items: [string, string][], cur: string): string =>
    `<div class="seg wt-seg" data-seg="${id}">${items.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'sel' : ''}">${l}</button>`).join('')}</div>`;
  panel.innerHTML = `
    <div class="wt-top">
      <b class="wt-title">ウィンドウの調整</b>
      ${seg('who', WIN_WHOS.map((w) => [w, WHO_LABEL[w]]), view.who)}
      ${seg('scene', [['talk', '会話'], ['table', '卓']], view.scene)}
      ${seg('sample', [['short', '短い文'], ['long', '3行']], view.sample)}
      <button class="wt-fold" id="wtFold">たたむ</button>
    </div>
    <div class="wt-main">
      ${seg('group', GROUPS.map((g) => [g, g]), view.group)}
      <div class="wt-ctrls" id="wtCtrls"></div>
      <div class="wt-foot">
        <textarea id="wtOut" readonly spellcheck="false"></textarea>
        <button class="btn" id="wtClear">調整を全部取り消す</button>
        <button class="btn primary" id="wtCopy">コピー</button>
        <button class="btn" id="wtClose">とじる</button>
      </div>
      <p class="wt-how">変えた値は、すぐゲームの枠にも使われます(このブラウザだけ)。決まったら「コピー」を押して、チャットに貼ってください。卓の場面の背景は目安です(3Dの卓は出しません)</p>
    </div>`;

  const isBase = (key: string, v: number): boolean => WIN_DESIGN.layout[key] === v;
  const store = (): void => {
    setWinDraft(draft);
    saveWinDraft(draft);
    applyWinDesign();
    for (const [k, v] of Object.entries(winVars(view.who))) msg.style.setProperty(k, v);
    renderOut();
  };
  const setLayout = (key: string, v: number): void => {
    const layout = { ...draft.layout };
    if (isBase(key, v)) delete layout[key];
    else layout[key] = v;
    draft = { ...draft, layout };
    store();
  };
  const setColor = (who: WinWho, key: string, v: string | null): void => {
    const mine = { ...draft.colors?.[who] } as Record<string, string>;
    if (v === null || WIN_DESIGN.colors[who][key as keyof (typeof WIN_DESIGN.colors)[WinWho]] === v) delete mine[key];
    else mine[key] = v;
    const colors = { ...draft.colors, [who]: mine };
    if (!Object.keys(mine).length) delete colors[who];
    draft = { ...draft, colors };
    store();
  };

  /** 変えたところだけを、貼りやすい1行にする */
  const renderOut = (): void => {
    const out: WinDraft = {};
    if (draft.layout && Object.keys(draft.layout).length) out.layout = draft.layout;
    if (draft.colors && Object.keys(draft.colors).length) out.colors = draft.colors;
    $<HTMLTextAreaElement>('wtOut').value = Object.keys(out).length ? `ウィンドウの調整 ${JSON.stringify(out)}` : '(まだ何も変えていません)';
  };

  const fmt = (v: number, unit: string): string => (unit === 'em' ? v.toFixed(2) : String(Math.round(v * 10) / 10));

  const renderCtrls = (): void => {
    const box = $('wtCtrls');
    const cur = currentDesign();
    if (view.group === '色') {
      const who = view.who;
      const c = cur.colors[who];
      box.innerHTML = `<div class="wt-colors"><div class="wt-who">${WHO_LABEL[who]}の色<small>(上の「話す人」で替える)</small></div>${COLOR_KEYS.map((k) => {
        const changed = draft.colors?.[who]?.[k] !== undefined;
        return `<label class="wt-color"><span>${COLOR_LABEL[k]}</span><input type="color" data-color="${k}" value="${c[k]}"><code>${c[k]}</code><button class="wt-undo${changed ? '' : ' off'}" data-undo-color="${k}" title="元に戻す">↺</button></label>`;
      }).join('')}</div>`;
      box.querySelectorAll<HTMLInputElement>('[data-color]').forEach((inp) => inp.addEventListener('input', () => {
        setColor(who, inp.dataset.color!, inp.value);
        inp.nextElementSibling!.textContent = inp.value;
        inp.parentElement!.querySelector('.wt-undo')!.classList.toggle('off', draft.colors?.[who]?.[inp.dataset.color as 'tab'] === undefined);
      }));
      box.querySelectorAll<HTMLElement>('[data-undo-color]').forEach((b) => b.addEventListener('click', (e) => {
        e.preventDefault();
        setColor(who, b.dataset.undoColor!, null);
        renderCtrls();
      }));
      return;
    }
    box.innerHTML = LAYOUT_SPEC.filter((s) => s.group === view.group).map((s) => {
      const v = cur.layout[s.key];
      const off = isBase(s.key, v) ? ' off' : '';
      if (s.unit === 'bool') {
        return `<label class="wt-row"><span>${s.label}</span><input type="checkbox" data-key="${s.key}" ${v ? 'checked' : ''}><i></i><button class="wt-undo${off}" data-undo="${s.key}" title="元に戻す">↺</button></label>`;
      }
      return `<label class="wt-row"><span>${s.label}</span><input type="range" data-key="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><input type="number" class="wt-num" data-num="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${fmt(v, s.unit)}"><em>${s.unit === 'em' ? 'em' : s.unit}</em><button class="wt-undo${off}" data-undo="${s.key}" title="元に戻す">↺</button></label>`;
    }).join('');
    const sync = (key: string, v: number): void => {
      const s = LAYOUT_SPEC.find((x) => x.key === key)!;
      const range = box.querySelector<HTMLInputElement>(`input[type=range][data-key="${key}"]`);
      const num = box.querySelector<HTMLInputElement>(`[data-num="${key}"]`);
      if (range && document.activeElement !== range) range.value = String(v);
      if (num && document.activeElement !== num) num.value = fmt(v, s.unit);
      box.querySelector(`[data-undo="${key}"]`)?.classList.toggle('off', isBase(key, v));
    };
    box.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((inp) => inp.addEventListener('input', () => {
      const key = inp.dataset.key!;
      const v = inp.type === 'checkbox' ? (inp.checked ? 1 : 0) : Number(inp.value);
      setLayout(key, v);
      sync(key, v);
      const num = box.querySelector<HTMLInputElement>(`[data-num="${key}"]`);
      if (num) num.value = fmt(v, LAYOUT_SPEC.find((x) => x.key === key)!.unit);
    }));
    box.querySelectorAll<HTMLInputElement>('[data-num]').forEach((inp) => inp.addEventListener('change', () => {
      const s = LAYOUT_SPEC.find((x) => x.key === inp.dataset.num)!;
      const v = Math.min(s.max, Math.max(s.min, Number(inp.value)));
      if (!Number.isFinite(v)) return;
      setLayout(s.key, v);
      inp.value = fmt(v, s.unit);
      const range = box.querySelector<HTMLInputElement>(`input[type=range][data-key="${s.key}"]`);
      if (range) range.value = String(v);
      sync(s.key, v);
    }));
    box.querySelectorAll<HTMLElement>('[data-undo]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      const key = b.dataset.undo!;
      setLayout(key, WIN_DESIGN.layout[key]);
      renderCtrls();
    }));
  };

  panel.querySelectorAll<HTMLElement>('[data-seg]').forEach((g) => g.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-v]');
    if (!b) return;
    g.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
    const v = b.dataset.v!;
    switch (g.dataset.seg) {
      case 'who': view.who = v as WinWho; void renderMsg(); void renderBack(); if (view.group === '色') renderCtrls(); break;
      case 'scene': view.scene = v as 'talk' | 'table'; void renderMsg(); void renderBack(); break;
      case 'sample': view.sample = v as 'short' | 'long'; void renderMsg(); break;
      case 'group': view.group = v; renderCtrls(); break;
    }
  }));

  $('wtFold').addEventListener('click', () => {
    view.folded = !view.folded;
    panel.classList.toggle('folded', view.folded);
    $('wtFold').textContent = view.folded ? 'ひらく' : 'たたむ';
  });

  // 全部取り消すときは、もう一度押してもらう(ページによっては確認の窓が出せないため、ボタンで確かめる)
  let clearArmed = 0;
  $('wtClear').addEventListener('click', () => {
    const b = $('wtClear');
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
    clearWinDraft();
    store();
    renderCtrls();
  });

  $('wtCopy').addEventListener('click', () => {
    const out = $<HTMLTextAreaElement>('wtOut');
    const done = (ok: boolean): void => {
      $('wtCopy').textContent = ok ? 'コピーしました' : '左の枠を選んでコピー';
      window.setTimeout(() => { if (panel.isConnected) $('wtCopy').textContent = 'コピー'; }, 2200);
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

  $('wtClose').addEventListener('click', () => {
    backRun++;
    msgRun++;
    back.remove();
    stage.classList.remove('wintool');
    world.classList.toggle('mode3d', saved.mode3d);
    msg.className = saved.msgClass;
    if (saved.msgStyle === null) msg.removeAttribute('style');
    else msg.setAttribute('style', saved.msgStyle);
    $('msgName').querySelector('span')!.textContent = saved.name;
    if (saved.nameStyle === null) $('msgName').removeAttribute('style');
    else $('msgName').setAttribute('style', saved.nameStyle);
    $('msgText').innerHTML = saved.text;
    $('msgIcon').innerHTML = saved.icon;
    $('msgNext').className = saved.next;
    onClose();
  });

  renderOut();
  renderCtrls();
  await Promise.all([renderMsg(), renderBack()]);
}
