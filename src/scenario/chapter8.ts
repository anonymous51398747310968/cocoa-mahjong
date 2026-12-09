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
    n('閉店後のラビットハウス。\n5人が集まり、どこかソワソワしている。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    chino('掲示板に案内が出ていました。\n麻雀大会まであと1週間だそうです。'),
    cocoa('もう来週なんだね！　優勝賞品は何だったの？', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('特選スイーツ詰め合わせと\nうさぎの形のトロフィーだそうです。'),
    cocoa('うさぎのトロフィー！？\nぜったい優勝してお店に飾ろうよ！', { face: 'proud', emote: 'heart', jump: true }),
    show('chiya', 'right', 'smile', 'right'),
    chiya('甘兎庵からも特製あんみつを賞品に出したのよ。', { face: 'smile', emote: 'note' }),
    hide('chino'),
    show('rize', 'left', 'normal', 'left'),
    rize('優勝するには「どうすれば1位になれるか」を\n知っておかないとな。'),
    hide('chiya'),
    show('sharo', 'right', 'normal', 'right'),
    sharo('そうですよね、リゼ先輩！\n点数の決まり方がまだピンと来ていなくて……', { emote: 'sweat' }),
    cocoa('まさにそれが今日のテーマ！\n*「点数の感覚と勝ち負け」*だよ！', { face: 'smile', jump: true }),
    cocoa('大会で勝つルールを今日ぜんぶ仕上げよう！', { face: 'proud', emote: 'sparkle' }),
    choice(
      ['大会、楽しみになってきた！', [cocoa('特訓の成果を本番で出しきろうね！', { face: 'smile', emote: 'heart' })]],
      ['うまく勝てるかドキドキ……', [rize('ここまで積み上げてきたんだ。\n今日の知識で戦えるぞ！', { emote: 'sparkle' })]],
    ),
    cocoa('まずは点数の決まり方を卓で見てみよう！', { face: 'smile' }),

    // ---- 翻と満貫の感覚 ----
    scene('han', onMat(cafeSecond, [H_TAN_1])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_TAN_1] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('細かい点数計算はフリー対局が自動でやるから\n覚えなくて大丈夫だよ！', { face: 'smile' }),
    sharo('よかったあ……難しい計算を覚えるのかと思ったわ。', { face: 'smile', emote: 'sweat' }),
    cocoa('大事なのは*「どれくらい高い手か」*の感覚！'),
    cocoa('役やドラの強さの単位を「[翻|ハン]」って呼ぶよ！'),
    term('han'),
    cocoa('リーチ、ピンフ、タンヤオ、役牌、ドラ1枚は\nそれぞれ*1翻*！'),
    cocoa('*翻が1つ増えるごとに点数はほぼ2倍*になるの！', { emote: 'sparkle' }),
    cocoa('この鳴いたタンヤオは*1翻*で、子の*1000点*。'),
    three('label', { items: [] }),
    three('lay', { rows: [H_STEP_2] }),
    cocoa('ピンフもついて*2翻*なら倍の*2000点*！'),
    cocoa('さらにリーチで*3翻*なら*3900点*、ほぼ4倍だよ！', { face: 'smile' }),
    three('lay', { rows: [H_STEP_AKA] }),
    three('hl', { at: ['0:5'] }),
    three('label', { items: [{ at: '0:5', text: '赤ドラ' }] }),
    cocoa('赤ドラも乗って*4翻*になると*7700点*！', { emote: 'bang' }),
    sharo('赤ドラが1枚乗っただけで3900点から7700点！？', { face: 'surprise', emote: 'bang' }),
    cocoa('*5翻以上*で大きな節目「[満貫|マンガン]」に届くよ！', { face: 'smile', emote: 'sparkle' }),
    term('mangan'),
    cocoa('満貫は、子であがると*8000点*、\n親なら*12000点*だよ！'),
    chino('25000点持ちの中で8000点や12000点……\n1回で順位が大きく動きますね。'),
    cocoa('6〜7翻は「[跳満|ハネマン]」（子12000・親18000）、\n8〜10翻は「[倍満|バイマン]」（子16000・親24000）！'),
    term('haneman'),
    term('baiman'),
    cocoa('*役満*なら子*32000点*、親*48000点*だよ！', { face: 'proud', emote: 'sparkle' }),
    chiya('48000点……やっぱり夢のロマンね〜！', { face: 'smile', emote: 'heart' }),
    cocoa('トイトイ・チートイツと門前の三色・イッツーは*2翻*、\n門前のホンイツは*3翻*、チンイツは*6翻*だよ！'),
    rize('門前のチンイツだけで跳満か！\n役とドラを重ねるほど化けるな！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_PRAC_TOITOI] }),
    three('label', { items: [{ at: '0/3', text: 'ポンした組' }, { at: '0/4', text: 'ポンした組' }] }),
    cocoa('練習！　2回ポンしてこの形であがったよ。'),
    cocoa('「トイトイ」と白の「役牌」で\nぜんぶで何翻になるかな？'),
    quiz(['2翻', '◎3翻', '4翻'], [
      cocoa('役牌1翻とトイトイ2翻を足すといくつかな？'),
    ]),
    cocoa('バッチリ！　2翻＋1翻で合計*3翻*だよ！', { face: 'smile', emote: 'heart' }),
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
    cocoa('次は誰もあがれなかったときのルール！'),
    cocoa('真ん中の「残り」が0枚になるまで誰もあがれないと\n「[流局|リューキョク]」になるの！'),
    term('ryukyoku'),
    chino('点数のやりとりはなしですか？', { emote: 'question' }),
    cocoa('全員の手牌を見せてテンパイか確かめるよ！'),
    cocoa('テンパイしていない状態を「ノーテン」って呼ぶの。'),
    term('noten'),
    cocoa('ノーテンからテンパイへ合計*3000点*渡すのが\n「[ノーテン罰符|ノーテンバップ]」だよ！'),
    term('notenbappu'),
    cocoa('テンパイ1人なら3人から1000点ずつで\n*＋3000点*！'),
    cocoa('テンパイ3人ならノーテン1人が3000点払って\n1000点ずつもらうよ！'),
    chino('全員テンパイや全員ノーテンのときは？', { emote: 'question' }),
    cocoa('そのときはやりとりなしの0点だよ！'),
    sharo('あがれなくてもテンパイできれば大きいのね！', { face: 'smile', emote: 'sparkle' }),
    three('view', { name: 'table' }),
    rize('待てよ。前に言っていた「親が続くもう1つの場合」は\n流局のときか！？', { emote: 'bang' }),
    cocoa('よく覚えてたね！　流局で*親がテンパイしていたら*\nもう1回、親を続けられるの！', { face: 'smile', emote: 'sparkle' }),
    cocoa('親がノーテンなら次の人へ交代だよ！'),
    rize('親はテンパイしておけば連戦できるんだな！'),
    cocoa('確認クイズ！　流局でテンパイが2人、\nノーテンが2人だったよ。'),
    cocoa('テンパイの2人はひとり何点もらえるかな？'),
    quiz(['1000点', '◎1500点', '3000点'], [
      cocoa('合計3000点を2人で分けると……？'),
    ]),
    cocoa('お見事！　3000点を2人で分けて*1500点ずつ*！', { face: 'smile', emote: 'note' }),

    // ---- ひと休み(大会のチラシを囲んで) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\n千夜がテーブルに1枚のチラシを広げた。'),
    prop('flyer'),
    chiya('商店街の麻雀大会のチラシをもらってきたわよ。', { face: 'smile', emote: 'note' }),
    rize('うさぎのトロフィーの写真、思った以上に立派だな！', { face: 'proud', emote: 'sparkle' }),
    sharo('あんみつにスイーツも……本番が近く感じるわね。', { face: 'smile' }),
    chiya('うふふ、優勝したらみんなで祝勝会ね。', { face: 'smile', emote: 'heart' }),
    prop(null),
    hide('rize'),
    show('chino', 'center', 'normal', 'right'),
    chino('大会の前に1つだけ確かめてもいいですか？'),
    chino('流局で親を続けられるのはどんなときでしたっけ？'),
    quiz(['親がノーテンのとき', '◎親がテンパイのとき', '流局なら必ず交代'], [
      chino('あと1枚の形までたどり着いていれば……？'),
    ]),
    chino('親がテンパイなら続投でしたね。安心しました。', { face: 'smile' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('最後は試合全体の「勝ち負け」のルールだよ！', { face: 'smile', jump: true }),

    // ---- 東風戦・トビ終了・逆転の作戦 ----
    scene('matchRule', kyoku('東4局', 'center', cafeMatch, W4, 1)),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東4局' }),
    { t: 'seats', on: true, winds: W4, turn: null, members: MEMBERS_CH8 },
    three('deal', { hand: H_FIELD, dealer: 1 }),
    three('dora', { code: 'm1' }),
    three('view', { name: 'center' }),
    cocoa('大会やフリー対局の基本は「[東風戦|トンプウセン]」だよ！'),
    term('tonpusen'),
    cocoa('東1局から東4局まで、親を1周させて終わる形式なの。'),
    cocoa('南1〜南4局まで2周打つのは「[半荘戦|ハンチャンセン]」だよ。'),
    term('hanchan'),
    cocoa('打ち終えたとき*持ち点がいちばん多い人が1位*！', { face: 'smile', emote: 'sparkle' }),
    cocoa('東4局を終えて誰も30000点に届かなければ\n届くまで延長するよ（最長で南4局まで）。'),
    cocoa('ただし誰かの持ち点が*0点未満（マイナス）*になると……'),
    cocoa('東4局を待たずに*その瞬間に試合終了*だよ！', { face: 'trouble', emote: 'bang' }),
    sharo('高い手にロンされたらマイナスになることもあるのね！', { face: 'surprise', emote: 'sweat' }),
    cocoa('0点ぴったりならセーフだけど、マイナスで決着だよ！'),
    cocoa('最終局は持ち点の差で作戦を立てるのが楽しいの！', { face: 'smile' }),
    cocoa('高い手をねらうか早くあがるか、点差で変わるよ！'),
    // 真ん中の持ち点を、問題の場面に合わせる(自分24000の2位、向かいのココアが31000の1位。合計は10万点のまま)
    three('scores', { values: [24000, 23000, 31000, 22000] }),
    cocoa('作戦クイズ！　東4局の子で2位（24000点）、\n1位とは*7000点差*だよ。'),
    cocoa('ドラなしで白のペアがある手牌。\n白が捨てられたらどう動くのがいいかな？'),
    quiz(['白をポンして早くあがる', '◎門前で高い手をねらう', '流局までそのまま待つ'], [
      cocoa('ドラなしの白ポンは1000点。\n7000点差を返すには……？'),
    ]),
    cocoa('大正解！　白ポンは1000点止まりだから\n門前で4翻〜満貫をねらうのが作戦だよ！', { face: 'smile', emote: 'sparkle' }),
    chino('逆に30000点以上の1位なら\n1000点でも早くあがって逃げ切るんですね。'),
    rize('点差と満貫のものさしで判断が見えてくるな！', { face: 'proud' }),

    // ---- おさらいテスト ----
    { t: 'clearChars' },
    ...cafeSecond,
    scene('test', onMat(cafeSecond, [H_STEP_AKA])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_STEP_AKA] }),
    cocoa('仕上げのおさらいテスト！\n今日もみんなに1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('第1問！　役やドラの単位で、\n増えるほど点数が大きく伸びるのは？'),
    quiz(['局', '待ち', '◎翻'], [
      cocoa('1つ増えると点数がほぼ倍になる単位だよ！'),
    ]),
    cocoa('ばっちり！　翻が増えるとワクワクするよね！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [['p0'], H_PRAC_SCORE] }),
    three('label', { items: [{ at: '0/0', text: '赤ドラであがり' }] }),
    chino('第2問です。この4翻にあと1翻で5翻の「満貫」。\n子であがると何点でしたっけ？'),
    quiz(['4000点', '◎8000点', '12000点'], [
      chino('親なら12000点、子はその3分の2でした。'),
    ]),
    chino('さすがです。子8000点・親12000点ですね。', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),
    three('lay', { rows: [H_TEST_TENPAI] }),
    sharo('第3問よ！　誰もあがれず山の残りが0枚で\n局が終わることは？'),
    quiz(['フリテン', '◎流局', '東風戦'], [
      sharo('局が流れて終わるイメージよ！'),
    ]),
    sharo('完璧！　大会で流局しても慌てないわね！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [H_TEST_NOTEN] }),
    rize('第4問！　流局でテンパイ1人・ノーテン3人。\nテンパイの人がもらうノーテン罰符は合計何点だ？'),
    quiz(['1000点', '1500点', '◎3000点'], [
      rize('ノーテン3人が1000点ずつ払うぞ！'),
    ]),
    rize('よしっ、あがれなくても3000点は大きいぞ！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [H_TEST_OYA] }),
    chiya('第5問よ。流局で親がテンパイしていたら\n次の親はどうなるかしら？'),
    quiz(['◎同じ人が続ける', '次の人に交代する', '試合が終わる'], [
      chiya('テンパイしていればそのまま……？'),
    ]),
    chiya('そのとおりよ。親を守れたら次もチャンスね！', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [H_TEST_BIG] }),
    cocoa('第6問！　東2局で誰かの持ち点が\n*0点未満*になったら試合はどうなるかな？'),
    quiz(['東4局まで続ける', '◎その時点で終了', '25000点に戻る'], [
      cocoa('0点はセーフだけど、マイナスになったら……？'),
    ]),
    cocoa('ばっちり！　0点未満になった瞬間に試合終了だよ！', { face: 'smile', emote: 'sparkle' }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\nルールはぜんぶ卒業レベルだよ！', { emote: 'sparkle', jump: true }),
    rize('見事だ、{n}！\nもう立派に大会へ出られるぞ！', { face: 'smile', emote: 'heart' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第8章', main: '今日のまとめ' },
    cocoa('点数の感覚と勝負のルールをふりかえろう！', { face: 'smile', jump: true }),
    chino('役やドラの単位が「[翻|ハン]」。5翻以上の「[満貫|マンガン]」は\n子8000点・親12000点がめやすでした。'),
    chino('上に「[跳満|ハネマン]」「[倍満|バイマン]」、役満があります。'),
    rize('山が尽きると「[流局|リューキョク]」、\nテンパイしていないのが「ノーテン」だ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('流局は計3000点の「[ノーテン罰符|ノーテンバップ]」があって、\n親がテンパイなら続けるわ！'),
    chiya('親1周が「[東風戦|トンプウセン]」、2周が「[半荘戦|ハンチャンセン]」ね。'),
    chiya('0点未満で終了、30000点に届かなければ延長よ。'),
    cocoa('*満貫のものさし*と*持ち点の差*を意識しようね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ: いよいよ卒業対局＆大会！ ----
    scene('end', cafeEnd),
    sharo('ルールも役も点数も、ついに全部そろったわね！', { face: 'smile', emote: 'sparkle' }),
    chiya('トロフィーとスイーツに手が届きそうね。', { face: 'smile', emote: 'note' }),
    cocoa('えへへ、みんな本当にたくましくなったね〜！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('ココア、大会の前にもう一仕上げあるんだろう？', { face: 'proud' }),
    cocoa('次はいよいよ最後の仕上げ、「卒業対局」だよ！', { face: 'proud', emote: 'sparkle', jump: true }),
    cocoa('覚えたこと全部で、私とチノちゃんとリゼちゃんと\n1局を打ち切ってもらうね！', { face: 'smile' }),
    chino('その翌日は大会ですね。悔いのない一局にしましょう。', { face: 'smile' }),
    n('次回、『卒業対局』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
