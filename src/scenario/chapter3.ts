// 第3章 1局の流れ。山から配り、引いて捨てるをくりかえして、ツモかロンであがる。親と子、局、ドラ。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: 点棒、持ち点、山、ツモ、捨て牌、親、子、局、ロン、ドラ、赤ドラ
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
import { type Chapter, type Cmd, chino, choice, cocoa, n, pick, prop, quiz, rize, scene, se, seatMarks, show, term, three, tippy, wait } from '../script';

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
    n('閉店後のラビットハウス。\nチノとリゼがいつもの席で待っていた。'),
    show('chino', 'left'),
    show('rize', 'right'),
    rize('よし、今日も特訓だな！\nだいぶ牌の顔ぶれも頭に入ってきたぞ。', { face: 'smile' }),
    chino('前回の続きですね。\n手牌を並べ替えるだけでは形はそろいませんが……'),
    se('step'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('お待たせ〜！\n今日からいよいよ実践だよ！', { face: 'proud', jump: true }),
    cocoa('テーマは「1局の流れ」！\n4人で卓を囲んで実際に動かしてみよう！', { face: 'smile' }),
    chino('4人……ちょうどここにいるメンバーですね。'),
    cocoa('そう！　私とチノちゃんと\nリゼちゃんと{n}の4人！', { face: 'smile' }),
    choice(
      ['いよいよ実践だね', [chino('少し緊張しますが\nよろしくお願いします。', { face: 'smile' })]],
      ['うまく打てるかな', [rize('安心しろ、今日は練習だ。\n気楽に試していこう！', { face: 'smile' })]],
    ),
    // ---- 点棒と持ち点(牌を混ぜる前に配る) ----
    cocoa('その前に、みんなにこれを配るね！'),
    prop('tenbou'),
    n('ココアが細い棒の束をテーブルに並べた。'),
    rize('箱のはしに入っていた棒だな。\n何に使うんだ？', { emote: 'question' }),
    cocoa('これは「[点棒|テンボウ]」！\n点数のかわりにやりとりする棒だよ。'),
    term('tenbou'),
    cocoa('麻雀は、あがった人が点数をもらうの。\n最後に点数がいちばん多い人が勝ち！'),
    cocoa('自分が持っている点数を\n「[持ち点|モチテン]」って呼ぶよ。'),
    term('mochiten'),
    cocoa('最初はみんな同じ25000点から\nスタートするの。'),
    chino('棒によって点の模様がちがいますね。', { emote: 'question' }),
    cocoa('模様ごとに点数が決まっているの。\n赤い点が1つの棒は1000点だよ。'),
    rize('あがると、どのくらいもらえるんだ？'),
    cocoa('それはあがりの形で変わるの。\n数え方はもっと先の授業でやるね。'),
    cocoa('数え方を習うまでは、あがったときの\n点棒のやりとりはお休みにしておくね。'),
    prop(null),
    rize('了解だ。今日は流れに集中だな！', { face: 'smile' }),
    cocoa('それじゃあ牌をぜんぶ裏返しにして\nよーく混ぜるよ！'),

    // ---- 山と配る ----
    scene('yama', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    n('混ぜた牌を4人で2段ずつ積み上げた。'),
    { t: 'seats', on: true },
    cocoa('この積んだ牌を\n「[山|ヤマ]」って呼ぶよ。'),
    term('yama'),
    rize('4つの辺に2段ずつ。\nまるで城壁みたいだな！', { emote: 'sparkle' }),
    three('view', { name: 'center' }),
    chino('真ん中に数字が出ていますね。\n4つとも25000……さっきの持ち点ですか？', { emote: 'question' }),
    cocoa('そのとおり！　4人の持ち点は\nいつでもここで確かめられるよ。'),
    chino('「東1局」とも書いてあります。'),
    cocoa('それはあとで説明するね！\nまずは牌を配るよ。'),
    three('view', { name: 'table' }),
    cocoa('山からひとり13枚ずつ取るの。'),
    three('deal', { hand: H0, dealer: 2 }),
    rize('おお、一気に配られたな。', { face: 'surprise' }),
    chino('13枚……ふだんの手牌の枚数ですね。'),
    cocoa('そう！　手前に立っているのが\n{n}の手牌だよ。'),
    three('dora', { code: 'p3' }),
    chino('今、山の牌が1枚だけ表になりました。', { emote: 'question' }),
    cocoa('それはとっておきのお楽しみ！\nあとで種明かしするね。', { emote: 'note' }),

    // ---- 引いて、捨てる(ココアのお手本、チノ) ----
    scene('tsumo', kyoku1([], null)),
    turn(2),
    cocoa('最初は私の番から！\nお手本を見せるね。', { face: 'smile' }),
    draw(2),
    cocoa('自分の番が来たら\nまず山から1枚引くの。'),
    cocoa('山から牌を引くことを\n「ツモ」って言うんだよ。'),
    term('tsumo'),
    rize('ツモ、か。新しい牌の補給だな。'),
    cocoa('引いたら私の手牌は\n何枚になってるかな？'),
    quiz(['13枚', '◎14枚', '15枚'], [
      cocoa('13枚の手牌に\n山から1枚足したから……？'),
    ]),
    chino('14枚……あがりの形と\n同じ枚数になりましたね。', { emote: 'bang' }),
    cocoa('そうなの！　この14枚が\nあがりの形になっていたら、あがり！'),
    cocoa('なっていなかったら\nいらない牌を1枚捨てて13枚にもどすの。'),
    discard(2, 'm9'),
    cocoa('9のマンズはいらないから\nポイッと捨てたよ。'),
    rize('なるほど！　引いて14枚、捨てて13枚。\nその14枚であがりを目指すんだな。', { emote: 'bang' }),
    cocoa('1枚引いて1枚捨てる。\nこれをくりかえして形を整えていくの。'),
    chino('これで前回の疑問がすっきり解けました。'),
    turn(3),
    cocoa('次はチノちゃんの番だよ。'),
    draw(3),
    chino('引いて……'),
    discard(3, 'z2'),
    chino('これはいりません。'),

    // ---- 自分の番 ----
    scene('mine', kyoku1(K1_A, null)),
    turn(0),
    cocoa('次は{n}の番！'),
    three('view', { name: 'hand' }),
    draw(0, 'z7'),
    cocoa('右のはしに来たのが\n今引いた牌だよ。'),
    cocoa('あがりの形に近づけるには\nどの牌を捨てるといいかな？'),
    pick('いらない牌をえらんでね', ['z4'], [
      cocoa('ほかの牌と組になりそうにない牌を\n探してみて！　字牌のあたりはどうかな？'),
    ]),
    discard(0, 'z4'),
    cocoa('正解！　北は1枚だけで\n仲間がいなかったもんね。', { emote: 'heart' }),
    chino('引いた中の牌は\nきれいに並びの中に入りましたね。'),
    cocoa('うん。対局の画面でも手牌は\nいつも種類と数字の順に並ぶよ。'),
    cocoa('捨てた牌は自分の前に\n左から順番に並べていくの。'),
    cocoa('この牌を\n「[捨て牌|ステハイ]」って呼ぶよ。'),
    term('sutehai'),
    rize('みんなの捨て牌が\n全部見えているんだな。'),
    cocoa('そう！　じつはこれ\nあとですっごく大事になるんだよ。'),
    three('view', { name: 'table' }),
    turn(1),
    cocoa('次はリゼちゃん！'),
    draw(1),
    rize('よし、私の番だな。'),
    discard(1, 'p1'),
    rize('これは置いていくぞ。'),

    // ---- 順番、親と子 ----
    scene('order', kyoku1(K1_B, null, 1)),
    chino('ココアさん、私、{n}、リゼさん……\n順番にぐるっと回っていますね。'),
    three('arrows', { on: true }),
    cocoa('そうなの！　回る向きは\nこの矢印のとおりだよ。'),
    cocoa('どの席から見ても自分の次は\n自分の右に座っている人なの。'),
    seatMarks(W1, null),
    cocoa('席にも東・南・西・北があるよ。\n最初の人が東で、そこから矢印の順に\n南、西、北！'),
    rize('東、南、西、北……\n最初の授業で聞いた順番だな！', { emote: 'bang' }),
    cocoa('よく覚えてたね、リゼちゃん！\n「あとで大事になる」ってこれのこと。', { emote: 'sparkle' }),
    cocoa('東の席の人を\n「[親|オヤ]」って呼ぶの。'),
    term('oya'),
    cocoa('ほかの3人は「[子|コ]」だよ。'),
    term('ko'),
    chino('今はココアさんが親ですね。'),
    cocoa('親は最初に牌を引く人。\nそれに、いいことがまだほかにもあるんだよ！'),
    cocoa('まず1つめ！　親があがるともらえる点数が\n子のおよそ1.5倍になるの！', { emote: 'sparkle' }),
    chino('……「およそ」ですか？\nちょうど1.5倍ではないんですね。', { emote: 'question' }),
    cocoa('うん！　計算の途中で100点単位に\n切り上げるから、ぴったり1.5倍じゃなくて\n少しずれることもあるの。'),
    cocoa('だいたい1.5倍って覚えておけば\n大丈夫だよ！', { face: 'smile' }),
    rize('点数が増えるうえに、まだほかにも\nいいことがあるのか……親は頼もしいな。'),
    cocoa('じゃあ問題！\nリゼちゃんの次に引くのは誰かな？'),
    quiz(['チノ', '◎ココア', '自分'], [
      cocoa('矢印をたどってみて！\nリゼちゃんの席から次の席は……？'),
    ]),
    turn(2),
    cocoa('正解！　ぐるっと回って\n私の番！', { face: 'smile' }),
    draw(2),
    cocoa('何が来たかな〜？', { emote: 'note' }),
    discard(2, 's1'),
    turn(3),
    chino('私も引きますね。'),
    draw(3),
    chino('……これもいりません。'),
    discard(3, 'z6'),

    // ---- ツモであがる ----
    scene('agari', kyoku1(K1_C, W1, null, 'table', true)),
    turn(0),
    cocoa('また{n}の番だよ！'),
    three('view', { name: 'hand' }),
    draw(0, 's8'),
    cocoa('あれっ！？　{n}、\nその手牌よーく見て！', { emote: 'bang' }),
    cocoa('14枚が\nあがりの形になってるかな？'),
    quiz(['◎なっている', 'なっていない'], [
      cocoa('3枚の組が4つとペアが1つ。\n左から順に組に分けてみて！'),
    ]),
    three('hl', { at: ['0:6-7', '0:13'] }),
    cocoa('正解！　引いた8のソーズで\n6、7、8のソーズの順子ができたね。'),
    three('hl', { codes: [] }),
    cocoa('自分で引いた牌であがることも\n「ツモ」って言うんだよ。'),
    chino('山から引くのも、引いてあがるのも\nどちらもツモと言うんですね。'),
    cocoa('そうそう！　あがるときは\n声に出して宣言するの。{n}、どうぞ！', { face: 'smile' }),
    choice(
      ['ツモ！', [se('sparkle'), cocoa('かっこいい〜！', { emote: 'heart', jump: true })]],
      ['つ、ツモ……？', [cocoa('ふふっ、ちゃんと言えたね！', { emote: 'heart' })]],
    ),
    se('fanfare'),
    cocoa('ツモであがると\nほかの3人から点数をもらえるの。'),
    cocoa('本当なら3人から点棒をもらって\n{n}の持ち点が増えるところだよ！'),
    rize('くっ、先を越されたか！', { face: 'trouble' }),
    chino('おめでとうございます、{n}。', { face: 'smile' }),

    // ---- 局 ----
    scene('kyoku', kyoku1(K1_D, W1, null, 'table', true)),
    three('view', { name: 'table' }),
    turn(null),
    cocoa('これでこの局はおしまい！'),
    cocoa('牌を配ってから誰かがあがるまでを\n「[局|キョク]」って呼ぶの。'),
    term('kyoku'),
    chino('真ん中の「東1局」は\n1回目の局ということですね。'),
    chino('もし誰もあがれなかったら\n局はどうなるんですか？'),
    cocoa('山の牌がなくなったら\nその局はおしまいだよ。'),
    three('view', { name: 'center' }),
    cocoa('真ん中の「残り」は\n山から引ける牌の数なの。'),
    rize('配った直後は70だったな。\n13枚×4人で52枚だから\n84枚残るはずだが……', { emote: 'question' }),
    cocoa('おおっ、よく気づいたね！\n山のはしの14枚は引かずにとっておくの。', { emote: 'sparkle' }),
    cocoa('さっき表になった牌も\nその14枚の中にあるんだよ。'),
    cocoa('局が終わったらまた牌を混ぜて\n次の局を始めるの。'),
    cocoa('そのとき親は、ふつうは\n矢印の向きに次の人へ交代！'),
    three('round', { text: '東2局' }),
    seatMarks(W2, null),
    cocoa('ほら、今度はチノちゃんが東。\n東2局はチノちゃんが親だよ。'),
    chino('私が親……\nなんだか緊張します。', { emote: 'sweat' }),
    rize('ちょっと待て。さっき「ふつうは交代」と\n言ったな。親にはまだいいことがあると\n言っていたが……もしかして交代しないことも？', { emote: 'question' }),
    cocoa('さすがリゼちゃん、勘が鋭い！\nじつは親があがったときは、同じ人が\nもう一回、親を続けられるんだよ！', { emote: 'sparkle' }),
    rize('なるほど、それがもうひとつの特典か！\n点数がおよそ1.5倍のまま連戦できるわけだな。', { face: 'proud' }),
    cocoa('ほかにも親を続けるときがあるけど\nくわしいことはまた今度ね。'),
    three('view', { name: 'table' }),
    cocoa('問題！　東2局が終わって\n親が交代したら、次の親は誰かな？'),
    quiz(['リゼ', '◎自分', 'ココア'], [
      cocoa('親も矢印の向きに交代するよ。\nチノちゃんの次は……？'),
    ]),
    cocoa('正解！　東3局は\n{n}が親だね。', { emote: 'heart' }),
    rize('こうして全員に\n親の番が回ってくるわけか。'),

    // ---- ひと休み ----
    scene('break', cafe),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。チノがクッキーを運んできた。'),
    prop('cookie'),
    cocoa('わーい！　チノちゃんのクッキー！', { emote: 'heart', jump: true }),
    rize('{n}の初あがりの記念だな。'),
    tippy('ワシの若いころは\n一晩で百局は打ったもんじゃ。'),
    chino('……コホン。今のは腹話術で\nおじいちゃんの真似をしただけです。', { emote: 'sweat' }),
    rize('いや、明らかに老人の声だったし\n百局はさすがに盛りすぎだろう……'),
    cocoa('わあ、おじいちゃんのものまね上手〜！\n本当に大ベテランだったんだね！', { emote: 'sparkle' }),
    choice(
      ['クッキーおいしい', [chino('よかったです。\nたくさん焼きましたから。', { face: 'smile' })]],
      ['あがれてうれしい', [cocoa('でしょ〜！\nあの瞬間がたまらないんだよね！', { emote: 'heart' })]],
    ),
    prop(null),
    chino('次は私が親の東2局……\nやっぱり少し緊張します。', { emote: 'sweat' }),
    chino('{n}、一緒に確かめてもらえますか？\n親になるのは、どの席でしたっけ？'),
    quiz(['◎東', '南', '北'], [
      cocoa('親は最初に牌を引く人。\n最初の人の席は……？'),
    ]),
    cocoa('正解！　親はいつも東の席だよ。\n今はチノちゃんが東だね！', { emote: 'heart' }),
    chino('確かめられて安心しました。\nでは、東2局を始めましょう。', { face: 'smile' }),

    // ---- 東2局: 引いた牌を捨てる ----
    scene('kyoku2', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東2局' }),
    { t: 'seats', on: true, winds: W2, turn: null },
    cocoa('東2局、スタート！', { face: 'smile' }),
    three('deal', { hand: H1, dealer: 3 }),
    three('dora', { code: 's3' }),
    turn(3),
    chino('私が親なので\n私から引きますね。'),
    draw(3),
    chino('……これを捨てます。'),
    discard(3, 'z7'),
    turn(0),
    cocoa('次は{n}の番！'),
    three('view', { name: 'hand' }),
    draw(0, 's9'),
    cocoa('今度はどの牌を捨てるかな？'),
    pick('いらない牌をえらんでね', ['s9'], [
      cocoa('引いてきた牌も捨てていいんだよ。\n右のはしの牌に仲間はいるかな？'),
    ]),
    discard(0, 's9'),
    cocoa('正解！　引いた牌がいらなければ\nそのまま捨ててもいいんだよ。', { emote: 'heart' }),

    // ---- ロン ----
    scene('ron', kyoku2(K2_A, 0, 'hand')),
    cocoa('ねえ{n}、今の手牌\nあと1枚であがりの形だよ！', { emote: 'bang' }),
    cocoa('どの牌が来たらあがれるかな？'),
    quiz(['◎6のソーズ', '7のソーズ', '白'], [
      cocoa('4と5のソーズに何が来たら\n順子になるかな？'),
    ]),
    cocoa('正解！　4、5、6のソーズで\n順子ができるね。'),
    rize('3のソーズでも\n順子になるんじゃないか？'),
    cocoa('さすがリゼちゃん！\n3のソーズでもあがれるよ。', { emote: 'sparkle' }),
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
    chino('これはいらないですね。'),
    discard(3, 's6'),
    cocoa('あっ！', { emote: 'bang', jump: true }),
    cocoa('{n}、チノちゃんが捨てたの\n6のソーズだよ！'),
    cocoa('じつはほかの人が捨てた牌でも\nあがれるんだよ。'),
    cocoa('そのときは「ロン」って言うの！'),
    term('ron'),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！', { emote: 'heart', jump: true })]],
      ['え、もらっていいの？', [cocoa('いいんだよ！\nそれが麻雀なの！', { emote: 'note' })]],
    ),
    three('ron', { from: 3 }),
    turn(null),
    se('fanfare'),
    chino('……やられました。\n私の捨てた牌であがられるなんて。', { emote: 'sweat' }),
    cocoa('ロンのときは、捨てた人がひとりで\n点数を払うんだよ。'),
    chino('捨てる牌にも気をつけないと\nいけないんですね……'),
    rize('捨て牌が大事というのは\nこういうことだったのか！', { face: 'surprise' }),
    cocoa('うん！　守り方は\nまたあとの授業で教えるね。'),
    cocoa('それと、子の{n}があがったから\n次の東3局は{n}が親だよ。'),
    chino('さっきの問題のとおりですね。'),

    // ---- ドラ ----
    scene('dora', kyoku2(K2_B)),
    cocoa('じゃあ、とっておきの種明かし！', { face: 'smile' }),
    three('view', { name: 'dora' }),
    cocoa('山のはしの表になっている牌。\n局のはじめに1枚めくるんだよ。'),
    cocoa('これを「ドラ表示」っていうの。'),
    cocoa('ドラ表示の数字を1つ進めた牌が\n「ドラ」！'),
    term('dora'),
    chino('めくってある牌そのものではなく\nその次の牌がドラなんですね。'),
    cocoa('そう！　そこが一番まちがえやすいから\n気をつけてね。'),
    cocoa('ドラは持ってあがると\n点数が増えるボーナスの牌なんだよ。'),
    chino('ドラ表示は3のソーズですから……\nドラは4のソーズですね。'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['s4'] }),
    cocoa('{n}の手牌、見て！\n4のソーズがあるよね。'),
    cocoa('だからさっきのあがりは\nドラのぶん点数アップ！', { emote: 'sparkle' }),
    rize('宝探しみたいだな！', { emote: 'note' }),
    three('hl', { codes: [] }),

    // ---- ドラの決まり ----
    scene('dorarule', onMat([['m7'], ['m6', 'p8', 'm8', 'm7']])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [['m7'], ['m6', 'p8', 'm8', 'm7']] }),
    cocoa('練習してみよう！\n上の牌がドラ表示だよ。'),
    cocoa('ドラは下のどれかな？'),
    pick('ドラをえらんでね', ['m8'], [
      cocoa('ドラはドラ表示の数字を1つ進めた牌。\n7のマンズを1つ進めると……？'),
    ]),
    cocoa('正解！　7を1つ進めて\n8のマンズがドラだね。'),
    rize('ドラ表示が9のときはどうなるんだ？\n次の数字がないぞ。', { emote: 'question' }),
    three('lay', { rows: [['m9', '_', 'm1']] }),
    cocoa('9の次は1にもどるの！\n9のマンズならドラは1のマンズ。'),
    chino('順子のときは\n9から1には戻れませんでしたよね。'),
    cocoa('そう！　ドラだけは\nぐるっと回っていいんだよ。'),
    chino('少しややこしいですね……', { emote: 'sweat' }),
    three('lay', { rows: [['z1', 'z2', 'z3', 'z4'], ['z5', 'z6', 'z7']] }),
    cocoa('字牌には数字がないから\nこの順番で1つ進めるよ。'),
    cocoa('風牌は東、南、西、北。\n北の次は東にもどるの。'),
    cocoa('三元牌は白、發、中。\n中の次は白にもどるよ。'),
    rize('席の順番と同じで\nぐるっと回るんだな。'),
    three('lay', { rows: [['p9'], ['p8', 'm1', 'p1', 's1']] }),
    cocoa('じゃあこれはどうかな？'),
    pick('ドラをえらんでね', ['p1'], [
      cocoa('9の次は1にもどるんだったね。\n同じピンズの1を探してみて！'),
    ]),
    cocoa('正解！　しっかり覚えてるね。', { emote: 'note' }),
    three('lay', { rows: [['z3'], ['z1', 'z4', 'z2', 'z7']] }),
    cocoa('字牌もいってみよう！\nドラ表示が西ならドラは？'),
    pick('ドラをえらんでね', ['z4'], [
      cocoa('風牌は東、南、西、北の順番。\n西の次に来るのは……？'),
    ]),
    cocoa('大正解！　西の次は北だね。', { emote: 'heart' }),
    three('lay', { rows: [['m5', 'm5', 'm5', 'm0']] }),
    cocoa('最後にもうひとつだけ！'),
    cocoa('5のマンズは4枚あるよね。\nじつはそのうち1枚だけが赤いの。'),
    cocoa('この赤い5もドラと同じなんだよ。\n「[赤ドラ|アカドラ]」って呼ぶの。'),
    term('akadora'),
    three('lay', { rows: [['m0', 'p0', 's0']] }),
    chino('ピンズとソーズの5にも\n赤いのが1枚ずつあるんですね。'),
    rize('136枚の中に\nたった3枚だけというわけか。'),
    cocoa('ドラも赤ドラも持ってあがるだけで\n点数が増えるよ！'),
    rize('見つけたら大事にしよう。'),

    // ---- おさらいテスト ----
    scene('test', onMat([TEST_HAND])),
    three('lay', { rows: [TEST_HAND] }),
    three('focus', {}),
    cocoa('よーし、仕上げのおさらいテスト！', { face: 'smile', jump: true }),
    cocoa('今回も牌の小さな数字と読み方は\nかくしていくよ！'),
    { t: 'assist', mode: 'hide' },
    chino('{n}、落ち着いていきましょう。'),
    cocoa('第1問！\n自分の番が来たら最初にすることは？'),
    quiz(['いらない牌を捨てる', '◎山から1枚引く', '手牌を見せる'], [
      cocoa('13枚のまま捨てたら\n12枚になっちゃうよね。まずは……？'),
    ]),
    cocoa('まずは1枚引く、ばっちり！\n第2問！　いらない牌を1枚えらんでね。'),
    pick('いらない牌をえらんでね', ['m7'], [
      cocoa('左から順に組に分けてみて。\n1枚だけ仲間がいない牌はどれかな？'),
    ]),
    rize('よし、孤立した7のマンズを見抜いたな！', { face: 'smile' }),
    cocoa('第3問！　ほかの人が捨てた牌で\nあがったよ。これを何て言う？'),
    quiz(['ツモ', '◎ロン', 'ドラ'], [
      cocoa('自分で引いた牌であがるのがツモ。\nほかの人が捨てた牌なら……？'),
    ]),
    chino('……さっき私がやられたやつですね。'),
    three('lay', { rows: [['s9'], ['s8', 'p1', 's1', 'z1']] }),
    cocoa('第4問！　ドラ表示が9のソーズ。\nドラはどれかな？'),
    pick('ドラをえらんでね', ['s1'], [
      cocoa('9の次は1にもどるんだったね。\nソーズの1はどんな絵だったかな？'),
    ]),
    chino('鳥さん、しっかり覚えていましたね。', { face: 'smile' }),
    cocoa('第5問！　あがって点数をもらうと\n増えるのは何かな？'),
    quiz(['山の牌', 'ドラ表示', '◎持ち点'], [
      cocoa('自分が持っている点数のことを\n何て呼んだかな？'),
    ]),
    rize('点棒を受け取って持ち点が増える、だな。'),
    cocoa('あと2問！　第6問！\n{n}の番が終わったよ。\n次に牌を引くのはどの席の人？'),
    quiz(['自分の左の人', '自分の向かいの人', '◎自分の右の人'], [
      cocoa('卓の矢印を思い出してみて！\n自分の次はどこに座っている人？'),
    ]),
    cocoa('最後の問題！\n親があがると点数は子のおよそ何倍？'),
    quiz(['同じ', '◎1.5倍', '2倍'], [
      cocoa('親にはちょっといいことが\nあるんだったよね。'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリア！\n{n}、もう立派に打てちゃうね！', { emote: 'heart' }),
    chino('今日は覚えることがたくさんありました。'),
    rize('だがこれで1局を通して戦えるな！', { face: 'smile' }),

    // ---- まとめ ----
    scene('matome', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第3章', main: '今日のまとめ' },
    cocoa('盛りだくさんだったね！\n最後に1局の流れをふりかえろう！', { face: 'smile', jump: true }),
    chino('点数のかわりの棒が「[点棒|テンボウ]」。\n自分の点数が「[持ち点|モチテン]」でした。'),
    rize('最初の持ち点はみんな25000点だったな。'),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W1, turn: null },
    cocoa('卓に積んだ牌が「[山|ヤマ]」。\nここから13枚ずつ配ったね。'),
    three('deal', { hand: H0, dealer: 2 }),
    chino('自分の番が来たら山から1枚引く。\nこれが「ツモ」でした。'),
    rize('いらない牌を1枚捨てて13枚にもどす。\n捨てた牌が「[捨て牌|ステハイ]」だ。'),
    three('arrows', { on: true }),
    cocoa('順番は矢印の向きにぐるっと。\n席には東・南・西・北があったね。'),
    chino('東の席の人が「[親|オヤ]」で\nほかの3人が「[子|コ]」。'),
    rize('親があがると点数はおよそ1.5倍だったな。'),
    cocoa('配ってから誰かがあがるか\n山がなくなるまでが1つの「[局|キョク]」！'),
    chino('自分で引いてあがるのが「ツモ」。\n人の捨て牌であがるのが「ロン」です。'),
    three('dora', { code: 'p3' }),
    cocoa('ドラ表示を1つ進めた牌が「ドラ」。\n赤い5の「赤ドラ」もボーナスだよ！'),
    cocoa('これで1局の流れは完璧だね！\nみんなおつかれさま〜！', { emote: 'heart' }),

    // ---- 次回へ ----
    scene('end', cafe),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(500),
    rize('形をそろえてツモかロン。\nドラもあればなおよし……完璧だな！', { face: 'proud' }),
    cocoa('あっ……！', { face: 'surprise' }),
    cocoa('じつは形がそろっていても\nあがれないことがあるの！', { face: 'trouble', emote: 'bang' }),
    chino('えっ……そうなんですか？', { face: 'surprise', emote: 'question' }),
    cocoa('一番大事な条件を\nまだ教えてなかった〜！', { face: 'trouble', emote: 'sweat' }),
    chino('もう遅い時間ですから\nその秘密は次回にしましょう。'),
    rize('なるほど、次も見逃せないな。'),
    cocoa('えへへ、次回はバッチリ教えるからね！', { face: 'smile' }),
    n('次回、『「役」がないとあがれない』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
