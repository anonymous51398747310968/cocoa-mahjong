// 第8章 点数の感覚と勝ち負け。翻と満貫の感覚、流局・ノーテン・ノーテン罰符・親の続投、東風戦とトビ終了。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: 翻、満貫、跳満、倍満、流局、ノーテン、ノーテン罰符、東風戦、半荘戦
// 教えない用語: 符計算、三倍満、本場・積み棒の細かい計算
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 手牌と点数はすべて @kobalab/majiang-core (赤各1・クイタンあり、東1局・南家)で確かめてある:
//   H_TAN_1 (m4 ロン・鳴きタンヤオ): 30符 1翻 1000点
//   H_STEP_2 (p5 ロン・ピンフ＋タンヤオ): 30符 2翻 2000点 (+リーチ: 3翻 3900点)
//   H_STEP_AKA (p0 ロン・リーチ＋ピンフ＋タンヤオ＋赤ドラ): 30符 4翻 7700点 (+ドラ1枚: 5翻 満貫 子8000/親12000)
//   H_PRAC_TOITOI (s7 か m6 ロン・トイトイ＋役牌の白): 40符 3翻 (ほかの役はつかない)
//   H_TEST_BIG (z7 ロン・大三元): 役満 子32000点 / 親48000点
// 東風戦は、東4局が終わってだれも30000点に届いていなければ延長する。長くても南4局まで(対局のルールと同じ。自動対局60回のうち5回)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, prop, quiz, rize, scene, se, sharo, show, term, three, wait } from '../script';

/** 1翻 1000点の例(鳴きタンヤオ・右はし6pポン) */
const H_TAN_1 = ['m2', 'm3', 'm4', '_', 'p3', 'p4', 'p5', '_', 's6', 's7', 's8', '_', 's4', 's4', '_', 'p6', 'p6', 'p6'];
/** 2翻〜3翻の例(ピンフ＋タンヤオ 2000点／＋リーチ 3900点) */
const H_STEP_2 = ['m2', 'm3', 'm4', '_', 'p3', 'p4', 'p5', '_', 's4', 's5', 's6', '_', 's6', 's7', 's8', '_', 'p8', 'p8'];
/** 4翻〜満貫の例(赤5pが乗ってリーチ＋ピンフ＋タンヤオ＋赤ドラ＝4翻7700点／さらにドラ1枚で満貫8000点) */
const H_STEP_AKA = ['m2', 'm3', 'm4', '_', 'p3', 'p4', 'p0', '_', 's4', 's5', 's6', '_', 's6', 's7', 's8', '_', 'p8', 'p8'];
/** 練習(まだ見せていない組み合わせ): トイトイ(2翻)＋役牌の白(1翻)＝3翻。右の2組はポンした組 */
const H_PRAC_TOITOI = ['m3', 'm3', 'm3', '_', 's7', 's7', 's7', '_', 'm6', 'm6', '_', 'p8', 'p8', 'p8', '_', 'z5', 'z5', 'z5'];
/** テスト2(13枚＋あがり牌p0): リーチ・ピンフ・タンヤオ・赤ドラ＝4翻 */
const H_PRAC_SCORE = ['m2', 'm3', 'm4', '_', 'p3', 'p4', '_', 's4', 's5', 's6', '_', 's6', 's7', 's8', '_', 'p8', 'p8'];
/** 卓(場)用の手牌(13枚) */
const H_FIELD = ['m2', 'm3', 'm4', 'p3', 'p4', 'p5', 's4', 's5', 's6', 's7', 's8', 'p8', 'p8'];
/** テスト3(13枚): テンパイの例 */
const H_TEST_TENPAI = ['m2', 'm3', 'm4', '_', 'p5', 'p6', 'p7', '_', 's3', 's4', 's5', '_', 'z5', 'z5', '_', 'p2', 'p4'];
/** テスト4(13枚): ばらばらなノーテンの例 */
const H_TEST_NOTEN = ['m1', 'm4', 'm8', 'p2', 'p6', 'p9', 's1', 's5', 's9', 'z1', 'z3', 'z5', 'z7'];
/** テスト5(13枚): 親の東テンパイ例 */
const H_TEST_OYA = ['m2', 'm3', 'm4', '_', 'p4', 'p5', 'p6', '_', 's2', 's3', 's4', '_', 's7', 's8', '_', 'z1', 'z1'];
/** テスト6(14枚): 大物(大三元)で大きな点数が動くイメージ */
const H_TEST_BIG = ['z5', 'z5', 'z5', '_', 'z6', 'z6', 'z6', '_', 'z7', 'z7', 'z7', '_', 'm2', 'm3', 'm4', '_', 'p8', 'p8'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北)。東1局は向かい(ココア)が東(親) */
const W = [2, 3, 0, 1];
/** 東4局は、東1局で北だった右の席(リゼ)が親 */
const W4 = [3, 0, 1, 2];
const MEMBERS_CH8: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];

const cafeBreak: Cmd[] = [show('chiya', 'left', 'smile'), show('rize', 'center', 'normal'), show('sharo', 'right', 'normal')];
const cafeSecond: Cmd[] = [show('rize', 'left'), show('cocoa', 'center', 'smile'), show('sharo', 'right')];
const cafeMatch: Cmd[] = [show('rize', 'left'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];
const cafeMatomeA: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeEnd: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

const kyoku = (round: string, view = 'table', chars: Cmd[] = cafeSecond, winds: number[] = W, dealer = 2): Cmd[] => [
  ...chars,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round }),
  { t: 'seats', on: true, winds, turn: null, members: MEMBERS_CH8 },
  three('deal', { hand: H_FIELD, dealer }),
  three('dora', { code: 'm1' }),
  three('view', { name: view }),
];

export const chapter8: Chapter = {
  id: 'ch8',
  title: '第8章　点数の感覚と勝ち負け',
  script: [
    // ---- 導入: 大会まであと1週間！ ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第8章', main: '点数の感覚と勝ち負け' },
    n('閉店後のラビットハウス。\n5人が集まり、どこかソワソワした空気が流れている。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    chino('商店街の掲示板に、詳しい案内が出ていました。\n麻雀大会まで、いよいよあと1週間だそうです。'),
    cocoa('わあ〜っ、もう来週なんだね！\n優勝賞品は何だったの、チノちゃん！？', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('商店街の特選スイーツ詰め合わせと……\nうさぎの形のトロフィーだそうです。'),
    cocoa('うさぎのトロフィー！？\nぜったい優勝して、お店に飾ろうよ！！', { face: 'proud', emote: 'heart', jump: true }),
    show('chiya', 'right', 'smile', 'right'),
    chiya('うふふ、甘兎庵からも特製あんみつを\n賞品に出したのよ。豪華な詰め合わせになるわ〜。', { face: 'smile', emote: 'note' }),
    hide('chino'),
    show('rize', 'left', 'normal', 'left'),
    rize('だが本番で優勝するには、あがるだけじゃなく\n「どうすれば1位になれるか」を知っておかないとな。'),
    hide('chiya'),
    show('sharo', 'right', 'normal', 'right'),
    sharo('そうですよね、リゼ先輩！\n役を重ねると何点になるのかとか、\n勝負の決まり方がまだピンと来ていなくて……', { emote: 'sweat' }),
    cocoa('ふふっ、まさにそれが今日のテーマだよ！\n今日は*「点数の感覚と勝ち負け」*！', { face: 'smile', jump: true }),
    cocoa('大会で勝つためのルールを、今日ぜんぶ仕上げよう！', { face: 'proud', emote: 'sparkle' }),
    choice(
      ['大会、楽しみになってきた！', [cocoa('でしょでしょ！　みんなで特訓した成果を\n本番で出しきろうね！', { face: 'smile', emote: 'heart' })]],
      ['うまく勝てるかドキドキ……', [rize('大丈夫だ、ここまで積み上げてきたからな。\n今日の知識があれば戦えるぞ！', { emote: 'sparkle' })]],
    ),
    cocoa('まずは点数がどう決まるのか、\n卓に牌を並べて見てみよう！', { face: 'smile' }),

    // ---- 翻と満貫の感覚 ----
    scene('han', onMat(cafeSecond, [H_TAN_1])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_TAN_1] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('先に安心してほしいんだけど……\n細かい点数の計算は、フリー対局では\n自動でやってくれるから、覚えなくて大丈夫だよ！', { face: 'smile' }),
    sharo('よかったあ……！\n難しい計算式を覚えるのかと思って構えてたわ。', { face: 'smile', emote: 'sweat' }),
    cocoa('そのかわり、*「どれくらい高い手か」*の感覚を\nつかむのが大事なの！'),
    cocoa('役やドラの強さを数える単位を\n「[翻|ハン]」って呼ぶんだよ！'),
    term('han'),
    cocoa('リーチ、ピンフ、タンヤオ、役牌、それにドラ1枚。\nこういう基本の役やドラは、それぞれ*1翻*！'),
    cocoa('大事なのはたった1つ！\n*翻が1つ増えるごとに、点数はほぼ2倍に跳ね上がる*の！', { emote: 'sparkle' }),
    cocoa('たとえばこの鳴いたタンヤオ、*1翻*だけだと\n子のあがりで*1000点*だよ。'),
    three('label', { items: [] }),
    three('lay', { rows: [H_STEP_2] }),
    cocoa('ここにピンフもついて*2翻*になると、\n一気に倍の*2000点*！'),
    cocoa('さらにリーチも足して*3翻*なら*3900点*！\nもう最初のほぼ4倍だよ！', { face: 'smile' }),
    three('lay', { rows: [H_STEP_AKA] }),
    three('hl', { at: ['0:5'] }),
    three('label', { items: [{ at: '0:5', text: '赤ドラ' }] }),
    cocoa('そして5のピンズが赤いドラになって*4翻*だと……\nなんと*7700点*まで跳ね上がるの！', { emote: 'bang' }),
    sharo('ええっ！？　赤ドラが1枚乗っただけで\n3900点から7700点！？　本当にほぼ倍じゃない！', { face: 'surprise', emote: 'bang' }),
    cocoa('すごいよね！　そして*5翻以上*になると、\n点数の大きな節目「[満貫|マンガン]」に届くよ！', { face: 'smile', emote: 'sparkle' }),
    term('mangan'),
    cocoa('満貫は、子であがると*8000点*！\n親なら1.5倍の*12000点*だよ！'),
    chino('25000点持ちの中で8000点や12000点……\n1回のあがりで順位が大きく動きますね。'),
    cocoa('6〜7翻で「[跳満|ハネマン]」（子12000・親18000）、\n8〜10翻で「[倍満|バイマン]」（子16000・親24000）！'),
    term('haneman'),
    term('baiman'),
    cocoa('そして前回話した*役満*なら……\nなんと子で*32000点*、親なら*48000点*だよ！', { face: 'proud', emote: 'sparkle' }),
    chiya('48000点……！\nやっぱり役満は夢のロマンね〜！', { face: 'smile', emote: 'heart' }),
    cocoa('前回習った役の中にも、トイトイやチートイツ、\n門前の三色同順・イッツーは*2翻*、\n門前のホンイツは*3翻*、チンイツは*6翻*もあるの！'),
    rize('門前のチンイツは、それだけで6翻の跳満か！\n役とドラを重ねるほど化けるわけだな！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_PRAC_TOITOI] }),
    three('label', { items: [{ at: '0/3', text: 'ポンした組' }, { at: '0/4', text: 'ポンした組' }] }),
    cocoa('じゃあここで練習！\nポンを2回して、この形であがったよ。'),
    cocoa('ついた役は「トイトイ」と、白の「役牌」。\nぜんぶで何翻になるかな？'),
    quiz(['2翻', '◎3翻', '4翻'], [
      cocoa('役牌は1翻、トイトイはさっき言った\n2翻の役だよ。足すといくつかな？'),
    ]),
    cocoa('バッチリ！　トイトイの2翻＋役牌の1翻で\n合計*3翻*！　役ごとの翻を足せばいいんだよ！', { face: 'smile', emote: 'heart' }),
    three('label', { items: [] }),

    // ---- 流局・ノーテン罰符・親の続投 ----
    { t: 'clearChars' },
    ...cafeSecond,
    scene('ryukyoku', kyoku('東1局', 'center')),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_CH8 },
    three('deal', { hand: H_FIELD, dealer: 2 }),
    three('dora', { code: 'm1' }),
    three('view', { name: 'center' }),
    cocoa('お次は、誰もあがれなかったときのルールだよ！'),
    cocoa('真ん中の「残り」が0枚になるまで\n誰もあがれずに局が終わることを\n「[流局|リューキョク]」って呼ぶの！'),
    term('ryukyoku'),
    chino('誰もあがれなかったら、\n点数のやりとりはなしですか？', { emote: 'question' }),
    cocoa('じつはね、流局したら全員の手牌を見せて、\nテンパイしているかどうか確かめるんだよ！'),
    cocoa('テンパイしていない状態のことを\n「ノーテン」って呼ぶの。'),
    term('noten'),
    cocoa('そして流局のときは、ノーテンの人から\nテンパイの人へ合計*3000点*を渡すの！\nこれを「[ノーテン罰符|ノーテンバップ]」って言うよ！'),
    term('notenbappu'),
    cocoa('テンパイが1人なら、ノーテンの3人から\n1000点ずつもらって*＋3000点*！'),
    cocoa('テンパイが3人なら、ノーテンの1人が\n3000点払って、3人に1000点ずつだよ！'),
    chino('全員テンパイや、全員ノーテンのときは\nどうなるんですか？', { emote: 'question' }),
    cocoa('そのときは点数のやりとりはなし！　0点だよ！'),
    sharo('あがれなくても、最後にテンパイまで持っていければ\n点数をもらえるのね！　これは大きいわ！', { face: 'smile', emote: 'sparkle' }),
    three('view', { name: 'table' }),
    rize('……待てよ、ココア！\n前に「親があがったとき以外にも、親を続けることが\nある」と言っていたな。もしかして流局のときか！？', { emote: 'bang' }),
    cocoa('おおっ、リゼちゃんよく覚えてたね！\nそのとおり！　*流局のときに親がテンパイしていたら*\n同じ人がもう1回、親を続けられるんだよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('逆に、流局のときに親がノーテンだったら、\n次の人へ親が交代するの！'),
    rize('なるほどな……親のときは、あがれなくても\nテンパイしておけば連戦できるわけか！'),
    cocoa('じゃあ確認クイズ！　流局したとき、\nテンパイはリゼちゃんと{n}の2人、\nノーテンは私とチノちゃんの2人だよ。'),
    cocoa('テンパイの2人は、ひとり何点もらえるかな？'),
    quiz(['1000点', '◎1500点', '3000点'], [
      cocoa('ノーテン罰符はみんなで合計3000点だよ。\nテンパイの2人で分けると……？'),
    ]),
    cocoa('お見事！　合計3000点を2人で分けて\n*1500点ずつ*だよ！\n流局ぎわのテンパイもバカにできないね！', { face: 'smile', emote: 'note' }),

    // ---- ひと休み(大会のチラシを囲んで) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\n千夜がテーブルに1枚のチラシを広げた。'),
    prop('flyer'),
    chiya('商店街の麻雀大会のチラシをもらってきたのよ。\nみんなも見てちょうだい。', { face: 'smile', emote: 'note' }),
    rize('ほう、うさぎのトロフィーの写真も載っているな。\n思った以上に立派じゃないか！', { face: 'proud', emote: 'sparkle' }),
    sharo('甘兎庵のあんみつに、商店街のスイーツも……\nこれを見ると急に本番が近く感じるわね。', { face: 'smile' }),
    chiya('うふふ、優勝したらみんなで祝勝会ね。', { face: 'smile', emote: 'heart' }),
    prop(null),
    hide('rize'),
    show('chino', 'center', 'normal', 'right'),
    chino('大会で慌てないように、今のうちに1つだけ\n確かめておきたいのですが、よろしいですか？'),
    chino('流局したとき、同じ人がもう1回親を続けられるのは\nどんなときでしたっけ？'),
    quiz(['親がノーテンのとき', '◎親がテンパイのとき', '流局なら必ず交代'], [
      chino('親があがれなくても、あと1枚の形まで\nたどり着いていれば……？'),
    ]),
    chino('そうですよね、親がテンパイなら続投、\nノーテンなら交代でした。これで安心です。', { face: 'smile' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('さあ、最後は試合全体の「勝ち負け」のルールだよ！', { face: 'smile', jump: true }),

    // ---- 東風戦・トビ終了・逆転の作戦 ----
    scene('matchRule', kyoku('東4局', 'center', cafeMatch, W4, 1)),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東4局' }),
    { t: 'seats', on: true, winds: W4, turn: null, members: MEMBERS_CH8 },
    three('deal', { hand: H_FIELD, dealer: 1 }),
    three('dora', { code: 'm1' }),
    three('view', { name: 'center' }),
    cocoa('来週の商店街の大会でも、フリー対局の基本でも、\n使う試合形式は「[東風戦|トンプウセン]」だよ！'),
    term('tonpusen'),
    cocoa('東1局から東4局まで、4人全員が1回ずつ親をやって\n終わる形式なの。テンポよく遊べるよ！'),
    cocoa('ちなみに、東4局のあとに南1局〜南4局まで\nもう1周打つ長い試合は「[半荘戦|ハンチャンセン]」って呼ぶよ。'),
    term('hanchan'),
    cocoa('最後まで打ち終えたとき、\n*持ち点がいちばん多い人が1位*！　優勝だよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('でも東4局が終わったとき、誰も30000点に\n届いていなかったら*延長戦*！　誰かが届くまで、\n長くても南4局まで続くんだよ。'),
    cocoa('ただし、1つだけ途中で終わるルールがあるの。\n誰かの持ち点が*0点未満（マイナス）*になったら……'),
    cocoa('東4局を待たずに、*その瞬間に試合終了*だよ！', { face: 'trouble', emote: 'bang' }),
    sharo('ひぇっ、25000点から始まっても、高い手に\nロンされたらマイナスになることもあるのね……！', { face: 'surprise', emote: 'sweat' }),
    cocoa('ちょうど0点ならまだセーフ！\nでもマイナスになったらそこで決着だから、\n相手のリーチには気をつけようね！'),
    cocoa('そして最終局の東4局は、\n持ち点の差を見ながら作戦を立てるのが楽しいの！', { face: 'smile' }),
    cocoa('点数が高い手をねらうか、安くても早くあがるか……\n今の順位と点差で、ベストな動きが変わるんだよ！'),
    // 真ん中の持ち点を、問題の場面に合わせる(自分24000の2位、向かいのココアが31000の1位。合計は10万点のまま)
    three('scores', { values: [24000, 23000, 31000, 22000] }),
    cocoa('じゃあ作戦クイズ！　最終局の東4局、\n自分の席は子で2位（24000点）、\n1位は31000点で*7000点差*だよ。'),
    cocoa('手牌に白のペアがあって、ドラは1枚もなし。\nいま相手が白を捨てたよ！　どう動くのがいいかな？'),
    quiz(['白をポンして早くあがる', '◎門前で高い手をねらう', '流局までそのまま待つ'], [
      cocoa('ドラなしで白をポンするだけだと、1翻の1000点。\n7000点差をひっくり返すには……？'),
    ]),
    cocoa('大正解！　白のポンだけでは1翻1000点止まり。\n7000点差を返すには、門前でリーチや役を重ねて\n4翻〜満貫クラスをねらうのが作戦だよ！', { face: 'smile', emote: 'sparkle' }),
    chino('逆に自分が30000点以上の1位なら、\n白をポンして1000点でも早くあがって\n逃げ切るのが上手な戦い方ですね。'),
    rize('点差と満貫のものさしがあると、\n鳴くか門前でいくかの判断まで見えてくるな！', { face: 'proud' }),

    // ---- おさらいテスト ----
    { t: 'clearChars' },
    ...cafeSecond,
    scene('test', onMat(cafeSecond, [H_STEP_AKA])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_STEP_AKA] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\n今日もみんなに1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('第1問！　役やドラの強さを数える単位で、\n増えるほど点数が大きく跳ね上がるのはどれかな？'),
    quiz(['局', '待ち', '◎翻'], [
      cocoa('リーチやピンフは1つぶん、ドラも1枚につき1つぶん。\n1つ増えると点数がほぼ倍になる単位だよ！'),
    ]),
    cocoa('ばっちり！　翻が増えるたびに\n点数がぐーんと伸びてワクワクするよね！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [['p0'], H_PRAC_SCORE] }),
    three('label', { items: [{ at: '0/0', text: '赤ドラであがり' }] }),
    chino('第2問です。この手は4翻でした。あと1翻ふえて\n5翻になると届く大きな節目が「満貫」。\n子であがると何点もらえるのでしたっけ？'),
    quiz(['4000点', '◎8000点', '12000点'], [
      chino('親であがると12000点、子はその3分の2ほど……\n逆転のめやすになる大きな数字でしたね。'),
    ]),
    chino('さすがです、{n}。\n子8000点・親12000点、大事なめやすですね。', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),
    three('lay', { rows: [H_TEST_TENPAI] }),
    sharo('第3問よ！　誰もあがれないまま山の残りが0枚になって\n局が終わることを、何と言うんだった？'),
    quiz(['フリテン', '◎流局', '東風戦'], [
      sharo('局がそのまま流れて終わるイメージよ！\nテンパイかノーテンかを確かめる場面だったわね。'),
    ]),
    sharo('完璧じゃない！　大会で流局になっても\nこれで慌てずに済むわね！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [H_TEST_NOTEN] }),
    rize('第4問だ！　流局したとき、テンパイが1人、\nノーテンが3人だった。テンパイの1人がもらえる\nノーテン罰符は合計何点だ？'),
    quiz(['1000点', '1500点', '◎3000点'], [
      rize('ノーテンの3人が1000点ずつ払うぞ！\n3人ぶん合わせると合計いくらになる？'),
    ]),
    rize('よしっ、迷いなしだな！\nあがれなくても3000点は大きいぞ！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [H_TEST_OYA] }),
    chiya('第5問よ。流局のときに、親がテンパイしていたわ。\n次の局、親はどうなるかしら？'),
    quiz(['◎同じ人が続ける', '次の人に交代する', '試合が終わる'], [
      chiya('親があがったときと同じように、\nテンパイしていればそのまま……？'),
    ]),
    chiya('うふふ、そのとおりよ。\n親を守りきれたら、次こそチャンスね！', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [H_TEST_BIG] }),
    cocoa('ラスト、第6問！　東2局の途中で大きなあがりが出て、\n誰かの持ち点が*0点未満（マイナス）*になっちゃった！\n試合はどうなるかな？'),
    quiz(['東4局まで続ける', '◎その時点で終了', '25000点に戻る'], [
      cocoa('ちょうど0点なら続けられるけど、\n0点を下回ってマイナスになったら……？'),
    ]),
    cocoa('ばっちり！　持ち点が0点未満になった瞬間、\n東4局を待たずにそこで試合終了だよ！', { face: 'smile', emote: 'sparkle' }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\nこれで麻雀のルール、ぜんぶ卒業レベルだよ！', { emote: 'sparkle', jump: true }),
    rize('見事だ、{n}！\nもう立派に大会へ出られるぞ！', { face: 'smile', emote: 'heart' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第8章', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n点数の感覚と勝負のルールをふりかえろう！', { face: 'smile', jump: true }),
    chino('役やドラの強さの単位が「[翻|ハン]」。\n5翻以上で届く大きな節目が「[満貫|マンガン]」で、\n子8000点・親12000点がめやすでした。'),
    chino('その上には「[跳満|ハネマン]」と「[倍満|バイマン]」、\nそして役満がありましたね。'),
    rize('誰もあがれず山の残りが0になると「[流局|リューキョク]」。\nテンパイしていないのが「ノーテン」だ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('流局時はノーテンからテンパイへ合計3000点の\n「[ノーテン罰符|ノーテンバップ]」。親がテンパイなら親を続けるわ！'),
    chiya('親を1周させる試合が「[東風戦|トンプウセン]」、\n2周する長い試合が「[半荘戦|ハンチャンセン]」ね。'),
    chiya('持ち点が0点未満になったらその時点で終了。\n誰も30000点に届かなければ延長戦よ。'),
    cocoa('細かい計算は気にせず、*満貫のものさし*と\n*持ち点の差*を意識すればバッチリだよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ: いよいよ卒業対局＆大会！ ----
    scene('end', cafeEnd),
    sharo('ルールも役も点数の感覚も、\nついに全部そろっちゃったのね……！', { face: 'smile', emote: 'sparkle' }),
    chiya('うさぎのトロフィーと特製スイーツ、\nなんだか本当に手が届きそうな気がしてきたわ。', { face: 'smile', emote: 'note' }),
    cocoa('えへへ、みんな本当にたくましくなったね〜！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('これで知識はひと通り出そろったな。\nココア、大会の前にもう一仕上げあるんだろう？', { face: 'proud' }),
    cocoa('もちろん！　次はいよいよ最後の仕上げ――\n「卒業対局」だよ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    cocoa('今まで覚えたこと全部を使って、\n私とチノちゃんとリゼちゃんと、本番さながらに\n1局をしっかり打ち切ってもらうね！', { face: 'smile' }),
    chino('卒業対局を乗り越えたら、いよいよ大会当日ですね。\n{n}、悔いのない一局にしましょう。', { face: 'smile' }),
    n('次回、『卒業対局』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
