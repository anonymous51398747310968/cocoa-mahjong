// 応用1 いらない牌の選び方。シャンテン・イーシャンテン・ターツ・孤立牌の順・かたまり5つ・見えていない枚数・ドラの扱い。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// 合言葉: 「ほしい牌が、いちばん多く残るように捨てる」
// この章で初めて出す用語(term): シャンテン、イーシャンテン、ターツ
// 用語集に添える用語(extraTerms): 受け入れ
// まだ出さない用語: オリる、現物、スジ、振り込む、安全牌(応用2)、押し引き、追っかけリーチ(応用3)、食い下がり(応用4)、一発、裏ドラ、連荘、本場、オーラス、ダマ、供託、直撃(応用5)
//
// 手牌とほしい牌の枚数はすべて @kobalab/majiang-core で確かめてある:
//   EX_A (14枚): m2349 p4578 s22678 + z4 → z4 か m9 でイーシャンテン(p3,p6,p9 3種12枚)。孤立字牌の z4 が先
//   Q_RYAN (13枚): m234 p4578 s2268 z15 → リャンシャンテン(x=2)
//   PRAC_1 (14枚): m3459 p2367 s45699 + z4 → z4 か m9 でイーシャンテン(p1,p4,p5,p8 4種16枚)。z4 が先
//   EX_B (14枚): m12567 p45789 s67 z6 + z6 → m1 か m2 で 4種16枚(p3,p6,s5,s8)。場変え(p3×3,p6×3)後は p4 か p5 で 12枚
//   PRAC_2 (14枚): m24678 p34789 s78 z5 + z5 → m2 か m4 で 4種16枚(p2,p5,s6,s9)。場変え(p2×3,p5×3)後は p3 か p4 で 12枚
//   PRAC_3 (14枚・ドラ9m): m2349 p14578 s2267 + s8 → m9 と p1 は同じ 3種12枚だが、ドラの m9 を残して p1
//   TEST_2 (14枚): m234 p1567 s236799 z3 → z3 か p1 で 4種16枚(s1,s4,s5,s8)。字牌の z3 が先(p1 は、となりにも1つとばしにも牌が無い)
//   TEST_3 (14枚): m34678 p56 s12389 z77 → s8 か s9 で 4種16枚(m2,m5,p4,p7)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, sharo, show, term, three, tippy, wait } from '../script';

const EX_A_13 = ['m2', 'm3', 'm4', 'm9', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7', 's8'];
const Q_RYAN = ['m2', 'm3', 'm4', '_', 'p4', 'p5', '_', 'p7', 'p8', '_', 's2', 's2', '_', 's6', 's8', '_', 'z1', 'z5'];
const PRAC_1_13 = ['m3', 'm4', 'm5', 'm9', 'p2', 'p3', 'p6', 'p7', 's4', 's5', 's6', 's9', 's9'];
const EX_B_13 = ['m1', 'm2', 'm5', 'm6', 'm7', 'p4', 'p5', 'p7', 'p8', 'p9', 's6', 's7', 'z6'];
const PRAC_2_13 = ['m2', 'm4', 'm6', 'm7', 'm8', 'p3', 'p4', 'p7', 'p8', 'p9', 's7', 's8', 'z5'];
const PRAC_3_13 = ['m2', 'm3', 'm4', 'm9', 'p1', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7'];
const TEST_2 = ['m2', 'm3', 'm4', 'p1', 'p5', 'p6', 'p7', 's2', 's3', 's6', 's7', 's9', 's9', 'z3'];
const TEST_3 = ['m3', 'm4', 'm6', 'm7', 'm8', 'p5', 'p6', 's1', 's2', 's3', 's8', 's9', 'z7', 'z7'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 西・北・東(親)・南) */
const W = [2, 3, 0, 1];
const MEMBERS: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });

const cafeTable: Cmd[] = [show('rize', 'left'), show('cocoa', 'center', 'smile'), show('chino', 'right')];
const cafeBreak: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'normal')];
const cafeMatome: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeEnd: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

/** 場に14枚の手牌を並べた状態を作る */
const fieldHand = (hand13: string[], drawn: string, doraInd: string, extraMoves: Cmd[] = [], view = 'hand'): Cmd[] => [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: 0, members: MEMBERS },
  three('deal', { hand: hand13, dealer: 2 }),
  three('dora', { code: doraInd }),
  ...extraMoves,
  draw(0, drawn),
  three('view', { name: view }),
];

/** 例Bの場変え用(他家の捨て牌に p3×3, p6×3) */
const PONDS_EX_B: Cmd[] = [
  draw(2), discard(2, 'p3'), draw(3), discard(3, 'p3'), draw(1), discard(1, 'p3'),
  draw(2), discard(2, 'p6'), draw(3), discard(3, 'p6'), draw(1), discard(1, 'p6'),
];

/** 練習2の場変え用(他家の捨て牌に p2×3, p5×3) */
const PONDS_PRAC_2: Cmd[] = [
  draw(2), discard(2, 'p2'), draw(3), discard(3, 'p2'), draw(1), discard(1, 'p2'),
  draw(2), discard(2, 'p5'), draw(3), discard(3, 'p5'), draw(1), discard(1, 'p5'),
];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  { t: 'seats', on: false },
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const adv1: Chapter = {
  id: 'adv1',
  title: '応用1　いらない牌の選び方',
  group: 'adv',
  extraTerms: ['ukeire'],
  script: [
    // ---- 導入: 応用編スタート！ ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '応用1', main: 'いらない牌の選び方' },
    n('商店街の大会から数日後の夜。\n閉店後のラビットハウスに、いつもの5人が集まった。'),
    prop('trophy'),
    n('棚の真ん中では、優勝のうさぎのトロフィーが\nやわらかな明かりに照らされて輝いている。'),
    prop(null),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'smile', 'left'),
    show('sharo', 'right', 'proud', 'right'),
    cocoa('さあみんな！　お待たせしましたっ！\n今日から「ココア先生のまーじゃん教室」――\n*応用編*のスタートだよーーっ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    chino('お願いしていた応用編、\nついに始まるんですね。楽しみです。', { face: 'smile', emote: 'note' }),
    prop('notebook', 'sharo'),
    sharo('見て、2冊目のノートも真っさらなまま\n準備してきたわよ！　びっしり書くんだから！', { face: 'proud', emote: 'sparkle' }),
    prop(null),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('大会を経て、ルール自体はもう頭に入った。\nここから先は「どう打てば勝てるか」だな！', { face: 'proud' }),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    chiya('うふふ、私もみんなとフリー対局で打つうちに、\n「どの牌を切ればいいのかな」って\n迷う場面が増えてきたのよ〜。', { face: 'smile', emote: 'note' }),
    cocoa('そこなの！　応用編のゴールはね――\n*「ココアに聞く」や補助に頼らなくても*\n*自分で理由を考えて打てるようになること*だよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    rize('なるほど！　新しいルールを増やすというより、\n対局の考え方を身につけるわけか。'),
    cocoa('そうそう！　まずは1回目のテーマ！\n*「いらない牌の選び方」*だよ！', { face: 'proud' }),
    cocoa('今日の*合言葉*はこれ！\n*「ほしい牌が、いちばん多く残るように捨てる」*！', { face: 'smile', emote: 'sparkle' }),
    hide('chiya'),
    show('chino', 'left', 'normal', 'left'),
    chino('前に習った「待ちの枚数」の考え方と\n似ていますね。'),
    cocoa('さすがチノちゃん！\nテンパイの前から、同じ数え方を使うんだよ！', { face: 'smile', emote: 'heart' }),
    cocoa('卒業対局でも「孤立した字牌や端の牌から」って\nやったよね。今日はそれに理由と名前をつけるよ！'),
    choice(
      ['自分で考えて打てるようになりたい！', [cocoa('うんっ！　理由がわかると麻雀が\nもっともっと楽しくなるからね！', { face: 'smile', emote: 'heart', jump: true })]],
      ['捨てる牌、いつも迷っちゃう……', [cocoa('だいじょうぶ！　見る順番がわかれば\nすっと選べるようになるよ！', { face: 'smile', emote: 'note' })]],
    ),
    hide('rize'),
    show('sharo', 'right', 'normal', 'right'),
    cocoa('さっそく卓に14枚を並べて見てみよう！', { face: 'smile' }),

    // ---- 前半: シャンテンとつながっていない牌の順 ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('shanten', [...cafeTable, ...fieldHand(EX_A_13, 'z4', 'z5', [draw(2), discard(2, 'z1'), draw(3), discard(3, 's1')])]),
    ...fieldHand(EX_A_13, 'z4', 'z5', [draw(2), discard(2, 'z1'), draw(3), discard(3, 's1')]),
    cocoa('自分の番で北を引いて、手牌が14枚になったよ。\nさあ、ここから何を捨てる？'),
    cocoa('最初に数えるのは、*「あと何枚でテンパイか」*！'),
    cocoa('テンパイまであと何枚かを数えることを\n「[向聴|シャンテン]」って呼ぶんだよ！'),
    term('shanten'),
    rize('シャンテン……！　響きがかっこいいな！', { face: 'proud' }),
    cocoa('テンパイの1つ前、あと1枚が「イーシャンテン」！\n2つ前、あと2枚が「リャンシャンテン」だよ！'),
    term('ishanten'),
    chino('1がイー、2がリャン……\n前に習った数字の読み方と同じですね。'),
    cocoa('そう！　捨てる牌を決めるときは、まず\n*テンパイから遠ざからない牌*の中から選ぶの！'),
    three('hl', { codes: ['m9', 'z4'] }),
    cocoa('この手牌を見て！\n2・3・4マンズ、6・7・8ソーズ、2ソーズのペア。'),
    cocoa('そこに4・5ピンズと7・8ピンズがあるよね。\nあと1枚でテンパイの*イーシャンテン*だよ！'),
    chiya('ほんとだわ、あと1つ順子ができればテンパイね〜。', { face: 'smile', emote: 'note' }),
    cocoa('光っている*北*か*9のマンズ*を捨てれば、\nイーシャンテンのまま！'),
    cocoa('ほしい牌は3・6・9のピンズの*3種類12枚*だよ。\n（麻雀では「受け入れ」とも呼ぶんだ〜）'),
    sharo('ほかの牌を捨てちゃうと、\nあと2枚のリャンシャンテンに戻っちゃうのね！', { emote: 'bang' }),
    cocoa('そのとおり！　じゃあここで疑問！\n北と9のマンズ、ほしい牌の数は同じ12枚だよね。\nどっちから捨てたらいいと思う？'),
    rize('うーん、どっちもほかの牌と離れてるしな。\n同じならどっちでもいいんじゃないか？', { emote: 'question' }),
    cocoa('ふふっ、そこで2つめの決まり！\n*つながっていない牌から捨てる*んだけど……'),
    cocoa('順番があるんだよ！\n*字牌 → 1・9 → 2・8 → 3〜7* の順なの！', { face: 'proud', emote: 'sparkle' }),
    sharo('わっ、ちゃんと順番があるんだ！\n「つながっていない」ってどういうこと？', { emote: 'question' }),
    cocoa('同じ種類の、となりと1つとばしに\n牌が無いことだよ！'),
    cocoa('字牌は同じ牌でしかそろわないよね。\nだからいちばん面子になりにくいの！'),
    chiya('数牌なら順子も作れるけれど、\n字牌は刻子だけですものね〜。', { face: 'smile' }),
    cocoa('数牌は、1と9なら順子の作り方が1通りだけ。\n（1・2・3や7・8・9だね！）'),
    cocoa('2と8は2通り、真ん中の3〜7は3通り作れるの！\nだから*真ん中に近い牌ほど大事*なんだよ！', { face: 'smile', emote: 'note' }),
    chino('……1と9は1通り、2と8は2通り、3〜7は3通り。\nすごく納得できる順番ですね。', { face: 'smile' }),
    cocoa('ありがちな失敗は、字牌を「なんとなく」残して\nつながる数牌を先に捨てちゃうこと！'),
    cocoa('だからこの手では、9のマンズより先に\n*字牌の北*から捨てるのが正解だよ！', { face: 'smile', emote: 'sparkle' }),
    three('hl', { codes: [] }),
    discard(0, 'z4'),
    cocoa('よしっ、じゃあ練習問題を2つやってみよう！'),

    // ---- 練習クイズ: あと何枚でテンパイ？ ----
    scene('prac1', onMat(cafeTable, [Q_RYAN])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [Q_RYAN] }),
    cocoa('1問め！　わかりやすく組に分けて並べたよ。\nこの13枚の手牌、あと何枚でテンパイかな？'),
    quiz(['あと1枚', '◎あと2枚', 'あと3枚'], [
      cocoa('もうできている面子は1つ、雀頭は1つ。\nあと1枚で面子になる2枚組が3つあるよ！\nテンパイにするには、そのうち何組そろえばいい？'),
    ]),
    cocoa('大正解！　あと2枚でテンパイの\n*リャンシャンテン*だよ！', { face: 'smile', emote: 'sparkle' }),
    chino('できている面子と2枚組を数えると、\nあと何枚かすぐ分かりますね。', { face: 'smile' }),

    // ---- 練習1: 牌えらび(孤立牌の順) ----
    cocoa('お次は卓で実践！　14枚からどれを捨てる？'),
    ...fieldHand(PRAC_1_13, 'z4', 'm1', [draw(2), discard(2, 'z3'), draw(3), discard(3, 's1')]),
    cocoa('北を引いて14枚になったよ。\nテンパイから遠ざからない牌で、先に捨てるのはどれ？'),
    pick('いちばん先に捨てる牌をえらんでね', ['z4'], [
      cocoa('つながっていない牌が2枚あるね。\n9マンズと北……順番は「字牌→1・9」だったよ！'),
    ]),
    discard(0, 'z4'),
    cocoa('ナイス一打！　北も9マンズもほしい牌は同じ16枚。\n字牌の北から先に手放すのがバッチリだよ！', { face: 'smile', emote: 'heart' }),
    rize('「北はつながらないから先に手放す」……\nフリー対局でココアが言ってたヒントと同じだな！'),
    cocoa('えへへ、そうだよ！　私のヒントの理由を\nどんどん明かしていくからね！', { face: 'smile', emote: 'note' }),

    // ---- ひと休み(新小物: ティッピーパン！) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ちょっと難しい言葉が続いたので、ここでひと休み。\nココアがお皿を運んできた。'),
    prop('tippybread'),
    cocoa('じゃじゃーん！　頭を使うと甘いものがほしいよね！\n私お手製の*ティッピーパン*、焼いておいたんだよ〜！', { face: 'smile', emote: 'sparkle', jump: true }),
    chiya('まあっ、まんまるでふわふわ〜！\nお耳までぷっくりしてて可愛いわね！', { face: 'smile', emote: 'heart' }),
    sharo('わ、わあ、すごい再現度……！\nでもこんなにそっくりだと、どこから食べればいいのか\nちょっと迷っちゃうわね……', { face: 'surprise', emote: 'sweat' }),
    hide('sharo'),
    show('chino', 'right', 'normal', 'right'),
    chino('……たしかにティッピーにそっくりです。\nちぎって食べるのは少し心が痛みますね。'),
    tippy('こらっ、わしを食べる気か！？'),
    chino('今のは気のせいです。'),
    cocoa('あははっ、中はふわふわクリーム入りだよ！\nいただきまーす！', { face: 'smile', emote: 'note' }),
    n('みんなでもぐもぐとティッピーパンをほおばり、\nほっと一息ついた。'),
    prop(null),
    hide('chino'),
    show('sharo', 'right', 'normal', 'right'),
    sharo('ふう、おいしかった！\nねえ{n}、後半へ行く前に1つだけ\n前半のおさらいをしていい？'),
    sharo('つながっていない数牌を捨てるとき、\n*2・8*と*3〜7*なら、どっちを先に捨てるんだった？'),
    quiz(['◎2・8', '3〜7', 'どちらでも同じ'], [
      sharo('真ん中の3〜7のほうが順子を3通り作れるから大事！\nはしに近いほうから先に捨てるのよ！'),
    ]),
    sharo('正解よ！　字牌→1・9→2・8→3〜7 の順ね！\n私もノートに大きく書いておいたわ！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    cocoa('よし、後半戦！\n今度は「2枚組がいっぱいあって迷うとき」の\n選び方だよ！', { face: 'smile', jump: true }),

    // ---- 後半: ターツ、かたまり5つ、場が変わると答えが変わる！ ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('taatsu', [...cafeTable, ...fieldHand(EX_B_13, 'z6', 'z1', [draw(2), discard(2, 'z3'), draw(3), discard(3, 's1')])]),
    ...fieldHand(EX_B_13, 'z6', 'z1', [draw(2), discard(2, 'z3'), draw(3), discard(3, 's1')]),
    cocoa('まず新しい言葉を1つだけ！\nあと1枚で面子になる2枚組のことを\n「[塔子|ターツ]」って呼ぶんだよ！'),
    term('taatsu'),
    cocoa('4・5の両面ターツはほしい牌が2種類8枚。\nカンチャンやペンチャンは1種類4枚だったよね！'),
    sharo('待ちの広さで習ったのと同じね！', { face: 'smile', emote: 'note' }),
    cocoa('そして大事な決まり！\nあがりの形は「4面子＋1雀頭」。\nだから*かたまりは5つあれば足りる*の！', { emote: 'sparkle' }),
    cocoa('（チートイツをねらうときはペアを7つ数えるから\n別だけどね！）'),
    rize('なるほど、4面子＋1雀頭で5つか！\nそれより多かったらどうするんだ？', { emote: 'question' }),
    cocoa('面子・ターツ・ペアを数えて*6つ*あったら、\n*いちばん弱い1つを手放す*んだよ！'),
    cocoa('この手牌を左から数えてみよう！\n①1・2マンズ　②5・6・7マンズ\n③4・5ピンズ　④7・8・9ピンズ……'),
    cocoa('⑤6・7ソーズ　⑥發のペア！\nほら、かたまりが*6つ*あるよ！', { face: 'smile' }),
    chino('1つ多いですね。\nいちばん弱いターツを手放せばいいんですか？'),
    cocoa('そのとおり！　どれが一番弱いかな？'),
    three('hl', { codes: ['m1', 'm2'] }),
    rize('ピンズ4・5とソーズ6・7は両面だが、\n左の1・2のマンズだけはペンチャンだな！'),
    cocoa('大正解！　1か2のマンズを捨ててペンチャンをやめれば\nほしい牌は3・6ピンズと5・8ソーズの*4種類16枚*！', { face: 'smile', emote: 'sparkle' }),
    cocoa('もし両面のほうをやめちゃうと、\nほしい牌が3種類12枚に減っちゃうんだよ。'),
    cocoa('ペンチャンを大事にして両面をこわしちゃうのは\nありがちな失敗だから、気をつけてね！'),
    three('hl', { codes: [] }),
    discard(0, 'm1'),
    cocoa('じゃあ、同じ形のかたまり6つで練習してみよう！'),
    ...fieldHand(PRAC_2_13, 'z5', 'z2', [draw(2), discard(2, 'z1'), draw(3), discard(3, 's1')]),
    cocoa('白がペアになって14枚、かたまりが6つになったよ。\nほしい牌がいちばん多く残るように、どれを捨てる？'),
    pick('いちばん弱いターツの牌をえらんでね', ['m2', 'm4'], [
      cocoa('3つのターツを比べてみて！\nピンズ3・4とソーズ7・8は両面。\nマンズ2・4は……カンチャンだよ！'),
    ]),
    cocoa('ばっちり！　2か4のマンズを捨てれば、\n2・5ピンズと6・9ソーズの*4種類16枚*が残るね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 場が変わると答えが変わる！ ----
    scene('fieldChange', [...cafeTable, ...fieldHand(EX_B_13, 'z6', 'z1', PONDS_EX_B, 'table')]),
    ...fieldHand(EX_B_13, 'z6', 'z1', PONDS_EX_B, 'table'),
    cocoa('……でもね！\nいつでも「両面を残せばいい」わけじゃないの！', { face: 'proud' }),
    sharo('えっ！？　さっき両面は8枚、ペンチャンは4枚って\n言ったじゃない！', { face: 'surprise', emote: 'bang' }),
    cocoa('ふふっ、卓のみんなの捨て牌を見てみて！'),
    three('pondHl', { seat: -1, codes: ['p3', 'p6'], label: '3と6のピンズが3枚ずつ！' }),
    chino('あっ……3のピンズも6のピンズも、\nもう捨て牌に*3枚ずつ*見えています。', { emote: 'bang' }),
    cocoa('そうなの！　手牌はさっきとまったく同じなのに、\n3ピンズも6ピンズも見えていないのは*あと1枚ずつ*！'),
    three('view', { name: 'hand' }),
    cocoa('ここでさっきと同じく1・2マンズを捨てると、\nほしい牌はピンズ3・6が1枚ずつと\nソーズ5・8が4枚ずつで、合計*10枚*！'),
    cocoa('でも、4・5ピンズを捨てて両面をやめて、\n1・2マンズのペンチャンを残すと……'),
    cocoa('3マンズが4枚、ソーズ5・8が4枚ずつで\n合計*12枚*になるんだよ！！', { face: 'proud', emote: 'sparkle' }),
    rize('おおっ！　両面なのにペンチャンより少なくなって、\n答えがひっくり返ったぞ！！', { face: 'surprise', emote: 'bang' }),
    cocoa('これが5つめの決まり！\n*「弱い」は形ではなく、見えていない枚数で決まる*！'),
    three('pondHl', { seat: -1, codes: [] }),
    cocoa('それじゃあ、さっきの練習と同じ手で\n場が変わったバージョンに挑戦しよう！'),
    ...fieldHand(PRAC_2_13, 'z5', 'z2', PONDS_PRAC_2, 'table'),
    three('pondHl', { seat: -1, codes: ['p2', 'p5'], label: '2と5のピンズが3枚ずつ' }),
    cocoa('さっきとまったく同じ手牌だけど、\n捨て牌に*2のピンズ*と*5のピンズ*が3枚ずつ見えてるよ！'),
    three('view', { name: 'hand' }),
    cocoa('今度はいちばん多く残るように、どれを捨てる？'),
    pick('見えていない枚数が多いほうを残そう', ['p3', 'p4'], [
      cocoa('2と5のピンズは、見えていないのが1枚ずつだけ！\n3・4ピンズをやめて、2・4マンズを残すと……？'),
    ]),
    three('pondHl', { seat: -1, codes: [] }),
    cocoa('大正解ーっ！！　3か4のピンズを捨てれば12枚！\n同じ手牌でも、見えている牌で答えが変わるんだね！', { face: 'smile', emote: 'sparkle', jump: true }),
    chiya('自分の手だけじゃなく、みんなの捨て牌にも\n目を配るのが大事なのね〜。', { face: 'smile', emote: 'note' }),

    // ---- ドラの残し方 ----
    scene('dora', [...cafeTable, ...fieldHand(PRAC_3_13, 's8', 'm8', [draw(2), discard(2, 'z1'), draw(3), discard(3, 'z3')], 'dora')]),
    ...fieldHand(PRAC_3_13, 's8', 'm8', [draw(2), discard(2, 'z1'), draw(3), discard(3, 'z3')], 'dora'),
    cocoa('最後に6つめの決まり！\nほしい牌の数が同じくらいなら――\n*ドラ・赤ドラ・役牌のペアを残す*んだよ！'),
    cocoa('ドラ表示を見てね！　めくれているのは8のマンズ。\nだから今回のドラは*9のマンズ*だよ！'),
    three('view', { name: 'hand' }),
    cocoa('じゃあ練習！　この14枚の手牌、\nドラは9のマンズだよ。どれを捨てる？'),
    pick('ドラを残して捨てる牌をえらんでね', ['p1'], [
      cocoa('つながっていない端の牌が2枚あるよ。\n9のマンズと1のピンズ、ドラはどっちだったかな？'),
    ]),
    discard(0, 'p1'),
    cocoa('お見事！　9のマンズも1のピンズも端の牌だけど、\nドラの9マンズを残して1ピンズを切るのがバッチリ！', { face: 'smile', emote: 'heart' }),
    cocoa('ただし注意点！\nドラを捨てたほうが*ほしい牌がはっきり多い*なら、\nドラでも思いきって捨てていいんだよ！'),
    cocoa('特に1枚だけの字牌のドラは、\nイーシャンテンになったら手放そうね！\n最後まで抱えこむのはありがちな失敗だよ。'),
    sharo('「もったいない！」ってずっと持ってて\nテンパイを逃すこと、私よくやっちゃってたわ……', { emote: 'sweat' }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeTable, [TEST_2])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_2] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nみんなにも1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    chino('第1問です。\nあと1枚でテンパイになる状態を\n何と呼ぶでしょう？'),
    quiz(['リャンシャンテン', '◎イーシャンテン', 'ターツ'], [
      chino('テンパイの1つ前の状態です。\n数字の「1」はイーと読みましたね。'),
    ]),
    chino('正解です。イーシャンテン、\nこれからもよく出てくる言葉ですね。', { face: 'smile', emote: 'sparkle' }),
    rize('第2問だ！　ドラは手牌に無いぞ。\nこの14枚から、いちばん先に捨てる牌はどれだ？'),
    pick('いちばん先に捨てる牌をえらんでね', ['z3'], [
      rize('つながっていない牌が2枚あるな。\n1のピンズと西……順番は「字牌 → 1・9」だぞ！'),
    ]),
    rize('よし、文句なしだ！\nまずは孤立した字牌の西からだな！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_3] }),
    chiya('第3問よ〜。かたまりが6つあるわね。\nほかに見えている牌は無いとして、どれを捨てるかしら？'),
    pick('いちばん弱いターツの牌をえらんでね', ['s8', 's9'], [
      chiya('マンズ3・4とピンズ5・6は両面ね。\nソーズの8・9ははしのペンチャンよ〜。'),
    ]),
    chiya('うふふ、大正解！　8か9のソーズを手放せば\n両面が2つ残って16枚になるわね。', { face: 'smile', emote: 'heart' }),
    sharo('ラスト、第4問よ！\n1枚だけの字牌のドラがあるわ。\nイーシャンテンでほしい牌が減るなら、どうする？'),
    quiz(['ずっと持ちつづける', '◎思いきって捨てる', '両面をこわして残す'], [
      sharo('1枚だけの字牌のドラを最後まで抱えるのは\nありがちな失敗だったわよね！'),
    ]),
    sharo('完璧ね！　あがりに近づくほうを優先するのよ！', { face: 'proud', emote: 'sparkle' }),
    se('fanfare'),
    cocoa('全問クリアーっ！！\nいらない牌の選び方、もうバッチリだよ！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatome,
    scene('matome', cafeMatome),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '応用1', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\nまず今日の*合言葉*をもう一回！', { face: 'smile', jump: true }),
    cocoa('*「ほしい牌が、いちばん多く残るように捨てる」*！', { face: 'proud', emote: 'sparkle' }),
    chino('テンパイまであと何枚かが「シャンテン」。\nあと1枚でテンパイが「イーシャンテン」でした。'),
    rize('つながっていない牌は、\n*字牌→1・9→2・8→3〜7*の順に捨てるんだな。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('あと1枚で面子になる2枚組が「ターツ」。\nかたまりが6つあったら、いちばん弱い1つを手放すわ！'),
    chiya('そして強さは形だけじゃなく、*見えていない枚数*で\n決まるのよね。同じくらいならドラや役牌ペアを残すわ！'),

    // ---- 次回へ ----
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    scene('end', cafeEnd),
    chino('手づくりの迷いがずいぶん減りそうです。\n……ただ、相手からリーチが来たときのことも\nもっと知りたいですね。', { face: 'smile' }),
    cocoa('おっ、チノちゃんナイスパス！！\n次回はまさに*「守り方」*だよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    sharo('フリー対局でリーチされると、いつも何を出せばいいか\nパニックになっちゃうから助かるわ〜！', { face: 'smile', emote: 'note' }),
    cocoa('フリテンを活かして安全に守るコツを\nたっぷり教えるから、楽しみにしててね！', { face: 'smile', emote: 'heart' }),
    n('次回、『守り方』につづく。'),
  ],
};
