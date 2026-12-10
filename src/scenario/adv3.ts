// 応用3 攻めるか、守るか。押し引きの基本(あと1枚まで攻める・あと2枚以上守る)・追っかけリーチ・イーシャンテンの3つのものさし。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// 合言葉: 「あと1枚までなら攻める。あと2枚以上なら守る」
// この章で初めて出す用語(term): 押し引き、追っかけリーチ
// まだ出さない用語: 食い下がり(応用4)、一発、裏ドラ、連荘、本場、オーラス、ダマ、供託、直撃(応用5)
//
// 手牌・向聴数・点数はすべて @kobalab/majiang-core で確かめてある:
//   例1(テンパイ): m234 p4578 s22678 z4 + p6 → z4切りで p3,p6,p9 待ち
//   例2(イーシャンテン): m234 p4578 s22678 z4 + m9 → 現物 m9 切りでイーシャンテン維持(p3,p6,p9。p9 が捨て牌に2枚見えているので10枚)
//   例3(遠い手): m1359 p2478 s367 z15 + p5 → あと4枚 → 現物 m9 か z5 で守る
//   一対(a)攻める: 残り50・ドラs2(手に2枚)・m234 p4578 s22678 z4 + m9 → 4翻7700点(タンヤオで5翻満貫8000点)
//   一対(b)守る: 残り10・ドラなし・m1238 p4578 s22456 + m7 → リーチ・ピンフの2翻(ロン2000点、ツモ2700点)・進める牌に現物/スジなし(守るならs4現物→m3スジ)
//   練習1(テンパイ): m4578 p234 s55789 z4 + m6 → 攻める(z4切りでm3,6,9待ち)
//   練習2(イーシャンテン): m4567 p23 s55789 z66 + z4 → 攻める(z4切り)
//   練習3(遠い手): m258 p1369 s147 z346 + z7 → あと6枚 → 守る
//   練習4(攻めながら安全牌): チノリーチ(z2,p1,s1,m5)・m2349 p14578 s2267 + s8 → m9とp1は同数だが現物 p1 を選ぶ
//   練習一対(c)攻める: 千夜リーチ(z3,s1,m8,z6,p9,s3)・残り50・ドラs8(2枚)+赤m0・m3408 p2367 s45688 + z3 → 満貫8000/跳満12000。ほしい牌は p1,p4,p5,p8(p1 が捨て牌に2枚見えているので14枚)
//   練習一対(d)守る: 同上・残り8・ドラなし・m4789 p3467 s12399 + m5 → 2翻(ロン2000点)・進める牌に現物/スジなし(守るならm8,s1,s3現物)
//   テスト4(リャンシャンテン): ココアリーチ・m345 p3578 s2268 z45 + m8 → あと2枚 → 守る。現物は z5(白)だけ
//   山の「残り」を10枚・8枚にした卓は、捨て牌をリーチの巡目までしか並べていない(作中で「省いてある」と言う)
//   「ココアに聞く」は、(b)(d) では「守ろう！」と言う(3つとも守る側で、安全な牌がある)。(a)(c) は現物をすすめる(2026-12-10 の決め方)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, sharo, show, term, three, tippy, wait } from '../script';

const EX_1_13 = ['m2', 'm3', 'm4', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7', 's8', 'z4'];
const EX_3_13 = ['m1', 'm3', 'm5', 'm9', 'p2', 'p4', 'p7', 'p8', 's3', 's6', 's7', 'z1', 'z5'];
const PAIR_B_13 = ['m1', 'm2', 'm3', 'm8', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's4', 's5', 's6'];
const PRAC_1_13 = ['m4', 'm5', 'm7', 'm8', 'p2', 'p3', 'p4', 's5', 's5', 's7', 's8', 's9', 'z4'];
const PRAC_2_13 = ['m4', 'm5', 'm6', 'm7', 'p2', 'p3', 's5', 's5', 's7', 's8', 's9', 'z6', 'z6'];
const PRAC_3_13 = ['m2', 'm5', 'm8', 'p1', 'p3', 'p6', 'p9', 's1', 's4', 's7', 'z3', 'z4', 'z6'];
const PRAC_4_13 = ['m2', 'm3', 'm4', 'm9', 'p1', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7'];
const PAIR_C_13 = ['m3', 'm4', 'm0', 'm8', 'p2', 'p3', 'p6', 'p7', 's4', 's5', 's6', 's8', 's8'];
const PAIR_D_13 = ['m4', 'm7', 'm8', 'm9', 'p3', 'p4', 'p6', 'p7', 's1', 's2', 's3', 's9', 's9'];
const TEST_4_13 = ['m3', 'm4', 'm5', 'p3', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's8', 'z4', 'z5'];

const W = [2, 3, 0, 1];
const MEMBERS_A: [Who, Who, Who] = ['rize', 'cocoa', 'chino'];
const MEMBERS_B: [Who, Who, Who] = ['rize', 'chiya', 'chino'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });

const cafeTable: Cmd[] = [show('chino', 'left'), show('cocoa', 'center', 'smile'), show('rize', 'right')];
const cafeBreak: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeMatome: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'proud')];
const cafeEnd: Cmd[] = [show('rize', 'left', 'proud'), show('cocoa', 'center', 'smile'), show('chiya', 'right', 'smile')];

/** ココア(席2)のリーチ捨て牌6枚(z2,m9,p1,s4,z5,m6)＋チノ(席3)リーチ後 z3 */
const COCOA_RIICHI: Cmd[] = [
  draw(2), discard(2, 'z2'), draw(3), discard(3, 's9'), draw(1), discard(1, 'z1'),
  draw(2), discard(2, 'm9'), draw(3), discard(3, 'p9'), draw(1), discard(1, 'm1'),
  draw(2), discard(2, 'p1'), draw(3), discard(3, 'z7'), draw(1), discard(1, 's9'),
  draw(2), discard(2, 's4'), draw(3), discard(3, 's1'), draw(1), discard(1, 'p9'),
  draw(2), discard(2, 'z5'), draw(3), discard(3, 'z7'), draw(1), discard(1, 's1'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 'm6'),
  draw(3), discard(3, 'z3'),
];

/** 練習1〜3用: 左のチノ(席3)がリーチ(z1,m9,p1,s8) */
const CHINO_RIICHI_A: Cmd[] = [
  draw(2), discard(2, 'z2'), draw(3), discard(3, 'z1'), draw(1), discard(1, 'm1'),
  draw(2), discard(2, 'p9'), draw(3), discard(3, 'm9'), draw(1), discard(1, 's1'),
  draw(2), discard(2, 'z5'), draw(3), discard(3, 'p1'), draw(1), discard(1, 'z2'),
  draw(3), three('riichi', { seat: 3 }), discard(3, 's8'),
];

/** 練習4用: 左のチノ(席3)がリーチ(z2,p1,s1,m5) */
const CHINO_RIICHI_B: Cmd[] = [
  draw(2), discard(2, 'z1'), draw(3), discard(3, 'z2'), draw(1), discard(1, 'm1'),
  draw(2), discard(2, 'p9'), draw(3), discard(3, 'p1'), draw(1), discard(1, 's9'),
  draw(2), discard(2, 'z5'), draw(3), discard(3, 's1'), draw(1), discard(1, 'z3'),
  draw(3), three('riichi', { seat: 3 }), discard(3, 'm5'),
];

/** 練習一対(c)(d)用: 向かいの千夜(席2)がリーチ(z3,s1,m8,z6,p9,s3)＋チノ(席3)リーチ後 z1 */
const CHIYA_RIICHI: Cmd[] = [
  draw(2), discard(2, 'z3'), draw(3), discard(3, 'm1'), draw(1), discard(1, 'z4'),
  draw(2), discard(2, 's1'), draw(3), discard(3, 'p1'), draw(1), discard(1, 'z2'),
  draw(2), discard(2, 'm8'), draw(3), discard(3, 'z7'), draw(1), discard(1, 'm1'),
  draw(2), discard(2, 'z6'), draw(3), discard(3, 'z2'), draw(1), discard(1, 'p1'),
  draw(2), discard(2, 'p9'), draw(3), discard(3, 'z7'), draw(1), discard(1, 'z4'),
  draw(2), three('riichi', { seat: 2 }), discard(2, 's3'),
  draw(3), discard(3, 'z1'),
];

const setupBoard = (
  hand13: string[],
  drawn: string,
  doraInd: string,
  moves: Cmd[],
  opts: { remain?: number; view?: 'table' | 'hand' | 'center' | 'dora'; members?: [Who, Who, Who] } = {},
): Cmd[] => [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: 0, members: opts.members ?? MEMBERS_A },
  three('deal', { hand: hand13, dealer: 2 }),
  three('dora', { code: doraInd }),
  ...moves,
  draw(0, drawn),
  ...(opts.remain !== undefined ? [three('wall', { remain: opts.remain })] : []),
  three('view', { name: opts.view ?? 'hand' }),
];

export const adv3: Chapter = {
  id: 'adv3',
  title: '応用3　攻めるか、守るか',
  group: 'adv',
  script: [
    // ---- 導入 ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '応用3', main: '攻めるか、守るか' },
    n('閉店後のラビットハウス。\n5人がフリー対局の感想を話し合っている。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    show('rize', 'right', 'normal', 'right'),
    rize('おいココア、聞いてくれ！\nさっきの対局でココアがリーチしてきたとき、\n攻めるか守るか迷って中途半端になったんだ！', { face: 'trouble', emote: 'sweat' }),
    cocoa('えへへ、私はテンパイしたら絶対リーチだし、\nリーチされてもガンガン攻めちゃう派だからね〜！', { face: 'proud', emote: 'sparkle' }),
    chino('私は逆です。\n自分がテンパイしていなければ、\nリーチにはすぐ守るようにしています。'),
    rize('その見極めがいちばん難しいんだよな。\n攻めるか、オリるか……基準が知りたいぞ！'),
    cocoa('お待たせ！　攻めるか守るかを決めることを\n「[押|お]し[引|ひ]き」って呼ぶんだよ！', { face: 'smile', jump: true }),
    term('oshihiki'),
    cocoa('前に習った「あと何枚でテンパイか」と「守り方」を、\n今日1つの判断にまとめちゃうよ！'),
    cocoa('今日の*合言葉*はこれ！\n*「あと1枚までなら攻める。あと2枚以上なら守る」*！', { face: 'proud', emote: 'sparkle' }),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('わっ、すごくわかりやすい！\nテンパイかイーシャンテンなら攻めて、\nリャンシャンテンから遠いなら守るのね！', { face: 'smile', emote: 'note' }),
    choice(
      ['これなら迷わず決められそう！', [cocoa('うんっ！　まずはこの合言葉を\n入口のめやすにしようね！', { face: 'smile', emote: 'heart', jump: true })]],
      ['攻めながら守るのもアリ？', [cocoa('おっ、するどいね！　攻めるときでも\n安全な牌を選ぶコツも一緒に教えるよ！', { face: 'smile', emote: 'sparkle' })]],
    ),
    cocoa('まずは同じリーチに対して、\n3つの手牌を比べてみよう！', { face: 'smile' }),

    // ---- ① 合言葉で比べる3つの手 ＋ 追っかけリーチ ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('basic', [...cafeTable, ...setupBoard(EX_1_13, 'p6', 'z6', COCOA_RIICHI, { view: 'table' })]),
    ...setupBoard(EX_1_13, 'p6', 'z6', COCOA_RIICHI, { view: 'table' }),
    cocoa('向かいの私がリーチしたよ！\n捨て牌は前回と同じ6枚――\n南、9マンズ、1ピンズ、4ソーズ、白、6マンズ！'),
    three('view', { name: 'hand' }),
    cocoa('1つめの手牌を見て！　6のピンズを引いたところだよ。\n北を捨てれば、3・6・9ピンズ待ちの*テンパイ*！'),
    cocoa('もうテンパイ、あと0枚だから迷わず*攻める*よ！\nしかも相手がリーチしていても、\n自分からリーチで攻め返していいんだよ！'),
    cocoa('リーチされたあとに自分もリーチすることを\n「[追|お]っかけリーチ」って呼ぶの！', { face: 'proud', emote: 'sparkle' }),
    term('okkake'),
    rize('テンパイなのにこわくてオリちゃうのは\nもったいないんだな！　追っかけリーチで真っ向勝負だ！', { face: 'proud' }),
    cocoa('お次は2つめの手牌！　同じリーチに対して、\n今度は9のマンズを引いたよ。'),
    ...setupBoard(EX_1_13, 'm9', 'z6', COCOA_RIICHI, { view: 'hand' }),
    cocoa('あと1枚でテンパイの*イーシャンテン*だね。\n合言葉どおり、これも*攻める*よ！'),
    three('hl', { codes: ['m9', 'z4'] }),
    cocoa('ここで2つめの決まり！\n9のマンズと北、どっちを捨てても\nほしい牌は3・6・9ピンズの10枚で同じだよね。'),
    cocoa('でも、9のマンズは私の*現物*だよ！\n*攻めるときも、同じくらいなら安全なほうを捨てる*の！', { face: 'smile', emote: 'sparkle' }),
    three('hl', { codes: [] }),
    discard(0, 'm9'),
    chino('攻めながら現物を捨てられるなら、\n振り込む心配も減って一石二鳥ですね。', { face: 'smile' }),
    cocoa('そして3つめの手牌！　5のピンズを引いたところだよ。'),
    ...setupBoard(EX_3_13, 'p5', 'z6', COCOA_RIICHI, { view: 'hand' }),
    sharo('うわあ、ぜんぜんまとまっていないわね……！\nテンパイまで、あと4枚もかかるじゃない！', { face: 'trouble', emote: 'sweat' }),
    cocoa('あと2枚以上だから、迷わず*守る*！\n現物の9マンズか白を捨てて、しっかりオリよう！'),
    cocoa('ちなみに*鳴きも同じ*だよ！\nリーチされていて遠い手なら、鳴かずに守ろうね。'),
    cocoa('遠い手なのに「もったいない」と攻めて振り込むこと、\n現物を1枚捨てたあとあぶない牌を捨ててしまうこと……\nどちらもありがちな失敗だから気をつけてね！'),

    // ---- 練習1〜3: 攻める？守る？ ＆ 練習4: 攻めながら安全牌 ----
    scene('pracBasic', [...cafeTable, ...setupBoard(PRAC_1_13, 'm6', 'z6', CHINO_RIICHI_A, { view: 'hand' })]),
    ...setupBoard(PRAC_1_13, 'm6', 'z6', CHINO_RIICHI_A, { view: 'hand' }),
    cocoa('じゃあ合言葉の練習を3問！\n左のチノちゃんがリーチしてきたよ！'),
    cocoa('1問め！　6のマンズを引いたよ。\n北を捨てれば3・6・9マンズ待ちのテンパイ！\n攻める？　守る？'),
    quiz(['◎攻める', '守る'], [
      cocoa('北を捨てればもうテンパイだよ！\n合言葉は「あと1枚までなら攻める」だったね！'),
    ]),
    cocoa('大正解！　テンパイなら自信を持って攻めよう！\n追っかけリーチもバッチリだよ！', { face: 'smile', emote: 'sparkle' }),
    ...setupBoard(PRAC_2_13, 'z4', 'z5', CHINO_RIICHI_A, { view: 'hand' }),
    cocoa('2問め！　北を引いたところだよ。\n手牌をよく数えてみて……攻める？　守る？'),
    quiz(['◎攻める', '守る'], [
      cocoa('456マンズ、789ソーズ、5ソーズと發のトイツ、\nそれに2・3ピンズ！　あと何枚でテンパイかな？'),
    ]),
    cocoa('ばっちり！　あと1枚のイーシャンテンだから*攻める*！\n北を捨ててテンパイをねらおう！', { face: 'smile', emote: 'note' }),
    ...setupBoard(PRAC_3_13, 'z7', 'z5', CHINO_RIICHI_A, { view: 'hand' }),
    cocoa('3問め！　中を引いたところだよ。\nさあ、攻める？　守る？'),
    quiz(['攻める', '◎守る'], [
      cocoa('この手はまだバラバラだね……\nテンパイまであと6枚もかかるよ！'),
    ]),
    cocoa('お見事！　遠い手は無理せずオリて守ろうね！', { face: 'smile', emote: 'heart' }),
    cocoa('続けて4問め！　今度は*攻める*場面だよ。\n左のチノちゃんがリーチ！\n捨て牌は南、1ピンズ、1ソーズ、5マンズだよ！'),
    ...setupBoard(PRAC_4_13, 's8', 'z6', CHINO_RIICHI_B, { view: 'table' }),
    three('pondHl', { seat: 3, codes: ['z2', 'p1', 's1', 'm5'], label: 'チノの捨て牌' }),
    three('view', { name: 'hand' }),
    cocoa('イーシャンテンを保ったまま攻めるよ！\n同じ進み方になる牌のうち、安全なほうをえらんでね！'),
    pick('攻めながら安全に捨てられる牌は？', ['p1'], [
      cocoa('9のマンズと1のピンズ、どちらも端の牌で同じ数だよ。\nチノちゃんの捨て牌にある現物は、どっちかな？'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('完璧ーっ！！　チノちゃんの現物の*1のピンズ*！\n攻めるときも安全なほうを選べるなんて最高だよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- ひと休み(新小物: チノのチェス盤！) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\nチノがカウンターの端からチェス盤を運んできた。'),
    prop('chess'),
    chino('さっきの「押し引き」のお話……\n攻めるか守るかの見極めが、\nなんだかチェスと似ていますね。', { face: 'smile', emote: 'note' }),
    cocoa('わあ、チノちゃんのチェス盤だ！\nチェスでも無理に攻めるとやられちゃうの？', { face: 'smile' }),
    chino('はい。自分の形が整っていないのに攻めると、\nすぐ反撃されてしまいますから。'),
    tippy('ふむ、勝負どころを見極めるのが\nボードゲームの醍醐味じゃからのう！'),
    chino('……今のは気のせいです。'),
    rize('ははっ、麻雀もチェスも奥が深いな。'),
    prop(null),
    cocoa('でもね、ここからが応用編のいちばん面白いところ！\nさっきの合言葉は*入口のめやす*なの。', { face: 'proud' }),
    cocoa('実は、*イーシャンテンのとき*は\n場の様子で、攻めるか守るかの答えが変わるんだよ！'),
    chino('イーシャンテンでも、守ったほうがいい場面が\nあるんですか？', { emote: 'question' }),
    cocoa('そうなの！　対局中に*私に聞いてくれたとき*も、\nイーシャンテンなら、ふつうは合言葉どおりに\n「攻めよう！」って答えているよ。'),
    cocoa('「守ろう！」に変わるのは、これから教える3つが\n*ぜんぶ*守る側にそろったときだけ。\n1つか2つのときは、*自分で考える所*だよ！', { face: 'smile', emote: 'sparkle' }),
    rize('なるほど……！　ココアまかせにしないで、\n自分の目で判断するためのステップだな！', { face: 'proud' }),
    cocoa('うんっ！　イーシャンテンで迷ったときに見る\n*3つのものさし*を教えるね！', { face: 'smile', jump: true }),

    // ---- ② イーシャンテンの3つのものさし ＆ 判断が逆になる一対 ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('ishantenPair', [...cafeTable, ...setupBoard(EX_1_13, 'm9', 's1', COCOA_RIICHI, { remain: 50, view: 'center' })]),
    ...setupBoard(EX_1_13, 'm9', 's1', COCOA_RIICHI, { remain: 50, view: 'center' }),
    cocoa('イーシャンテンで迷ったら、あと*3つ*を見てね！'),
    cocoa('1つめは*山の「残り」*！\n多ければ攻める。少なければ守り寄りだよ！'),
    sharo('自分の番があと2〜3回しかないときは、\nテンパイしてもあがる前に終わっちゃうのね！', { emote: 'bang' }),
    cocoa('そうそう！　2つめは*手の高さ*！\nドラや役が多ければ攻める。\n1〜2翻の安い手なら、守っていいんだよ！'),
    chiya('高い手なら勝負する価値があるけれど、\n安い手なら無理しなくていいのね〜。', { face: 'smile', emote: 'note' }),
    cocoa('3つめは*進めるために捨てる牌*！\n現物やスジを捨てて進めるなら攻める。\nスジでない牌しか無いなら守り寄りだよ！'),
    chino('安全に進められるなら攻めて、\nあぶない牌ばかりなら守るんですね。', { face: 'smile' }),
    cocoa('おまけで*親*も！　自分が親なら攻め寄り、\nリーチしたのが親なら守り寄りだよ！'),
    rize('親はおよそ1.5倍だからな！\nリターンもリスクも大きいわけだ！', { face: 'proud' }),
    cocoa('対局中に私が答えるときは、親かどうかまで\n見ていないの。そこは自分の目で確かめてね！'),
    cocoa('じゃあ、どちらもイーシャンテンなのに\n答えが逆になる2つの場面を見比べてみよう！'),
    cocoa('まずは場面(a)！　真ん中を見て！\n山の残りは*50枚*、まだまだ序盤だよ！'),
    three('view', { name: 'dora' }),
    cocoa('ドラ表示は1のソーズだから、ドラは*2のソーズ*！'),
    three('view', { name: 'hand' }),
    cocoa('手牌にはドラの2のソーズが*2枚*もあるよ！\nあがればリーチ・ピンフ・ドラ2で*4翻7700点*、\nタンヤオも付けば*満貫8000点*！'),
    cocoa('しかも進めるために捨てる9のマンズは*現物*だよ！\nさあ{n}、この場面ならどうする？'),
    choice(
      ['攻める！', [cocoa('うんっ！　この場面なら*攻める*のがバッチリ！', { face: 'smile', emote: 'sparkle' })]],
      ['守る……', [cocoa('慎重だね！　でもここは*攻める*のがおすすめだよ！', { face: 'smile', emote: 'note' })]],
    ),
    cocoa('①山が50枚とたっぷりある、②満貫クラスの高い手、\n③現物の9マンズを捨てて安全に進められる！\n3つとも攻める理由がそろっているからね！'),

    // ---- 場面(b) 守る ----
    cocoa('じゃあ次は場面(b)！　同じくイーシャンテンだよ！'),
    ...setupBoard(PAIR_B_13, 'm7', 'z6', COCOA_RIICHI, { remain: 10, view: 'center' }),
    cocoa('真ん中を見て！　山の残りはもう*10枚*！\n自分の番は、あと2〜3回しか残っていないよ！'),
    cocoa('卓の捨て牌は、見やすいように\nリーチのところまでで止めて、あとは省いてあるよ。'),
    three('view', { name: 'hand' }),
    cocoa('ドラは手に無し！　あがれてもリーチ・ピンフの\n*2翻*、ロンなら2000点くらいの安い手だよ。'),
    cocoa('しかもイーシャンテンのままにする牌は、\n7・8マンズや4・5・7・8ピンズ……\n現物もスジも無いんだ！'),
    cocoa('4のピンズは片側しか捨てられていないから、\nスジには数えないんだったね。'),
    cocoa('さあ{n}、この場面ならどうする？'),
    choice(
      ['攻める！', [cocoa('強気だね〜！　でもこの場面は*守る*ほうがおすすめだよ！', { face: 'smile', emote: 'note' })]],
      ['守る！', [cocoa('すごい判断力！！　この場面は*守る*のがおすすめだよ！', { face: 'smile', emote: 'sparkle' })]],
    ),
    cocoa('あぶない牌を捨ててテンパイしても、\nあがれる番がもう少ないし、あがっても安いよね。'),
    cocoa('ここは面子をこわして、現物の*4のソーズ*でオリる！\nその次はスジの*3のマンズ*で守れるよ！'),
    sharo('山がほとんど無いのに、安い手であぶない牌を\n捨てちゃうのはたしかに大損だわ……！', { emote: 'bang' }),

    // ---- 練習の一対 (c) と (d) ----
    scene('pracPair', [...cafeTable, ...setupBoard(PAIR_C_13, 'z3', 's7', CHIYA_RIICHI, { remain: 50, view: 'table', members: MEMBERS_B })]),
    ...setupBoard(PAIR_C_13, 'z3', 's7', CHIYA_RIICHI, { remain: 50, view: 'table', members: MEMBERS_B }),
    cocoa('それじゃあ、もう1組やってみよう！\n今度は向かいの千夜ちゃんがリーチだよ！'),
    three('pondHl', { seat: 2, codes: ['z3', 's1', 'm8', 'z6', 'p9', 's3'], label: '千夜の捨て牌' }),
    cocoa('千夜ちゃんの捨て牌は西、1ソーズ、8マンズ、\n發、9ピンズ、そして3ソーズでリーチ！'),
    three('pondHl', { seat: 2, codes: [] }),
    three('view', { name: 'center' }),
    cocoa('まず1つめの場面！　山の残りは*50枚*！\nドラ表示は7のソーズだから、ドラは*8のソーズ*だよ！'),
    three('view', { name: 'hand' }),
    cocoa('手牌にドラの8ソーズが2枚＋赤い5マンズで*ドラ3*！\nあがれば満貫8000点、\nタンヤオ付けば跳満12000点だよ！'),
    cocoa('しかも引いた西も、8のマンズも千夜ちゃんの*現物*！\nさあ{n}、どうする？'),
    choice(
      ['現物を切って攻める！', [cocoa('ナイス判断！！　迷わず*攻める*場面だよ！', { face: 'smile', emote: 'sparkle' })]],
      ['大事をとって守る', [cocoa('慎重だね！　でもここは*攻める*絶好のチャンスだよ！', { face: 'smile', emote: 'note' })]],
    ),
    cocoa('山も50枚あって、現物の西や8マンズを捨てながら\n満貫・跳満をねらえるからね！　ほしい牌も14枚だよ！'),

    // ---- 練習の一対 (d) 守る ----
    cocoa('では2つめの場面！　同じ千夜ちゃんのリーチだよ！'),
    ...setupBoard(PAIR_D_13, 'm5', 'z5', CHIYA_RIICHI, { remain: 8, view: 'center', members: MEMBERS_B }),
    cocoa('山の残りはもう*8枚*！\nドラは手に1枚も無いよ！'),
    three('view', { name: 'hand' }),
    cocoa('イーシャンテンだけど、ロンであがっても\n2000点くらいの安い手。\n進める牌は4・5マンズや3・4・6・7ピンズ。'),
    cocoa('5マンズと6ピンズは片側だけだから、\n現物もスジも無いんだよ！\nさあ{n}、今度はどうする？'),
    choice(
      ['イーシャンテンだから攻める', [cocoa('合言葉どおりだけど、この場面は*守る*ほうが得だよ！', { face: 'smile', emote: 'note' })]],
      ['現物でオリて守る！', [cocoa('うんっ！　3つのものさしで見たんだね！\nこの場面は*守る*のがおすすめだよ！', { face: 'smile', emote: 'sparkle', jump: true })]],
    ),
    cocoa('残り8枚で安くてあぶない牌ばかり。\nここは現物の8マンズや1・3ソーズでオリよう！'),
    cocoa('この場面は3つとも守る側にそろっているから、\n私に聞いてくれても「守ろう！」って答えるよ。'),
    cocoa('でも「山だけ少ない」「手だけ安い」みたいに\n1つか2つのときは、「攻めよう！」のまま。\nそこを自分で決められると、ぐんと強くなれるよ！', { face: 'smile', emote: 'heart' }),
    chino('……自分で考える所が、はっきり分かりました。', { face: 'smile', emote: 'sparkle' }),

    // ---- おさらいテスト ----
    scene('test', [...cafeTable, ...setupBoard(TEST_4_13, 'm8', 'z6', COCOA_RIICHI, { view: 'table' })]),
    ...setupBoard(TEST_4_13, 'm8', 'z6', COCOA_RIICHI, { view: 'table' }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nみんなにも1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    chino('第1問です。\n相手のリーチに対して、攻めるか守るかを\n決めることを何と言うでしょう？'),
    quiz(['◎押し引き', '振り込む', 'ノーテン'], [
      chino('攻めて「押す」か、守って「引く」かを\n決めることでしたね。'),
    ]),
    chino('正解です。押し引きの判断ができると\n対局がずっと面白くなりますね。', { face: 'smile', emote: 'sparkle' }),
    rize('第2問だ！　相手にリーチされたとき、\n自分の手は、まだあと2枚のリャンシャンテン。\nポンできる牌が出たが、どうする？'),
    quiz(['ポンして急ぐ', '◎鳴かずに守る', 'カンしてドラを増やす'], [
      rize('あと2枚以上の遠い手は、\n鳴くときも攻めずに……どうするんだった？'),
    ]),
    rize('よし、正解だ！　リーチされていて遠い手なら、\n鳴かずに守るのが鉄則だな！', { face: 'proud', emote: 'sparkle' }),
    chiya('第3問よ〜。イーシャンテンで攻めるか迷ったとき、\n*守り寄り*になるのはどれかしら？'),
    quiz(['◎山の残りが少ない', 'ドラが3枚ある', '現物を切って進める'], [
      chiya('自分の番があと2〜3回しかないときは、\nテンパイしてもあがる前に終わっちゃうわよね。'),
    ]),
    chiya('うふふ、大正解！　山の残り、手の高さ、\n捨てる牌の安全さ……3つを見るのよね。', { face: 'smile', emote: 'heart' }),
    sharo('ラスト、第4問は卓で出すわよ！\n向かいのココアがリーチしているわ。'),
    three('pondHl', { seat: 2, codes: ['z2', 'm9', 'p1', 's4', 'z5', 'm6'], label: 'ココアの捨て牌' }),
    sharo('ココアの捨て牌は、南、9マンズ、1ピンズ、\n4ソーズ、白、そして6マンズでリーチよ。'),
    three('view', { name: 'hand' }),
    sharo('{n}は8のマンズを引いたところ。\nテンパイまであと何枚か数えて、\n合言葉どおりに1枚えらんでね！'),
    pick('合言葉どおりに捨てる牌をえらんでね', ['z5'], [
      sharo('面子が1つ、雀頭が1つ、ターツが3つ。\nテンパイまであと2枚ね！\nあと2枚以上なら……どうするんだった？'),
    ]),
    three('pondHl', { seat: 2, codes: [] }),
    sharo('完璧じゃない！　あと2枚だから守る。\nココアの現物の*白*から捨てるのね！', { face: 'proud', emote: 'sparkle' }),
    se('fanfare'),
    cocoa('全問クリアーっ！！\n攻めと守りのバランス、もうバッチリだよ！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatome,
    scene('matome', cafeMatome),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '応用3', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n今日の*合言葉*をもう一回！', { face: 'smile', jump: true }),
    cocoa('*「あと1枚までなら攻める。あと2枚以上なら守る」*！', { face: 'proud', emote: 'sparkle' }),
    chino('攻めるか守るかを決めるのが「[押|お]し[引|ひ]き」。\n攻めるときも、同じくらいなら現物やスジを選びます。'),
    rize('テンパイしたら「[追|お]っかけリーチ」で攻め返してよし！\n遠い手なら鳴かずに守るんだな！'),
    cocoa('そしてイーシャンテンで迷ったら、\n*山の残り・手の高さ・捨てる牌の安全さ*の3つを見る！\nここは自分で考える腕の見せどころだよ！', { face: 'smile', emote: 'note' }),

    // ---- 次回へ ----
    hide('chino'),
    hide('rize'),
    show('rize', 'left', 'proud', 'left'),
    show('chiya', 'right', 'smile', 'right'),
    scene('end', cafeEnd),
    rize('次は私の出番だな！\n鳴いて速攻を仕掛けるタイミング、そろそろ聞きたいぞ！', { face: 'proud', emote: 'sparkle' }),
    chiya('うふふ、私は鳴かずに高い手をねらう派だから、\nリゼちゃんと意見が分かれそうだわ〜。', { face: 'smile', emote: 'note' }),
    cocoa('ふふっ、次回は*「鳴くか、鳴かないか」*だよ！\n鳴く派も鳴かない派も納得のコツを教えるからね！', { face: 'smile', emote: 'heart', jump: true }),
    n('次回、『鳴くか、鳴かないか』につづく。'),
  ],
};
