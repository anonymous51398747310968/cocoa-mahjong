// 応用2 守り方。オリる・現物・リーチ後に通った牌・字牌の見えている枚数・スジ(と片スジ/両面以外)・二人リーチ。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// 合言葉: 「リーチされたら、まずその人の捨て牌を見る」
// この章で初めて出す用語(term): オリる、現物、スジ、振り込む
// 用語集に添える用語(extraTerms): 安全牌
// まだ出さない用語: 押し引き、追っかけリーチ(応用3)、食い下がり(応用4)、一発、裏ドラ、連荘、本場、オーラス、ダマ、供託、直撃(応用5)
//
// 卓の捨て牌と手牌はすべて、同じ牌が4枚を超えないこと、意図しないリーチ後通過牌が混ざらないことを確かめてある:
//   EX (ココアリーチ: z2,m9,p1,s4,z5,m6 / リーチ後チノ: p5):
//     手牌14枚 m367 p245 s1567 z2667 (現物 m6,z2 / 通った p5 / 2枚見え字牌 z6 / スジ s1,s7,m3,p2 / 1枚字牌 z7 / 片側のみ p4 / 危険 s5,s6,m7)
//   PRAC_1 (リゼリーチ: z1,s9,p3,m5 / リーチ後通過なし): 手牌14枚 m2478 p2367 s24567 z7 → 現物は p3 のみ
//   PRAC_4 (チノリーチ: z1,p9,m2,s5 / リーチ後通過なし): 手牌14枚 m3467 p34678 s3468 z7 → 現物なし、スジは s8 のみ(p6は片側だけ)
//   PRAC_4B (同じ手で1巡あと。チノ: z1,p9,m2,s5,z4 / リーチ後にリゼ m3・ココア p1 が通る): リーチ後に通った m3 がぜったい安全(場が変わると答えが変わる練習)
//   DOUBLE_EX (ココア: m1,z2,p9,z5 / チノ: p1,s1,z2): 手牌14枚 m3467 p3467 s3467 z25 → 両方の現物は z2(南)
//   PRAC_5 (千夜: m1,p9,z7,m4 / チノ: s9,p1,z7): 手牌14枚 m1367 p34567 s3679 z7 → 両方の現物は z7(中)
//   TEST_4 (ココアリーチ: z1,m9,s1,p4 / リーチ後チノ: m6): 手牌14枚 m23678 p2368 s3568 z5 → リーチ後通過の m6 が絶対安全
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, sharo, show, term, three, wait } from '../script';

const EX_13 = ['m3', 'm6', 'm7', 'p4', 'p5', 's1', 's5', 's6', 's7', 'z2', 'z6', 'z6', 'z7'];
const PRAC_1_13 = ['m2', 'm4', 'm7', 'm8', 'p2', 'p3', 'p6', 'p7', 's2', 's4', 's6', 's7', 'z7'];
const PRAC_4_13 = ['m3', 'm4', 'm6', 'm7', 'p3', 'p4', 'p6', 'p7', 'p8', 's3', 's4', 's6', 's8'];
const DOUBLE_EX_13 = ['m3', 'm4', 'm6', 'p3', 'p4', 'p6', 'p7', 's3', 's4', 's6', 's7', 'z2', 'z5'];
const PRAC_5_13 = ['m1', 'm3', 'm6', 'm7', 'p3', 'p4', 'p6', 'p7', 's3', 's6', 's7', 's9', 'z7'];
const TEST_4_13 = ['m2', 'm3', 'm6', 'm7', 'p2', 'p3', 'p6', 'p8', 's3', 's5', 's6', 's8', 'z5'];

const W = [2, 3, 0, 1];
const MEMBERS_A: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];
const MEMBERS_B: [Who, Who, Who] = ['rize', 'chiya', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });

const cafeTable: Cmd[] = [show('chino', 'left'), show('cocoa', 'center', 'smile'), show('rize', 'right')];
const cafeBreak: Cmd[] = [show('chino', 'left', 'normal'), show('sharo', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeMatome: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];
const cafeEnd: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'proud')];

/** 例の卓: ココアが6枚目でリーチ(z2,m9,p1,s4,z5,m6)＋リーチ前に他家も捨てた状態 */
const EX_MOVES_BASE: Cmd[] = [
  draw(2), discard(2, 'z2'), draw(3), discard(3, 's9'), draw(1), discard(1, 'm2'),
  draw(2), discard(2, 'm9'), draw(3), discard(3, 'm1'), draw(1), discard(1, 's8'),
  draw(2), discard(2, 'p1'), draw(3), discard(3, 'p8'), draw(1), discard(1, 'z3'),
  draw(2), discard(2, 's4'), draw(3), discard(3, 'z1'), draw(1), discard(1, 'p9'),
  draw(2), discard(2, 'z5'), draw(3), discard(3, 's3'), draw(1), discard(1, 'm8'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'm6'),
];

/** 例の卓(リーチ後にチノが p5 を捨てて通った状態まで) */
const EX_MOVES_PASSED: Cmd[] = [
  ...EX_MOVES_BASE,
  draw(3), discard(3, 'p5'),
  draw(0, 'p2'),
];

/** 練習1: リゼがリーチ(z1,s9,p3,m5) */
const PRAC_1_MOVES: Cmd[] = [
  draw(2), discard(2, 'm1'), draw(3), discard(3, 'z4'), draw(1), discard(1, 'z1'),
  draw(2), discard(2, 's1'), draw(3), discard(3, 'p1'), draw(1), discard(1, 's9'),
  draw(2), discard(2, 'p9'), draw(3), discard(3, 'm9'), draw(1), discard(1, 'p3'),
  draw(1), three('riichi', { seat: 1 }), discard(1, 'm5'),
  draw(2), discard(2, 'z2'), draw(3), discard(3, 'z3'),
  draw(0, 's5'),
];

/** 練習4: チノがリーチ(z1,p9,m2,s5) */
const PRAC_4_MOVES: Cmd[] = [
  draw(2), discard(2, 'z4'), draw(3), discard(3, 'z1'), draw(1), discard(1, 'm9'),
  draw(2), discard(2, 'm1'), draw(3), discard(3, 'p9'), draw(1), discard(1, 's1'),
  draw(2), discard(2, 's9'), draw(3), discard(3, 'm2'), draw(1), discard(1, 'p1'),
  draw(3), three('riichi', { seat: 3 }), discard(3, 's5'),
  draw(0, 'z7'),
];

/** 練習4のつづき: 同じ手のまま、チノのリーチから1巡あと(リゼ m3、ココア p1 が通り、チノは z4 を引いて捨てた) */
const PRAC_4B_MOVES: Cmd[] = [
  ...PRAC_4_MOVES.slice(0, -1),
  draw(1), discard(1, 'm3'), draw(2), discard(2, 'p1'), draw(3), discard(3, 'z4'),
  draw(0, 'z7'),
];

/** 二人リーチの例: ココア(m1,z2,p9,z5) と チノ(p1,s1,z2) */
const DOUBLE_EX_MOVES: Cmd[] = [
  draw(2), discard(2, 'm1'), draw(3), discard(3, 'p1'), draw(1), discard(1, 'm9'),
  draw(2), discard(2, 'z2'), draw(3), discard(3, 's1'), draw(1), discard(1, 's9'),
  draw(2), discard(2, 'p9'), draw(1), discard(1, 'z4'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'z5'),
  draw(3), three('riichi', { seat: 3 }), discard(3, 'z2'),
  draw(0, 'm7'),
];

/** 練習5: 千夜(m1,p9,z7,m4) と チノ(s9,p1,z7) の二人リーチ */
const PRAC_5_MOVES: Cmd[] = [
  draw(2), discard(2, 'm1'), draw(3), discard(3, 's9'), draw(1), discard(1, 'z4'),
  draw(2), discard(2, 'p9'), draw(3), discard(3, 'p1'), draw(1), discard(1, 'm9'),
  draw(2), discard(2, 'z7'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'm4'),
  draw(3), three('riichi', { seat: 3 }), discard(3, 'z7'),
  draw(0, 'p5'),
];

/** テスト4: ココアがリーチ(z1,m9,s1,p4)、リーチ後にチノが m6 を捨てて通る */
const TEST_4_MOVES: Cmd[] = [
  draw(2), discard(2, 'z1'), draw(3), discard(3, 'p9'), draw(1), discard(1, 'm1'),
  draw(2), discard(2, 'm9'), draw(3), discard(3, 's9'), draw(1), discard(1, 'z4'),
  draw(2), discard(2, 's1'), draw(3), discard(3, 'p1'), draw(1), discard(1, 'z3'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'p4'),
  draw(3), discard(3, 'm6'),
  draw(0, 'm8'),
];

const setupField = (hand13: string[], doraInd: string, moves: Cmd[], view = 'table', members: [Who, Who, Who] = MEMBERS_A): Cmd[] => [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: 0, members },
  three('deal', { hand: hand13, dealer: 2 }),
  three('dora', { code: doraInd }),
  ...moves,
  three('view', { name: view }),
];

export const adv2: Chapter = {
  id: 'adv2',
  title: '応用2　守り方',
  group: 'adv',
  extraTerms: ['anzenpai'],
  script: [
    // ---- 導入 ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '応用2', main: '守り方' },
    n('閉店後のラビットハウス。\n5人が卓のまわりに集まり、前回のノートを開いている。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    show('sharo', 'right', 'normal', 'right'),
    chino('ココアさん。\n卒業対局や大会では、ココアさんのリーチに\n捨て牌を見て守るのがうまくいきました。'),
    chino('でも、同じ牌が手元に無いときや、\nほかの人がリーチしてきたときの守り方が\nまだよく分からないんです。'),
    cocoa('おっ、チノちゃんいいところに気がついたね！\n今日はまさに*「守り方」*の授業だよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    sharo('フリー対局でも、リーチされたとたん\n自分の捨てた牌でロンされちゃって……\nあれが一番ショックなのよね。', { face: 'trouble', emote: 'sweat' }),
    cocoa('自分の捨てた牌でロンされることを\n「[振|ふ]り[込|こ]む」って呼ぶんだよ！\n「[放銃|ホウジュウ]」って言うこともあるよ。'),
    term('furikomu'),
    cocoa('そして、あがりをあきらめて\n安全な牌だけを捨てることを「オリる」って言うの！'),
    term('oriru'),
    hide('sharo'),
    show('rize', 'right', 'normal', 'right'),
    rize('せっかくそろえかけた手をくずすのは\nもったいない気もするが……'),
    cocoa('そこが大事！　*守ると決めたら、手はこわしていい*の！\n半分だけ守ろうとして振り込むのが、\nいちばん損なんだよ！', { face: 'proud' }),
    cocoa('今日の*合言葉*はこれ！\n*「リーチされたら、まずその人の捨て牌を見る」*！', { face: 'smile', emote: 'sparkle' }),
    chino('前に習った「フリテン」のルールを\n自分の守りに活かすんですよね。'),
    cocoa('そう！　自分で捨てた牌ではロンできないから、\nリーチした人の捨て牌が最大のヒントになるんだよ！', { face: 'smile', emote: 'note' }),
    choice(
      ['振り込まないコツ、知りたい！', [cocoa('まかせてっ！　安全な順番を覚えれば\n落ち着いてオリられるようになるよ！', { face: 'smile', emote: 'heart', jump: true })]],
      ['手牌をこわすの、勇気がいるな……', [chino('でも振り込んで大きな点数を払うより\nずっとお得ですよ。一緒に覚えましょう。', { face: 'smile' })]],
    ),
    cocoa('それじゃあ卓で、安全な順番を1つずつ見ていこう！', { face: 'smile' }),

    // ---- ① 現物 と リーチ後に通った牌 ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('genbutsu', [...cafeTable, ...setupField(EX_13, 'm1', EX_MOVES_BASE, 'table')]),
    ...setupField(EX_13, 'm1', EX_MOVES_BASE, 'table'),
    cocoa('向かいの私が6のマンズを横にしてリーチしたよ！\nさあ、まずは私の捨て牌をチェック！'),
    three('pondHl', { seat: 2, codes: ['z2', 'm9', 'p1', 's4', 'z5', 'm6'], label: 'リーチした人の捨て牌' }),
    cocoa('南、9マンズ、1ピンズ、4ソーズ、白、6マンズ。\nリーチした人が自分で捨てた牌と同じ牌を\n「[現物|ゲンブツ]」って呼ぶんだよ！'),
    term('genbutsu'),
    cocoa('フリテンの決まりがあるから、*現物*は\nその人には*ぜったいにロンされない*の！'),
    cocoa('ロンされない牌や、されにくい牌のことを\n「[安全牌|アンゼンパイ]」って言うんだよ！'),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['m6', 'z2'] }),
    chino('{n}の手牌には\n6のマンズと南がありますね。\nどちらもココアさんの現物なので安心です。', { face: 'smile' }),
    three('hl', { codes: [] }),
    three('pondHl', { seat: 2, codes: [] }),
    three('view', { name: 'table' }),
    cocoa('お次は2つめの安全な牌！\n私のリーチのあとに、左のチノちゃんが\n*5のピンズ*を捨てたとするよ！'),
    draw(3),
    discard(3, 'p5'),
    draw(0, 'p2'),
    three('pondHl', { seat: 3, codes: ['p5'], label: 'リーチのあとに通った牌' }),
    cocoa('私、ロンしなかったよね！\nさあ、ここで前に習ったフリテンを思い出して！'),
    sharo('あっ！！　リーチしたあとに当たり牌を見逃すと、\nその局はずっとフリテンになるんだったわね！', { face: 'surprise', emote: 'bang' }),
    cocoa('大正解、シャロちゃん！！\nだから*リーチのあとに、だれかが捨てて*\n*ロンされなかった牌*も、その人にはロンされないの！', { face: 'smile', emote: 'sparkle' }),
    rize('なるほど！　現物と同じくらい絶対安全なんだな！\n……待てよ、リーチの*前*に他の人が捨てた牌は？', { emote: 'question' }),
    cocoa('いい質問、リゼちゃん！\nリーチの*前*に他の人が捨てた牌は、\nまだリーチしてないから数に入れないよ！'),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('じゃあここで1問め！\n今度はリゼちゃんがリーチしてきた場面だよ！'),
    ...setupField(PRAC_1_13, 'm8', PRAC_1_MOVES, 'table'),
    three('pondHl', { seat: 1, codes: ['z1', 's9', 'p3', 'm5'], label: 'リーチした人の捨て牌' }),
    cocoa('リゼちゃんの捨て牌をよく見て！\n東、9ソーズ、3ピンズ、\nそして5マンズでリーチだよ。'),
    three('view', { name: 'hand' }),
    cocoa('手牌の中から、リゼちゃんに*ぜったいロンされない*\n現物の牌をえらんでね！'),
    pick('リゼの現物をえらんでね', ['p3'], [
      cocoa('リゼちゃんが捨てた4枚を思い出して！\n東・9ソーズ・3ピンズ・5マンズの中で\n手にあるのはどれかな？'),
    ]),
    three('pondHl', { seat: 1, codes: [] }),
    cocoa('ばっちり！　*3のピンズ*はリゼちゃんの現物！\nまずは現物と、リーチのあとに通った牌をさがそうね！', { face: 'smile', emote: 'heart' }),

    // ---- ② 字牌の見えている枚数 ----
    scene('jihai', [...cafeTable, ...setupField(EX_13, 'm1', EX_MOVES_PASSED, 'hand')]),
    ...setupField(EX_13, 'm1', EX_MOVES_PASSED, 'hand'),
    chino('ココアさん。もし手牌に現物も、\nリーチのあとに通った牌も無いときは\nどうすればいいんですか？', { emote: 'question' }),
    cocoa('いい質問！　現物が無いときの3つめは――\n*「字牌は、見えている枚数で決まる」*だよ！'),
    cocoa('数えるのは、自分の手牌、全員の捨て牌と鳴いた牌、\nそれにドラ表示！　*自分の持っている分も入れる*よ！'),
    three('hl', { codes: ['z6'] }),
    cocoa('たとえばこの手牌、*發*を2枚持っているよね。\nだれも捨てていなくても、合わせて*2枚見えている*の。'),
    chiya('自分の手の中も数えていいのね〜。', { face: 'smile', emote: 'note' }),
    cocoa('うん！　字牌は順子にならないよね。\nだからふつうの手で字牌が当たるのは、\n単騎待ちかシャンポン待ちだけなんだよ！'),
    cocoa('相手は同じ字牌を1枚か2枚持って待つから、\nたくさん見えているほど、その形は作りにくいの！'),
    cocoa('ただし、役満の国士無双だけは別だよ！'),
    cocoa('だから同じ字牌が*2枚見えていればあたりにくい*。\n*3枚見えていれば、もっとあたりにくい*の！', { face: 'smile', emote: 'note' }),
    three('hl', { codes: ['z7'] }),
    cocoa('でも気をつけて！　右はしの*中*を見て！\nだれも捨てていなくて、見えているのは\n自分の持つ*1枚だけ*だよね。'),
    cocoa('1枚しか見えていない字牌は、\n相手が1枚か2枚持って待っているかもしれないから\n*安全ではない*んだよ！', { face: 'trouble', emote: 'sweat' }),
    sharo('ひゃっ、「字牌なら何でも安全」って思って\nだれも捨てていない字牌を、平気で捨ててたわ……！', { face: 'surprise', emote: 'sweat' }),
    cocoa('ありがちな失敗なんだよね〜。\nしかも、*何枚見えていても現物と同じではない*よ！'),
    cocoa('發を2枚持っていても、相手がまだ見えていない2枚で\nシャンポン待ちをしていることがあるからね。\n現物があるなら、かならず現物を先に捨てよう！'),
    three('hl', { codes: [] }),

    // ---- ひと休み(新小物: シャロのハーブティー！) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('守りの話で気が張ってきたところで、ひと休み。\nシャロがティーポットとカップを運んできた。'),
    prop('herbtea'),
    sharo('はい、みんなちょっとひと息いれましょう！\n今日は私のおすすめハーブティーを淹れたわよ！', { face: 'smile', emote: 'note' }),
    sharo('チノちゃんは甘い香りのカモミール。\nリゼ先輩はリラックスできるラベンダーを\nご用意しました！', { face: 'smile', emote: 'sparkle' }),
    chino('カモミール、いい香りです。\nありがとうございます、シャロさん。', { face: 'smile' }),
    rize('ほう、ラベンダーか。ありがたいな、シャロ！\n頭がすっと落ち着くぞ。', { face: 'smile', emote: 'note' }),
    n('やさしい香りのハーブティーを味わい、\n緊張が少しほぐれた。'),
    prop(null),
    chino('後半へ入る前に、1つだけ確かめさせてください。\n{n}、お願いします。'),
    chino('相手がリーチする*前*に、ほかの人が捨てた牌は、\nリーチした人にぜったいロンされない牌でしょうか？'),
    quiz(['ぜったいロンされない', '◎数に入れない'], [
      chino('ロンされなくなるのは、リーチの*あと*に\n見逃したときからでしたね。リーチの*前*は……？'),
    ]),
    chino('そうですよね。ほかの人の捨て牌で数に入れるのは、\nリーチのあとに通った牌だけでした。', { face: 'smile', emote: 'sparkle' }),
    hide('sharo'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('さあ後半戦！\n現物も、たくさん見えている字牌も無いときの\n強い味方――「スジ」を教えるよ！', { face: 'proud', jump: true }),

    // ---- ③ スジと落とし穴 ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('suji', [...cafeTable, ...setupField(EX_13, 'm1', EX_MOVES_PASSED, 'table')]),
    ...setupField(EX_13, 'm1', EX_MOVES_PASSED, 'table'),
    cocoa('4つめの手がかりは「[筋|スジ]」！\n数字を3つ飛ばしにした、この3つの組を覚えてね！'),
    term('suji'),
    cocoa('*1-4-7*、*2-5-8*、*3-6-9*！\nさあ、どうしてこれが守りになるのかな？', { face: 'smile', emote: 'sparkle' }),
    three('pondHl', { seat: 2, codes: ['s4'], label: '4のソーズがある！' }),
    cocoa('たとえば私の捨て牌に*4のソーズ*があるよね。\nもし私が「2・3のソーズ」で待っていたら、\n待ち牌は「1と4のソーズ」の両面待ちになるの。'),
    cocoa('でも4のソーズを自分で捨てているからフリテン！\nだから*4があれば、1と7は両面待ちに当たらない*の！'),
    chino('同じ理由で、5と6のソーズで待っていても\n4と7待ちでフリテンになるから、7も当たらない……\nパズルみたいにすっきりしていますね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('そうなの！　同じように、\n5が捨ててあれば*2と8*、6が捨ててあれば*3と9*が\n両面待ちには当たらないんだよ！'),
    cocoa('さっきチノちゃんがリーチ後に通した*5のピンズ*も\nスジの手がかりに数えてOK！\nだから2と8のピンズもスジになるよ！'),
    three('pondHl', { seat: 2, codes: ['p1'], label: '1のピンズだけ…' }),
    cocoa('ただし超大事な注意点！！\n*真ん中の4・5・6は、両側が捨ててあるときだけ*だよ！', { face: 'trouble', emote: 'bang' }),
    cocoa('私の捨て牌には*1のピンズ*はあるけど、\n反対側の*7のピンズ*は捨ててないよね。'),
    cocoa('もし私が5・6のピンズで待っていたら、\n4と7待ちで、4のピンズにロンできちゃうの！\nだから片側だけの4ピンズは、*スジではない*んだよ！'),
    sharo('わっ、危ない危ない……！\n真ん中の4・5・6は両側セットでスジなのね！', { face: 'surprise', emote: 'sweat' }),
    three('pondHl', { seat: 2, codes: [] }),
    cocoa('そしてもう1つ！\n*スジは「両面待ちには当たらない」だけ*なの！'),
    cocoa('カンチャン、ペンチャン、シャンポン、単騎には\n普通に当たっちゃうよ！\nだから「スジ＝ぜったい安全」と思わないでね！'),
    rize('なるほど、スジを過信してはいけないんだな。\nもし現物も字牌もスジも無いときはどうする？', { emote: 'question' }),
    cocoa('手がかりが無いときは、\n*1・9や字牌のほうが、2〜8よりまし*！\nいちばんあぶないのは、*スジでない3〜7*だよ！'),
    cocoa('よし、スジの確認クイズを2つやってみよう！'),
    cocoa('リーチした人の捨て牌に*5のマンズ*があるよ。\n両面待ちに当たらないスジの牌はどれかな？'),
    quiz(['1と7のマンズ', '◎2と8のマンズ', '3と9のマンズ'], [
      cocoa('スジの組は1-4-7、2-5-8、3-6-9だよ！\n5と同じ組の数字は……？'),
    ]),
    cocoa('大正解！　*2-5-8*の組だから、\n2と8のマンズだね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('続けてもう1問！　リーチした人の捨て牌に\n*3のピンズ*はあるけど、*9のピンズ*は無いよ。\nこのとき、6のピンズはスジと言えるかな？'),
    quiz(['スジと言える', '◎言えない'], [
      cocoa('真ん中の4・5・6がスジになるのは、\n6なら3と9の両方が捨ててあるときだけだよ！'),
    ]),
    cocoa('ひっかけを見抜いたね！\n片側だけだと少しあたりにくいだけ、スジじゃないよ！', { face: 'smile', emote: 'heart' }),

    // ---- 練習4: 現物が無いときの牌えらび ----
    scene('pracSuji', [...cafeTable, ...setupField(PRAC_4_13, 'm1', PRAC_4_MOVES, 'table')]),
    ...setupField(PRAC_4_13, 'm1', PRAC_4_MOVES, 'table'),
    three('pondHl', { seat: 3, codes: ['z1', 'p9', 'm2', 's5'], label: 'チノの捨て牌' }),
    cocoa('じゃあ実戦練習！　左のチノちゃんがリーチしたよ。\n捨て牌は東、9ピンズ、2マンズ、5ソーズ！'),
    three('view', { name: 'hand' }),
    cocoa('手牌にチノちゃんの現物が1枚も無いよ！\nこの中で、いちばんましな牌はどれかな？'),
    pick('いちばんあたりにくい牌をえらんでね', ['s8'], [
      cocoa('チノちゃんの捨て牌に*5のソーズ*があるよ！\n2-5-8の組の牌が、手牌の右のほうにあるはず！'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('お見事！！　5のソーズのスジ、*8のソーズ*だね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('9ピンズだけでは6ピンズは片側だけ。\n中も1枚見えだから、8ソーズがいちばんましだよ！'),

    // ---- 練習4のつづき: 同じ手で、場が1巡すすむと答えが変わる ----
    cocoa('もう1問！　手牌はさっきと*同じ*だよ。\nでも今度は、チノちゃんのリーチから\n1巡たったところ！'),
    ...setupField(PRAC_4_13, 'm1', PRAC_4B_MOVES, 'table'),
    three('pondHl', { seat: 3, codes: ['z1', 'p9', 'm2', 's5', 'z4'], label: 'チノの捨て牌' }),
    cocoa('リーチのあと、右のリゼちゃんは3マンズ、\n私は1ピンズを捨てたよ。\nチノちゃんは、どちらにもロンしなかったね。'),
    cocoa('チノちゃんが引いて捨てたのは北。\nさあ、今度はどうかな？'),
    three('view', { name: 'hand' }),
    pick('いちばん安全な牌をえらんでね', ['m3'], [
      cocoa('リーチのあとに、だれかが捨てて\nロンされなかった牌は、現物と同じだったね！\nリゼちゃんが捨てた牌は……？'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('そのとおり！　リーチのあとに通った*3のマンズ*！\nスジの8ソーズより、ずっと安全だよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('同じ手牌でも、場が進むと答えが変わるんだね。\nリーチのあとは、みんなの捨て牌をよく見ていよう！'),

    // ---- ④ 二人リーチの守り方 ----
    scene('double', [...cafeTable, ...setupField(DOUBLE_EX_13, 's8', DOUBLE_EX_MOVES, 'table')]),
    ...setupField(DOUBLE_EX_13, 's8', DOUBLE_EX_MOVES, 'table'),
    chino('……ココアさん。\nもし、*二人ともリーチ*してきたときは、\nどうやって守ればいいんでしょうか？', { emote: 'question' }),
    cocoa('チノちゃん、すごくいい質問！！\n二人がリーチしているときは――\n*二人ともに安全な牌を選ぶ*んだよ！', { face: 'proud', emote: 'sparkle' }),
    cocoa('片方の現物でも、もう片方には安全じゃないの！\n片方だけを見て捨てて振り込むのは\nありがちな失敗なんだよ〜。'),
    three('pondHl', { seat: 2, codes: ['z2', 'z5'], label: 'ココアの捨て牌' }),
    cocoa('見てみて！　私とチノちゃんが二人ともリーチしてるよ。\n私の捨て牌には*南*と*白*があるね。'),
    three('pondHl', { seat: 3, codes: ['z2', 's1'], label: 'チノの捨て牌' }),
    cocoa('チノちゃんの捨て牌には*南*と*1のソーズ*があるよ。\n自分の手には、南と白の両方があるの。'),
    rize('なるほど！　白はココアの現物だが、\nチノは捨てていないんだな。'),
    rize('二人とも捨てている*南*を選べば、\nどちらにも安全なんだな！', { face: 'proud' }),
    cocoa('そのとおり！！　二人のリーチのあとに\nロンされなかった牌でもOKだよ！', { face: 'smile', emote: 'heart' }),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('じゃあ二人リーチの練習！\n向かいの千夜ちゃんと、左のチノちゃんがリーチだよ！'),
    ...setupField(PRAC_5_13, 'm8', PRAC_5_MOVES, 'table', MEMBERS_B),
    three('pondHl', { seat: 2, codes: ['m1', 'p9', 'z7', 'm4'], label: '千夜の捨て牌' }),
    cocoa('千夜ちゃんの捨て牌は\n1マンズ、9ピンズ、中、4マンズだよ。'),
    three('pondHl', { seat: 3, codes: ['s9', 'p1', 'z7'], label: 'チノの捨て牌' }),
    cocoa('チノちゃんの捨て牌は9ソーズ、1ピンズ、中だよ！'),
    three('view', { name: 'hand' }),
    cocoa('さあ、千夜ちゃんとチノちゃんの*二人ともに*\nぜったいロンされない牌はどれかな？'),
    pick('二人ともに安全な牌をえらんでね', ['z7'], [
      cocoa('1マンズは千夜ちゃんだけ、\n9ソーズはチノちゃんだけだよ！\n二人とも捨てている字牌が1枚あるはず！'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('バッチリーっ！！　二人とも捨てている*中*だね！\n二人リーチでも落ち着いて共通の現物をさがそう！', { face: 'smile', emote: 'sparkle' }),

    // ---- おさらいテスト ----
    scene('test', [...cafeTable, ...setupField(TEST_4_13, 's7', TEST_4_MOVES, 'table')]),
    ...setupField(TEST_4_13, 's7', TEST_4_MOVES, 'table'),
    cocoa('それじゃあ仕上げのおさらいテスト！\nみんなにも1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    chino('第1問です。\n自分の捨てた牌で相手にロンされることを\n何と言うでしょう？'),
    quiz(['オリる', '◎振り込む', '流局'], [
      chino('ロンされて点数を払うことですね。\n漢字では「放銃」とも言いました。'),
    ]),
    chino('正解です。振り込むのを防ぐのが\n守りの一番の目的ですね。', { face: 'smile', emote: 'sparkle' }),
    rize('第2問だ！　現物もスジも無いとき、\nいちばんあぶなくて避けたいのはどれだ？'),
    quiz(['1・9の端の牌', '2枚見えている字牌', '◎スジでない3〜7'], [
      rize('真ん中の数字は順子の形がたくさん作れるから\n当たりやすいんだったな！'),
    ]),
    rize('よし、正解だ！\n手がかりのない真ん中の3〜7がいちばん危険だぞ！', { face: 'proud', emote: 'sparkle' }),
    chiya('第3問よ〜。スジの牌は、\nどんな待ちでもぜったいに当たらないかしら？'),
    quiz(['ぜったいに当たらない', '◎両面以外は当たる', '単騎だけは当たる'], [
      chiya('スジが防げるのは両面待ちだけだったわよね。\nカンチャンやシャンポンは……？'),
    ]),
    chiya('うふふ、大正解！　スジを信じすぎず、\n現物があれば現物を優先するのよね。', { face: 'smile', emote: 'heart' }),
    sharo('ラスト、第4問よ！　卓をよく見てね！\n向かいのココアが4のピンズでリーチしたわ。'),
    three('pondHl', { seat: 2, codes: ['z1', 'm9', 's1', 'p4'], label: 'リーチした人の捨て牌' }),
    three('view', { name: 'center' }),
    sharo('そのあと、左のチノちゃんも1枚捨てたけど、\nココアはロンしなかったの。\nチノちゃんが何を捨てたか、よく見ておいてね！'),
    three('pondHl', { seat: 2, codes: [] }),
    three('view', { name: 'hand' }),
    sharo('手牌にココアの現物は無いわ。\nでもココアに*ぜったいロンされない牌*が1枚あるのよ。\nどれを捨てる？'),
    pick('ぜったいロンされない牌をえらんでね', ['m6'], [
      three('view', { name: 'center' }),
      three('pondHl', { seat: 3, codes: ['m6'], label: 'リーチ後に通った牌' }),
      sharo('チノちゃんがリーチのあとに捨てたのは\n6のマンズよ！　ロンされなかった牌と\n同じ牌は、現物と同じだったわよね！'),
      three('view', { name: 'hand' }),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    sharo('完璧じゃない！！　リーチ後に通った*6のマンズ*！\nこれで守り方はバッチリね！', { face: 'proud', emote: 'sparkle' }),
    se('fanfare'),
    cocoa('全問クリアーっ！！\nすごいよ{n}、鉄壁の守りだね！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatome,
    scene('matome', cafeMatome),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '応用2', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n今日の*合言葉*をもう一回！', { face: 'smile', jump: true }),
    cocoa('*「リーチされたら、まずその人の捨て牌を見る」*！', { face: 'proud', emote: 'sparkle' }),
    chino('ロンされるのが「[振|ふ]り[込|こ]む」。\n安全な牌だけ捨てて守るのが「オリる」です。'),
    sharo('いちばん安全なのは、その人が捨てた「[現物|ゲンブツ]」と、\nリーチのあとにだれかが捨ててロンされなかった牌よ！'),
    hide('chino'),
    show('rize', 'left', 'normal', 'left'),
    rize('現物が無ければ、2枚以上見えている字牌。\nその次が 1-4-7・2-5-8・3-6-9 の\n「スジ」だな！'),
    cocoa('真ん中の4・5・6は両側が捨ててあるときだけ。\nスジは両面以外には当たるから気をつけてね！', { face: 'smile', emote: 'note' }),
    cocoa('二人リーチのときは、\n二人ともに安全な牌を選ぶんだよ！', { face: 'smile' }),

    // ---- 次回へ ----
    hide('sharo'),
    hide('rize'),
    show('chino', 'left', 'smile', 'left'),
    show('rize', 'right', 'proud', 'right'),
    scene('end', cafeEnd),
    rize('いらない牌の選び方と、守り方。\nこれで攻めと守りの両方がそろったな！', { face: 'proud' }),
    chino('……でも、リーチされたときに\nそのまま攻めるべきか、オリるべきか\n迷うこともありますよね。'),
    cocoa('ふふっ、まさにそれが次回のテーマ！\n*「攻めるか、守るか」*だよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    cocoa('これまで習った2つを1つの判断にまとめるよ！\n次回も楽しみにしててね！', { face: 'smile', emote: 'heart' }),
    n('次回、『攻めるか、守るか』につづく。'),
  ],
};
