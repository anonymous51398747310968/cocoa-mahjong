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
    n('閉店後のラビットハウス。\nドアのベルとともに、にぎやかな声が響いた。'),
    show('cocoa', 'center', 'smile'),
    show('chiya', 'left', 'smile', 'left'),
    show('sharo', 'right', 'normal', 'right'),
    chiya('こんばんは〜。\n麻雀教室に混ぜてもらいに来たわよ。', { face: 'smile', emote: 'note' }),
    sharo('ココアに「絶対ハマるから！」って\n引っ張られて……あ、{n}、こんばんは！', { emote: 'sweat' }),
    cocoa('ふふっ、2人ともいらっしゃい！\nここまでの基本は予習してくれたんだよね？', { face: 'smile', jump: true }),
    chiya('順子に刻子、4つの役までバッチリよ。\nなんだか和菓子の名前みたいで覚えやすかったわ。', { face: 'smile' }),
    sharo('タンヤオを「あんみつみたい」って\n言ってたのは千夜だけでしょ……', { face: 'trouble' }),
    hide('cocoa'),
    show('rize', 'center', 'smile', 'right'),
    rize('よう、千夜、シャロ。よく来たな！\nこれでさらににぎやかになるぞ。', { face: 'smile' }),
    sharo('リゼ先輩！　ご一緒できて光栄です！\nしっかりついていきますね！', { face: 'smile', emote: 'sparkle', jump: true }),
    chiya('うふふ、シャロちゃんったら\nリゼちゃんの前だと背筋がぴーんとするのね。', { face: 'smile' }),
    sharo('ち、千夜っ！　余計なこと言わないの！', { face: 'trouble', emote: 'sweat', shake: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    chino('千夜さんもシャロさんもいらっしゃいませ。\nみんなで打つのが楽しみです。', { face: 'smile' }),
    rize('よし、さっそく今日の授業だな。\n前回言っていた、人の捨て牌をもらうやつだろう？'),
    hide('rize'),
    show('cocoa', 'center', 'proud', 'right'),
    cocoa('そう！　今日のテーマは「[鳴|な]き」だよ！', { face: 'proud', jump: true }),
    term('naki'),
    cocoa('ほかの人が捨てた牌をもらって\n自分の面子を作っちゃうワザなの！'),
    sharo('人の捨て牌をもらえるの！？\nそれならすごく早くそろいそうじゃない！', { face: 'surprise', emote: 'bang' }),
    choice(
      ['鳴きってなんだか楽しそう！', [cocoa('でしょでしょ！\n声に出して鳴くと気持ちいいんだよ〜！', { face: 'smile', emote: 'heart' })]],
      ['なんだかズルっぽくない？', [chino('ちゃんとしたルールなので安心してください。\nただ、いいことばかりでもないそうですよ。')]],
    ),
    cocoa('まずは千夜ちゃんとシャロちゃんにも\n卓に入ってもらって、実戦でやってみよう！', { face: 'smile' }),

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
    chiya('あら、私が親なのね。\nじゃあ最初は……白いお豆腐みたいな牌をどうぞ。', { face: 'smile' }),
    discard(2, 'z5'),
    cocoa('ストップ！\n{n}、今の白、もらっちゃおう！', { emote: 'bang' }),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['z5'] }),
    cocoa('手牌に白が2枚あるよね。\nそこに誰かが3枚目の白を捨てたら……'),
    cocoa('「ポン！」って言って\nその白をもらって刻子にできるんだよ！'),
    term('pon'),
    three('hl', { codes: [] }),
    sharo('あっ、手牌の2枚と合わせて\n3枚の刻子にするのね！', { face: 'surprise' }),
    cocoa('そう！　しかもポンは、ほかの3人の\n*誰が捨てた牌からでも*できるんだよ！', { emote: 'sparkle' }),
    choice(
      ['ポン！', [se('sparkle'), cocoa('いい声〜！　ばっちり決まったね！', { emote: 'heart', jump: true })]],
      ['白をもらいます、ポン！', [cocoa('ていねいに宣言しても\nちゃんとポンになるよ！', { emote: 'note' })]],
    ),
    meld(0, 2, ['z5', 'z5']),
    turn(0),
    three('view', { name: 'table' }),
    chiya('あらあら、私の白が\nお嫁に行ってしまったわ〜。', { emote: 'bang' }),
    cocoa('もらった牌は手牌の2枚といっしょに\n右手前に表にして並べるの。'),
    rize('真ん中の白が横向きになっているな。\nこれは何の目印なんだ？', { emote: 'question' }),
    cocoa('向かいの千夜ちゃんからもらったよ、\nっていう目印なの！'),
    cocoa('左の人からなら左、向かいなら真ん中、\n右の人からなら右の牌を横にするんだよ！'),
    rize('なるほど、もらった席の向きに\n合わせて横にするわけか。わかりやすいな！'),
    sharo('って、ちょっと待ってよ！\n千夜の次は私の番だったのに……！？', { emote: 'bang' }),
    cocoa('ふふっ、それがポンのすごいところ！\nポンした人がそのまま番をもらうから……', { face: 'smile' }),
    cocoa('間に入っていた人の番は\n*飛ばされちゃう*んだよ！', { emote: 'note' }),
    sharo('ひゃあ、飛ばされた……！\nいきなり自分の番が消えちゃうの！？', { emote: 'sweat' }),
    cocoa('そしてポンしたあとは\n山から引かずに、手牌から1枚捨てるの。'),
    three('view', { name: 'hand' }),
    cocoa('さあ{n}、仲間がいない字牌を\n1枚えらんで捨ててみよう！'),
    pick('捨てる牌をえらんでね', ['z4'], [
      cocoa('一番右にある、仲間がいない字牌だよ！\n1枚だけぽつんとしている牌をえらんでね。'),
    ]),
    discard(0, 'z4'),
    cocoa('ナイス！　これで白の刻子ができたから\n役牌の役もバッチリ確定だよ！', { emote: 'sparkle' }),
    rize('自分で引くよりずっと早く\n面子が1つ完成したな！', { face: 'surprise' }),

    // ---- チー ----
    scene('chi', kyokuPon(K_PON, 0, 'hand')),
    three('view', { name: 'table' }),
    cocoa('そのまま続きを打ってみよう！\n次は右のリゼちゃんの番だよ。'),
    turn(1),
    draw(1),
    rize('ふむ、ここはこれだな。'),
    discard(1, 'm4'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['m2', 'm3'] }),
    cocoa('{n}の手牌、2と3のマンズがあるよね。\nリゼちゃんの4のマンズをもらえば……'),
    chiya('2・3・4の順子ができるわね！\nこれも鳴けるのかしら？', { emote: 'question' }),
    three('hl', { codes: [] }),
    three('view', { name: 'table' }),
    cocoa('順子を作る鳴きを「チー」っていうんだよ！'),
    term('chi'),
    cocoa('でもね……\n今の4のマンズは*チーできない*の！', { emote: 'sweat' }),
    sharo('えっ！？　順子ができるのに\nどうしてダメなのよ！？', { face: 'surprise', emote: 'question' }),
    three('arrows', { on: true }),
    cocoa('チーができるのは*自分の左の人*が\n捨てた牌だけ、っていうルールがあるんだよ！'),
    cocoa('打つ順の矢印を見てみて！\n{n}のすぐ前に打つ、\n左の人からだけもらえるんだよ。'),
    rize('なるほど……私は{n}の右の席だから、\n順番がつながっていないのか！'),
    chino('だから自分のすぐ前の「左の人」からだけ\nなんですね。納得しました。'),
    cocoa('そう！　ポンは誰からでもOK。\nでもチーは左の人だけ！　ここ大事だよ！', { emote: 'sparkle' }),
    three('arrows', { on: false }),
    cocoa('じゃあ、もう少し進めてみよう！'),
    turn(2),
    draw(2),
    chiya('私はこれにしておくわ。'),
    discard(2, 'p1'),
    turn(3),
    draw(3),
    sharo('うっ……いらない牌が4のマンズしかないわ。\nさ、さっきの話は忘れて……えいっ！', { emote: 'sweat' }),
    discard(3, 'm4'),
    cocoa('来たーっ！　シャロちゃんが\nねらってた4のマンズを捨てたよ！', { emote: 'bang', jump: true }),
    cocoa('今度は左の人だから……チーできるかな？'),
    quiz(['◎できる', 'できない'], [
      cocoa('シャロちゃんは{n}の左の席だよね！\n左の人からならチーは……？'),
    ]),
    cocoa('大正解！　左の席のシャロちゃんから\n4のマンズをチーしよう！', { face: 'smile' }),
    choice(
      ['チー！', [se('sparkle'), sharo('あーっ、やっぱり鳴かれたっ！\n目の前で話してたのに忘れるわけないわよね……！', { emote: 'sweat' })]],
      ['左からなら、チー！', [rize('ははっ、シャロも観念したな！\n見事なチーだぞ、{n}！', { emote: 'sparkle' })]],
    ),
    meld(0, 3, ['m2', 'm3']),
    turn(0),
    cocoa('チーは左の席からもらうから、\nさっきのルールどおり左はしを横向きに並べるよ！'),
    cocoa('チーのあともポンと同じで\n手牌から1枚捨てるよ！'),
    three('view', { name: 'hand' }),
    cocoa('仲間がいない1枚を捨てたら\nあと1枚であがりの形になるよ！'),
    pick('捨てる牌をえらんでね', ['m9'], [
      cocoa('5・6のピンズと3・4・5のソーズ\nそれに8のソーズのペアがあるね。\nどれとも組にならない牌が1枚あるよ！'),
    ]),
    discard(0, 'm9'),
    three('view', { name: 'table' }),
    cocoa('バッチリ！　これで5・6のピンズに\n4か7が来ればあがりだよ！', { emote: 'note' }),
    turn(1),
    draw(1),
    rize('むっ、もう2回も鳴いたのか……！\nこれなら大丈夫だろう！', { face: 'surprise' }),
    discard(1, 'p7'),
    cocoa('7のピンズが出たよ！\n白の役もあるから、あがれるね！', { emote: 'sparkle', jump: true }),
    choice(
      ['ロン！', [se('sparkle'), cocoa('決まった〜！　すごいスピードだよ！', { emote: 'heart', jump: true })]],
      ['鳴いたらすぐあがれる！', [chino('本当に早いですね……！\nこれでもうロンですね、{n}。', { emote: 'note' })]],
    ),
    three('ron', { from: 1 }),
    turn(null),
    se('fanfare'),
    rize('うぐっ……！\n鳴かれてあっという間に決められたな……', { emote: 'sweat' }),
    chiya('まあ、まだ始まったばかりだったのに！\n鳴きって本当に早いのね。', { emote: 'sparkle' }),
    sharo('自分の番を待たずにどんどん組めるなんて\nすごく便利じゃない！', { emote: 'sparkle' }),
    cocoa('鳴きにはあと1つ、「カン」っていう\nワザがあるんだよ！'),
    term('kan'),
    cocoa('今度は私とチノちゃんも席に入るね！\n千夜ちゃんは右の席へどうぞ！'),

    // ---- カン ----
    scene('kan', [...cafeIntro, three('fieldPrep'), { t: 'mode3d', on: true }]),
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_KAN },
    three('deal', { hand: H_KAN, dealer: 2 }),
    three('dora', { code: 'p3' }),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['z5'] }),
    cocoa('{n}の手牌を見て！\nもう白が3枚そろっているよね。'),
    chino('白の刻子がもうできていますね。\nここからさらに鳴くんですか？', { emote: 'question' }),
    cocoa('そう！　同じ牌を3枚持っているときに\n誰かが4枚目を捨てたら……'),
    cocoa('「カン！」って言って\n4枚ひと組にできるんだよ！'),
    cocoa('4枚の組も、面子1つぶんとして数えるの。\n白なら役牌の役もつくよ！'),
    three('hl', { codes: [] }),
    three('view', { name: 'table' }),
    turn(2),
    draw(2),
    cocoa('よーし、私が4枚目の白を出すね！\nせーのっ！', { face: 'smile' }),
    discard(2, 'z5'),
    chiya('あら、4枚目の白よ！\nさあ{n}、カンしてみましょう！', { emote: 'sparkle' }),
    choice(
      ['カン！', [se('sparkle'), chiya('うふふ、迫力があるわね〜！', { emote: 'heart' })]],
      ['白をもらって、カン！', [chiya('うふふ、ていねいな宣言ね。\nばっちりよ！', { emote: 'note' })]],
    ),
    meld(0, 2, ['z5', 'z5', 'z5']),
    turn(0),
    sharo('あれっ、4枚そろえると手牌の枚数が\n1枚足りなくならない？', { face: 'surprise', emote: 'question' }),
    cocoa('シャロちゃん、いいところに気づいたね！\nだからカンしたあとは、とっておいた14枚の\nはしから1枚引くんだよ。', { face: 'smile' }),
    three('view', { name: 'hand' }),
    three('rinshan', { seat: 0, code: 'z4' }),
    cocoa('北が来たね！\nあがりの形じゃないから、そのまま捨てよう！'),
    discard(0, 'z4'),
    cocoa('そしてカンをすると、もうひとつ\nうれしいことが起きるよ！', { face: 'smile' }),
    three('view', { name: 'dora' }),
    three('dora', { code: 's6', index: 1 }),
    chiya('わあ！　ドラ表示がもう1枚めくれたわ！', { emote: 'bang' }),
    cocoa('そう！　カンをすると\n*ドラ表示が1枚増える*の！', { emote: 'sparkle' }),
    cocoa('6のソーズがめくれたから……\n新しく増えたドラは何の牌かな？'),
    quiz(['6のソーズ', '◎7のソーズ', '5のソーズ'], [
      cocoa('ドラ表示の数字を1つ進めた牌がドラだったよね！\n6の次はいくつかな？'),
    ]),
    cocoa('正解！　7のソーズが新しくドラになったよ！'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['s7'] }),
    chiya('まあ、{n}の手牌に7のソーズが2枚も！\n一気にドラだらけね〜！', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    rize('待てよ。増えたドラは\nほかの3人にも効くんじゃないか？', { emote: 'question' }),
    cocoa('そうなの！　だから相手まで\n強くなっちゃうこともあるんだよ。'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    chiya('では私の番ね。えいっ。'),
    discard(1, 's2'),
    cocoa('あっ、2のソーズが出たよ！\n3・4のソーズとくっついて……！', { emote: 'bang' }),
    choice(
      ['ロン！', [se('sparkle'), cocoa('おおーっ！　増えたドラもバッチリ乗って\n大きなあがりだよ！', { emote: 'heart', jump: true })]],
      ['ドラも増えて、あがれる！', [cocoa('うんうん！　さあ元気にロンしよう！', { emote: 'sparkle' })]],
    ),
    three('ron', { from: 1 }),
    turn(null),
    se('fanfare'),
    chiya('あらあら、さっき増えたドラごと\nやられてしまったわ〜。', { emote: 'sweat' }),
    cocoa('ちなみに、自分の手牌だけで同じ牌が\n4枚そろったときもカンができるよ。'),
    chino('人の捨て牌をもらっていないなら\nそのときは門前のままですか？', { emote: 'question' }),
    cocoa('そう！　門前のままだよ。'),
    cocoa('最初は「カンするとドラが増える」って\n覚えておけば大丈夫だよ！'),

    // ---- ひと休み＆復習 ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(500),
    prop('latte', 'rize'),
    rize('ここでひと休みだな。\nうさぎのラテアートを淹れてみたぞ！', { face: 'proud', jump: true }),
    sharo('わわっ、すごい完成度ですリゼ先輩！\n……って、コーヒーの香り！？\n私にはハーブティーを頼んだはずでは……！', { face: 'surprise', emote: 'bang', shake: true }),
    chiya('うふふ、シャロちゃん、可愛いラテアートと\n香りのダブルパンチで目がキラキラしてるわよ。', { face: 'smile' }),
    sharo('や、やめて千夜！\n酔っちゃうからこっち向けないで……！', { face: 'trouble', emote: 'sweat' }),
    prop(null),
    hide('rize'),
    show('chino', 'center', 'normal', 'right'),
    chino('シャロさんにはちゃんと\nハーブティーを淹れてあります。どうぞ。'),
    sharo('ありがとうチノちゃん……！\nさすがしっかり者ね。', { face: 'smile', emote: 'heart' }),
    chiya('それにしても「ポン・チー・カン」って\n響きがかわいいわね。\n新作和菓子の名前にしようかしら。', { face: 'smile', emote: 'note' }),
    sharo('「ポンチーカン餅」なんて\n絶対どんな味かわからないでしょ……！', { face: 'trouble' }),
    chino('忘れないうちに、私も整理しておきたいので\nみんなで確かめておきませんか？'),
    chino('「チー」ができるのは\nどの席の人が捨てた牌だったでしょうか？'),
    quiz(['◎自分の左の人', '自分の右の人', '誰からでもよい'], [
      chino('打つ順で、自分のすぐ前に打つ人でしたね。\n卓のどちら側だったでしょう？'),
    ]),
    sharo('バッチリよ！\nポンは誰からでもOKで、チーは左の人だけ！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    rize('私もちゃんと覚えていたぞ！\nよし、準備万端だな。'),
    hide('chino'),
    show('cocoa', 'center', 'normal', 'right'),
    cocoa('じゃあここからが後半！\nいちばん大事なお話だよ。', { face: 'smile' }),
    sharo('いちばん大事な話……？', { emote: 'question' }),
    cocoa('鳴きは早くて強いけど、*損をすることもある*の。\nこれを知らないと痛い目を見ちゃうよ！'),

    // ---- 鳴きの得と損 ----
    scene('merit', onMat(cafeMerit, [NO_YAKU])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [NO_YAKU] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('鳴きの「得」はさっき体験したとおり\n*あがりが早くなる*こと！'),
    cocoa('でもね……「損」もあるの。\nこの手牌を見て！', { face: 'trouble' }),
    chino('右はしの9のマンズをポンして\n4つの面子と雀頭がそろっています。'),
    cocoa('東1局、自分の席は南だよ。\n……これって、あがれると思う？'),
    quiz(['あがれる', '◎あがれない'], [
      cocoa('前回習った4つの役を思い出して！\nポンした手牌で、どれか役はついているかな？'),
    ]),
    cocoa('正解！　じつはこれ\n*役が1つもない*からあがれないんだよ！'),
    sharo('えっ！？　だって自分で引けば\nメンゼンツモとか、リーチとか……', { emote: 'bang' }),
    chino('あ……人の捨て牌を鳴いたら、\nもう*門前ではなくなります*よね？', { emote: 'bang' }),
    cocoa('チノちゃん大正解！　門前じゃなくなると\n*リーチ*も*メンゼンツモ*も使えないの！'),
    rize('タンヤオは1や9や北が入っているからダメ。\n役牌も、三元牌も東も南もないな。'),
    sharo('わわっ、せっかく急いで鳴いたのに\nあがれないなんて大ピンチじゃない……！', { emote: 'sweat' }),
    chiya('ほかにも損はあるのかしら？', { emote: 'question' }),
    cocoa('うん。鳴いた牌はみんなに見せるから\n狙いが相手にバレやすくなるの。'),
    rize('それに手牌の枚数が減るぶん\n相手がリーチしたとき、守る牌も減る……か。'),
    three('label', { items: [] }),
    three('lay', { rows: [TANYAO_CALL] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('だから、鳴く前にこれだけは必ず確かめてね！\n*「鳴いても役があるか？」*だよ！', { emote: 'sparkle' }),
    cocoa('今まで習った4つの役のうち\n鳴いても使えるのは*タンヤオ*と*役牌*の2つ！'),
    chino('この手牌は全部2から8の数牌なので\n3のピンズをポンしてもタンヤオになりますね。'),
    rize('さっきの白みたいに役牌の刻子ができれば、\nあとは鳴いても安心ってわけか！'),
    chiya('なるほど〜。私は門前でじっくり狙うのも好きだけど\n役牌があるときは鳴いてみようかしら。', { emote: 'note' }),
    sharo('私は役があるならどんどん鳴いて\n素早くあがりたいです！\nリゼ先輩も、攻めるのがお好きですよね？', { emote: 'sparkle' }),
    rize('ふっ、よくわかってるな。\nお互いスピード勝負で\n役なしにだけは気をつけよう！', { face: 'smile' }),

    // ---- 練習A・B ----
    scene('practice', onMat(cafeMerit, [PRAC_A])),
    three('label', { items: [] }),
    three('lay', { rows: [PRAC_A] }),
    cocoa('よーし、ここで判断の練習をしよう！\n東1局で、自分の席は南だよ。', { face: 'smile' }),
    cocoa('今、誰かが「發」を捨てたよ！\nポンしたほうがいいかな？'),
    quiz(['◎ポンする', 'ポンしない'], [
      cocoa('發をポンすると何の役がつくかな？\n三元牌の刻子は……？'),
    ]),
    cocoa('大正解！　發をポンすれば*役牌*がつくから\n迷わずポンしてOKだよ！', { emote: 'sparkle' }),
    sharo('あがりにもぐっと近づいて\n一石二鳥じゃない！', { emote: 'note' }),
    three('lay', { rows: [PRAC_B] }),
    cocoa('じゃあ2問目！　同じく東1局、席は南。\n左の人が4のピンズを捨てたよ。'),
    cocoa('5・6のピンズでチーするべきかな？'),
    quiz(['チーする', '◎チーしない'], [
      cocoa('もしチーすると門前ではなくなるよ。\n1や9や西があるから、役がつくか考えてみて！'),
    ]),
    cocoa('正解！　ここでチーすると\n今の手には役がひとつもなくなっちゃうの。', { face: 'smile' }),
    chino('1や9や西があって役牌もないので、\n門前が崩れるとあがれなくなりますね。'),
    rize('こういうときはグッとこらえて門前のまま進めて\nリーチやメンゼンツモを狙うんだな！'),
    cocoa('「鳴いたら役があるか」を考えるだけで\nぐんと上手くなるよ！', { emote: 'note' }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeMerit, [['p3'], ['m2', 'm3', 'm4', 'p3', 'p3', 's4', 's5', 's6', 's8', 's8', 'z5', 'z5', 'z5']])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [['p3'], ['m2', 'm3', 'm4', 'p3', 'p3', 's4', 's5', 's6', 's8', 's8', 'z5', 'z5', 'z5']] }),
    three('hl', { at: ['1:3-4'] }),
    three('label', { items: [{ at: '0/0', text: '誰かの捨て牌' }] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nいつものように牌の補助表示はかくすよ！', { jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('今日はみんなにも\n1問ずつ出してもらおうかな！', { face: 'smile', emote: 'note' }),
    chiya('うふふ、まかせて。\n落ち着いて考えてみてね、{n}。', { emote: 'note' }),
    cocoa('第1問！　同じ牌が2枚あるとき\n誰かの捨て牌をもらって刻子にする鳴きは？'),
    quiz(['◎ポン', 'チー', 'カン'], [
      cocoa('同じ牌を3枚そろえて刻子にする鳴きだよ！'),
    ]),
    cocoa('正解！　ポンは誰からでもできるよ！', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['p5'], ['m2', 'm3', 'm4', 'p3', 'p4', 's4', 's5', 's6', 's8', 's8', 'z6', 'z6', 'z6']] }),
    three('hl', { at: ['1:3-4'] }),
    three('label', { items: [{ at: '0/0', text: '捨て牌' }] }),
    rize('第2問！　チーができるのは\nどの席の人が捨てた牌だ？'),
    quiz(['◎自分の左の人', '自分の右の人', '誰からでもよい'], [
      rize('打つ順で、自分のすぐ前に打つ人だぞ！'),
    ]),
    rize('正解だ！　チーは自分の左の人からだけだな！', { face: 'smile' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [TEST_YAKUHAI] }),
    chino('第3問です。東1局で、自分の席は南。\nポンすれば役牌の役がつくペアはどちらでしょう？'),
    pick('ポンすれば役がつく牌をえらんでね', ['z6'], [
      chino('白・發・中の三元牌か、場風(東)か自風(南)ですね。\n2つのペアのうち、当てはまるのはどちらでしょう？'),
    ]),
    chino('正解です。發は三元牌なので\nポンすればすぐ役牌になりますね。'),
    three('lay', { rows: [['z7'], ['m2', 'm3', 'm4', 'p4', 'p5', 'p6', 's3', 's4', 's8', 's8', 'z7', 'z7', 'z7']] }),
    three('hl', { at: ['1:10-12'] }),
    three('label', { items: [{ at: '0/0', text: '4枚目の牌' }] }),
    chiya('第4問よ。同じ牌を4枚そろえて\n「カン」をすると、場に増えるものは何かしら？'),
    quiz(['◎ドラ', '親の点数', '持ち点'], [
      chiya('カンをしたあと、山のはしで\n新しくめくられた牌があったわよね。'),
    ]),
    chiya('うふふ、大正解！\nドラが増えて、夢が広がるわね〜。', { emote: 'heart' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['m2', 'm3', 'm4', '_', 'p6', 'p7', 'p8', '_', 's8', 's8', '_', 'p2', 'p2', 'p2', '_', 's4', 's5', 's6']] }),
    three('label', { items: [{ at: '0/3', text: 'ポン' }, { at: '0/4', text: 'チー' }] }),
    sharo('第5問よ！　人の捨て牌をポンやチーで鳴くと\n使えなくなる役はどれだった？'),
    quiz(['◎リーチ', 'タンヤオ', '役牌'], [
      sharo('鳴くと門前ではなくなるのよね。\n門前じゃないと宣言できない役は……？'),
    ]),
    sharo('大正解よ！　リーチとメンゼンツモは\n門前のときだけなのよね！', { face: 'smile' }),
    three('label', { items: [] }),
    three('lay', { rows: [TEST_CALL] }),
    cocoa('ラスト、第6問！　東1局で、自分の席は南。\n左の人が5のピンズを捨てたよ。\nチーするべきかな？'),
    quiz(['チーする', '◎チーしない'], [
      cocoa('1や9や西が入っていて、役牌の刻子もないよ。\n門前を崩したら、あがれる役は残るかな？'),
    ]),
    cocoa('大正解！　1や9や西があって役牌もないから\nチーして門前を崩すと、役がなくなっちゃうの。\nだから鳴かずに門前のままが正解だよ！', { face: 'smile' }),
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
    cocoa('今日もよくがんばったね！\n今日覚えた鳴きをふりかえろう！', { face: 'smile', jump: true }),
    cocoa('人の捨て牌をもらって面子を作るのが「[鳴|な]き」。\nぜんぶで3種類あるよ！'),
    chino('同じ牌2枚に誰かの捨て牌を合わせて\n刻子にするのが「ポン」。誰からでもできます。'),
    rize('自分の左の人の捨て牌で順子を作るのが「チー」。\n左の人からだけだ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('同じ牌を4枚そろえるのが「カン」。\n足りないぶんを山のはしから1枚手牌に引いて、\nさらにドラ表示が1枚増えるのよ。'),
    sharo('鳴くとあがりが早くなるけど、門前じゃなくなるから\nリーチとメンゼンツモは使えなくなるわ。'),
    chiya('自分の手牌だけで4枚そろえたカンなら\n人の牌をもらわないから、門前のままよ。'),
    cocoa('だから*「鳴いても役があるか？」*を\n確かめるのが合言葉だよ！', { emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    chiya('とっても楽しかったわ！\n次もまた参加してもいいかしら？', { face: 'smile' }),
    cocoa('もちろん！　大歓迎だよ〜！', { face: 'smile', emote: 'heart', jump: true }),
    sharo('私もすっかり面白くなっちゃったわ。\n次はリゼ先輩ともっと打ってみたいな！', { face: 'smile' }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('望むところだ！\nみんなそろえば、対局もさらに盛り上がるな。', { face: 'proud' }),
    chino('だいぶ実戦らしくなってきましたね。\nココアさん、次の授業は何を教わるんですか？'),
    cocoa('次はね、「あと1枚であがれる形」の特集だよ！\nどんな牌が来ればあがれるのか、\n見分け方と気をつけるルールを教えるね！', { face: 'smile', emote: 'note' }),
    n('次回、『テンパイと待ち、フリテン』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
