// 第3章 1局の流れ。山から配り、引いて捨てるをくりかえして、ツモかロンであがる。親と子、局、ドラ。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行。
// この章で初めて出す用語: 山、ツモ、捨て牌、親、子、局、ロン、ドラ、赤ドラ
// まだ出さない用語: 役(第4章)、鳴き(第5章)、テンパイ・待ち・フリテン(第6章)、流局(第8章)
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 卓の席(場): 0 自分(手前)、1 リゼ(右)、2 ココア(向かい)、3 チノ(左)。打つ順は 0→1→2→3(上から見て時計と反対回り)。
// 打つ順は卓の四すみの矢印(three('arrows'))で見せ、「右どなり」のような、誰から見たかで変わる言い方は使わない。
// 東1局はココアが親、東2局はチノが親。自分は東1局でツモ、東2局でロンする(子があがるので、親は打つ順で次の人へ移る)。
// 手牌は @kobalab/majiang-core で確かめてある。
//   東1局: 中を引いて北を捨てると、あと1枚(5か8のソーズ)。8のソーズを引いてツモ(門前清自摸和・中)。
//   東2局: 配った時点で、あと1枚(3か6のソーズ)。引いた9のソーズを捨て、チノの6のソーズでロン(白)。
//   どの「捨てる牌」の問題も、正解の牌だけが、あがりにいちばん近い形を残す。
import { type Chapter, type Cmd, chino, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, seatMarks, show, term, three, tippy, wait } from '../script';

/** 東1局の自分の手牌(配った13枚) */
const H0 = ['m2', 'm3', 'm4', 'p4', 'p5', 'p6', 's6', 's7', 'z7', 'z7', 'z1', 'z1', 'z4'];
/** 東2局の自分の手牌(配った13枚) */
const H1 = ['m5', 'm6', 'm7', 'p2', 'p3', 'p4', 's4', 's5', 'z5', 'z5', 'z5', 'p8', 'p8'];
/** テストの「捨てる牌」の手牌(14枚)。7のマンズだけが仲間がいない */
const TEST_HAND = ['m1', 'm2', 'm3', 'm7', 'p6', 'p7', 'p8', 's2', 's3', 's4', 's5', 's5', 'z6', 'z6'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北) */
const W1 = [2, 3, 0, 1]; // 東1局: ココアが東(親)
const W2 = [1, 2, 3, 0]; // 東2局: チノが東(親)

const draw = (seat: number, code?: string): Cmd => three('draw', { seat, code });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
/** 番の人の顔枠を光らせる(null で消す) */
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

const cafe: Cmd[] = [show('cocoa', 'center'), show('chino', 'left'), show('rize', 'right')];

// 東1局の流れ(続きからの舞台づくりでも、ここまでを並べ直す)
const K1_A: Cmd[] = [draw(2), discard(2, 'm9'), draw(3), discard(3, 'z2')];
const K1_B: Cmd[] = [...K1_A, draw(0, 'z7'), discard(0, 'z4'), draw(1), discard(1, 'p1')];
const K1_C: Cmd[] = [...K1_B, draw(2), discard(2, 's1'), draw(3), discard(3, 'z6')];
const K1_D: Cmd[] = [...K1_C, draw(0, 's8')];
// 東2局の流れ
const K2_A: Cmd[] = [draw(3), discard(3, 'z7'), draw(0, 's9'), discard(0, 's9')];
const K2_B: Cmd[] = [...K2_A, draw(1), discard(1, 'm1'), draw(2), discard(2, 'z3'), draw(3), discard(3, 's6'), three('ron', { from: 3 })];

/**
 * 東1局の場を、moves まで進めた形で作る(続きからの舞台づくり)。
 * turnSeat は、その場面に入ったときに光っている番の席(前の場面の最後の turn と合わせる)
 */
const kyoku1 = (moves: Cmd[], winds: number[] | null, turnSeat: number | null = null, view = 'table', arrows = false): Cmd[] => [
  ...cafe,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  ...(arrows ? [three('arrows', { on: true })] : []),
  { t: 'seats', on: true, winds, turn: turnSeat },
  three('deal', { hand: H0, dealer: 2 }),
  three('dora', { code: 'p3' }),
  ...moves,
  three('view', { name: view }),
];
/** 東2局の場を、moves まで進めた形で作る(続きからの舞台づくり。turnSeat は kyoku1 と同じ) */
const kyoku2 = (moves: Cmd[], turnSeat: number | null = null, view = 'table'): Cmd[] => [
  ...cafe,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東2局' }),
  { t: 'seats', on: true, winds: W2, turn: turnSeat },
  three('deal', { hand: H1, dealer: 3 }),
  three('dora', { code: 's3' }),
  ...moves,
  three('view', { name: view }),
];
/** 卓の上に牌を並べる場面(続きからの舞台づくり) */
const onMat = (rows: string[][]): Cmd[] => [...cafe, three('mat'), { t: 'mode3d', on: true }, three('lay', { rows })];

export const chapter3: Chapter = {
  id: 'ch3',
  title: '第3章　1局の流れ',
  script: [
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第3章', main: '1局の流れ' },
    n('閉店後のラビットハウス。'),
    show('chino', 'left'),
    show('rize', 'right'),
    rize('この前の授業の続きだが……\nあがりの形に、どうやって近づけるんだ？'),
    chino('手牌を並べ替えるだけでは、\n形はそろいませんよね。'),
    se('step'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('ふっふっふ。その答えは、\n今日の授業でわかるよ！', { face: 'proud', jump: true }),
    cocoa('今日のテーマは「1局の流れ」！\n実際に、みんなで卓を囲んでみよう！'),
    chino('卓を囲む……ということは、\n何人で遊ぶんですか？'),
    cocoa('4人だよ！　わたしとチノちゃんと、\nリゼちゃんと、{n}！'),
    choice(
      ['よろしくお願いします', [chino('こちらこそ、\nよろしくお願いします。', { face: 'smile' })]],
      ['ドキドキする', [rize('安心しろ。今日は練習だ。\n気楽にいこう。', { face: 'smile' })]],
    ),
    cocoa('まずは、牌を全部裏返しにして、\nよーく混ぜるよ！'),

    // ---- 山と配る ----
    scene('yama', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    n('混ぜた牌を、4人で2段ずつ積み上げた。'),
    { t: 'seats', on: true },
    cocoa('この積んだ牌を、\n「[山|ヤマ]」って呼ぶよ。'),
    term('yama'),
    rize('4つの辺に、2段ずつ。\n城壁みたいだな。', { emote: 'sparkle' }),
    chino('真ん中に「東1局」と書いてあります。', { emote: 'question' }),
    cocoa('それは、あとで説明するね！\nまずは、牌を配るよ。'),
    cocoa('山から、ひとり13枚ずつ取るの。'),
    three('deal', { hand: H0, dealer: 2 }),
    rize('おお、一気に配られたな。'),
    chino('13枚……ふだんの手牌の枚数ですね。'),
    cocoa('そう！　手前に立っているのが、\n{n}の手牌だよ。'),
    three('dora', { code: 'p3' }),
    chino('今、山の牌が1枚、表になりました。', { emote: 'question' }),
    cocoa('それは、とっておきのお楽しみ！\n最後に教えるね。', { emote: 'note' }),

    // ---- 引いて、捨てる(ココアのお手本、チノ) ----
    scene('tsumo', kyoku1([], null)),
    turn(2),
    cocoa('最初は、わたしの番から！\nお手本を見せるね。'),
    draw(2),
    cocoa('自分の番が来たら、\nまず山から1枚引くの。'),
    cocoa('山から牌を引くことを、\n「ツモ」って言うんだよ。'),
    term('tsumo'),
    rize('ツモ、か。補給みたいなものだな。'),
    cocoa('引いたら、わたしの手牌は\n何枚になってるかな？'),
    quiz(['13枚', '◎14枚', '15枚'], [
      cocoa('13枚の手牌に、\n山から1枚足したから……？'),
    ]),
    chino('14枚……あがりの形と、\n同じ枚数です。', { emote: 'bang' }),
    cocoa('そうなの！　14枚が\nあがりの形になっていたら、あがり！'),
    cocoa('なっていなかったら、\nいらない牌を1枚捨てて、13枚にもどすの。'),
    discard(2, 'm9'),
    cocoa('9のマンズは、いらないから\nポイッと捨てたよ。'),
    rize('なるほど。だから、\nあがる時だけ14枚なのか。', { emote: 'bang' }),
    cocoa('1枚引いて、1枚捨てる。\nこれをくりかえして、形を整えていくの。'),
    chino('それが、この前の\n「どうやって近づけるか」の答えですね。'),
    turn(3),
    cocoa('次は、チノちゃんの番だよ。'),
    draw(3),
    chino('引いて……'),
    discard(3, 'z2'),
    chino('これは、いりません。'),

    // ---- 自分の番 ----
    scene('mine', kyoku1(K1_A, null)),
    turn(0),
    cocoa('次は、{n}の番！'),
    three('view', { name: 'hand' }),
    draw(0, 'z7'),
    cocoa('右のはしに来たのが、\n今引いた牌だよ。'),
    cocoa('あがりの形に近づけるには、\nどの牌を捨てるといいかな？'),
    pick('いらない牌をえらんでね', ['z4'], [
      cocoa('ほかの牌と、組になりそうにない牌を\n探してみて！　字牌のあたりはどうかな？'),
    ]),
    discard(0, 'z4'),
    cocoa('正解！　北は1枚だけで、\n仲間がいなかったもんね。', { emote: 'heart' }),
    chino('引いた中の牌は、\n並びの中に入りましたね。'),
    cocoa('うん。対局の画面でも、手牌は\nいつも種類と数字の順に並ぶよ。'),
    cocoa('捨てた牌は、自分の前に\n左から順番に並べていくの。'),
    cocoa('この牌を、\n「[捨て牌|すてハイ]」って呼ぶよ。'),
    term('sutehai'),
    rize('みんなの捨て牌が、\n全部見えるんだな。'),
    cocoa('そう！　じつはこれ、\nあとですっごく大事になるんだよ。'),
    three('view', { name: 'table' }),
    turn(1),
    cocoa('次は、リゼちゃん！'),
    draw(1),
    rize('よし、補給完了。'),
    discard(1, 'p1'),
    rize('これは、置いていくぞ。'),

    // ---- 順番、親と子 ----
    scene('order', kyoku1(K1_B, null, 1)),
    chino('ココアさん、わたし、{n}、リゼさん……\n順番に、ぐるっと回っていますね。'),
    three('arrows', { on: true }),
    cocoa('そうなの！　回る向きは、\nこの矢印のとおりだよ。'),
    cocoa('どの席から見ても、自分の次は、\n自分の右に座っている人なの。'),
    seatMarks(W1, null),
    cocoa('席にも、東・南・西・北があるの。\n最初の人が東で、そこから矢印の順に\n南、西、北！'),
    rize('東、南、西、北……\n最初の授業で聞いた順番だな！', { emote: 'bang' }),
    cocoa('リゼちゃん、よく覚えてた！\n「あとで大事になる」って、これのこと。', { emote: 'sparkle' }),
    cocoa('東の席の人を、\n「[親|オヤ]」って呼ぶの。'),
    term('oya'),
    cocoa('ほかの3人は、「[子|コ]」だよ。'),
    term('ko'),
    chino('今は、ココアさんが親ですね。'),
    cocoa('親は、最初に牌を引く人。\nそれに、ちょっといいことがあるの。'),
    cocoa('親があがると、もらえる点数が\n子の1.5倍になるんだよ！', { emote: 'sparkle' }),
    rize('親は、部隊の隊長みたいなものか。'),
    cocoa('じゃあ、問題！\nリゼちゃんの次に引くのは、誰かな？'),
    quiz(['チノ', '◎ココア', '自分'], [
      cocoa('矢印をたどってみて！\nリゼちゃんの席から、次の席は……？'),
    ]),
    turn(2),
    cocoa('正解！　ぐるっと回って、\nわたしの番！'),
    draw(2),
    cocoa('何が来たかな〜？', { emote: 'note' }),
    discard(2, 's1'),
    turn(3),
    chino('わたしも、引きます。'),
    draw(3),
    chino('……これも、いりません。'),
    discard(3, 'z6'),

    // ---- ツモであがる ----
    scene('agari', kyoku1(K1_C, W1, null, 'table', true)),
    turn(0),
    cocoa('また、{n}の番だよ！'),
    three('view', { name: 'hand' }),
    draw(0, 's8'),
    cocoa('あれ？　{n}、\nその手牌、よーく見て！', { emote: 'bang' }),
    cocoa('14枚が、\nあがりの形になってるかな？'),
    quiz(['◎なっている', 'なっていない'], [
      cocoa('3枚の組が4つと、ペアが1つ。\n左から順に、組に分けてみて！'),
    ]),
    three('hl', { at: ['0:6-7', '0:13'] }),
    cocoa('正解！　引いた8のソーズで、\n6、7、8のソーズの順子ができたね。'),
    three('hl', { codes: [] }),
    cocoa('自分で引いた牌であがることも、\n「ツモ」って言うんだよ。'),
    cocoa('あがるときは、声に出して言うの。\n{n}、言ってみて！'),
    choice(
      ['ツモ！', [se('sparkle'), cocoa('かっこいい〜！', { emote: 'heart', jump: true })]],
      ['つ、ツモ……？', [cocoa('ふふっ、ちゃんと言えたね！', { emote: 'heart' })]],
    ),
    se('fanfare'),
    cocoa('ツモであがると、\nほかの3人から点数をもらえるの。'),
    rize('くっ、先を越されたか。', { face: 'trouble' }),
    chino('おめでとうございます、{n}。', { face: 'smile' }),

    // ---- 局 ----
    scene('kyoku', kyoku1(K1_D, W1, null, 'table', true)),
    three('view', { name: 'table' }),
    turn(null),
    cocoa('これで、この局はおしまい！'),
    cocoa('牌を配ってから、誰かがあがるまでを\n「[局|キョク]」って呼ぶの。'),
    term('kyoku'),
    chino('真ん中の「東1局」は、\n1回目の局ということですね。'),
    chino('もし誰もあがれなかったら、\n局はどうなるんですか？'),
    cocoa('山の牌がなくなったら、\nその局はおしまいだよ。'),
    three('view', { name: 'center' }),
    cocoa('真ん中の「残り」は、\n山から引ける牌の数なの。'),
    rize('配った直後は70だったな。\n136から52を引くと、84のはずだが。', { emote: 'question' }),
    cocoa('リゼちゃん、するどい！\n山のはしの14枚は、引かないでとっておくの。', { emote: 'sparkle' }),
    cocoa('さっき表になった牌も、\nその14枚の中にあるんだよ。'),
    cocoa('局が終わったら、また牌を混ぜて、\n次の局を始めるの。'),
    cocoa('そのとき、親は、\n矢印の向きに次の人へ交代！'),
    three('round', { text: '東2局' }),
    seatMarks(W2, null),
    cocoa('ほら、今度はチノちゃんが東。\n東2局は、チノちゃんが親だよ。'),
    chino('わたしが、親……\nなんだか緊張します。', { emote: 'sweat' }),
    rize('親が、あがったときはどうなるんだ？'),
    cocoa('そのときは、同じ人が\nもう一回、親を続けるの！'),
    cocoa('くわしいことは、また今度ね。'),
    three('view', { name: 'table' }),
    cocoa('問題！　東2局が終わって、\n親が交代したら、次の親は誰かな？'),
    quiz(['◎自分', 'リゼ', 'ココア'], [
      cocoa('親も、矢印の向きに交代するよ。\nチノちゃんの次は……？'),
    ]),
    cocoa('正解！　東3局は、\n{n}が親だね。', { emote: 'heart' }),
    rize('こうして、全員に\n親の番が回ってくるわけか。'),

    // ---- ひと休み ----
    scene('break', cafe),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。チノがクッキーを運んできた。'),
    prop('cookie'),
    cocoa('わーい！　チノちゃんのクッキー！', { emote: 'heart', jump: true }),
    rize('{n}の初あがりの記念だな。'),
    tippy('わしの若いころは、\n一晩で百局は打ったもんじゃ。'),
    chino('……今のも、わたしの腹話術です。', { emote: 'sweat' }),
    rize('百局は、さすがに盛りすぎだろう。'),
    choice(
      ['クッキー、おいしい', [chino('よかったです。\nたくさん焼きましたから。', { face: 'smile' })]],
      ['あがれてうれしい', [cocoa('でしょ〜！\nあの瞬間がたまらないんだよね！', { emote: 'heart' })]],
    ),
    prop(null),
    cocoa('さて、おなかも満たしたところで……'),
    cocoa('抜き打ちチェック！', { emote: 'bang', jump: true }),
    cocoa('親になるのは、\n東・南・西・北の、どの席の人？'),
    quiz(['◎東', '南', '北'], [
      cocoa('親は、最初に牌を引く人。\n最初の人の席は……？'),
    ]),
    cocoa('正解！　東の席の人が親だね。'),
    chino('では、東2局を始めましょう。\nわたしが親です。', { face: 'proud' }),

    // ---- 東2局: 引いた牌を捨てる ----
    scene('kyoku2', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東2局' }),
    { t: 'seats', on: true, winds: W2, turn: null },
    cocoa('東2局、スタート！'),
    three('deal', { hand: H1, dealer: 3 }),
    three('dora', { code: 's3' }),
    turn(3),
    chino('わたしが親なので、\nわたしから引きますね。'),
    draw(3),
    chino('……これを捨てます。'),
    discard(3, 'z7'),
    turn(0),
    cocoa('次は、{n}の番！'),
    three('view', { name: 'hand' }),
    draw(0, 's9'),
    cocoa('今度は、どの牌を捨てるかな？'),
    pick('いらない牌をえらんでね', ['s9'], [
      cocoa('引いてきた牌も、捨てていいんだよ。\n右のはしの牌に、仲間はいるかな？'),
    ]),
    discard(0, 's9'),
    cocoa('正解！　引いた牌がいらなければ、\nそのまま捨ててもいいんだよ。', { emote: 'heart' }),

    // ---- ロン ----
    scene('ron', kyoku2(K2_A, 0, 'hand')),
    cocoa('ねえ、{n}。今の手牌、\nあと1枚であがりの形だよ！', { emote: 'bang' }),
    cocoa('どの牌が来たら、あがれるかな？'),
    quiz(['◎6のソーズ', '7のソーズ', '白'], [
      cocoa('4と5のソーズに、何が来たら\n順子になるかな？'),
    ]),
    cocoa('正解！　4、5、6のソーズで\n順子ができるね。'),
    rize('3のソーズでも、\n順子になるんじゃないか？'),
    cocoa('リゼちゃん、するどい！\n3のソーズでも、あがれるよ。', { emote: 'sparkle' }),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('来い、来い……'),
    discard(1, 'm1'),
    turn(2),
    draw(2),
    cocoa('うーん、これかな！'),
    discard(2, 'z3'),
    turn(3),
    draw(3),
    chino('これは、いらないですね。'),
    discard(3, 's6'),
    cocoa('あっ！', { emote: 'bang', jump: true }),
    cocoa('{n}、チノちゃんが捨てたの、\n6のソーズだよ！'),
    cocoa('じつは、ほかの人が捨てた牌でも\nあがれるんだよ。'),
    cocoa('そのときは、「ロン」って言うの！'),
    term('ron'),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！', { emote: 'heart', jump: true })]],
      ['え、もらっていいの？', [cocoa('いいんだよ！\nそれが麻雀なの！', { emote: 'note' })]],
    ),
    three('ron', { from: 3 }),
    turn(null),
    se('fanfare'),
    chino('……やられました。', { emote: 'sweat' }),
    cocoa('ロンのときは、捨てた人が\n点数を払うんだよ。'),
    chino('捨てる牌にも、\n気をつけないといけないんですね。'),
    rize('捨て牌が大事、というのは\nこういうことだったのか。'),
    cocoa('うん！　守り方は、\nまたあとの授業で教えるね。'),
    cocoa('それと、子の{n}があがったから、\n次の東3局は{n}が親だよ。'),
    chino('さっきの問題のとおりですね。'),

    // ---- ドラ ----
    scene('dora', kyoku2(K2_B)),
    cocoa('じゃあ、とっておきのお楽しみ！'),
    three('view', { name: 'dora' }),
    cocoa('山のはしの、表になっている牌。\n局のはじめに、1枚めくるんだよ。'),
    cocoa('これを「ドラ表示」っていうの。'),
    cocoa('ドラ表示の数字を、1つ進めた牌が\n「ドラ」！'),
    term('dora'),
    cocoa('ドラは、持ってあがると\n点数が増える、ボーナスの牌なんだよ。'),
    chino('ドラ表示は、3のソーズですから……'),
    chino('ドラは、4のソーズですね。'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['s4'] }),
    cocoa('{n}の手牌、見て！\n4のソーズがあるよね。'),
    cocoa('だから、さっきのあがりは\nドラのぶん、点数アップ！', { emote: 'sparkle' }),
    rize('宝探しみたいだな。', { emote: 'note' }),
    three('hl', { codes: [] }),

    // ---- ドラの決まり ----
    scene('dorarule', onMat([['m7'], ['m6', 'p8', 'm8', 'm7']])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [['m7'], ['m6', 'p8', 'm8', 'm7']] }),
    cocoa('練習してみよう！\n上の牌が、ドラ表示だよ。'),
    cocoa('ドラは、下のどれかな？'),
    pick('ドラをえらんでね', ['m8'], [
      cocoa('ドラは、ドラ表示の数字を1つ進めた牌。\n7のマンズを1つ進めると……？'),
    ]),
    cocoa('正解！　7を1つ進めて、\n8のマンズがドラだね。'),
    rize('ドラ表示が9のときは、どうなるんだ？\n次の数字がないぞ。', { emote: 'question' }),
    three('lay', { rows: [['m9', '_', 'm1']] }),
    cocoa('9の次は、1にもどるの！\n9のマンズなら、ドラは1のマンズ。'),
    chino('順子のときは、\n9から1には戻れませんでしたよね。'),
    cocoa('そう！　ドラだけは、\nぐるっと回っていいんだよ。'),
    chino('ややこしいです……', { emote: 'sweat' }),
    three('lay', { rows: [['z1', 'z2', 'z3', 'z4'], ['z5', 'z6', 'z7']] }),
    cocoa('字牌には数字がないから、\nこの順番で1つ進めるよ。'),
    cocoa('風牌は、東、南、西、北。\n北の次は、東にもどるの。'),
    cocoa('三元牌は、白、發、中。\n中の次は、白にもどるよ。'),
    rize('席の順番と同じで、\nぐるっと回るんだな。'),
    three('lay', { rows: [['p9'], ['p8', 'm1', 'p1', 's1']] }),
    cocoa('じゃあ、これはどうかな？'),
    pick('ドラをえらんでね', ['p1'], [
      cocoa('9の次は、1にもどるんだったね。\n同じピンズの1を探してみて！'),
    ]),
    cocoa('正解！　ばっちりだね。', { emote: 'note' }),
    three('lay', { rows: [['z3'], ['z1', 'z4', 'z2', 'z7']] }),
    cocoa('字牌もいってみよう！\nドラ表示が西なら、ドラは？'),
    pick('ドラをえらんでね', ['z4'], [
      cocoa('風牌は、東、南、西、北の順番。\n西の次に来るのは……？'),
    ]),
    cocoa('正解！　西の次は、北だね。', { emote: 'heart' }),
    three('lay', { rows: [['m5', 'm5', 'm5', 'm0']] }),
    cocoa('最後に、もうひとつ！'),
    cocoa('5のマンズは、4枚あるよね。\nじつは、そのうち1枚だけが赤いの。'),
    cocoa('この赤い5も、ドラと同じなの。\n「[赤ドラ|あかドラ]」って呼ぶよ。'),
    term('akadora'),
    three('lay', { rows: [['m0', 'p0', 's0']] }),
    chino('ピンズとソーズの5にも、\n赤いのが1枚ずつあるんですね。'),
    rize('136枚の中に、\nたった3枚だけというわけか。'),
    cocoa('ドラも赤ドラも、持ってあがるだけで\n点数が増えるよ！'),
    rize('見つけたら、大事にしよう。'),

    // ---- おさらいテスト ----
    scene('test', onMat([TEST_HAND])),
    three('lay', { rows: [TEST_HAND] }),
    three('focus', {}),
    cocoa('それじゃあ、最後におさらいテスト！', { jump: true }),
    cocoa('いつもどおり、\n牌の小さな数字と読み方はかくすね。'),
    { t: 'assist', mode: 'hide' },
    cocoa('{n}、いくよ〜！'),
    cocoa('第1問！\n自分の番が来たら、最初にすることは？'),
    quiz(['◎山から1枚引く', 'いらない牌を捨てる', '手牌を見せる'], [
      cocoa('13枚のまま捨てたら、\n12枚になっちゃうよね。まずは……？'),
    ]),
    cocoa('いいね！　第2問！\nこの手牌から、いらない牌を1枚えらんでね。'),
    pick('いらない牌をえらんでね', ['m7'], [
      cocoa('左から順に、組に分けてみて。\n1枚だけ仲間がいない牌はどれかな？'),
    ]),
    cocoa('その調子！　第3問！\nチノちゃんが捨てた牌であがったよ。\nこれを何て言う？'),
    quiz(['ツモ', '◎ロン', 'ドラ'], [
      cocoa('自分で引いた牌であがるのが、ツモ。\nほかの人が捨てた牌なら……？'),
    ]),
    three('lay', { rows: [['s9'], ['s8', 'p1', 's1', 'z1']] }),
    cocoa('すごい！　第4問！\nドラ表示が9のソーズ。ドラはどれかな？'),
    pick('ドラをえらんでね', ['s1'], [
      cocoa('9の次は、1にもどるんだったね。\nソーズの1は、どんな絵だったかな？'),
    ]),
    cocoa('ばっちり！　第5問！\n{n}の番が終わったよ。\n次に牌を引くのは、どの席の人？'),
    quiz(['◎自分の右の人', '自分の向かいの人', '自分の左の人'], [
      cocoa('卓の矢印を、思い出してみて！\n自分の次は、どこに座っている人？'),
    ]),
    cocoa('最後の問題！\n親があがると、点数は子の何倍？'),
    quiz(['同じ', '◎1.5倍', '2倍'], [
      cocoa('親には、ちょっといいことが\nあるんだったよね。'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問正解！\n{n}、すごいよ〜！', { emote: 'heart' }),
    chino('今日は、覚えることが多かったです。'),
    rize('だが、これで1局を通して戦えるな。'),

    // ---- まとめ ----
    scene('matome', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第3章', main: '今日のまとめ' },
    cocoa('最後に、今日のまとめをしよう！\nみんなで、ふりかえりだよ。', { jump: true }),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W1, turn: null },
    cocoa('卓に積んだ牌が「[山|ヤマ]」。\nここから、13枚ずつ配ったね。'),
    three('deal', { hand: H0, dealer: 2 }),
    chino('自分の番が来たら、山から1枚引く。\nこれが「ツモ」でした。'),
    rize('いらない牌を1枚捨てて、13枚にもどす。\n捨てた牌が「[捨て牌|すてハイ]」だ。'),
    three('arrows', { on: true }),
    cocoa('順番は、矢印の向きにぐるっと。\n席には、東・南・西・北があったね。'),
    chino('東の席の人が「[親|オヤ]」で、\nほかの3人が「[子|コ]」。'),
    rize('親があがると、点数は1.5倍だったな。'),
    cocoa('配ってから、誰かがあがるか、\n山がなくなるまでが1つの「[局|キョク]」！'),
    chino('自分で引いてあがるのが「ツモ」。\n人の捨て牌であがるのが「ロン」です。'),
    three('dora', { code: 'p3' }),
    cocoa('ドラ表示を1つ進めた牌が「ドラ」。\n赤い5の「赤ドラ」も、ボーナスだよ！'),
    cocoa('今日のぶんは、これでぜんぶ！\nもう、1局の流れはばっちりだね。', { emote: 'heart' }),

    // ---- 次回へ ----
    scene('end', cafe),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(500),
    rize('形をそろえて、ツモかロン。\nドラもあれば、なおよし……完璧だな！', { face: 'proud' }),
    cocoa('それがね……'),
    cocoa('じつは、形がそろっていても\nあがれないことがあるの。', { face: 'trouble' }),
    chino('えっ……そうなんですか？', { emote: 'question' }),
    cocoa('そのお話は、次の授業で！', { emote: 'note', jump: true }),
    rize('また、じらされたな。'),
    chino('ココアさん、\nだんだん先生らしくなってきましたね。'),
    cocoa('えへへ、そうかな〜！', { face: 'smile' }),
    n('次回、『「役」がないとあがれない』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
