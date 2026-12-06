// 第4章 「役」がないとあがれない。役の考え方と、最初の4役(リーチ、メンゼンツモ、タンヤオ、役牌)。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行。
// この章で初めて出す用語: 役、リーチ、門前、メンゼンツモ、タンヤオ、役牌、場風、自風
// まだ出さない用語: 鳴き(第5章。「途中で人の捨て牌をもらう」とだけ言う)、テンパイ・待ち・フリテン(第6章)、翻・点数計算(第8章)
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 卓の席(場): 0 自分(手前)、1 リゼ(右)、2 ココア(向かい)、3 チノ(左)。東1局はココアが親で、自分は西、リゼは北。
// 手牌は @kobalab/majiang-core で確かめてある(場風 東、自風 西)。
//   HA(13枚)は、あと1枚(6か9のマンズ)。役がないので、ロンはできない(6のマンズでも9のマンズでも、役なし)。
//   ドラ表示は4のピンズで、ドラの5のピンズが2枚あるが、ドラは役ではないのであがれない。
//   リーチしてから9のマンズでロンすると、立直。リーチせずに6のマンズをツモると、門前清自摸和。
//   チノが6のマンズを捨てたのを見送っても、そのあと自分が引いているので、リーチ後のロンはできる(フリテンにならない)。
//   練習の手牌(HB、TANYAO、TANYAO_NG、TEST_*)も同じく確かめてある(章の終わりのコメント)。
import { type Chapter, type Cmd, chino, choice, cocoa, n, pick, quiz, rize, scene, se, seatMarks, show, term, three, wait } from '../script';

/** 役のない手牌(13枚)。6か9のマンズであがりの形になる */
const HA = ['m1', 'm2', 'm3', 'm7', 'm8', 'p1', 'p1', 'p1', 'p5', 'p5', 's7', 's8', 's9'];
/** 練習: 門前でリーチしていない、役のない手牌(13枚。4か7のマンズで形がそろう) */
const HB = ['m2', 'm3', 'm4', 'm5', 'm6', 'p7', 'p8', 'p9', 's1', 's1', 's1', 'z4', 'z4'];
/** タンヤオのあがりの形(14枚) */
const TANYAO = ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'p3', 'p4', 'p5', 's2', 's2', 's5', 's6', 's7'];
/** タンヤオのじゃまが1つある形(9のマンズ) */
const TANYAO_NG = ['m2', 'm3', 'm4', 'm7', 'm8', 'm9', 'p3', 'p4', 'p5', 's2', 's2', 's5', 's6', 's7'];
/** テスト: タンヤオのじゃまが1つある形(1のソーズ) */
const TEST_NG = ['m3', 'm4', 'm5', 'm6', 'm6', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8', 's1', 's2', 's3'];
/** テスト: リーチしていないタンヤオの手牌(13枚。5か8のソーズで形がそろう) */
const TEST_TANYAO = ['m2', 'm3', 'm4', 'm8', 'm8', 'p5', 'p5', 'p5', 's3', 's4', 's5', 's6', 's7'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北)。東1局: ココアが東(親) */
const W = [2, 3, 0, 1];

const draw = (seat: number, code?: string): Cmd => three('draw', { seat, code });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

const cafe: Cmd[] = [show('cocoa', 'center'), show('chino', 'left'), show('rize', 'right')];

// 東1局の流れ(続きからの舞台づくりでも、ここまでを並べ直す)
const K_A: Cmd[] = [draw(2), discard(2, 'z6'), draw(3), discard(3, 'm6')];
const K_B: Cmd[] = [...K_A, draw(0, 'z2'), three('riichi', { seat: 0 }), discard(0, 'z2')];
const K_C: Cmd[] = [...K_B, draw(1), discard(1, 's1'), draw(2), discard(2, 'p9'), draw(3), discard(3, 'm9'), three('ron', { from: 3 })];

/** 東1局の場を、moves まで進めた形で作る。turnSeat は、その場面に入ったときに光っている番の席 */
const kyoku = (moves: Cmd[], turnSeat: number | null = null, view = 'table'): Cmd[] => [
  ...cafe,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: turnSeat },
  three('deal', { hand: HA, dealer: 2 }),
  three('dora', { code: 'p4' }),
  ...moves,
  three('view', { name: view }),
];
/** 卓の上に牌を並べる場面(続きからの舞台づくり) */
const onMat = (rows: string[][]): Cmd[] => [...cafe, three('mat'), { t: 'mode3d', on: true }, three('lay', { rows })];
/** 刻子を並べた列(間をあける) */
const triples = (...codes: string[]): string[] => codes.flatMap((c, i) => [...(i ? ['_'] : []), c, c, c]);

export const chapter4: Chapter = {
  id: 'ch4',
  title: '第4章　「役」がないとあがれない',
  script: [
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第4章', main: '「役」がないとあがれない' },
    n('閉店後のラビットハウス。'),
    show('chino', 'left'),
    show('rize', 'right'),
    rize('前の授業の、最後の話だが……\n形がそろっても、あがれないことがあるのか？'),
    chino('気になって、\n昨日はあまり眠れませんでした。', { emote: 'sweat' }),
    se('step'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('ふっふっふ。今日は、その秘密を\n教えちゃうよ！', { face: 'proud', jump: true }),
    cocoa('まずは、実際に打ってみよう！'),
    choice(
      ['お願いします', [chino('よろしくお願いします。', { face: 'smile' })]],
      ['なんだかドキドキする', [rize('落ち着いていこう。\n今日も練習だ。', { face: 'smile' })]],
    ),

    // ---- 形はそろうのに、ロンできない ----
    scene('nashi', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null },
    cocoa('東1局、スタート！\n今日も、わたしが親だよ。'),
    three('deal', { hand: HA, dealer: 2 }),
    three('dora', { code: 'p4' }),
    turn(2),
    draw(2),
    cocoa('まずは、わたしから！'),
    discard(2, 'z6'),
    turn(3),
    draw(3),
    chino('では、わたしも。'),
    discard(3, 'm6'),
    rize('{n}、チノが捨てたのは\n6のマンズだぞ！', { emote: 'bang' }),
    three('view', { name: 'hand' }),
    cocoa('{n}の手牌、よーく見て！'),
    cocoa('ここに6のマンズが来たら、\nあがりの形になるかな？'),
    quiz(['◎なる', 'ならない'], [
      cocoa('7と8のマンズに、6が来たら……？\n3枚の組を、左から数えてみて！'),
    ]),
    cocoa('正解！　形は、ばっちりそろうよ。'),
    choice(
      ['じゃあ、ロン！', [cocoa('あっ、ちょっと待って！', { face: 'surprise', emote: 'bang' })]],
      ['……何かあるの？', [cocoa('するどい！　そうなの。', { emote: 'sparkle' })]],
    ),
    cocoa('じつは、この手牌では\nロンできないの。', { face: 'trouble' }),
    chino('形は、そろっているのに……\nですか？', { emote: 'question' }),
    cocoa('あがるには、形のほかに、\nもうひとつ「[役|ヤク]」がいるの。'),
    term('yaku'),
    cocoa('役は、手牌の作り方や、\nあがり方の、決まった条件のこと。'),
    cocoa('条件を1つ以上みたしていないと、\nあがれないんだよ。'),
    three('hl', { codes: ['p5'] }),
    rize('待て。ドラの5のピンズが、\n2枚もあるじゃないか。', { emote: 'question' }),
    cocoa('ざんねん！\nドラは、役じゃないの。'),
    cocoa('役があって、あがれたときに、\n点数が増えるボーナスなんだよ。'),
    three('hl', { codes: [] }),
    rize('ボーナスだけでは、\n戦えないということか……', { face: 'trouble' }),
    chino('役には、どんなものがあるんですか？'),
    cocoa('全部で、40個くらい！'),
    rize('40……!?', { face: 'surprise', shake: true }),
    cocoa('だいじょうぶ！　今日は、\nよく使う4つだけ覚えよう！', { emote: 'note' }),

    // ---- リーチ ----
    scene('riichi', kyoku(K_A, 3, 'hand')),
    turn(0),
    cocoa('{n}の番だよ。\nまずは、山から1枚！'),
    draw(0, 'z2'),
    cocoa('1つめの役は、わたしの大好きな\n「[リーチ|リーチ]」！', { emote: 'heart' }),
    term('riichi'),
    cocoa('あと1枚であがれる形のときに、\n「リーチ」って言うと、役になるの。'),
    chino('言うだけで、いいんですか？'),
    cocoa('条件があるよ。まず、\n1000点を卓に出すこと。'),
    cocoa('それから、手牌が\n「[門前|メンゼン]」であること。'),
    term('menzen'),
    cocoa('途中で、ほかの人の捨て牌をもらわずに、\n自分で引いた牌だけで作った手牌のこと。'),
    chino('ロンでもらう、\n最後の1枚は別ですか？'),
    cocoa('そう！　あがるときの1枚は、\n別だよ。'),
    rize('途中で、人の捨て牌を\nもらえることもあるのか？', { emote: 'question' }),
    cocoa('あるんだよ！\nそれは、次の授業で教えるね。'),
    cocoa('もうひとつ大事なこと。\nリーチしたら、手牌はもう変えられないの。'),
    cocoa('引いた牌があがりの牌じゃなかったら、\nそのまま捨てるんだよ。'),
    rize('後もどりはできない、\nというわけか。'),
    cocoa('じゃあ、リーチしてみよう！\nどの牌を捨てたら、あと1枚のままかな？'),
    pick('捨てる牌をえらんでね', ['z2'], [
      cocoa('今引いた牌は、\nほかの牌と組になるかな？'),
    ]),
    cocoa('正解！　南を捨てながら、\n「リーチ」って言ってみて！'),
    choice(
      ['リーチ！', [se('sparkle'), cocoa('かっこいい〜！', { emote: 'heart', jump: true })]],
      ['リ、リーチ……！', [cocoa('ふふっ、ちゃんと言えたね！', { emote: 'heart' })]],
    ),
    three('riichi', { seat: 0 }),
    discard(0, 'z2'),
    three('view', { name: 'table' }),
    cocoa('リーチの牌は、横にして置くの。\nリーチしたよ、っていう合図！'),
    three('view', { name: 'center' }),
    cocoa('1000点の棒も、\n真ん中の手前に出したよ。'),
    chino('{n}の点数が、\n24000になりました。'),

    // ---- リーチでロン ----
    scene('riichiRon', kyoku(K_B, 0)),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('リーチか……\n気をつけないとな。'),
    discard(1, 's1'),
    turn(2),
    draw(2),
    cocoa('うーん、これ！'),
    discard(2, 'p9'),
    turn(3),
    draw(3),
    chino('これは……\nたぶん、だいじょうぶです。'),
    discard(3, 'm9'),
    cocoa('{n}！', { emote: 'bang', jump: true }),
    cocoa('チノちゃんが捨てたの、\n9のマンズだよ！'),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！', { emote: 'heart', jump: true })]],
      ['今度は、ロンできる？', [cocoa('できるよ！\nだって、リーチの役があるもん！', { emote: 'note' })]],
    ),
    three('ron', { from: 3 }),
    turn(null),
    se('fanfare'),
    chino('……やられました。', { emote: 'sweat' }),
    cocoa('さっきは、ロンできなかったのに、\n今度は、あがれたね！'),
    rize('リーチという役が、\nついたからだな。'),

    // ---- メンゼンツモ ----
    scene('tsumo', kyoku(K_C)),
    cocoa('2つめの役は、もっとかんたん！'),
    cocoa('門前のまま、ツモであがると、\nそれだけで役になるの。'),
    cocoa('名前は「[メンゼンツモ|メンゼンツモ]」！'),
    term('menzentsumo'),
    chino('さっきの手牌なら、\n6か9のマンズを、自分で引けば……'),
    cocoa('そう！　リーチしなくても、\nツモなら、あがれたんだよ。'),
    rize('ということは、門前なら、\nツモのときは、いつでも役があるのか。'),
    cocoa('リゼちゃん、するどい！\nだから、困るのはロンのときなの。', { emote: 'sparkle' }),

    scene('tsumoQ', onMat([HB])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [HB] }),
    cocoa('練習してみよう！\nこの手牌は、門前で、リーチはしていないよ。'),
    cocoa('リゼちゃんが、あがりの牌を捨てたら、\nロンできるかな？'),
    quiz(['できる', '◎できない'], [
      cocoa('この手牌に、役はあるかな？\nリーチも、していないよね。'),
    ]),
    cocoa('正解！　役がないから、\nロンはできないの。'),
    chino('では、同じ牌を\n自分で引いたら……'),
    quiz(['◎あがれる', 'あがれない'], [
      cocoa('門前のまま、ツモであがると……？'),
    ]),
    cocoa('正解！　メンゼンツモの役で、\nあがれるよ。', { emote: 'note' }),

    // ---- タンヤオ ----
    scene('tanyao', onMat([TANYAO])),
    three('lay', { rows: [TANYAO] }),
    cocoa('3つめの役は「[タンヤオ|タンヤオ]」！'),
    term('tanyao'),
    cocoa('2から8の数牌だけで、\n手牌を作ると、役になるの。'),
    cocoa('1と9の牌と、字牌は、\n1枚も入れちゃだめだよ。'),
    rize('はしの数字と、字牌を\n使わないんだな。'),
    chino('この手牌は、全部2から8……\nタンヤオですね。'),
    cocoa('タンヤオは、リーチしなくても、\nロンでもツモでも、あがれるよ！'),
    three('lay', { rows: [TANYAO_NG] }),
    cocoa('じゃあ、この手牌はどうかな？'),
    cocoa('タンヤオのじゃまをしている牌を、\n1枚えらんでね。'),
    pick('じゃまな牌をえらんでね', ['m9'], [
      cocoa('1と9の牌、それに字牌は、\n入れちゃだめなんだよね。'),
    ]),
    cocoa('正解！　9のマンズがあると、\nタンヤオにならないの。'),
    chino('7、8、9の順子でも、\nだめなんですね。'),
    cocoa('そうなの。1枚でも入っていたら、\nタンヤオじゃなくなっちゃう。'),

    // ---- 役牌 ----
    scene('yakuhai', onMat([triples('z5', 'z6', 'z7')])),
    three('lay', { rows: [triples('z5', 'z6', 'z7')] }),
    cocoa('4つめは「[役牌|ヤクハイ]」！'),
    term('yakuhai'),
    cocoa('三元牌の白・發・中は、3枚そろえて\n刻子にすると、役になるの。'),
    chino('三元牌の刻子なら、\nどれでもいいんですか？'),
    cocoa('うん！　どれでも、\n1つあれば役だよ。'),
    cocoa('ペアの2枚だけだと、\n役にはならないから、気をつけてね。'),
    rize('……待てよ。前の授業で、\n{n}の手牌に、白が3枚あったな。', { emote: 'bang' }),
    cocoa('そう！　東2局のロンは、\n白の役牌があったから、あがれたの。'),
    cocoa('東1局のツモは、メンゼンツモと、\n中の役牌！　役が2つもあったんだよ。'),
    chino('知らないうちに、\n役を作っていたんですね。', { emote: 'sparkle' }),
    cocoa('役は、いくつ重なってもいいの。\n重なるほど、点数が高くなるよ！'),

    scene('kaze', onMat([triples('z1', 'z2', 'z3', 'z4')])),
    three('lay', { rows: [triples('z1', 'z2', 'z3', 'z4')] }),
    cocoa('風牌は、ちょっと特別。\n役になるのは、2つの風だけなの。'),
    cocoa('1つめは「[場風|バカゼ]」。\n局の名前の、最初の字だよ。'),
    term('bakaze'),
    chino('東1局や、東2局なら……\n東、ですね。'),
    cocoa('2つめは「[自風|ジカゼ]」。\n自分の席の風のこと。'),
    term('jikaze'),
    rize('さっきの東1局で、わたしは北の席……\n東と北の刻子が、役になるのか。'),
    cocoa('リゼちゃん、正解！', { emote: 'sparkle' }),
    three('lay', { rows: [triples('z4', 'z2', 'z3')] }),
    cocoa('問題！　東2局で、{n}は南の席。\n役になる刻子は、どれかな？'),
    pick('役になる刻子をえらんでね', ['z2'], [
      cocoa('役になるのは、場風と自風。\n{n}の席の風は……？'),
    ]),
    cocoa('正解！　南は、{n}の自風だね。', { emote: 'heart' }),
    rize('北と西は、どちらでもないから、\n役にならないわけだな。'),

    // ---- ひと休み ----
    scene('break', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。リゼがココアを、じっと見ている。'),
    rize('ココア。さっき、リーチが大好きと\n言っていたな。'),
    cocoa('うん！　「リーチ！」って言うの、\nすっごく気持ちいいんだもん！', { emote: 'heart', jump: true }),
    chino('ココアさんらしい理由ですね。', { emote: 'sweat' }),
    choice(
      ['わかる気がする', [cocoa('でしょ〜！\n{n}も、リーチ仲間だね！', { emote: 'note' })]],
      ['ちょっと、こわいかも', [rize('手牌を変えられないからな。\n慣れれば平気さ。', { face: 'smile' })]],
    ),
    cocoa('抜き打ちチェック！', { emote: 'bang', jump: true }),
    cocoa('リーチできるのは、\nどんな手牌のときだったかな？'),
    quiz(['◎門前で、あと1枚', 'ドラがあるとき', '役牌があるとき'], [
      cocoa('途中で、人の捨て牌をもらわずに……\nあがりまで、あと何枚？'),
    ]),
    cocoa('正解！　門前で、あと1枚であがれる形。\nそれから、1000点を出すんだったね。'),

    // ---- おさらいテスト ----
    scene('test', onMat([TEST_NG])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_NG] }),
    three('focus', {}),
    cocoa('それじゃあ、最後におさらいテスト！', { jump: true }),
    cocoa('いつもどおり、\n牌の小さな数字と読み方はかくすね。'),
    { t: 'assist', mode: 'hide' },
    cocoa('{n}、いくよ〜！'),
    cocoa('第1問！\n形がそろっていても、役がないと？'),
    quiz(['◎あがれない', '点数が半分になる', 'ドラがあればいい'], [
      cocoa('ドラは、役じゃなかったよね。'),
    ]),
    cocoa('いいね！　第2問！\nこの手牌の、タンヤオのじゃまをしている\n牌はどれかな？'),
    pick('じゃまな牌をえらんでね', ['s1'], [
      cocoa('1と9の牌は、入れちゃだめ。\n1のソーズは、どんな絵だったかな？'),
    ]),
    cocoa('その調子！　第3問！\nリーチしたあとに、できないことは？'),
    quiz(['◎手牌を入れかえる', 'ツモであがる', 'ロンであがる'], [
      cocoa('リーチしたら、引いた牌が\nあがりの牌でなければ……？'),
    ]),
    three('lay', { rows: [triples('z1', 'z3', 'z4')] }),
    cocoa('すごい！　第4問！\n東1局で、{n}は西の席。\n役にならない刻子は、どれ？'),
    pick('役にならない刻子をえらんでね', ['z4'], [
      cocoa('場風は東。自風は、自分の席の風。\nどちらでもない風は……？'),
    ]),
    cocoa('ばっちり！　第5問！\nリーチするとき、卓に出す点数は？'),
    quiz(['100点', '◎1000点', '10000点'], [
      cocoa('棒を1本出したよね。\n{n}の点数は、いくつ減ったかな？'),
    ]),
    three('lay', { rows: [TEST_TANYAO] }),
    cocoa('最後の問題！\nリーチしていない、この手牌。\n人の捨て牌で、ロンできる？'),
    quiz(['◎できる', 'できない'], [
      cocoa('どの牌も、2から8の数牌……\nということは？'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問正解！\n{n}、すごいよ〜！', { emote: 'heart' }),
    chino('最後の問題は、タンヤオがあるから、\nロンできるんですね。'),
    rize('役を知っていれば、\nあがれるかどうかがわかるな。'),

    // ---- まとめ ----
    scene('matome', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第4章', main: '今日のまとめ' },
    cocoa('最後に、今日のまとめをしよう！\nみんなで、ふりかえりだよ。', { jump: true }),
    cocoa('あがるには、形のほかに「[役|ヤク]」が\n1つ以上いるの。ドラは、役じゃないよ。'),
    chino('「[門前|メンゼン]」は、途中で人の捨て牌を\nもらわずに、手牌を作ること。'),
    rize('門前で、あと1枚の形なら「リーチ」。\n1000点を出して、手牌はもう変えられない。'),
    cocoa('門前のまま、ツモであがると\n「メンゼンツモ」！'),
    three('mat'),
    { t: 'mode3d', on: true },
    three('lay', { rows: [TANYAO] }),
    chino('2から8の数牌だけで作ると、\n「タンヤオ」です。'),
    three('lay', { rows: [triples('z5', 'z1')] }),
    rize('白・發・中の刻子は「[役牌|ヤクハイ]」。\n風牌は、場風と自風の刻子だけだ。'),
    cocoa('場風は、局の名前の最初の字。\n自風は、自分の席の風だよ！'),
    cocoa('今日のぶんは、これでぜんぶ！\n役がわかれば、もう立派な打ち手だね。', { emote: 'heart' }),

    // ---- 次回へ ----
    scene('end', cafe),
    { t: 'mode3d', on: false },
    wait(500),
    rize('役があって、はじめてあがれる。\nドラは、そのあとのボーナス……\nよし、覚えたぞ！', { face: 'proud' }),
    chino('リーチ、メンゼンツモ、タンヤオ、役牌。\n4つも覚えました。', { face: 'smile' }),
    cocoa('ばっちりだね！\nこれで、もう対局もできちゃうよ！', { emote: 'heart' }),
    rize('それにしても、途中で人の捨て牌を\nもらえる、というのが気になるな。'),
    cocoa('ふふっ。それは、\n次の授業のお楽しみ！', { emote: 'note', jump: true }),
    n('次回、『鳴き』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
