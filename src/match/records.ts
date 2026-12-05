// フリー対局の記録(仕様書「記録」): 対局数、順位ごとの回数、あがった回数、あがった役のコレクション。
// 初めてあがった役には、ココアが一言コメントする。役は計算用ライブラリの名前(漢字)で数える。
import { callName } from '../chars';
import { persist, save } from '../state';
import { yakuName } from './yaku';

/** コレクションに並べる順(よく出る役から、おおよそ)。場風・自風は風をまとめて1つに数える */
export const YAKU_ORDER: string[] = [
  '立直', '門前清自摸和', '断幺九', '平和', '翻牌 白', '翻牌 發', '翻牌 中', '場風', '自風', '一盃口',
  '一発', '混一色', '三色同順', '対々和', '七対子', '一気通貫', '海底摸月', '河底撈魚', '嶺上開花',
  '混全帯幺九', '三暗刻', '清一色', '槍槓', 'ダブル立直', '小三元', '三色同刻', '混老頭', '二盃口', '純全帯幺九', '三槓子',
  '国士無双', '国士無双十三面', '四暗刻', '四暗刻単騎', '大三元', '小四喜', '大四喜', '字一色', '緑一色', '清老頭',
  '九蓮宝燈', '純正九蓮宝燈', '四槓子', '天和', '地和',
];

const NOT_YAKU = new Set(['ドラ', '赤ドラ', '裏ドラ']);

/** 記録に使う役の名前(場風・自風は風を落とす)。ドラは役ではないので null */
export function recordKey(name: string): string | null {
  if (NOT_YAKU.has(name)) return null;
  const m = name.match(/^(場風|自風) /);
  return m ? m[1] : name;
}

/** 画面に出す名前 */
export function recordLabel(key: string): string {
  if (key === '場風' || key === '自風') return `役牌 ${key}`;
  return yakuName(key);
}

/** 自分があがった。初めての役(記録の名前)を、よく出る役から順に返す(最後がいちばんまれ) */
export function recordWin(hupai: { name: string }[]): string[] {
  const r = save.records;
  r.wins++;
  const fresh: string[] = [];
  for (const y of hupai) {
    const k = recordKey(y.name);
    if (!k) continue;
    if (!r.yaku[k]) fresh.push(k);
    r.yaku[k] = (r.yaku[k] ?? 0) + 1;
  }
  persist();
  const rank = (k: string): number => {
    const i = YAKU_ORDER.indexOf(k);
    return i < 0 ? YAKU_ORDER.length : i;
  };
  return fresh.sort((a, b) => rank(a) - rank(b));
}

/** 終局まで打った。rank は 1〜4 */
export function recordGame(rank: number): void {
  const r = save.records;
  r.games++;
  r.ranks[rank - 1]++;
  persist();
}

// ---- 初めての役へのココアの一言 ----

const YAKUHAI = '役牌であがれたね！\n3枚そろえるだけでいい、頼りになる役なんだよ。';
const YAKUMAN = 'や、役満！？　{n}、すごすぎるよ！\nお姉ちゃん、この手を額に入れて飾りたいくらい！';

const COMMENTS: Record<string, string> = {
  立直: 'はじめてのリーチであがれたね！\n宣言してから待つドキドキ、クセになっちゃうでしょ？',
  門前清自摸和: 'メンゼンツモ、はじめてゲット！\n自分で引いてあがるの、気持ちいいよね！',
  断幺九: 'タンヤオだ！\n2から8の牌だけでそろえたんだね。えらいえらい！',
  平和: 'ピンフ！　地味に見えるけど、\nとっても頼りになる役なんだよ〜。',
  一盃口: 'イーペーコー！\nおんなじ並びが2組なんて、双子みたいでかわいいね。',
  '翻牌 白': YAKUHAI,
  '翻牌 發': YAKUHAI,
  '翻牌 中': YAKUHAI,
  場風: YAKUHAI,
  自風: YAKUHAI,
  一発: '一発！　リーチしてすぐにあがれるなんて、\n今日の{n}はツイてるね！',
  ダブル立直: 'ダブルリーチ！？\n最初の番からテンパイなんて、すごすぎるよ！',
  嶺上開花: 'リンシャンカイホウ！\nカンして引いた牌であがるなんて、かっこいい〜！',
  槍槓: 'チャンカン！　なかなか見られない役だよ。\nお姉ちゃんもびっくり！',
  海底摸月: 'ハイテイ！　最後の1枚であがるなんて、\nドラマみたいだね！',
  河底撈魚: 'ホウテイ！　最後に捨てられた牌であがったんだね。\n粘り勝ちだ！',
  三色同順: '三色同順！\n3つの種類で同じ並び、見た目もきれいだね！',
  一気通貫: 'イッツー！\n1から9までまっすぐ、気持ちいい並びだね！',
  対々和: 'トイトイ！　同じ牌3枚の組ばっかり！\n元気いっぱいの手だね！',
  七対子: 'チートイツ！　ペアを7つ集めたんだね。\nちょっと変わった形の役なんだよ。',
  混全帯幺九: 'チャンタ！　どの組にも1か9か字牌が入ってる！\nなんだか上級者っぽいね！',
  三暗刻: 'サンアンコー！　3組を自分の手だけでそろえたんだね。\nすごいすごい！',
  混一色: 'ホンイツ！　1つの種類に染めると、\n点数がぐんと上がるんだよ〜。',
  清一色: 'チンイツ！　全部おんなじ種類なんて……\n{n}、もう立派な雀士だね！',
};

/** 初めての役へのココアの一言 */
export function firstYakuComment(key: string): string {
  const yakuman = YAKU_ORDER.indexOf(key) >= YAKU_ORDER.indexOf('国士無双');
  const t = COMMENTS[key] ?? (yakuman ? YAKUMAN : `はじめての「${recordLabel(key)}」だね！\n記録にしっかり書いておくよ！`);
  return t.replace(/\{n\}/g, callName('cocoa'));
}

// ---- 記録の画面 ----

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** 記録の中身(フリー対局の準備の画面から開く) */
export function recordsHtml(): string {
  const r = save.records;
  const max = Math.max(1, ...r.ranks);
  const ranks = r.ranks
    .map((n, i) => `<div class="rk-row"><span class="rk">${i + 1}位</span><span class="bar"><i style="width:${(n / max) * 100}%"></i></span><b>${n}回</b></div>`)
    .join('');
  const got = YAKU_ORDER.filter((k) => r.yaku[k]).length;
  const cells = YAKU_ORDER.map((k) => {
    const n = r.yaku[k] ?? 0;
    const label = recordLabel(k);
    return n ? `<div class="yk got${label.length > 8 ? ' long' : ''}"><span>${esc(label)}</span><b>${n}</b></div>` : '<div class="yk"><span>？？？</span></div>';
  }).join('');
  return `
    <div class="rec-top">
      <div class="rec-num"><span>対局</span><b>${r.games}</b><small>回</small></div>
      <div class="rec-num"><span>あがり</span><b>${r.wins}</b><small>回</small></div>
      <div class="rec-ranks">${ranks}</div>
    </div>
    <div class="rec-head">あがった役のコレクション<small>${got} / ${YAKU_ORDER.length}</small></div>
    <div class="rec-yaku">${cells}</div>`;
}

/** 記録の画面で使う字(先に読ませておく) */
export const RECORD_GLYPHS =
  '対局あがり回位役のコレクション？' + YAKU_ORDER.map(recordLabel).join('') + Object.values(COMMENTS).join('') + YAKUMAN + 'はじめての「」だね！記録にしっかり書いておくよ';
