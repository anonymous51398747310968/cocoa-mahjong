// 第5章 鳴き。ポン・チー・カンのルールと、鳴きの得と損(役なしに気をつける)。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: 鳴き、ポン、チー、カン
// まだ出さない用語: テンパイ・待ち・フリテン(第6章)、ピンフ・トイトイ・喰いタン等(第7章)、翻・符・点数計算・流局(第8章)、上家・嶺上牌・暗槓・明槓
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 卓の席(場):
//   前半(pon/chi): 0 自分(手前・西)、1 リゼ(右・北)、2 千夜(向かい・東/親)、3 シャロ(左・南)。ココアとチノが横で見守る。
//   後半(kan):     0 自分(手前・西)、1 千夜(右・北)、2 ココア(向かい・東/親)、3 チノ(左・南)。
// 手牌はすべて @kobalab/majiang-core (赤各1・クイタンあり・カンドラ後乗せ)で確かめてある:
//   H_PON(13枚): 千夜の白をポン(北を捨て)→リゼの4mは右なのでチー不可→シャロの4mをチー(9mを捨て)→リゼの7pでロン(翻牌 白)。
//   H_KAN(13枚): ココアの4枚目の白をカン→山のはしから北を引いて捨て→2つ目のドラ表示(6s→ドラ7s、手牌に7sが2枚)→千夜の2sでロン(翻牌 白・ドラ3)。
//   NO_YAKU(14枚・9mポン、東1局・南家): ロン・ツモともに役なし。
//   TANYAO_CALL(14枚・3pポン、東1局・南家): 断幺九。
//   PRAC_A(13枚・東1局・南家): 發ポンで翻牌 發が確定。
//   PRAC_B(13枚・東1局・南家): 4pをチーすると役なし(門前を保ってリーチ等を狙う)。
//   TEST_YAKUHAI(13枚・東1局・南家): 發ポンで翻牌 發、西ポンは役なし。
//   TEST_CALL(13枚・東1局・南家): 5pをチーすると役なし。
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, seatMarks, sharo, show, term, three, wait } from '../script';

/** ポン・チー実戦の手牌(13枚)。白ポン→北捨て、4mチー→9m捨てで4p/7pあがり */
const H_PON = ['m2', 'm3', 'm9', 'p5', 'p6', 's3', 's4', 's5', 's8', 's8', 'z5', 'z5', 'z4'];
/** カン実戦の手牌(13枚)。白カン→山のはしから北を引いて捨て→ドラ表示6s(ドラ7s)→千夜の2sでロン */
const H_KAN = ['m2', 'm3', 'm4', 'p4', 'p5', 'p6', 's3', 's4', 's7', 's7', 'z5', 'z5', 'z5'];
/** 鳴いて役なしになる例(東1局・南家、右はしの9mをポン) */
const NO_YAKU = ['m1', 'm2', 'm3', '_', 'p4', 'p5', 'p6', '_', 's7', 's8', 's9', '_', 'z4', 'z4', '_', 'm9', 'm9', 'm9'];
/** 鳴いてもタンヤオがつく例(右はしの3pをポン) */
const TANYAO_CALL = ['m2', 'm3', 'm4', '_', 'p5', 'p6', 'p7', '_', 's4', 's5', 's6', '_', 's8', 's8', '_', 'p3', 'p3', 'p3'];
/** 練習A(東1局・南家): 發をポンすれば役牌が確定 */
const PRAC_A = ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's2', 's3', 's7', 's7', 'z6', 'z6', 'z4'];
/** 練習B(東1局・南家): 左の4pをチーすると役がなくなる */
const PRAC_B = ['m1', 'm2', 'm3', 'p5', 'p6', 'p9', 'p9', 's7', 's8', 's9', 'z3', 'z3', 'z4'];
/** テスト3(東1局・南家): ポンすれば役牌になるペアは發(z6)。西(z3)は役にならない */
const TEST_YAKUHAI = ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 's9', 'z6', 'z6', 'z3', 'z3'];
/** テスト6(東1局・南家): 左の5pをチーすると役がなくなる */
const TEST_CALL = ['m1', 'm2', 'm3', 'p6', 'p7', 's2', 's3', 's4', 's9', 's9', 'z3', 'z3', 'z4'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北)。向かいが東(親) */
const W = [2, 3, 0, 1];
const MEMBERS_PON: [Who, Who, Who] = ['rize', 'chiya', 'sharo'];
const MEMBERS_KAN: [Who, Who, Who] = ['chiya', 'cocoa', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', { seat, code });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const meld = (seat: number, from: number, hand: string[]): Cmd => three('meld', { seat, from, hand });
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

const cafeIntro: Cmd[] = [show('chino', 'left'), show('cocoa', 'center'), show('sharo', 'right')];
const cafeBreak: Cmd[] = [show('chiya', 'left', 'smile'), show('rize', 'center', 'proud'), show('sharo', 'right', 'normal')];
const cafeMerit: Cmd[] = [show('rize', 'left'), show('cocoa', 'center'), show('sharo', 'right')];
const cafeMatomeA: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeEnd: Cmd[] = [show('cocoa', 'center', 'smile'), show('chiya', 'left', 'smile'), show('sharo', 'right', 'smile')];

/** ポンが終わった直後までの手順(chi の続きから用) */
const K_PON: Cmd[] = [
  draw(2),
  discard(2, 'z5'),
  meld(0, 2, ['z5', 'z5']),
  discard(0, 'z4'),
];

const kyokuPon = (moves: Cmd[], turnSeat: number | null = null, view = 'table'): Cmd[] => [
  ...cafeIntro,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: turnSeat, members: MEMBERS_PON },
  three('deal', { hand: H_PON, dealer: 2 }),
  three('dora', { code: 'p2' }),
  ...moves,
  three('view', { name: view }),
];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const chapter5: Chapter = {
  id: 'ch5',
  title: '第5章　鳴き',
  script: [
    // ---- 千夜とシャロが合流！ ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第5章', main: '鳴き' },
    se('open'),
    n('閉店後のラビットハウス。\nドアのベルとともににぎやかな声が響いた。'),
    show('cocoa', 'center', 'smile'),
    show('chiya', 'left', 'smile', 'left'),
    show('sharo', 'right', 'normal', 'right'),
    chiya('こんばんは〜。\n麻雀教室に混ぜてもらいに来たわよ。', { face: 'smile', emote: 'note' }),
    sharo('ココアに「絶対ハマるから！」って\n引っ張られて……あ、{n}、こんばんは！', { emote: 'sweat' }),
    cocoa('ふふっ、2人ともいらっしゃい！\nここまでの基本は予習してくれたんだよね？', { face: 'smile', jump: true }),
    chiya('順子に刻子、4つの役までバッチリよ。\n和菓子の名前みたいで覚えやすかったわ。', { face: 'smile' }),
    sharo('タンヤオを「あんみつみたい」って\n言ってたのは千夜だけでしょ……', { face: 'trouble' }),
    hide('cocoa'),
    show('rize', 'center', 'smile', 'right'),
    rize('よう、千夜、シャロ。よく来たな！', { face: 'smile' }),
    sharo('リゼ先輩！　ご一緒できて光栄です！', { face: 'smile', emote: 'sparkle', jump: true }),
    chiya('シャロちゃん、リゼちゃんの前だと\n背筋がぴーんとするのね。', { face: 'smile' }),
    sharo('ち、千夜っ！　余計なこと言わないの！', { face: 'trouble', emote: 'sweat', shake: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    chino('お2人ともいらっしゃいませ。\nみんなで打つのが楽しみです。', { face: 'smile' }),
    rize('さっそく今日の授業だな。\n人の捨て牌をもらうやつだろう？'),
    hide('rize'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('そう！　今日のテーマは「[鳴|な]き」だよ！', { face: 'proud', jump: true }),
    term('naki'),
    cocoa('人の捨て牌をもらって面子を作るワザなの！'),
    sharo('人の捨て牌をもらえるの！？\nすごく早くそろいそうじゃない！', { face: 'surprise', emote: 'bang' }),
    choice(
      ['鳴きってなんだか楽しそう！', [cocoa('でしょでしょ！\n声に出して鳴くと気持ちいいんだよ〜！', { face: 'smile', emote: 'heart' })]],
      ['なんだかズルっぽくない？', [chino('ちゃんとしたルールなので安心してください。\nただ、いいことばかりでもないそうですよ。')]],
    ),
    cocoa('2人にも卓に入ってもらってやってみよう！', { face: 'smile' }),

    // ---- ポン ----
    scene('pon', cafeIntro),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_PON },
    cocoa('東1局スタート！\n親は向かいの千夜ちゃんだよ！', { face: 'smile' }),
    three('deal', { hand: H_PON, dealer: 2 }),
    three('dora', { code: 'p2' }),
    turn(2),
    draw(2),
    chiya('私が親なのね。\n最初は白いお豆腐みたいな牌をどうぞ。', { face: 'smile' }),
    discard(2, 'z5'),
    cocoa('ストップ！\n{n}、今の白、もらっちゃおう！', { emote: 'bang' }),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['z5'] }),
    cocoa('手牌に白が2枚あるときに\n誰かが白を捨てたら……'),
    cocoa('「ポン！」って言って刻子にできるんだよ！'),
    term('pon'),
    three('hl', { codes: [] }),
    sharo('手牌の2枚と合わせて刻子にするのね！', { face: 'surprise' }),
    cocoa('そう！　ポンは*誰の捨て牌からでも*できるよ！', { emote: 'sparkle' }),
    choice(
      ['ポン！', [se('sparkle'), cocoa('いい声〜！　ばっちり決まったね！', { emote: 'heart', jump: true })]],
      ['白をもらいます、ポン！', [cocoa('ていねいに宣言しても\nちゃんとポンになるよ！', { emote: 'note' })]],
    ),
    meld(0, 2, ['z5', 'z5']),
    turn(0),
    three('view', { name: 'table' }),
    chiya('あらあら、私の白が\nお嫁に行ってしまったわ〜。', { emote: 'bang' }),
    cocoa('もらった牌は手牌の2枚と\n右手前に表にして並べるの。'),
    rize('真ん中の白が横向きなのは何の目印だ？', { emote: 'question' }),
    cocoa('向かいの人からもらった目印なの！'),
    cocoa('左の人なら左、向かいなら真ん中、\n右の人なら右の牌を横にするよ！'),
    rize('もらった席の向きに合わせるんだな！'),
    sharo('ちょっと待って、次は私の番だったのに！？', { emote: 'bang' }),
    cocoa('ポンした人がそのまま番をもらうから……', { face: 'smile' }),
    cocoa('あいだの人の番は*飛ばされちゃう*の！', { emote: 'note' }),
    sharo('ひゃあ、私の番が飛ばされた……！', { emote: 'sweat' }),
    cocoa('ポンしたあとは山から引かずに1枚捨てるの。'),
    three('view', { name: 'hand' }),
    cocoa('仲間がいない字牌を1枚捨てよう！'),
    pick('捨てる牌をえらんでね', ['z4'], [
      cocoa('一番右でぽつんとしている字牌だよ！'),
    ]),
    discard(0, 'z4'),
    cocoa('ナイス！　白の刻子で役牌も確定だよ！', { emote: 'sparkle' }),
    rize('自分で引くよりずっと早く面子ができたな！', { face: 'surprise' }),

    // ---- チー ----
    scene('chi', kyokuPon(K_PON, 0, 'hand')),
    three('view', { name: 'table' }),
    cocoa('続きを打とう！　次は右のリゼちゃん。'),
    turn(1),
    draw(1),
    rize('ふむ、ここはこれだな。'),
    discard(1, 'm4'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['m2', 'm3'] }),
    cocoa('手牌の2・3のマンズに\nリゼちゃんの4のマンズをもらえば……'),
    chiya('2・3・4の順子ができるわね！\nこれも鳴けるのかしら？', { emote: 'question' }),
    three('hl', { codes: [] }),
    three('view', { name: 'table' }),
    cocoa('順子を作る鳴きを「チー」って言うよ！'),
    term('chi'),
    cocoa('でも今の4のマンズは*チーできない*の！', { emote: 'sweat' }),
    sharo('えっ、順子ができるのにどうして！？', { face: 'surprise', emote: 'question' }),
    three('arrows', { on: true }),
    cocoa('チーができるのは*自分の左の人*が\n捨てた牌だけなんだよ！'),
    cocoa('矢印の順で、自分のすぐ前に打つ\n左の人からだけもらえるの。'),
    rize('私は右の席だから順番がつながっていないのか！'),
    chino('自分のすぐ前の人からだけなんですね。'),
    cocoa('ポンは誰からでもOK、チーは左の人だけ！', { emote: 'sparkle' }),
    three('arrows', { on: false }),
    cocoa('じゃあ、もう少し進めてみよう！'),
    turn(2),
    draw(2),
    chiya('私はこれにしておくわ。'),
    discard(2, 'p1'),
    turn(3),
    draw(3),
    sharo('うっ、いらない牌が4のマンズしかないわ。\nさっきの話は忘れて……えいっ！', { emote: 'sweat' }),
    discard(3, 'm4'),
    cocoa('来たっ！　シャロちゃんが4のマンズを捨てたよ！', { emote: 'bang', jump: true }),
    cocoa('今度はチーできるかな？'),
    quiz(['◎できる', 'できない'], [
      cocoa('シャロちゃんは左の席だよね！'),
    ]),
    cocoa('大正解！　4のマンズをチーしよう！', { face: 'smile' }),
    choice(
      ['チー！', [se('sparkle'), sharo('あーっ、やっぱり鳴かれたっ！\n忘れるわけないわよね……！', { emote: 'sweat' })]],
      ['左からなら、チー！', [rize('ははっ、シャロも観念したな！\n見事なチーだぞ、{n}！', { emote: 'sparkle' })]],
    ),
    meld(0, 3, ['m2', 'm3']),
    turn(0),
    cocoa('左の人からもらうから\n左はしを横向きに並べるよ！'),
    cocoa('チーのあとも手牌から1枚捨てるよ！'),
    three('view', { name: 'hand' }),
    cocoa('仲間がいない1枚を捨てれば\nあと1枚であがりの形だよ！'),
    pick('捨てる牌をえらんでね', ['m9'], [
      cocoa('どれとも組にならない牌が1枚あるよ！'),
    ]),
    discard(0, 'm9'),
    three('view', { name: 'table' }),
    cocoa('バッチリ！　4か7のピンズが来ればあがりだよ！', { emote: 'note' }),
    turn(1),
    draw(1),
    rize('もう2回も鳴いたのか……これなら大丈夫だろう！', { face: 'surprise' }),
    discard(1, 'p7'),
    cocoa('7のピンズが出たよ！　白の役であがれるね！', { emote: 'sparkle', jump: true }),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！　すごいスピードだよ！', { emote: 'heart', jump: true })]],
      ['鳴いたらすぐあがれる！', [chino('本当に早いですね……！\nこれでもうロンですね、{n}。', { emote: 'note' })]],
    ),
    three('ron', { from: 1 }),
    turn(null),
    se('fanfare'),
    rize('うぐっ、鳴かれてあっという間に決められたな……', { emote: 'sweat' }),
    chiya('まだ始まったばかりなのに、鳴きって早いのね。', { emote: 'sparkle' }),
    sharo('番を待たずに組めるなんて便利じゃない！', { emote: 'sparkle' }),
    cocoa('鳴きはあと1つ、「カン」があるよ！'),
    term('kan'),
    cocoa('今度は私とチノちゃんも席に入るね！'),

    // ---- カン ----
    scene('kan', [...cafeIntro, three('fieldPrep'), { t: 'mode3d', on: true }]),
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_KAN },
    three('deal', { hand: H_KAN, dealer: 2 }),
    three('dora', { code: 'p3' }),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['z5'] }),
    cocoa('{n}の手牌、もう白が3枚あるよね。'),
    chino('刻子ができていますね。\nここからさらに鳴くんですか？', { emote: 'question' }),
    cocoa('3枚あるときに誰かが4枚目を捨てたら……'),
    cocoa('「カン！」って4枚ひと組にできるの！'),
    cocoa('4枚組も面子1つぶんで、白なら役牌もつくよ！'),
    three('hl', { codes: [] }),
    three('view', { name: 'table' }),
    turn(2),
    draw(2),
    cocoa('私が4枚目の白を出すね！　せーのっ！', { face: 'smile' }),
    discard(2, 'z5'),
    chiya('さあ{n}、カンしてみましょう！', { emote: 'sparkle' }),
    choice(
      ['カン！', [se('sparkle'), chiya('うふふ、迫力があるわね〜！', { emote: 'heart' })]],
      ['白をもらって、カン！', [chiya('うふふ、ていねいな宣言ね。\nばっちりよ！', { emote: 'note' })]],
    ),
    meld(0, 2, ['z5', 'z5', 'z5']),
    turn(0),
    sharo('あれっ、4枚使うと手牌が1枚足りなくない？', { face: 'surprise', emote: 'question' }),
    cocoa('いい気づき！　カンしたあとは\nとっておいた14枚のはしから1枚引くの。', { face: 'smile' }),
    three('view', { name: 'hand' }),
    three('rinshan', { seat: 0, code: 'z4' }),
    cocoa('北が来たね！　そのまま捨てよう！'),
    discard(0, 'z4'),
    cocoa('さらにカンをすると、うれしいことが起きるよ！', { face: 'smile' }),
    three('view', { name: 'dora' }),
    three('dora', { code: 's6', index: 1 }),
    chiya('わあ、ドラ表示がもう1枚めくれたわ！', { emote: 'bang' }),
    cocoa('そう、*ドラ表示が1枚増える*の！', { emote: 'sparkle' }),
    cocoa('6のソーズがめくれたから、新しいドラは？'),
    quiz(['6のソーズ', '◎7のソーズ', '5のソーズ'], [
      cocoa('ドラ表示を1つ進めた牌だよ。6の次は……？'),
    ]),
    cocoa('正解！　7のソーズがドラになったよ！'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['s7'] }),
    chiya('まあ、手牌に7のソーズが2枚も！\n一気にドラだらけね〜！', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    rize('待てよ。増えたドラはほかの3人にも効くのか？', { emote: 'question' }),
    cocoa('そう！　相手まで高くなることもあるよ。'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    chiya('では私の番ね。えいっ。'),
    discard(1, 's2'),
    cocoa('あっ、2のソーズが出たよ！', { emote: 'bang' }),
    choice(
      ['ロン！', [se('sparkle'), cocoa('増えたドラも乗って大きなあがりだよ！', { emote: 'heart', jump: true })]],
      ['ドラも増えて、あがれる！', [cocoa('うんうん！　さあ元気にロンしよう！', { emote: 'sparkle' })]],
    ),
    three('ron', { from: 1 }),
    turn(null),
    se('fanfare'),
    chiya('あらあら、さっき増えたドラごと\nやられてしまったわ〜。', { emote: 'sweat' }),
    cocoa('手牌だけで4枚そろったときもカンできるよ。'),
    chino('人の牌をもらわないなら門前のままですか？', { emote: 'question' }),
    cocoa('そう、門前のまま！'),
    cocoa('まずは「カンでドラが増える」と覚えてね！'),

    // ---- ひと休み＆復習 ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(500),
    prop('latte', 'rize'),
    rize('ここでひと休みだな。\nうさぎのラテアートを淹れてみたぞ。', { face: 'proud', jump: true }),
    sharo('わぁ、可愛いラテアートですね、リゼ先輩！', { face: 'smile', emote: 'sparkle' }),
    chiya('うふふ、シャロちゃん目がキラキラよ。', { face: 'smile' }),
    sharo('ち、千夜、からかわないで！', { face: 'trouble', emote: 'bang' }),
    prop(null),
    hide('rize'),
    show('chino', 'center', 'normal', 'right'),
    chino('シャロさんのハーブティーもできていますよ。\nどうぞ。'),
    sharo('ありがとうチノちゃん……！\nホッとする香りね。', { face: 'smile', emote: 'heart' }),
    chiya('「ポン・チー・カン」って響きがかわいいわね。\n新作和菓子の名前にしようかしら。', { face: 'smile', emote: 'note' }),
    sharo('「ポンチーカン餅」なんて\nどんな味かわからないでしょ……！', { face: 'trouble' }),
    chino('忘れないうちに1つ確かめておきませんか？'),
    chino('「チー」ができるのは誰の捨て牌でしょう？'),
    quiz(['自分の右の人', '◎自分の左の人', '誰からでもよい'], [
      chino('打つ順で自分のすぐ前の人でしたね。'),
    ]),
    sharo('バッチリよ！\nポンは誰からでもOKで、チーは左の人だけ！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    rize('よし、後半も準備万端だ。'),
    hide('chino'),
    show('cocoa', 'center', 'normal', 'right'),
    cocoa('じゃあここからが後半！\nいちばん大事なお話だよ。', { face: 'smile' }),
    sharo('いちばん大事な話……？', { emote: 'question' }),
    cocoa('鳴きは早くて強いけど、*損もある*の！'),

    // ---- 鳴きの得と損 ----
    scene('merit', onMat(cafeMerit, [NO_YAKU])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [NO_YAKU] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('鳴きの得は*あがりが早くなる*こと！'),
    cocoa('でもね……「損」もあるの。\nこの手牌を見て！', { face: 'trouble' }),
    chino('9のマンズをポンして形がそろっています。'),
    cocoa('東1局の南の席。これであがれるかな？'),
    quiz(['あがれる', '◎あがれない'], [
      cocoa('ポンしたこの手に役はついているかな？'),
    ]),
    cocoa('正解！　*役が1つもない*からあがれないの！'),
    sharo('えっ、ツモとかリーチは……？', { emote: 'bang' }),
    chino('あっ……鳴いたら*門前ではなくなります*ね。', { emote: 'bang' }),
    cocoa('大正解！　鳴くと*リーチ*も*メンゼンツモ*も\n使えないの！'),
    rize('1・9や字牌があってタンヤオにならず、\n役牌もないな。'),
    sharo('急いで鳴いたのにあがれないなんて……！', { emote: 'sweat' }),
    chiya('ほかにも損はあるのかしら？', { emote: 'question' }),
    cocoa('さらに、鳴いた牌が見えて狙いがバレやすいの。'),
    rize('手牌が減るぶん、相手のリーチに守る牌も減るか。'),
    three('label', { items: [] }),
    three('lay', { rows: [TANYAO_CALL] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('だから鳴く前に*「鳴いても役があるか？」*を\n必ず確かめてね！', { emote: 'sparkle' }),
    cocoa('今まで習った役で鳴いても使えるのは\n*タンヤオ*と*役牌*の2つ！'),
    chino('全部2〜8なのでポンしてもタンヤオですね。'),
    rize('役牌の刻子があれば鳴いても安心だな！'),
    chiya('私は門前も好きだけど、役牌なら鳴こうかしら。', { emote: 'note' }),
    sharo('私は役があれば鳴いて素早くあがりたいです！\nリゼ先輩も攻めるのがお好きですよね？', { emote: 'sparkle' }),
    rize('ああ、スピード勝負で役なしには気をつけよう！', { face: 'smile' }),

    // ---- 練習A・B ----
    scene('practice', onMat(cafeMerit, [PRAC_A])),
    three('label', { items: [] }),
    three('lay', { rows: [PRAC_A] }),
    cocoa('判断の練習！　東1局で席は南だよ。', { face: 'smile' }),
    cocoa('誰かが「發」を捨てたよ。ポンする？'),
    quiz(['◎ポンする', 'ポンしない'], [
      cocoa('發は三元牌。ポンすると何の役がつくかな？'),
    ]),
    cocoa('大正解！　發をポンすれば*役牌*がつくよ！', { emote: 'sparkle' }),
    sharo('あがりにもぐっと近づいて\n一石二鳥じゃない！', { emote: 'note' }),
    three('lay', { rows: [PRAC_B] }),
    cocoa('2問目！　同じく東1局の南の席で\n左の人が4のピンズを捨てたよ。'),
    cocoa('5・6のピンズでチーする？'),
    quiz(['チーする', '◎チーしない'], [
      cocoa('1・9や西があるよ。鳴いても役は残るかな？'),
    ]),
    cocoa('正解！　チーすると役がなくなっちゃうの。', { face: 'smile' }),
    chino('1・9や西があって役牌もないので\n門前を崩すとあがれませんね。'),
    rize('こらえて門前でリーチやツモを狙うんだな！'),
    cocoa('「鳴いたら役があるか」を考えるだけで\nぐんと上手くなるよ！', { emote: 'note' }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeMerit, [['p3'], ['m2', 'm3', 'm4', 'p3', 'p3', 's4', 's5', 's6', 's8', 's8', 'z5', 'z5', 'z5']])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [['p3'], ['m2', 'm3', 'm4', 'p3', 'p3', 's4', 's5', 's6', 's8', 's8', 'z5', 'z5', 'z5']] }),
    three('hl', { at: ['1:3-4'] }),
    three('label', { items: [{ at: '0/0', text: '誰かの捨て牌' }] }),
    cocoa('仕上げのおさらいテスト！\n牌の補助表示はかくすね！', { jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('今日はみんなにも1問ずつ出してもらうね！', { face: 'smile', emote: 'note' }),
    chiya('うふふ、落ち着いて考えてね、{n}。', { emote: 'note' }),
    cocoa('第1問！　同じ牌2枚に誰かの捨て牌を合わせて\n刻子にする鳴きは？'),
    quiz(['◎ポン', 'チー', 'カン'], [
      cocoa('同じ牌を3枚そろえて刻子にする鳴きだよ！'),
    ]),
    cocoa('正解！　ポンは誰からでもできるよ！', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['p5'], ['m2', 'm3', 'm4', 'p3', 'p4', 's4', 's5', 's6', 's8', 's8', 'z6', 'z6', 'z6']] }),
    three('hl', { at: ['1:3-4'] }),
    three('label', { items: [{ at: '0/0', text: '捨て牌' }] }),
    rize('第2問！　チーできるのは誰の捨て牌だ？'),
    quiz(['自分の右の人', '誰からでもよい', '◎自分の左の人'], [
      rize('自分のすぐ前に打つ人だぞ！'),
    ]),
    rize('正解だ！　自分の左の人だけだな！', { face: 'smile' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [TEST_YAKUHAI] }),
    chino('第3問です。東1局の南の席で\nポンすれば役がつくペアはどちらでしょう？'),
    pick('ポンすれば役がつく牌をえらんでね', ['z6'], [
      chino('三元牌か東か南ですね。どちらでしょう？'),
    ]),
    chino('正解です。三元牌の發なら役牌になりますね。'),
    three('lay', { rows: [['z7'], ['m2', 'm3', 'm4', 'p4', 'p5', 'p6', 's3', 's4', 's8', 's8', 'z7', 'z7', 'z7']] }),
    three('hl', { at: ['1:10-12'] }),
    three('label', { items: [{ at: '0/0', text: '4枚目の牌' }] }),
    chiya('第4問よ。「カン」をすると場に増えるものは？'),
    quiz(['親の点数', '◎ドラ', '持ち点'], [
      chiya('山のはしで新しくめくられた牌があったわよね。'),
    ]),
    chiya('うふふ、大正解！\nドラが増えて夢が広がるわね〜。', { emote: 'heart' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['m2', 'm3', 'm4', '_', 'p6', 'p7', 'p8', '_', 's8', 's8', '_', 'p2', 'p2', 'p2', '_', 's4', 's5', 's6']] }),
    three('label', { items: [{ at: '0/3', text: 'ポン' }, { at: '0/4', text: 'チー' }] }),
    sharo('第5問よ！　ポンやチーで鳴くと\n使えなくなる役はどれ？'),
    quiz(['タンヤオ', '役牌', '◎リーチ'], [
      sharo('門前じゃないと宣言できない役は……？'),
    ]),
    sharo('大正解！　リーチとメンゼンツモは門前だけよ！', { face: 'smile' }),
    three('label', { items: [] }),
    three('lay', { rows: [TEST_CALL] }),
    cocoa('ラスト、第6問！　東1局の南の席で\n左の人が5のピンズを捨てたよ。チーする？'),
    quiz(['チーする', '◎チーしない'], [
      cocoa('1・9や西があって役牌もないよ。\n鳴いても役は残るかな？'),
    ]),
    cocoa('大正解！　1・9や西があって役牌もないから\nチーすると役がなくなっちゃうの。', { face: 'smile' }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\n{n}、もう鳴きのマスターだよ！', { emote: 'sparkle', jump: true }),
    sharo('すごいじゃない、{n}！\n判断がばっちりだったわね！', { emote: 'heart' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第5章', main: '今日のまとめ' },
    cocoa('今日覚えた鳴きをふりかえろう！', { face: 'smile', jump: true }),
    cocoa('人の捨て牌で面子を作るのが「[鳴|な]き」だよ！'),
    chino('誰からでも刻子を作れるのが「ポン」です。'),
    rize('左の人からだけ順子を作るのが「チー」だ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('4枚そろえる「カン」は山のはしから1枚補って\nドラ表示も1枚増えるのよ。'),
    sharo('鳴くと早くなるけど門前じゃなくなって\nリーチとメンゼンツモは使えなくなるわ。'),
    chiya('手牌だけの4枚でするカンは門前のままよ。'),
    cocoa('*「鳴いても役があるか？」*が合言葉だよ！', { emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    chiya('とっても楽しかったわ！\n次もまた参加してもいいかしら？', { face: 'smile' }),
    cocoa('もちろん！　大歓迎だよ〜！', { face: 'smile', emote: 'heart', jump: true }),
    sharo('私もすっかり面白くなっちゃったわ。\n次はリゼ先輩ともっと打ってみたいな！', { face: 'smile' }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('望むところだ！\nみんなそろえば対局も盛り上がるな。', { face: 'proud' }),
    chino('ココアさん、次の授業は何ですか？'),
    cocoa('次は「あと1枚であがれる形」の特集！\n待ちの見分け方と気をつけるルールを教えるね！', { face: 'smile', emote: 'note' }),
    n('次回、『テンパイと待ち、フリテン』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
