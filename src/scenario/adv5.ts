// 応用5 リーチの力と、最後の局。前半: 一発・裏ドラ・ダマ・待ち選び・連荘・本場・残ったリーチ棒。後半: オーラスの点差計算・ダマに理由がある場面・手助けなしの締めの一局。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// 合言葉: 「門前でテンパイしたら、まずリーチ。最後の局は点差から数える」
// この章で初めて出す用語(term): 一発、裏ドラ、連荘、本場、オーラス
// 用語集に添える用語(extraTerms): ダマ、供託、直撃
//
// 手牌・向聴数・点数はすべて @kobalab/majiang-core (東場・子・0本場・裏ドラなし)で確かめてある:
//   PRAC_1 (リーチする？): m234567 p456 s2278 + z4 → z4切りで s6,s9 待ち(8枚) → リーチする
//   PRAC_2 (待ち選び): m234679 p456 s2267 + s8 → m9切りで m5,m8(8枚)、m6切りで m8(4枚) → m9
//   EX_OORASU (東4局・0本場・親4位千夜): チノ33000 / 自分27000 / リゼ22000 / 千夜18000 (差6000)
//     手 m234567 p345 s34 s66 (待ち s2,s5): リーチ・タンヤオ・ピンフ ロン3翻3900 / ツモ4翻5200(子1300・親2600) / 赤5pロン4翻7700
//   EX_DAMA (東4局・0本場・自分1位): 自分34000 / チノ30000 / リゼ20000 / 千夜16000
//     手 m345678 p234 s56 s77 (待ち s4,s7): ダマ タンヤオ・ピンフ 2翻2000 / リーチ3翻3900
//   PRAC_OORASU (東4局・0本場・親3位リゼ): チノ36000 / 自分27000 / リゼ20000 / 千夜17000 (差9000)
//     手D m345678 p234 s56 s77 (ロン3翻3900) / 手E m340678 p234 s56 s77 (ロン4翻7700 / ツモ5翻満貫 子2000・親4000)
//   FINAL (締めの一局・東4局・0本場・親リゼ・ドラ表示z1=ドラ南): チノ34000 / 自分26000 / リゼ22000 / 千夜18000
//     序盤 m2349 p34078 s4588 + z4 → z4切り(自分は北家なので北は役牌だが、1枚だけ。「ココアに聞く」も北をすすめる)
//     中盤 千夜リーチ(z6,m9,s1,z3,p2,m7・千夜17000・場リーチ棒1本)、自分 z6 ツモ → z6(現物)切りで攻める
//       それまでに自分が引いて捨てる牌(z5,z3,p1,z7)は、どれも手が進まない牌(p9 を引くと m9 切りでテンパイできてしまうので使わない)
//     勝負どころ p6 ツモ → m9(現物)切りリーチ(s3,s6待ち)。ロン4翻7700+1000=34700 / ツモ5翻満貫+1000=35000対チノ32000 → 逆転！
//       リーチの次の番は m1 を引いて捨てる(一発なし)。その次の番に s3 をツモ。リーチ・ツモ・ピンフ・タンヤオ・赤ドラの5翻(一発が付くと6翻の跳満になり、点数が変わる)
//       裏ドラ表示は m5(裏ドラ m6。手に無い)
//   真ん中のリーチ棒の数(×N)は、リーチのたびに1つ増え、あがった人がもらうと減る(field.ts)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, seatMarks, sharo, show, term, three, tippy, wait } from '../script';

const PRAC_1_13 = ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'p4', 'p5', 'p6', 's2', 's2', 's7', 's8'];
const PRAC_2_13 = ['m2', 'm3', 'm4', 'm6', 'm7', 'm9', 'p4', 'p5', 'p6', 's2', 's2', 's6', 's7'];
const EX_OORASU_13 = ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'p3', 'p4', 'p5', 's3', 's4', 's6', 's6'];
const EX_OORASU_AKA = ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'p3', 'p4', 'p0', 's3', 's4', 's6', 's6'];
const HAND_D_13 = ['m3', 'm4', 'm5', 'm6', 'm7', 'm8', 'p2', 'p3', 'p4', 's5', 's6', 's7', 's7'];
const HAND_E_13 = ['m3', 'm4', 'm0', 'm6', 'm7', 'm8', 'p2', 'p3', 'p4', 's5', 's6', 's7', 's7'];
const FINAL_13 = ['m2', 'm3', 'm4', 'm9', 'p3', 'p4', 'p0', 'p7', 'p8', 's4', 's5', 's8', 's8'];

/** 席の風: W_TOP は向かい(2)が親、W_RIGHT は右(1)が親 */
const W_TOP = [2, 3, 0, 1];
const W_RIGHT = [3, 0, 1, 2];
const MEMBERS_A: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];
const MEMBERS_B: [Who, Who, Who] = ['rize', 'chiya', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

const cafeTable: Cmd[] = [show('chino', 'left'), show('cocoa', 'center', 'smile'), show('rize', 'right')];
const cafeBreak: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];
const cafeMatome: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'proud')];
const cafeEnd: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

/** リーチの力の卓(裏ドラの見本のあと、練習の前にもう一度作り直す。裏ドラをかくすため) */
const RIICHI_BOARD: Cmd[] = [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W_TOP, turn: 0, members: MEMBERS_A },
  three('deal', { hand: PRAC_1_13, dealer: 2 }),
  three('dora', { code: 'm1' }),
  draw(0, 'z4'),
  three('view', { name: 'hand' }),
];

/** 締めの一局: 序盤(親リゼ→千夜→チノの1巡目後、自分が北を引いた14枚) */
const FINAL_BASE: Cmd[] = [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東4局', honba: 0, kyotaku: 0 }),
  { t: 'seats', on: true, winds: W_RIGHT, turn: 0, members: MEMBERS_B },
  three('scores', { values: [26000, 22000, 18000, 34000] }),
  three('deal', { hand: FINAL_13, dealer: 1 }),
  three('dora', { code: 'z1' }),
  draw(1), discard(1, 'z1'),
  draw(2), discard(2, 'z6'),
  draw(3), discard(3, 'p1'),
  draw(0, 'z4'),
];

/** 締めの一局: 自分が北を切ってから、千夜が6枚目でリーチして自分が發を引いた場面まで */
const FINAL_MID_MOVES: Cmd[] = [
  discard(0, 'z4'),
  draw(1), discard(1, 'm1'), draw(2), discard(2, 'm9'), draw(3), discard(3, 's9'),
  draw(0, 'z5'), discard(0, 'z5'),
  draw(1), discard(1, 'z2'), draw(2), discard(2, 's1'), draw(3), discard(3, 'z7'),
  draw(0, 'z3'), discard(0, 'z3'),
  draw(1), discard(1, 's1'), draw(2), discard(2, 'z3'), draw(3), discard(3, 'm1'),
  draw(0, 'p1'), discard(0, 'p1'),
  draw(1), discard(1, 'z5'), draw(2), discard(2, 'p2'), draw(3), discard(3, 'z4'),
  draw(0, 'z7'), discard(0, 'z7'),
  draw(1), discard(1, 'z2'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'm7'),
  draw(3), discard(3, 'm9'),
  draw(0, 'z6'),
];

const setupOorasu = (
  hand13: string[],
  scores: number[],
  winds: number[],
  dealer: number,
  view: 'table' | 'hand' | 'center' = 'center',
): Cmd[] => [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東4局', honba: 0, kyotaku: 0 }),
  { t: 'seats', on: true, winds, turn: 0, members: MEMBERS_B },
  three('scores', { values: scores }),
  three('deal', { hand: hand13, dealer }),
  three('dora', { code: 'z1' }),
  three('view', { name: view }),
];

export const adv5: Chapter = {
  id: 'adv5',
  title: '応用5　リーチの力と、最後の局',
  group: 'adv',
  extraTerms: ['dama', 'kyotaku', 'chokugeki'],
  script: [
    // ---- 導入 ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '応用5', main: 'リーチの力と、最後の局' },
    n('閉店後のラビットハウス。\nいよいよ応用編も最後の授業を迎えた。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'smile', 'left'),
    show('sharo', 'right', 'proud', 'right'),
    cocoa('いよいよ今日が応用編のラスト！！\nテーマは*「リーチの力と、最後の局」*だよーーっ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    sharo('ここまで4回、すごく実戦的で勉強になったわ！\nフリー対局でも「あ、ここで習ったやつだ！」って\n思う場面がいっぱい増えたのよ！', { face: 'smile', emote: 'note' }),
    chino('私も、フリー対局で出てくる「一発」や「本場」の意味が\nずっと気になっていたので、楽しみです。', { face: 'smile' }),
    cocoa('ふふっ、今日はそれをぜんぶスッキリさせるよ！\n今日の*合言葉*はこれ！'),
    cocoa('*「門前でテンパイしたら、まずリーチ。*\n*最後の局は点差から数える」*！', { face: 'proud', emote: 'sparkle' }),
    sharo('わっ、なんだか盛りだくさんね！', { emote: 'sparkle' }),
    cocoa('覚えることが多いから、\n前半は「リーチと対局のつづき方」、\nひと休みして後半は「最後の局」に分けるね！'),
    cocoa('そしてラストには、ヒントなしの*「締めの一局」*に\n挑戦してもらうよ！', { face: 'smile', emote: 'heart' }),
    choice(
      ['よし、最後までやりきろう！', [cocoa('いい返事っ！　先生も気合いを入れて\nとっておきの話を全部おしえるよ！', { face: 'smile', emote: 'sparkle', jump: true })]],
      ['締めの一局、ちょっと緊張するな', [chino('今まで習ったことをそのまま使えば大丈夫です。\n落ち着いて一緒に仕上げましょう。', { face: 'smile', emote: 'note' })]],
    ),
    hide('sharo'),
    show('rize', 'right', 'normal', 'right'),
    cocoa('まずは前半！　私がだーいすきなリーチの\n隠れた力から見てみよう！', { face: 'smile' }),

    // ---- 前半①: リーチのおまけ2つ(一発・裏ドラ)と待ち選び ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('riichiPower', [...cafeTable, ...RIICHI_BOARD]),
    ...RIICHI_BOARD,
    cocoa('リーチは1翻の役になるだけじゃないの！\n実はね――*リーチには、おまけが2つある*んだよ！', { face: 'proud', emote: 'sparkle' }),
    cocoa('おまけの1つめは「[一発|イッパツ]」！\nリーチしてから*1巡のうちにあがる*と、\nそれだけで*1翻*ふえるんだよ！'),
    term('ippatsu'),
    cocoa('ただし、その1巡のあいだにだれかが\nポン・チー・カンで鳴くと、一発は消えちゃうからね！'),
    rize('おおっ！　リーチしてすぐあがると\n自動で1翻も上乗せされるのか！　それは大きいな！', { face: 'surprise', emote: 'bang' }),
    cocoa('そしておまけの2つめ――*これが最高にワクワクするの*！\nドラ表示を見ててね！'),
    three('view', { name: 'dora' }),
    cocoa('リーチしてあがると、なんと……\n*ドラ表示の下に隠れている牌*もめくれるんだよ！！'),
    three('uradora', { code: 's1' }),
    cocoa('じゃじゃーん！　これが「[裏|うら]ドラ」！！\n下の牌が1ソーズだから、2ソーズが裏ドラになるの！', { face: 'smile', emote: 'sparkle', jump: true }),
    term('uradora'),
    chiya('まあっ！　さっきの手牌に2のソーズが2枚あったから、\n一気にドラが2翻も増えるのね！　ロマンあふれるわ〜！', { face: 'smile', emote: 'heart' }),
    cocoa('でしょでしょ！？　一発と裏ドラがつくのは\n*リーチした人だけの特権*なの！'),
    three('view', { name: 'hand' }),
    cocoa('だから合言葉の前半――\n*「門前でテンパイしたら、まずリーチ」*だよ！'),
    cocoa('リーチせずに待つことは「ダマ」って呼ぶの。\n「ダマテン」とも言うよ。\n役が無い手だと、ダマではロンできないからね！'),
    chino('ツモならメンゼンツモが付きますけれど、\nリーチしたほうが点数もお得なんですね。'),
    cocoa('そう！　ダマにも理由がある特別な場面は、\n後半で1つだけ見せるからね！'),
    cocoa('それから、テンパイのときに待ちを選べるなら\n前に習ったとおり*見えていない枚数が多いほう*にしよう！'),
    sharo('待ちの牌がもう全部見えていたり、\nフリテンになる待ちは避けるのよね！', { face: 'smile', emote: 'note' }),
    cocoa('そのとおり！　リーチできない3つの条件もおさらい！\n①鳴いている　②持ち点が1000点より少ない\n③山の「残り」が4枚より少ない、の3つだよ！'),
    cocoa('じゃあここで練習！\n卓を作り直して、裏ドラはかくしておくね。\n本当は、あがるまで見えないんだよ！'),
    ...RIICHI_BOARD,
    cocoa('手牌はさっきと同じ14枚。\n北を捨てれば6・9ソーズ待ちの8枚でテンパイだよ！\nリーチする？'),
    quiz(['◎リーチする', 'リーチしない'], [
      cocoa('門前で8枚待ちのいいテンパイ！\n一発も裏ドラもねらえるから……？'),
    ]),
    cocoa('大正解！　こわがらずに自信を持って*リーチ*しよう！', { face: 'smile', emote: 'sparkle' }),

    // ---- 練習2: 待ちが多くなる捨て牌は？ ----
    scene('pracWait', [
      ...cafeTable,
      three('fieldPrep'),
      { t: 'mode3d', on: true },
      three('field', { round: '東1局' }),
      { t: 'seats', on: true, winds: W_TOP, turn: 0, members: MEMBERS_A },
      three('deal', { hand: PRAC_2_13, dealer: 2 }),
      three('dora', { code: 'z1' }),
      draw(0, 's8'),
      three('view', { name: 'hand' }),
    ]),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W_TOP, turn: 0, members: MEMBERS_A },
    three('deal', { hand: PRAC_2_13, dealer: 2 }),
    three('dora', { code: 'z1' }),
    draw(0, 's8'),
    three('view', { name: 'hand' }),
    cocoa('2問め！　8のソーズを引いて14枚になったよ。\n1枚捨ててテンパイにするとき、\n*待ちが多くなる捨て牌*はどれかな？'),
    pick('待ちが多くなる捨て牌をえらんでね', ['m9'], [
      cocoa('マンズの6・7・9を見て！\n6を捨てると8だけの4枚、9を捨てると……？'),
    ]),
    discard(0, 'm9'),
    cocoa('お見事！！　*9のマンズ*を捨てれば\n5・8のマンズ待ちの*8枚*になるね！', { face: 'smile', emote: 'heart' }),

    // ---- 前半②: 対局のつづき方(連荘・本場・残ったリーチ棒) ----
    scene('honba', [
      ...cafeTable,
      three('fieldPrep'),
      { t: 'mode3d', on: true },
      three('field', { round: '東1局', honba: 0, kyotaku: 0 }),
      { t: 'seats', on: true, winds: W_TOP, turn: null, members: MEMBERS_A },
      three('deal', { hand: PRAC_1_13, dealer: 2 }),
      three('dora', { code: 'm1' }),
      three('view', { name: 'center' }),
    ]),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局', honba: 0, kyotaku: 0 }),
    { t: 'seats', on: true, winds: W_TOP, turn: null, members: MEMBERS_A },
    three('deal', { hand: PRAC_1_13, dealer: 2 }),
    three('dora', { code: 'm1' }),
    three('view', { name: 'center' }),
    cocoa('前半のもう1つは、*「対局のつづき方」*！\n卓の真ん中の表示を見てみて！'),
    chino('「0本場」と、リーチ棒の絵の横に「×0」が\n出ていますね。フリー対局でよく見かけます。'),
    cocoa('まず前に習った、親があがるか流局で親がテンパイなら\n次も同じ人が親を続けること――\nこれを「[連荘|レンチャン]」って呼ぶんだよ！'),
    term('renchan'),
    three('round', { text: '東1局', honba: 1, kyotaku: 0 }),
    cocoa('そして、*親が続いたとき*と*流局したとき*に\n1つずつ増えていくのが「[本場|ホンバ]」なの！\n子があがると、また*0本場*に戻るよ！'),
    term('honba'),
    three('round', { text: '東1局', honba: 2, kyotaku: 1 }),
    cocoa('本場が増えるとね――あがった人は、\n*1本場につき300点多くもらえる*んだよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('ロンなら捨てた人が300点多く払うの。\nツモなら、ほかの3人が100点ずつ多く払うよ！'),
    rize('なるほど、2本場なら600点も増えるのか！\n親で連荘すると、どんどん点数が増えていくな！', { face: 'proud' }),
    cocoa('そして右にあるリーチ棒のマーク！\n*流局したときのリーチ棒は、そのまま場に残る*の！'),
    cocoa('場に出ているリーチ棒のことは、\n「[供託|キョウタク]」とも言うよ。'),
    cocoa('残ったリーチ棒は、*次にあがった人がもらえる*んだよ！\n対局が終わるときに残っていたら、1位がもらうよ。'),
    cocoa('よし、本場の確認クイズを2問！\n真ん中の表示は、いったん0本場にもどすね。'),
    three('round', { text: '東1局', honba: 0, kyotaku: 0 }),
    cocoa('ここから、親が*2回続けてあがった*よ。\nいまは何本場かな？'),
    quiz(['1本場', '◎2本場', '3本場'], [
      cocoa('最初は0本場。親が続くたびに1つずつ増えるから\n2回続いたあとは……？'),
    ]),
    three('round', { text: '東1局', honba: 2, kyotaku: 0 }),
    cocoa('ばっちり！　*2本場*だね！', { face: 'smile', emote: 'note' }),
    cocoa('続けてもう1問！　場にリーチ棒は無いよ。\n*2本場*で、子が*3900点*の手をロンしたら、\nもらえるのは全部で何点かな？'),
    quiz(['3900点', '4200点', '◎4500点'], [
      cocoa('1本場につき300点多くもらえるよ！\n2本場だから、3900点に300点が2つ分で……？'),
    ]),
    cocoa('大正解ーっ！！\n3900点＋600点で*4500点*だよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- ひと休み(新小物: ラビットハウスのショートケーキ！) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('前半だけで盛りだくさん。ここでひと休み。\nチノがみんなにケーキを運んできた。'),
    prop('cake'),
    chino('糖分補給に、苺のショートケーキをどうぞ。\n後半は点数の話になりますから。', { face: 'smile', emote: 'note' }),
    cocoa('わあ〜っ、真っ赤な苺のショートケーキだ！！\nチノちゃん、気が利くね〜！　さすが私の妹っ！', { face: 'smile', emote: 'heart', jump: true }),
    chino('妹じゃないです。'),
    sharo('あはは、いつものやりとりね！\n……でも一発に裏ドラに本場、\nフリー対局で気になってたことが全部つながったわ！', { face: 'smile', emote: 'sparkle' }),
    n('甘いショートケーキを食べて、\n頭もすっかり元気になった。'),
    prop(null),
    cocoa('さあ、いよいよ後半！\n試合の勝ち負けを決める*「最後の局」*の戦い方だよ！', { face: 'proud', jump: true }),

    // ---- 後半①: オーラスの点差計算 ＆ ダマの例 ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('oorasu', [...cafeTable, ...setupOorasu(EX_OORASU_13, [27000, 22000, 18000, 33000], W_TOP, 2, 'center')]),
    ...setupOorasu(EX_OORASU_13, [27000, 22000, 18000, 33000], W_TOP, 2, 'center'),
    cocoa('試合のいちばん最後の局、東風戦なら東4局のことを\n「オーラス」って呼ぶんだよ！'),
    term('oorasu'),
    cocoa('オーラスでいちばん大事なのは、*点差から数えること*！\nだれからあがるかで、ちぢまる差が違うの！'),
    sharo('えっ、同じ点数の手でも、\nだれからあがるかで違うの！？', { face: 'surprise', emote: 'question' }),
    cocoa('そう！　まず①*1位から直接ロン*！\n自分が増えて、1位が同じだけ減るから、\n*ロンの点数の2倍*ちぢまるよ！'),
    cocoa('1位から直接ロンすることは、\n「[直撃|チョクゲキ]」とも言うんだよ。'),
    cocoa('②*ほかの人からロン*のときは、\n増えるのは自分だけ。\nちぢまるのは*ロンの点数のぶんだけ*だよ！'),
    cocoa('③*ツモ*のときは、1位も点数を払うよね。\nちぢまるのは*もらった点数＋1位が払ったぶん*！'),
    cocoa('ツモは、親が子の2倍払うんだったね。\n1位が親なら、そのぶん大きくちぢまるよ！'),
    rize('1位から直撃すると、一気に2倍ちぢまるのか！\nそれは覚えておかないとな！', { face: 'proud' }),
    cocoa('そしてコツは、*「何点要るか」じゃなく*\n*「この手で足りるか」*を数えること！'),
    cocoa('自分の手を見て、いま見えている翻だけを数えるよ。\nリーチする前に考えるときは、\n一発と裏ドラはあてにしないでね！'),
    chino('たしかに、裏ドラ頼みで計算するのは危険ですね。'),
    cocoa('例を見てみよう！　東4局、0本場、リーチ棒なし。\n親は4位の千夜ちゃんで、18000点だよ。'),
    cocoa('1位のチノちゃんは*33000点*、\n2位の{n}は*27000点*。\n1位との差は*6000点*だね！'),
    three('view', { name: 'hand' }),
    cocoa('2・5ソーズ待ちでリーチしたとするね。\nあがれば自分のリーチ棒は戻ってくるよ！\nリーチ・タンヤオ・ピンフ。ロンは*3翻3900点*！'),
    cocoa('ツモならメンゼンツモが付いて*4翻5200点*！\n子が1300点ずつ、親が2600点払うよ。'),
    chiya('6000点差ね。3900点のロンで逆転できるのは、\nだれからあがったときかしら？', { face: 'smile', emote: 'note' }),
    quiz(['だれからでも', '◎1位のチノからだけ', '逆転はできない'], [
      cocoa('自分は3900点増えて30900点だよ。\n33000点のチノちゃんの点も減るのは\nだれからロンしたときかな？'),
    ]),
    cocoa('①1位のチノちゃんから3900点をロン→\n30900 対 29100 で*逆転*！！', { face: 'smile', emote: 'sparkle' }),
    cocoa('②3位リゼちゃんや4位千夜ちゃんからロン→\n30900 対 33000 で*届かない*！'),
    cocoa('③ツモで5200点、チノちゃんは1300点払う→\n32200 対 31700 で*逆転*！！'),
    ...setupOorasu(EX_OORASU_AKA, [27000, 22000, 18000, 33000], W_TOP, 2, 'hand'),
    three('hl', { codes: ['p0'] }),
    cocoa('さらに、もし5ピンズが*赤いドラ*なら4翻7700点！\n3位や4位からロンしても\n34700 対 33000 で*逆転*だよ！', { face: 'proud', emote: 'sparkle' }),
    three('hl', { codes: [] }),
    rize('おおっ！　同じ3900点でも、1位からなら足りて、\nほかの人からじゃ足りないんだな！'),
    rize('足りないと分かったら、\nほかの人からは見逃す手もあるわけか！', { face: 'proud' }),
    cocoa('そう！　ただし気をつけて。リーチのあとに見逃すと\nその局はずっとフリテンだったよね。\nチノちゃんからも、もうロンできなくなるの！'),
    cocoa('だから見逃したあとは*ツモだけ*で勝負！\nこの例ならツモで逆転できるから、\n見逃す手にも理由があるんだよ。'),
    cocoa('もちろん、ここでロンして2位を守る手もあるよ。\n見逃したら、自分があがる前に\nほかの人があがっちゃうかもしれないからね！'),
    cocoa('ちなみに*流局でも順位が動く*よ！\nノーテン罰符は合計3000点。自分だけテンパイなら、\nノーテン3人との差が*4000点*ちぢまるの！'),

    // ---- リーチしない理由のある例(ダマ) ----
    scene('dama', [...cafeTable, ...setupOorasu(HAND_D_13, [34000, 20000, 16000, 30000], W_TOP, 2, 'center')]),
    ...setupOorasu(HAND_D_13, [34000, 20000, 16000, 30000], W_TOP, 2, 'center'),
    cocoa('お次は、自分が*1位*のときの戦い方！\n1位のときは、*安くても早くあがる*のが基本だよ！\n鳴いてOK！'),
    cocoa('ただし東風戦は、東4局が終わって誰も30000点に\n届いていないと延長になるから、\n*30000点以上の1位*で終わるのが勝ちだよ！'),
    sharo('なるほど、自分が30000点以上の1位なら\nさっとあがって終わらせちゃえばいいのね！', { face: 'smile', emote: 'note' }),
    cocoa('そう！　ここで前半で約束した、\n*リーチしないで「ダマ」にする場面*を見せるね！'),
    cocoa('東4局、0本場。\n{n}は*34000点の1位*！\n2位チノちゃんは30000点だよ。'),
    three('view', { name: 'hand' }),
    cocoa('手牌は4・7ソーズ待ちのテンパイ！\nタンヤオとピンフの2翻2000点があるから、\n*リーチしなくてもロンできる*よ！'),
    cocoa('さあ{n}！\nこの場面はリーチする？　しない？'),
    choice(
      ['リーチしないでダマにする', [cocoa('おっ、すごい読みだね！！\nこの場面なら*ダマ*にする立派な理由があるよ！', { face: 'smile', emote: 'sparkle' })]],
      ['リーチする！', [cocoa('基本どおりだね！　でもこの場面だけは\n*ダマ*にも大きな理由があるんだよ！', { face: 'smile', emote: 'note' })]],
    ),
    cocoa('ダマなら、だれからロンしてもツモでも1位で終わり！\nしかも2位からリーチが来ても、手を変えて守れるの！'),
    chino('リーチすると点数が上がるだけで、\nもう点数は要らないんですね。'),
    cocoa('1000点を出して手も変えられなくなるからね。\n*1位で、役があって、あがれば終わるときだけ*は\nダマにも理由があるって覚えておこう！'),
    cocoa('対局中に私に聞いてくれたときも、この場面なら\n「あがれば1位で終わり！　リーチはなしでいいよ。」\nって答えるよ！'),
    cocoa('でも「だれからあがれば逆転できるか」や、\n本場とリーチ棒までは、答えるときに数えていないの。\nそこは*自分で考える所*だよ！', { face: 'smile', emote: 'heart' }),

    // ---- 練習(後半・3問) ----
    scene('pracOorasu', [...cafeTable, ...setupOorasu(HAND_D_13, [27000, 20000, 17000, 36000], W_RIGHT, 1, 'center')]),
    ...setupOorasu(HAND_D_13, [27000, 20000, 17000, 36000], W_RIGHT, 1, 'center'),
    cocoa('じゃあオーラスの練習を3問！\n東4局、0本場、リーチ棒なし。\n親は3位のリゼちゃんだよ！'),
    cocoa('1位チノちゃんは*36000点*、\n2位の{n}は*27000点*。\n点差は*9000点*！'),
    three('view', { name: 'hand' }),
    cocoa('比べる手牌は2つ！\nまず*手D*：リーチ・タンヤオ・ピンフ！\nロンで3翻*3900点*だよ！'),
    ...setupOorasu(HAND_E_13, [27000, 20000, 17000, 36000], W_RIGHT, 1, 'hand'),
    three('hl', { codes: ['m0'] }),
    cocoa('次が*手E*：手Dの5のマンズが赤いドラ！\nロンで4翻*7700点*！　ツモなら5翻の*満貫*で、\n子が2000点ずつ、親が4000点払うよ！'),
    three('hl', { codes: [] }),
    cocoa('1問め！　1位のチノちゃんから*直接ロン*するよ。\n9000点差を逆転できるのは、どっちの手かな？'),
    quiz(['3900点の手D', '◎7700点の手E', 'どちらも届かない'], [
      cocoa('1位から直撃すると、ロンの点数の*2倍*ちぢまるよ！\n3900点の2倍は7800点。\nじゃあ7700点の2倍は……？'),
    ]),
    cocoa('大正解！　手Dは30900対32100で届かない。\n手Eなら*34700対28300*で逆転だよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('2問め！　その*7700点の手E*で、\n3位のリゼちゃんからロンしたらどうなる？'),
    quiz(['逆転できる', '◎届かない'], [
      cocoa('1位以外からロンすると、ロンの点数のぶんだけ！\n27000点に7700点を足すと……？'),
    ]),
    cocoa('ばっちり！　34700対36000で、\n1300点届かないんだね！', { face: 'smile', emote: 'note' }),
    cocoa('3問め！　じゃあ*手E*を、*ツモ*であがったらどうなる？'),
    quiz(['◎逆転できる', '届かない'], [
      cocoa('ツモは5翻の満貫、8000点で、\n1位チノちゃんも2000点払うよ！\n35000対34000になるね！'),
    ]),
    cocoa('お見事ーっ！！　*35000対34000*で見事逆転！！\n点差の数え方、もうバッチリだね！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- 締めの一局(手助けなし！) ----
    scene('finalGame', [...cafeTable, ...FINAL_BASE, three('view', { name: 'center' })]),
    ...FINAL_BASE,
    three('view', { name: 'center' }),
    cocoa('さあ、いよいよ応用編の総仕上げ――\n*手助けなしの「締めの一局」*だよ！！', { face: 'proud', emote: 'sparkle', jump: true }),
    cocoa('序盤の捨て牌 → 相手のリーチ → 最後の点差まで、\n同じ手牌のままヒントなしで決めてもらうね！'),
    cocoa('どれを選んでも先へ進むよ。\n自分なりの理由を考えて選んでみてね！'),
    rize('おおっ、腕が鳴るな！\n{n}、落ち着いていけよ！', { face: 'proud' }),
    cocoa('東4局、0本場。親は22000点のリゼちゃん。\n1位チノちゃん*34000点*、\n4位千夜ちゃん18000点だよ！'),
    cocoa('2位の{n}は*26000点*！\n1位との差は*8000点*、ドラは南だよ！'),
    three('view', { name: 'hand' }),
    cocoa('【場面1・序盤】北を引いて14枚になったよ。\nさあ、何を捨てる？'),
    choice(
      ['北を捨てる', [
        cocoa('ナイス一打！！　つながっていない字牌からだね！\n9マンズも同じ数だけど、字牌の北が先だったね！', { face: 'smile', emote: 'sparkle' }),
      ]],
      ['9のマンズを捨てる', [
        cocoa('ほしい牌の数は北と同じだね！\nただ、つながっていない字牌の北から先に切ると……', { face: 'smile', emote: 'note' }),
        cocoa('9マンズに7・8がくっつく可能性が残って\nもっとお得だよ！'),
      ]],
      ['4のソーズを捨てる', [
        cocoa('4・5の両面ターツをこわすとほしい牌が減っちゃうよ！\nまずはつながっていない字牌の北から手放そう！', { face: 'smile', emote: 'note' }),
      ]],
    ),
    cocoa('北は{n}の風で役牌だけど、1枚だけ。\nこの手なら、先に手放していいんだよ！'),
    cocoa('ここは北を切ったことにして、中盤へ進めるね！'),
    ...FINAL_MID_MOVES,
    three('view', { name: 'table' }),
    chiya('うふふ……待たせたわね。*リーチ*よ！', { face: 'proud', emote: 'sparkle' }),
    three('pondHl', { seat: 2, codes: ['z6', 'm9', 's1', 'z3', 'p2', 'm7'], label: '千夜の捨て牌' }),
    cocoa('【場面2・中盤】千夜ちゃんがリーチしてきたよ！\n千夜ちゃんは17000点に。\n*リーチ棒が1本*場に出たよ！'),
    cocoa('千夜ちゃんの捨て牌は\n發、9マンズ、1ソーズ、西、2ピンズ、7マンズ！'),
    three('pondHl', { seat: 2, codes: [] }),
    three('view', { name: 'hand' }),
    cocoa('{n}の番で*發*を引いたよ。\nさあ、攻める？　守る？'),
    choice(
      ['發を捨てて攻める', [
        cocoa('バッチリ！！　イーシャンテンで赤ドラもある高い手！', { face: 'smile', emote: 'sparkle' }),
        cocoa('發も9マンズも現物だから、\n發を切って安全に攻めよう！'),
      ]],
      ['9のマンズを捨てて攻める', [
        cocoa('攻める判断、いいね！　發も9マンズも現物だけど、\nつながりのない發から先に切っておけば……', { face: 'smile', emote: 'note' }),
        cocoa('あぶなくなったとき9マンズを残せて安心だよ！'),
      ]],
      ['守ってオリる', [
        cocoa('慎重だね！　でもここはイーシャンテンで\n赤ドラもある高い手だよ！', { face: 'smile', emote: 'note' }),
        cocoa('現物の發を捨てて安全に進められるから、\n攻めるチャンスだよ！'),
      ]],
    ),
    cocoa('ここは發を捨てて攻めたことにして進めるね！\nそして次の番――'),
    discard(0, 'z6'),
    draw(1), discard(1, 'z3'),
    draw(2), discard(2, 'z1'),
    draw(3), discard(3, 's1'),
    draw(0, 'p6'),
    cocoa('【場面3・勝負どころ】*6のピンズ*を引いた！！\n1枚捨てれば、テンパイにできるよ！', { face: 'smile', emote: 'bang' }),
    cocoa('{n}は26000点！\n1位のチノちゃんは34000点。\n場には千夜ちゃんのリーチ棒が1本あるよ。'),
    cocoa('さあ、最後の大勝負！　どうする？'),
    choice(
      ['9マンズを捨ててリーチ！', [
        cocoa('見事な決断ーーっ！！\n9マンズは千夜ちゃんの現物で、\n待ちは3・6のソーズになるよ！', { face: 'smile', emote: 'sparkle', jump: true }),
        cocoa('千夜ちゃんのリーチ棒1000点も合わせて、\nリーチすれば*だれからあがっても逆転*だよ！！'),
      ]],
      ['リーチせずダマで待つ', [
        cocoa('ダマだと3翻3900点＋リーチ棒1000点。\nチノちゃんから直撃なら逆転だけど、\n他からのロンやツモは届かないの！', { face: 'smile', emote: 'note' }),
        cocoa('ここはリーチして、だれからでも逆転ねらいが\nお得だよ！'),
      ]],
      ['守ってオリる', [
        cocoa('ここまで来て守るのも手だけど、\n現物の9マンズを切ってテンパイできるよ！', { face: 'smile', emote: 'note' }),
        cocoa('リーチすれば4翻7700点＋リーチ棒1000点で、\nだれからあがっても逆転の大チャンスだよ！'),
      ]],
    ),
    cocoa('9マンズを捨ててリーチなら――\nロン4翻7700点＋1000点で*34700点*！'),
    cocoa('ツモなら5翻満貫＋1000点で\n*35000対32000*、逆転だよ！'),
    cocoa('ここからは、私の見本で最後まで進めるね！\n9のマンズを横に置いて……追っかけリーチだ！！'),
    three('riichi', { seat: 0 }),
    discard(0, 'm9'),
    three('view', { name: 'table' }),
    draw(1), discard(1, 'p1'),
    draw(2), discard(2, 'p9'),
    draw(3), discard(3, 'm7'),
    three('view', { name: 'hand' }),
    draw(0, 'm1'),
    cocoa('引いたのは1のマンズ……あがり牌じゃないね。\nリーチのあとは、そのまま捨てるよ。\n*一発*はおあずけ！'),
    discard(0, 'm1'),
    three('view', { name: 'table' }),
    draw(1), discard(1, 'z7'),
    draw(2), discard(2, 's9'),
    draw(3), discard(3, 'p2'),
    three('view', { name: 'hand' }),
    draw(0, 's3'),
    cocoa('来たーーーーっ！！　*3のソーズ*！！\n見事なツモあがりだよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    turn(null),
    three('view', { name: 'dora' }),
    cocoa('リーチしてあがったから、裏ドラもめくるよ！'),
    three('uradora', { code: 'm5' }),
    cocoa('裏ドラ表示は5のマンズ。裏ドラは6のマンズ……\n手には無かったね！　それでも満貫だよ！'),
    three('view', { name: 'center' }),
    three('riichiBack', { seat: 0 }),
    three('riichiBack', { seat: 2, to: 0 }),
    three('scores', { values: [35000, 18000, 15000, 32000] }),
    se('fanfare'),
    chino('……お見事です、{n}。\nリーチ・ツモ・ピンフ・タンヤオ・赤ドラの満貫に\n千夜さんのリーチ棒で、きれいに逆転されました。', { face: 'smile', emote: 'sparkle' }),
    rize('序盤の捨て牌から押し引き、\n最後のオーラスの点差まで……\n全部つながった一局だったな！', { face: 'proud', emote: 'sparkle' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatome,
    scene('matome', cafeMatome),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '応用5', main: '今日のまとめ' },
    cocoa('長い授業、ほんとうにおつかれさま！！\n今日の*合言葉*をもう一回！', { face: 'smile', jump: true }),
    cocoa('*「門前でテンパイしたら、まずリーチ。*\n*最後の局は点差から数える」*！', { face: 'proud', emote: 'sparkle' }),
    chino('リーチのおまけは1巡以内であがる「[一発|イッパツ]」と、\nドラ表示の下をめくる「[裏|うら]ドラ」でした。'),
    rize('同じ人が親を続けるのが「[連荘|レンチャン]」。\n親が続いた回数と流局の回数が「[本場|ホンバ]」で、\n1本場につき300点多くもらえるんだな！'),
    cocoa('そして最後の局が「オーラス」！\n点差と自分の手の翻を比べて、だれからあがれば\n逆転できるか数えようね！', { face: 'smile', emote: 'note' }),

    // ---- 応用編エンディング ----
    hide('chino'),
    hide('rize'),
    show('chiya', 'left', 'smile', 'left'),
    show('sharo', 'right', 'smile', 'right'),
    scene('end', cafeEnd),
    prop('notebook', 'sharo'),
    sharo('わあ……2冊目のノートも、ついに最後まで\nびっしり埋まっちゃったわ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    prop(null),
    chiya('うふふ、いらない牌の選び方、守り方、押し引き、\n鳴きの判断、そしてリーチとオーラス……\n5つの合言葉がぜんぶそろったわね〜。', { face: 'smile', emote: 'heart' }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    chino('応用編をお願いして、本当によかったです。\nもう自分で考えて打つのが楽しくてたまりません。\n……ありがとうございました、*ココア先生*。', { face: 'smile', emote: 'heart' }),
    cocoa('えへへっ、こちらこそありがとう、チノちゃん！\nみんなと一緒に打てて、先生もすごく楽しかったよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    rize('よし{n}！\nこれで本当にどこへ出ても戦えるな！\n次は手加減なしの本気対局だぞ！', { face: 'proud', emote: 'sparkle' }),
    tippy('みんな立派になったのう！　わしも誇らしいわい！'),
    chino('今のは気のせいです。'),
    cocoa('さあ{n}！　これからはフリー対局で、\n補助を*「ひかえめ」*か*「なし」*にして打ってみてね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('自分の一打の理由を言えたら、もう一人前だよ！\nまたいつでもラビットハウスで勝負しようねっ！！', { face: 'proud', emote: 'heart', jump: true }),
    choice(
      ['よし、補助なしで打ってみる！', [cocoa('かっこいい〜っ！！\n応援してるからね、{n}！！', { face: 'smile', emote: 'sparkle', jump: true })]],
      ['ココア先生、本当にありがとう！', [cocoa('えへへ、どういたしまして！\nまたみんなで楽しく打とうねっ！！', { face: 'smile', emote: 'heart', jump: true })]],
    ),
    se('tiles'),
    n('5つの合言葉を胸に、ラビットハウスの卓へ。\n自分の判断で打つ麻雀の楽しみが、いま始まった。'),
  ],
};
