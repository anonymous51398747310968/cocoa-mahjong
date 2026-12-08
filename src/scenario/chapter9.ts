// 第9章 卒業対局。みんな一緒にココア先生の教室を卒業するための総仕上げ対局(東1局を1局まるごと打ち切る)。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: なし(第1章〜第8章の総仕上げ)
// 教えない用語: 符計算、一発、裏ドラ、本場、供託、現物、安牌、追っかけリーチ、ダマ、放銃、振り込む、上家・下家・対面、イーシャンテン
//
// 手牌と点数は @kobalab/majiang-core (赤各1・クイタンあり、東1局・東家(親)、ドラ表示 m2 → ドラ m3)で確かめてある:
//   テンパイ手牌: m234p234s234s67p88 (向聴数 0、待ち: s5, s8 の両面待ち)
//   あがり(ココアから s0 ロン、リーチあり・一発なし・裏ドラなし):
//     立直(1)＋平和(1)＋断幺九(1)＋三色同順(2)＋ドラ(1)＋赤ドラ(1) = 30符 7翻 跳満 親18000点
//   卓全体で同じ牌は最大3枚(m1×3, z5×3, m2×2, p1×2, p8×2, z2×2、赤5sは1枚のみ)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, seatMarks, sharo, show, three, tippy, wait } from '../script';

/** 開始時の手牌(13枚): 234マンズ(ドラ3m)・234ピンズ・8p×1・23ソーズ・79ソーズ・9m・西 */
const HAND_START = ['m2', 'm3', 'm4', 'm9', 'p2', 'p3', 'p4', 'p8', 's2', 's3', 's7', 's9', 'z3'];
/** あがり手牌(14枚・組分け表示): 234三色同順＋赤567ソーズ＋8p雀頭 */
const H_WIN_G = ['m2', 'm3', 'm4', '_', 'p2', 'p3', 'p4', '_', 's2', 's3', 's4', '_', 's0', 's6', 's7', '_', 'p8', 'p8'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北)。東1局、自分が東(親) */
const W = [0, 1, 2, 3];
const MEMBERS_CH9: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const meld = (seat: number, from: number, hand: string[]): Cmd => three('meld', { seat, from, hand });
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

/** 卓へ移る直前の立ち絵並び(start の終わりと順序・表情まで一致) */
const cafeTable: Cmd[] = [show('cocoa', 'center', 'smile'), show('rize', 'left', 'normal'), show('chino', 'right', 'normal')];
const cafeGradA: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'smile')];

/** 場の土台(東1局、自分が親、ドラ表示2マンズ) */
const FIELD_BASE: Cmd[] = [
  ...cafeTable,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_CH9 },
  three('deal', { hand: HAND_START, dealer: 0 }),
  three('dora', { code: 'm2' }),
];

/** 1巡目の終わりまで(8pツモ→西切り→リゼ中→ココア1m→チノ1s) */
const K_T1: Cmd[] = [
  ...FIELD_BASE,
  draw(0, 'p8'),
  discard(0, 'z3'),
  draw(1), discard(1, 'z7'),
  draw(2), discard(2, 'm1'),
  draw(3), discard(3, 's1'),
];

/** 2巡目の終わりまで(6sツモ→9m切り→リゼ白ポン→ココア先制リーチ→チノ安全牌1m切り) */
const K_T2: Cmd[] = [
  ...K_T1,
  draw(0, 's6'),
  discard(0, 'm9'),
  draw(1), discard(1, 'p1'),
  draw(2), discard(2, 'z2'),
  draw(3), discard(3, 'z5'),
  meld(1, 3, ['z5', 'z5']),
  discard(1, 'z1'),
  draw(2),
  three('riichi', { seat: 2 }),
  discard(2, 'p9'),
  draw(3), discard(3, 'm1'),
];

/** 3巡目の自分のリーチまで(4sツモ→9s横向きリーチ) */
const K_T3: Cmd[] = [
  ...K_T2,
  draw(0, 's4'),
  three('riichi', { seat: 0 }),
  discard(0, 's9'),
];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const chapter9: Chapter = {
  id: 'ch9',
  title: '第9章　卒業対局',
  script: [
    // ---- 導入: 大会前夜、みんなで卒業対局！ ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第9章', main: '卒業対局' },
    n('商店街の麻雀大会を明日に控えた夜。\n閉店後のラビットハウスに、5人が集まった。'),
    show('cocoa', 'center', 'smile'),
    show('chiya', 'left', 'smile', 'left'),
    show('sharo', 'right', 'normal', 'right'),
    cocoa('いよいよ今日が教室の総仕上げ――\nみんなで「卒業対局」だよ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    sharo('私たち全員、いよいよ卒業なのね……！\n最初のころは牌の名前も知らなかったのに。', { face: 'smile', emote: 'note' }),
    chiya('うふふ、第1戦はこの4人で打って、\n次からは私とシャロちゃんも\n交代で混ぜてもらうわね。', { face: 'smile', emote: 'heart' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('sharo'),
    show('chino', 'right', 'normal', 'right'),
    rize('よし、ココアから教わったことを全部出し切るぞ！\n{n}もチノも、手加減なしで勝負だ！', { face: 'proud', emote: 'sparkle' }),
    chino('はい、私も全力で打ちます。\nココアさんをびっくりさせましょう。', { face: 'smile' }),
    cocoa('ふふっ、みんな頼もしいね〜！　先生だって負けないよ！\nまずは{n}が東の席、*親*からスタート！', { face: 'smile' }),
    choice(
      ['よし、思いっきり打つぞ！', [cocoa('いい顔してるね〜！　先生も本気で相手するよ！', { face: 'smile', emote: 'heart', jump: true })]],
      ['みんなに負けないぞ！', [rize('おう、望むところだ！　いい勝負にしよう！', { face: 'smile', emote: 'sparkle' })]],
    ),
    cocoa('それじゃあ席について……\n卒業対局、スタートだよ！！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- 開局・ドラ確認・1巡目 ----
    scene('deal', [...FIELD_BASE, three('view', { name: 'dora' })]),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_CH9 },
    three('deal', { hand: HAND_START, dealer: 0 }),
    three('dora', { code: 'm2' }),
    three('view', { name: 'dora' }),
    cocoa('まずはドラ表示をチェック！\nめくれたのは「2のマンズ」だよ。'),
    cocoa('今回のドラはどれになるかな？'),
    quiz(['2のマンズ', '◎3のマンズ', '4のマンズ'], [
      cocoa('ドラ表示の数字を1つ進めた牌がドラだったね！\n2のマンズの次の数字は……？'),
    ]),
    cocoa('ばっちり！　*3のマンズ*がドラだよ！', { face: 'smile', emote: 'sparkle' }),
    three('view', { name: 'hand' }),
    sharo('わっ、配られた手牌を見て！\n2・3・4のマンズとピンズがもうそろってるし、\nドラの3マンズも入ってるわよ！', { face: 'smile', emote: 'sparkle' }),
    chiya('2・3のソーズもあるわね……\nなんだかきれいな形になりそう〜。', { face: 'smile', emote: 'note' }),
    cocoa('親の{n}から、最初のツモだよ！'),
    turn(0),
    draw(0, 'p8'),
    sharo('8のピンズが重なって雀頭ができたわね！'),
    cocoa('さあ最初の一打！\nほかの牌とつながりにくい孤立した字牌から\n整理していこう！'),
    pick('孤立した字牌をえらんで捨てよう', ['z3'], [
      cocoa('一番右を見て！　1枚だけポツンと浮いている\n風牌の「西」があるよ！'),
    ]),
    discard(0, 'z3'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('よし、私の番だな。ここは中を切るぞ！'),
    discard(1, 'z7'),
    turn(2),
    draw(2),
    cocoa('えいっ、私は1のマンズから〜！'),
    discard(2, 'm1'),
    turn(3),
    draw(3),
    chino('では私は、1のソーズを切りますね。'),
    discard(3, 's1'),
    chiya('あら、左の席のチノちゃんが1のソーズを捨てたわ。\n2・3のソーズがあるから、チーもできるわね。', { emote: 'question' }),
    three('view', { name: 'hand' }),
    cocoa('ここが迷いどころ！\n手牌をよく見て……1のソーズをチーして急ぐ？\nそれとも……？'),
    quiz(['チーして急ぐ', '◎鳴かずに門前を保つ'], [
      cocoa('1のソーズをチーすると門前が崩れるし、\n1が入ってタンヤオや、2・3・4の三色同順も\n消えちゃうよ！　ここは……？'),
    ]),
    cocoa('いい判断！　門前のままならリーチ・ピンフ・\nタンヤオに、2・3・4の三色同順までねらえるね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 2巡目: リゼのポン・ココアの先制リーチ・チノの守り ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('turn2', [...K_T1, turn(0), three('view', { name: 'hand' })]),
    three('view', { name: 'hand' }),
    turn(0),
    draw(0, 's6'),
    sharo('6のソーズを引いたわね！\nソーズのあたりがぐんとつながってきたわ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('タンヤオも意識しながら、手牌をすっきりさせよう！\n孤立している端の牌、どれを捨てる？'),
    pick('孤立している端の牌を捨てよう', ['m9'], [
      cocoa('マンズの並びを見て！　2・3・4の隣に\n1枚だけ浮いている「9のマンズ」があるよ！'),
    ]),
    discard(0, 'm9'),
    rize('おっ、手牌が整ってきたな……私も負けてられないぞ！'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    discard(1, 'p1'),
    turn(2),
    draw(2),
    cocoa('ふふっ、私もなかなかいい手になってきたよ〜！', { face: 'smile', emote: 'note' }),
    discard(2, 'z2'),
    turn(3),
    draw(3),
    chino('白を切ります。'),
    discard(3, 'z5'),
    turn(1),
    rize('待っていたぞ、白！　*ポン！！*', { face: 'proud', emote: 'bang', jump: true }),
    meld(1, 3, ['z5', 'z5']),
    rize('習ったばかりの役牌ポン速攻、実戦投入だ！', { face: 'proud', emote: 'sparkle' }),
    discard(1, 'z1'),
    sharo('リゼ先輩、さっそく仕掛けてきたわ……！\n鳴きを活かしたスピード勝負ね！', { emote: 'bang' }),
    turn(2),
    draw(2),
    cocoa('……あっ！！　来ちゃった！！', { face: 'surprise', emote: 'bang', jump: true }),
    cocoa('先生だって本気だよ〜！　*リーチ！！*', { face: 'proud', emote: 'sparkle', jump: true }),
    three('riichi', { seat: 2 }),
    discard(2, 'p9'),
    sharo('ひぇっ、ココアが先にリーチしてきたわよ！？\n9のピンズが横向きになって、1000点棒が出た！', { face: 'surprise', emote: 'sweat' }),
    chiya('リゼちゃんは白をポン、ココアちゃんはリーチ。\n一気に熱い勝負どころになってきたわね〜。', { face: 'smile' }),
    turn(3),
    draw(3),
    chino('……ココアさんの捨て牌に、1のマンズがありますね。\nフリテンでロンされない牌なので、ここは守ります。'),
    discard(3, 'm1'),
    sharo('わぁ、チノちゃん、フリテンの守りをさっそく使ってる！', { face: 'smile', emote: 'sparkle' }),

    // ---- 3巡目: 三色同順テンパイ＆真っ向勝負のリーチ！ ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('riichi', [...K_T2, turn(0), three('view', { name: 'hand' })]),
    three('view', { name: 'hand' }),
    turn(0),
    cocoa('さあ{n}の番だよ！\n何が引けるかな……！？', { face: 'smile', emote: 'sparkle' }),
    draw(0, 's4'),
    sharo('きゃあっ！！　4のソーズを引いたわよ！！\n2・3・4がマンズ・ピンズ・ソーズで全部そろった！！', { face: 'surprise', emote: 'bang' }),
    chiya('まあ、見事な*三色同順*ね〜！\nしかも、あと1枚捨てればテンパイよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('ここが大勝負！\nピンフもタンヤオもついて、いちばん広い\n*両面待ち*になるように捨てる牌はどれかな？'),
    pick('両面待ちになる捨て牌をえらんでね', ['s9'], [
      cocoa('右のソーズ3枚（6・7・9）を見て！\n6・7を残して両面待ちにするには、どれを捨てる？'),
    ]),
    cocoa('9のソーズを切れば、6・7のソーズの\n両面待ちでテンパイだよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('門前で両面待ち、しかもすごく大きな手……\nさあ{n}、どうする！？'),
    choice(
      ['リーチ！　真っ向勝負！', [cocoa('来たーっ！！　先生とリーチ対決だね！', { face: 'smile', emote: 'sparkle', jump: true })]],
      ['リーチ！　高い手を決める！', [rize('おおっ、一歩も引かないな！　熱い勝負だぞ！', { face: 'proud', emote: 'sparkle' })]],
    ),
    three('riichi', { seat: 0 }),
    discard(0, 's9'),
    sharo('ついに{n}もリーチね！\n6・7のソーズの両面待ちだから、\n待ち牌はどれとどれになるんだっけ？'),
    quiz(['4と7のソーズ', '6と9のソーズ', '◎5と8のソーズ'], [
      sharo('並んだ6・7のソーズの両側よ！\n6の1つ前と、7の1つ次は……？'),
    ]),
    sharo('そう、*5と8のソーズ*待ち！\nどっちが来ても大きな手ね！', { face: 'proud', emote: 'sparkle' }),
    three('view', { name: 'table' }),

    // ---- 4巡目: 緊張のめくりあい → 劇的ロン！ ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('ron', [...K_T3, turn(1), three('view', { name: 'table' })]),
    turn(1),
    draw(1),
    rize('2人からリーチとは熱いな……！\nだが私もまだ引かないぞ！', { face: 'proud' }),
    discard(1, 'm1'),
    turn(2),
    draw(2),
    cocoa('うーん、これじゃない〜！　そのまま切るよ！', { emote: 'sweat' }),
    discard(2, 'z6'),
    turn(3),
    draw(3),
    chino('2人ともリーチですね……\nココアさんも捨てている南で、\nじっと様子を見ます。'),
    discard(3, 'z2'),
    three('view', { name: 'hand' }),
    turn(0),
    draw(0, 'p1'),
    chino('リーチしたあと、待ち牌ではない\n1のピンズを引きましたね。\nこの牌はどうするのでしたっけ？'),
    quiz(['手牌と入れかえる', '◎そのまま捨てる', 'ポンに切りかえる'], [
      chino('リーチしたあとは、手牌を変えられません。\nあがりの牌でなければ……？'),
    ]),
    chino('そうですよね、そのまま捨てて\n次のチャンスを待つんでした。', { face: 'smile' }),
    discard(0, 'p1'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('くっ、あと1歩が遠い……！'),
    discard(1, 'p7'),
    turn(2),
    draw(2),
    cocoa('むむっ、これも私の待ち牌じゃないや。\nリーチ中だからそのまま……えいっ！', { emote: 'sweat' }),
    discard(2, 's0'),
    three('pondHl', { seat: 2, codes: ['s0'], label: '赤い5のソーズ！' }),
    sharo('あっ！！　ココアが*赤い5のソーズ*を捨てたわよ！！', { face: 'surprise', emote: 'bang' }),
    chiya('待ち牌の5と8のソーズの片方じゃない！！\nしかも赤ドラよ！！', { face: 'smile', emote: 'sparkle' }),
    choice(
      ['ロン！！', [se('fanfare'), cocoa('きゃあああっ！！\nせ、先生からロンしちゃったーっ！？', { face: 'surprise', emote: 'bang', shake: true })]],
      ['赤ドラで、ロン！！', [se('fanfare'), cocoa('うわああっ、しかも赤い5のソーズで\n直撃ーっ！？', { face: 'surprise', emote: 'bang', shake: true })]],
    ),
    three('pondHl', { seat: 2, codes: [] }),
    three('ron', { from: 2 }),
    turn(null),
    three('riichiBack', { seat: 0 }),
    three('riichiBack', { seat: 2, to: 0 }),
    cocoa('うぅ、リーチ棒の2000点まで取られちゃった……！\nさあ、手牌を並べて役と点数を数えよう！！', { face: 'trouble', emote: 'sweat' }),

    // ---- 役と点数のカウント(親の跳満18000点！) ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('result', onMat(cafeTable, [H_WIN_G])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_WIN_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '2・3・4' }, { at: '0/1', text: '2・3・4' }, { at: '0/2', text: '2・3・4' }] }),
    cocoa('見てみて、この手牌！！\nまずは「リーチ」で1翻、「ピンフ」で1翻、\n「タンヤオ」で1翻！', { face: 'smile', emote: 'sparkle' }),
    cocoa('さらに2・3・4が3色そろった門前の\n「三色同順」で*2翻*！！', { face: 'proud', emote: 'sparkle' }),
    three('hl', { at: ['0:1', '0:9'] }),
    three('label', { items: [{ at: '0:1', text: 'ドラ' }, { at: '0:9', text: '赤ドラ' }] }),
    cocoa('そこにドラの3マンズと、ロンした赤い5ソーズの\n赤ドラも乗って……ドラが2翻！！', { face: 'smile', emote: 'bang' }),
    cocoa('ぜんぶ合わせると、なんと合計*7翻*！！\n6〜7翻の大きな点数の段階は何だったかな？'),
    quiz(['満貫', '◎跳満', '倍満'], [
      cocoa('5翻が満貫、8翻が倍満だったね！\nそのあいだの6〜7翻は……？'),
    ]),
    cocoa('大正解！！　*7翻の跳満*！！\n親のあがりだから、なんと*18000点*だよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    chiya('親の跳満18000点……！\n三色同順に赤ドラまで、なんて華やかなあがりかしら！', { face: 'smile', emote: 'heart' }),
    rize('くそっ、完敗だ！　同じ日に始めたはずなのに、\nすごい打ち回しだったぞ、{n}！', { face: 'smile', emote: 'sparkle' }),
    chino('私の守りも届きませんでしたね……\n私ももっと練習します。\nお見事でした、{n}。', { face: 'smile', emote: 'sparkle' }),
    sharo('すごかったわよ、{n}！\n私も次の局で負けてられないわ！', { face: 'smile', emote: 'heart' }),

    // ---- 卒業式: みんなそろって卒業＆全員へ卒業証書 → エピローグへ！ ----
    { t: 'clearChars' },
    ...cafeGradA,
    scene('graduation', cafeGradA),
    { t: 'mode3d', on: false },
    wait(400),
    n('そのあとも千夜とシャロが交代で卓に入り、\n全員で卒業対局をたっぷり打ち切った。'),
    prop('diploma', 'cocoa'),
    se('fanfare'),
    cocoa('これにてみんな――\n「ココア先生のまーじゃん教室」、\n全員そろって卒業おめでとうーーっ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    cocoa('じゃじゃーん！　5人ぜんいんぶん、\n私お手製の「卒業証書」を作ってきたんだよ！\nうさぎのハンコも1枚ずつ押しておいたからね！', { face: 'smile', emote: 'heart' }),
    chino('わあ……私のぶんまであるんですね。\n……ありがとうございます、ココア先生。', { face: 'smile', emote: 'note' }),
    tippy('みんな本当によくがんばったのう！'),
    chino('……コホン。おじいちゃんもきっと\n喜んでいると思います。', { emote: 'sweat' }),
    rize('最初は牌の名前も知らなかった私たちが、\nこうして本気で勝負できるようになったんだな……！', { face: 'proud', emote: 'sparkle' }),
    prop(null),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('私のノートもびっしり埋まったわ！\nココア、教えてくれて本当にありがとう！', { face: 'smile', emote: 'heart' }),
    chiya('うふふ、可愛いうさぎのハンコね。\n一生の宝物にするわ、ココア先生。', { face: 'smile', emote: 'note' }),
    cocoa('うわぁっ……みんなにそう言われたら\n泣いちゃうよ〜っ！！', { face: 'smile', emote: 'heart', jump: true }),
    choice(
      ['ココア先生、ありがとう！', [cocoa('えへへ、こちらこそ！\nみんなと特訓できて最高に楽しかったよ！', { face: 'smile', emote: 'heart', jump: true })]],
      ['みんなで学べて楽しかった！', [cocoa('うんうんっ！　みんなと卓を囲むのが\nいちばん楽しいもんね！', { face: 'smile', emote: 'sparkle', jump: true })]],
    ),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    chino('これで準備は万端ですね。\nいよいよ明日は、商店街の麻雀大会当日です。', { face: 'smile' }),
    rize('うさぎのトロフィーと特製スイーツ、\nみんなで本気で狙いにいくぞ！', { face: 'proud', emote: 'sparkle' }),
    cocoa('よしっ！　明日はみんなで思いっきり楽しもうね！\nみんな、本当に卒業おめでとうーーっ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    n('そして翌日――いよいよ商店街の麻雀大会、当日。\nエピローグにつづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
