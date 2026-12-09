// 遊んでいる途中でページが読み直されたときのための、2つの控え。
//  ・いまどこで遊んでいるか(このタブだけ。sessionStorage)。読み直されたら、同じ場所へ戻すのに使う。
//    タブを閉じて開き直したときは残らないので、そのときはタイトルから始まる
//  ・何が起きたかの記録(localStorage)。スマホで試したとき、あとから原因を見分けるのに使う
// スマホでは、メモリが足りなくなるとブラウザがページを読み直すことがある。どちらの控えも、
// 使えない環境(保存を許さないアプリの中など)では何もしない。
import { save } from './state';

/** この版の印。build.mjs が、まとめたスクリプトの中身から決めた8文字に書きかえる */
export const BUILD = '%%BUILD_ID%%';

const RUN_KEY = 'cocoa-mahjong-run-v1';
const LOG_KEY = 'cocoa-mahjong-log-v1';
const BUILD_KEY = 'cocoa-mahjong-build-v1';
/** いまいる場所の写し(localStorage)。タブの控えが残らない環境でも、前回どこにいたかを記録に書けるように */
const LAST_KEY = 'cocoa-mahjong-last-v1';
/** 記録を残す件数 */
const KEEP = 30;

export type Place = { chapter: string; scene: string; at?: number };

interface Run {
  where: 'title' | 'novel' | 'match';
  place: Place | null;
  /** 最後に控えを書いた時刻 */
  t: number;
  build: string;
  /** 3Dが止まった(WebGL のコンテキストが消えた) */
  lost: boolean;
  /** 読み直しのあと、自動で戻した場所。次に読み直されたとき、そこから進んでいなければタイトルを出す */
  auto: Place | null;
}

export interface LogEvent {
  t: number;
  /**
   * reload:遊んでいる途中の読み直し loop:同じ場所で2回続けて読み直された lost:3Dが止まった error:スクリプトのエラー version:版が替わった
   * start:ページを開いた(上の reload・loop に当たらないとき。where と place は、前回いた場所)
   */
  kind: 'reload' | 'loop' | 'lost' | 'error' | 'version' | 'start';
  /** start のとき: このタブの控えが残っていたか。残っていないのに前回が遊んでいる途中なら、閉じて開き直したか、控えが残らない環境 */
  marker?: boolean;
  where?: Run['where'];
  place?: Place | null;
  /** 読み直しの前に、3Dが止まっていたか */
  lost?: boolean;
  /** 読み直しのあと、同じ場所へ戻したか */
  resumed?: boolean;
  /** 最後に控えを書いてから、読み直されるまでの秒数 */
  gap?: number;
  msg?: string;
}

function read<T>(store: () => Storage, key: string): T | null {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(store: () => Storage, key: string, v: unknown): void {
  try {
    store().setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できない環境では、控えなしで動く */
  }
}

const local = (): Storage => localStorage;
const session = (): Storage => sessionStorage;

/** 書いたものを読み返せるか */
function works(store: () => Storage): boolean {
  try {
    const s = store();
    s.setItem('cocoa-mahjong-probe', '1');
    const ok = s.getItem('cocoa-mahjong-probe') === '1';
    s.removeItem('cocoa-mahjong-probe');
    return ok;
  } catch {
    return false;
  }
}

/** 保存が使えるか。local:セーブデータと記録 session:このタブの控え(読み直しで同じ場所に戻るのに要る) */
export const storage = { local: works(local), session: works(session) };

const same = (a: Place | null, b: Place | null): boolean => !!a && !!b && a.chapter === b.chapter && a.scene === b.scene && a.at === b.at;

let run: Run = { where: 'title', place: null, t: Date.now(), build: BUILD, lost: false, auto: null };
let events: LogEvent[] = read<LogEvent[]>(local, LOG_KEY) ?? [];

function note(e: LogEvent): void {
  events.push(e);
  events = events.slice(-KEEP);
  write(local, LOG_KEY, events);
}

/** 記録(古い順) */
export const logEvents = (): LogEvent[] => events;

export function clearLog(): void {
  events = [];
  write(local, LOG_KEY, events);
}

/** タイトルに1度だけ出す知らせ(同じ場所で続けて読み直されたとき) */
export let titleNote = '';
export function takeTitleNote(): string {
  const s = titleNote;
  titleNote = '';
  return s;
}

/**
 * 起動のとき1度だけ呼ぶ。前のページが遊んでいる途中で終わっていたら記録し、
 * 会話の途中だったなら「同じ場所へ戻す」と答える
 */
export function boot(): { resume: boolean } {
  const now = Date.now();
  const lastBuild = read<string>(local, BUILD_KEY);
  if (lastBuild && lastBuild !== BUILD) note({ t: now, kind: 'version', msg: `${lastBuild} → ${BUILD}` });
  write(local, BUILD_KEY, BUILD);

  const prev = read<Run>(session, RUN_KEY);
  let resume = false;
  let auto: Place | null = null;
  if (prev && prev.where !== 'title') {
    const place = prev.where === 'novel' ? save.progress : null;
    // 戻した場所から進まないうちに、また読み直された。その場面そのものが原因かもしれないので、
    // 戻しつづけてタイトルに行けなくならないよう、今度はタイトルを出す
    const loop = !!place && same(prev.auto, place);
    resume = !!place && !loop;
    if (resume) auto = place;
    note({ t: now, kind: loop ? 'loop' : 'reload', where: prev.where, place: prev.place, lost: prev.lost, resumed: resume, gap: Math.round((now - prev.t) / 1000) });
    if (loop) titleNote = '同じ場所で、ページが2回続けて読み直されました。「つづきから」で戻れます。';
    else if (prev.where === 'match') titleNote = '対局の途中で、ページが読み直されました。対局は保存されないため、タイトルに戻りました。';
  } else {
    // ページを開いたことを、いつも残す。タブの控えが残らない環境だと、読み直されても上の記録が付かず、
    // 「読み直されなかった」のか「読み直されたが分からなかった」のかを、あとから見分けられないため
    const last = read<Run>(local, LAST_KEY);
    note({ t: now, kind: 'start', marker: !!prev, where: last?.where, place: last?.place ?? null, gap: last ? Math.round((now - last.t) / 1000) : undefined });
  }
  // 戻すときは、いまから会話に入るので、もう「会話の途中」と控えておく(戻している最中に読み直されても、続けて戻そうとしない)
  run = { where: resume ? 'novel' : 'title', place: auto, t: now, build: BUILD, lost: false, auto };
  write(session, RUN_KEY, run);
  write(local, LAST_KEY, run);
  return { resume };
}

/** いまいる場所を控える。会話の途中なら、続きからの場所(save.progress)もいっしょに */
export function mark(where: Run['where']): void {
  const place = where === 'novel' ? save.progress : null;
  // 自動復帰した場所から進んだ(または別画面へ移った)ら、連続読み直し判定用の印を外す
  const auto = where === 'novel' && same(run.auto, place) ? run.auto : null;
  run = { where, place, t: Date.now(), build: BUILD, lost: run.lost && where !== 'title', auto };
  write(session, RUN_KEY, run);
  write(local, LAST_KEY, run);
}

/** 3Dが止まった(WebGL のコンテキストが消えた) */
export function noteLost(): void {
  run.lost = true;
  run.t = Date.now();
  write(session, RUN_KEY, run);
  note({ t: run.t, kind: 'lost', where: run.where, place: run.place });
}

/** スクリプトのエラー(スマホでは画面で見られないので、記録に残す) */
export function noteError(msg: string): void {
  note({ t: Date.now(), kind: 'error', where: run.where, place: run.place, msg: msg.slice(0, 200) });
}
