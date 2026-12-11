// 自動セーブと既読は同じ目印を使う。命令番号は同じ版を再生するための位置情報。
import type { Chapter, Cmd } from './script';
import type { SaveData } from './state';

const indexes = new WeakMap<Chapter, Map<string, string>>();

// 既読が増えても本文を丸ごと保存しない。改行、強調や表情の変更では位置を変えない。
function fingerprint(c: Cmd): string {
  const text = c.t === 'say'
    ? JSON.stringify([c.who, c.text.replace(/[\n*]/g, '')])
    : JSON.stringify(c);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

/** 実行中のパス → 章・場面・内容の目印。章内で一意に決まらないものには付けない。 */
export function storyIndex(ch: Chapter): Map<string, string> {
  const cached = indexes.get(ch);
  if (cached) return cached;
  const index = new Map<string, string>();
  const seen = new Map<string, string>();
  function visit(cmds: Cmd[], path: string, scope: string): void {
    for (const [i, c] of cmds.entries()) {
      if (c.t === 'scene') scope = ch.id + '/' + c.id;
      if (c.t !== 'say' && c.t !== 'quiz' && c.t !== 'choice' && c.t !== 'pick') continue;
      const key = path + i;
      const anchor = scope + '/' + fingerprint(c);
      const prev = seen.get(anchor);
      if (prev) index.delete(prev);
      else {
        seen.set(anchor, key);
        index.set(key, anchor);
      }
      if (c.t === 'choice') c.options.forEach((o, n) => visit(o.then, key + '.' + n + '.', anchor + '.' + n));
      if (c.t === 'quiz' || c.t === 'pick') visit(c.hint, key + '.h.', anchor + '.h');
    }
  }
  visit(ch.script, ch.id + ':', ch.id + '/start');
  indexes.set(ch, index);
  return index;
}

// 旧確認版（f4a181c）の番号からの移行。応用5の159番の直前に逆転の問題を追加した。
const revised: Record<string, number[]> = {
  ch7: [16, 35, 169],
  adv4: [268, 269, 270, 271, 274, 275, 284, 285, 286, 287, 288, 289, 310],
  adv5: [151, 156, 158, 177],
};

function oldPosition(id: string, at: number): number {
  return id === 'adv5' && at >= 159 ? at + 1 : at;
}

/** ロード直後にメモリ内で照合。保存はこれまで通り次の操作時に行う。 */
export function alignProgress(data: Pick<SaveData, 'progress' | 'read'>, chapters: Chapter[]): void {
  const p = data.progress;
  const ch = p && chapters.find(x => x.id === p.chapter);
  if (p && ch && (p.anchor !== undefined || p.at !== undefined)) {
    const index = storyIndex(ch);
    const anchor = p.anchor ?? index.get(ch.id + ':' + oldPosition(ch.id, p.at!));
    const prefix = ch.id + '/' + p.scene + '/';
    const match = typeof anchor === 'string' && anchor.startsWith(prefix)
      ? [...index].find(([key, a]) => a === anchor && !key.includes('.')) : undefined;
    // 削除された行や同文の重複は、同じ番号の別の問題へ飛ばず、場面の冒頭へ。
    if (match) {
      p.at = Number(match[0].split(':')[1]);
      p.anchor = anchor;
    } else {
      delete p.at;
      delete p.anchor;
    }
  }
  for (const key of Object.keys(data.read)) {
    const m = /^([^:]+):(\d+)(.*)$/.exec(key);
    if (!m) continue;
    const ch = chapters.find(x => x.id === m[1]);
    if (!ch) continue;
    const at = Number(m[2]);
    const anchor = storyIndex(ch).get(ch.id + ':' + oldPosition(ch.id, at) + m[3]);
    // 今回書き直した説明は、前の版で既読でも読めるようにする。
    if (anchor && !revised[ch.id]?.includes(at)) data.read[anchor] = 1;
    delete data.read[key];
  }
}
