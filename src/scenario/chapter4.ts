// 第4章 「役」がないとあがれない。役の考え方と、最初の4役(リーチ、メンゼンツモ、タンヤオ、役牌)。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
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
const K_C: Cmd[] = [...K_B, draw(1), discard(1, 's1'), draw(2), discard(2, 'p9'), draw(3), discard(3, 'm9'), three('ron', { from: 3 }), three('riichiBack', { seat: 0 })];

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
    n('閉店後のラビットハウス。\nチノがメモを見つめながら考えこんでいる。'),
    show('chino', 'left'),
    show('rize', 'right'),
    chino('形がそろってもあがれないなんて……\n気になって昨日はあまり眠れませんでした。', { emote: 'sweat' }),
    rize('私も調べようとしたんだが\n店に麻雀の本がなくてな。'),
    se('step'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('わあ、2人ともそんなに気になってたの！？\nお姉ちゃんうれしいな〜！', { face: 'proud', jump: true }),
    chino('……もったいぶらずに教えてください。'),
    cocoa('えへへ、今日はその秘密をじっくり教えるよ！\nまずは実際に打ってみよう！', { face: 'smile' }),
    choice(
      ['自分も気になってた', [cocoa('ふふっ、じゃあさっそく確かめようね！', { face: 'smile' })]],
      ['いよいよ本番っぽいね', [rize('ああ、ここを押さえれば\nぐっと本格的になるな！', { face: 'smile' })]],
    ),

    // ---- 形はそろうのに、ロンできない ----
    scene('nashi', cafe),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null },
    cocoa('東1局、スタート！\n今日も私が親だよ。', { face: 'smile' }),
    three('deal', { hand: HA, dealer: 2 }),
    three('dora', { code: 'p4' }),
    turn(2),
    draw(2),
    cocoa('まずは私から！'),
    discard(2, 'z6'),
    turn(3),
    draw(3),
    chino('では私も。'),
    discard(3, 'm6'),
    rize('{n}、チノが捨てたのは\n6のマンズだぞ！', { emote: 'bang' }),
    three('view', { name: 'hand' }),
    cocoa('{n}の手牌、よーく見て！'),
    cocoa('ここに6のマンズが来たら\nあがりの形になるかな？'),
    quiz(['◎なる', 'ならない'], [
      cocoa('7と8のマンズに6が来たら……？\n3枚の組を左から数えてみて！'),
    ]),
    cocoa('正解！　形はバッチリそろうよ。'),
    choice(
      ['じゃあ、ロン！', [cocoa('あっ、ちょっとストップ！', { face: 'surprise', emote: 'bang' })]],
      ['……何かあるの？', [cocoa('おっ、勘がいいね！　そうなの。', { emote: 'sparkle' })]],
    ),
    cocoa('じつはこの手牌では\nロンできないの。', { face: 'trouble' }),
    chino('形はそろっているのに……\nどうしてですか？', { emote: 'question' }),
    cocoa('あがるには形のほかに\nもうひとつ「[役|ヤク]」がいるんだよ。'),
    term('yaku'),
    cocoa('役は、手牌の作り方やあがり方の\n決まった条件のこと。'),
    cocoa('この条件を1つ以上みたしていないと\n形ができてもあがれないの。'),
    three('hl', { codes: ['p5'] }),
    rize('待て。ドラの5のピンズが\n2枚もあるじゃないか！', { emote: 'question' }),
    cocoa('ざんねん！\nドラはあくまでボーナスで、役じゃないの。'),
    cocoa('役があってあがれたときに\n点数を増やしてくれるおまけなんだよ。'),
    three('hl', { codes: [] }),
    rize('おまけだけでは\nあがれないということか……', { face: 'trouble' }),
    chino('……あれ？　では前回はなぜ\nツモやロンであがれたんでしょう？', { emote: 'question' }),
    cocoa('ふふっ、じつは前回の手牌には\nちゃんと役が入っていたんだよ！\nどれが役だったかはあとで種明かしするね！', { emote: 'note' }),
    chino('役にはどんなものがあるんですか？'),
    cocoa('全部で40個くらいあるよ！', { face: 'smile' }),
    rize('40……!?', { face: 'surprise', shake: true }),
    chino('そんなに覚えるんですか……', { face: 'trouble', emote: 'sweat' }),
    cocoa('だいじょうぶ！　まずは\nよく使う4つだけ覚えれば打てるよ！', { emote: 'note' }),

    // ---- リーチ ----
    scene('riichi', kyoku(K_A, 3, 'hand')),
    turn(0),
    cocoa('{n}の番だよ。\nまずは山から1枚引いてね！'),
    draw(0, 'z2'),
    cocoa('1つめの役は、私の大好きな\n「リーチ」！', { emote: 'heart' }),
    term('riichi'),
    cocoa('あと1枚であがれる形のときに\n「リーチ」って宣言すると役になるの。'),
    chino('言うだけで役になるんですか？'),
    cocoa('条件があるよ。まず持ち点から\n1000点の点棒を卓に出すこと。'),
    cocoa('それから手牌が\n「[門前|メンゼン]」であること。'),
    term('menzen'),
    cocoa('途中で人の捨て牌をもらわず\n自分で引いた牌だけで作ることだよ。'),
    rize('待て。あがる前に人の捨て牌を\nもらえることもあるのか？', { emote: 'question' }),
    cocoa('あるんだよ！\nそれは次の授業で教えるね。', { face: 'smile' }),
    cocoa('今は自分で引いた牌だけで作っているから\nそのまま門前！　リーチすれば\nロンでもツモでもあがれるよ！', { face: 'smile' }),
    cocoa('あと、山の「残り」が3枚以下の\n終わりぎわは、リーチできないよ。'),
    cocoa('もうひとつ大事なルール。\nリーチしたら手牌はもう変えられないの。'),
    cocoa('引いた牌があがりの牌じゃなかったら\n基本はそのまま捨てるんだよ。'),
    rize('後もどりはできない\nというわけか。'),
    cocoa('じゃあリーチしてみよう！\nどの牌を捨てたらあと1枚のままかな？', { face: 'smile' }),
    pick('捨てる牌をえらんでね', ['z2'], [
      cocoa('今引いた牌は\nほかの牌と組になるかな？'),
    ]),
    cocoa('正解！　南を捨てながら\n「リーチ」って言ってみて！', { face: 'smile' }),
    choice(
      ['リーチ！', [se('sparkle'), cocoa('かっこいい〜！', { emote: 'heart', jump: true })]],
      ['リ、リーチ……！', [cocoa('ふふっ、ちゃんと言えたね！', { emote: 'heart' })]],
    ),
    three('riichi', { seat: 0 }),
    discard(0, 'z2'),
    three('view', { name: 'table' }),
    cocoa('リーチの牌は横にして置くの。\nリーチしたよ、っていう合図だよ！'),
    three('view', { name: 'center' }),
    cocoa('1000点の点棒も\n真ん中の手前に出したよ。'),
    chino('赤い点が1つ……\n前に教わった1000点の点棒ですね。'),
    rize('持ち点は25000点から1000点減って\n24000点になったわけだな。'),

    // ---- リーチでロン ----
    scene('riichiRon', kyoku(K_B, 0)),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('リーチか……\nうかつな牌は捨てられないな。', { face: 'trouble' }),
    discard(1, 's1'),
    turn(2),
    draw(2),
    cocoa('うーん、これ！'),
    discard(2, 'p9'),
    turn(3),
    draw(3),
    chino('これは……\nたぶん大丈夫だと思います。'),
    discard(3, 'm9'),
    cocoa('{n}！', { emote: 'bang', jump: true }),
    cocoa('チノちゃんが捨てたの\n9のマンズだよ！'),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！', { emote: 'heart', jump: true })]],
      ['今度はロンできる？', [cocoa('できるよ！\nだってリーチの役があるもん！', { emote: 'note' })]],
    ),
    three('ron', { from: 3 }),
    turn(null),
    se('fanfare'),
    chino('……またやられました。', { emote: 'sweat' }),
    cocoa('さっきはロンできなかったのに\n今度はあがれたね！', { face: 'smile' }),
    rize('リーチという役が\nついたからだな！'),
    three('view', { name: 'center' }),
    chino('リーチで出した1000点の点棒は\nどうなるんですか？', { emote: 'question' }),
    cocoa('その局であがった人がもらえるよ。\n今回は{n}があがったから\nちゃんと手元に戻ってくるね！'),
    three('riichiBack', { seat: 0 }),
    rize('持ち点が25000点に戻ったな。\nあがれなければ戻ってこないのか……', { emote: 'sweat' }),
    cocoa('そう！　ほかの人があがったら\nその人のものになっちゃうの。'),
    three('view', { name: 'table' }),

    // ---- メンゼンツモ ----
    scene('tsumo', kyoku(K_C)),
    cocoa('2つめの役はもっとかんたん！', { face: 'smile' }),
    cocoa('門前のままツモであがると\nそれだけで役になるの。'),
    cocoa('名前は「メンゼンツモ」！'),
    term('menzentsumo'),
    chino('さっきの手牌なら\n6か9のマンズを自分で引けば……'),
    cocoa('そう！　リーチしなくても\nツモならあがれたんだよ。'),
    rize('つまり門前なら\nツモのときはいつでも役がつくのか！', { face: 'surprise' }),
    cocoa('そのとおり！\nだから役がなくて困るのはロンのときなの。', { emote: 'sparkle' }),

    scene('tsumoQ', onMat([HB])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [HB] }),
    cocoa('練習してみよう！\nこの手牌は門前だけど、牌の並びには\nまだ役がひとつもない状態だよ。'),
    cocoa('リーチもしていないこの手牌、\nあがれるのはどれかな？'),
    quiz(['ロンだけ', '◎ツモだけ', 'ロンもツモもできる'], [
      cocoa('リーチしていないからロンでは役がつかないよ。\n門前のまま自分で引いたら……？'),
    ]),
    cocoa('正解！　ロンは役がないからできないけど\n自分で引けばメンゼンツモの役であがれるよ！', { emote: 'note' }),

    // ---- タンヤオ ----
    scene('tanyao', onMat([TANYAO])),
    three('lay', { rows: [TANYAO] }),
    cocoa('ここまでの2つは、宣言やツモでつく役だったね。\n次の2つは「手牌の中身」で作る役だよ！'),
    cocoa('3つめの役は「タンヤオ」！', { face: 'smile' }),
    term('tanyao'),
    cocoa('2から8の数牌だけで手牌を作ると\n役になるの。'),
    cocoa('1と9の牌と字牌は\n1枚も入れちゃダメだよ。'),
    rize('はしの数字と字牌を\n使わずにまとめるんだな。'),
    chino('この手牌は全部2から8……\nタンヤオですね。'),
    cocoa('タンヤオはリーチしなくても\nロンでもツモでもあがれるよ！'),
    three('lay', { rows: [TANYAO_NG] }),
    cocoa('じゃあこの手牌はどうかな？'),
    cocoa('タンヤオのじゃまをしている牌を\n1枚えらんでね。'),
    pick('じゃまな牌をえらんでね', ['m9'], [
      cocoa('1と9の牌、それに字牌は\n入れちゃダメなんだよね。'),
    ]),
    cocoa('正解！　9のマンズがあると\nタンヤオにならないの。'),
    chino('7、8、9の順子でも\n9が入るからダメなんですね。'),
    cocoa('そうなの。1枚でも入っていたら\nタンヤオじゃなくなっちゃうよ。'),

    // ---- 役牌 ----
    scene('yakuhai', onMat([triples('z5', 'z6', 'z7')])),
    three('lay', { rows: [triples('z5', 'z6', 'z7')] }),
    cocoa('4つめは「[役牌|ヤクハイ]」！', { face: 'smile' }),
    term('yakuhai'),
    cocoa('三元牌の白・發・中は3枚そろえて\n刻子にすると役になるの。'),
    chino('三元牌の刻子なら\nどれでもいいんですか？'),
    cocoa('うん！　どれでも1つあれば役だよ。'),
    cocoa('トイツの2枚だけだと役にはならないから\nそこだけ気をつけてね。'),
    rize('……待てよ。前回の授業で\n{n}の手牌に白が3枚あったな！', { emote: 'bang' }),
    cocoa('そう！　東2局のロンは\n白の役牌があったからあがれたの。'),
    cocoa('東1局のツモはメンゼンツモと中の役牌！\nじつは役が2つもあったんだよ。', { face: 'smile' }),
    chino('知らないうちにちゃんと\n役を作っていたんですね。', { emote: 'sparkle' }),
    cocoa('役はいくつ重なってもいいの。\n重なるほど点数が高くなりやすいよ！', { face: 'smile' }),

    scene('kaze', onMat([triples('z1', 'z2', 'z3', 'z4')])),
    three('lay', { rows: [triples('z1', 'z2', 'z3', 'z4')] }),
    cocoa('風牌はちょっと特別。\n役になる風の決まりは2つあるの。'),
    cocoa('1つめは「[場風|バカゼ]」。\n局の名前の最初の字だよ。'),
    term('bakaze'),
    chino('東1局や東2局なら……\n東、ですね。'),
    cocoa('2つめは「[自風|ジカゼ]」。\n自分の席の風のこと。'),
    term('jikaze'),
    rize('さっきの東1局で私は北の席……\n東と北の刻子が役になるのか！', { face: 'surprise' }),
    cocoa('リゼちゃんバッチリ！', { emote: 'sparkle' }),
    chino('では、東1局の親は東の席なので……\n場風も自風も東、ですか？', { emote: 'question' }),
    cocoa('そうなの！　だから親が東の刻子を作ると\n場風と自風で、役が2つもつくんだよ！', { emote: 'sparkle' }),
    three('lay', { rows: [triples('z4', 'z2', 'z3')] }),
    cocoa('問題！　東2局で{n}は南の席。\n役になる刻子はどれかな？'),
    pick('役になる刻子をえらんでね', ['z2'], [
      cocoa('役になるのは場風と自風。\n{n}の席の風は……？'),
    ]),
    cocoa('正解！　南は{n}の自風だね。', { emote: 'heart' }),
    rize('北と西はどちらでもないから\n役にならないわけだな。'),

    // ---- ひと休み ----
    scene('break', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。リゼがココアをじっと見ている。'),
    rize('ココアは本当に\nリーチが好きなんだな。', { face: 'smile' }),
    cocoa('うん！　「リーチ！」って言う瞬間\nすっごくワクワクするんだもん！', { emote: 'heart', jump: true }),
    chino('ココアさんらしいですね。\n私は手牌を変えられないのは少し怖いです。', { emote: 'sweat' }),
    chino('どちらかというと\nじっくり守りを固めたい派かもしれません。'),
    rize('私は逆にどんどん攻めていきたいな。\n打ち方にも性格が出るものだな。', { face: 'proud' }),
    choice(
      ['リーチ、楽しそう！', [cocoa('でしょ〜！\n{n}もリーチ仲間だね！', { emote: 'note' })]],
      ['じっくり守るのもよさそう', [chino('……ふふ、気が合いますね。\n堅実が一番です。', { face: 'smile' })]],
    ),
    rize('よし、忘れないうちに確認だ！'),
    rize('リーチできるのは\nどんな手牌のときだったか？'),
    quiz(['ドラがあるとき', '◎門前で、あと1枚', '役牌があるとき'], [
      cocoa('途中で人の捨て牌をもらわずに……\nあがりまであと何枚だったかな？'),
    ]),
    rize('正解だ！　門前であと1枚の形。\nそれに1000点を出すんだったな。', { face: 'smile' }),

    // ---- おさらいテスト ----
    scene('test', onMat([TEST_NG])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_NG] }),
    three('focus', {}),
    cocoa('それじゃあ仕上げのおさらいテスト！', { jump: true }),
    cocoa('今回も牌の小さな数字と読み方は\nかくしていくよ！'),
    { t: 'assist', mode: 'hide' },
    cocoa('{n}、いっしょにがんばろうね！', { face: 'smile' }),
    cocoa('第1問！\n形がそろっていても役がないと？'),
    quiz(['点数が半分になる', 'ドラがあればいい', '◎あがれない'], [
      cocoa('ドラは役じゃなかったよね。'),
    ]),
    cocoa('バッチリ！　第2問！\nこの手牌でタンヤオのじゃまをしている\n牌はどれかな？', { face: 'smile' }),
    pick('じゃまな牌をえらんでね', ['s1'], [
      cocoa('1と9の牌は入れちゃダメ。\n1のソーズはどんな絵だったかな？'),
    ]),
    chino('鳥さんも1のソーズですからね。お見事です。', { face: 'smile' }),
    cocoa('第3問！\nリーチしたあとにできないことは？'),
    quiz(['ツモであがる', '◎手牌を入れかえる', 'ロンであがる'], [
      cocoa('リーチしたら引いた牌が\nあがりの牌でなければ……？'),
    ]),
    rize('一度宣言したら後もどりはできない、だな。'),
    three('lay', { rows: [triples('z1', 'z3', 'z4')] }),
    cocoa('第4問！　東1局で{n}は西の席。\n*役にならない*刻子はどれかな？'),
    pick('役にならない刻子をえらんでね', ['z4'], [
      cocoa('場風は東、自風は自分の席の風。\nどちらでもない風は……？'),
    ]),
    cocoa('お見事！　ひっかけにも強いね！\n第5問！　リーチするとき卓に出す点数は？', { face: 'smile' }),
    quiz(['100点', '◎1000点', '10000点'], [
      cocoa('点棒を1本出したよね。\n{n}の持ち点はいくつ減ったかな？'),
    ]),
    cocoa('正解！　1000点の点棒をスッと置くのが\nかっこいいんだよね〜！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [TEST_TANYAO] }),
    cocoa('さあラスト問題！　リーチしていないこの手牌。\n人の捨て牌でロンできるかな？', { face: 'proud' }),
    quiz(['◎できる', 'できない'], [
      cocoa('どの牌も2から8の数牌……\nということは？'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリア！\n{n}、もう立派な麻雀仲間だよ〜！', { emote: 'heart' }),
    chino('最後の問題はタンヤオがあるから\nリーチなしでもロンできるんですね。'),
    rize('役を知っていれば\nあがれるかどうかが一目でわかるな！', { face: 'smile' }),

    // ---- まとめ ----
    scene('matome', cafe),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第4章', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n覚えた4つの役をふりかえろう！', { face: 'smile', jump: true }),
    cocoa('あがるには形のほかに「[役|ヤク]」が\n1つ以上いるの。ドラは役じゃないよ。'),
    chino('「[門前|メンゼン]」は途中で人の捨て牌を\nもらわずに手牌を作ることですね。'),
    rize('門前であと1枚の形なら「リーチ」。\n1000点の点棒を出して手牌は変えられない。'),
    cocoa('門前のままツモであがると\n「メンゼンツモ」！'),
    three('mat'),
    { t: 'mode3d', on: true },
    three('lay', { rows: [TANYAO] }),
    chino('2から8の数牌だけで作ると\n「タンヤオ」です。'),
    three('lay', { rows: [triples('z5', 'z1')] }),
    rize('白・發・中の刻子は「[役牌|ヤクハイ]」。\n風牌は場風と自風の刻子だけだ。'),
    cocoa('場風は局の名前の最初の字。\n自風は自分の席の風だよ！'),
    cocoa('最初の4役、ぜんぶバッチリ！\nこれでもう対局もできちゃうね！', { emote: 'heart' }),

    // ---- 次回へ ----
    scene('end', cafe),
    { t: 'mode3d', on: false },
    wait(500),
    rize('役があってはじめてあがれる。\nドラはそのあとのボーナス……\nよし、頭に入ったぞ！', { face: 'proud' }),
    chino('リーチ、メンゼンツモ、タンヤオ、役牌。\n4つも覚えましたね。', { face: 'smile' }),
    rize('それにしても、途中で人の捨て牌を\nもらえるというのが気になるな。'),
    cocoa('ふふっ、それは次回の特別授業だよ！', { emote: 'note', jump: true }),
    chino('そういえばそろそろ千夜さんやシャロさんも\n呼んでみてはどうでしょう。'),
    cocoa('わあ、いいアイデア！\nみんなで打ったら絶対楽しいよ〜！', { face: 'smile', emote: 'heart' }),
    n('次回、『鳴き』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
