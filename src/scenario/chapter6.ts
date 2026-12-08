// 第6章 テンパイと待ち、フリテン。基本の待ち5種類、いい待ちの選び方、フリテンの決まり。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: テンパイ、待ち、両面待ち、カンチャン待ち、ペンチャン待ち、シャンポン待ち、単騎待ち、フリテン
// まだ出さない用語: ピンフ・トイトイ・チートイツ等(第7章)、流局・ノーテン・ノーテン罰符・翻・符・点数計算(第8章)、シャンテン・ノベタン・三面張
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 卓の席(場):
//   furiten1 / furitenReveal: 0 自分(手前・西)、1 リゼ(右・北)、2 ココア(向かい・東/親)、3 シャロ(左・南)。チノと千夜が横で見守る。
// 手牌はすべて @kobalab/majiang-core (赤各1・クイタンあり)で確かめてある:
//   H_RYANMEN(13枚): 待ち p3, p6 (両面待ち)
//   H_KANCHAN(13枚): 待ち p5 (カンチャン待ち)
//   H_PENCHAN(13枚): 待ち m3 (ペンチャン待ち)
//   PRAC_WAIT1(13枚): 待ち s4 (カンチャン待ち)
//   H_SHANPON(13枚): 待ち p1, z5 (シャンポン待ち)
//   H_TANKI(13枚): 待ち p8 (単騎待ち)
//   H_CHOOSE_WAIT(14枚): p7 捨て→両面(p3, p6)、p4 捨て→カンチャン(p6)
//   H_MULTI(13枚): 待ち m1, m4, m7 (3種類待ち)
//   H_F1(13枚): m8 ツモ→p3 捨て(シャンポン m8, p5)→p4 ツモ→p5 捨て(両面 p3, p6 だが捨て牌に p3 がありフリテン)
//     →リゼの p6 はフリテンでロン不可→自分で p6 ツモであがり(門前清自摸和・翻牌 發)
//   TEST_Q2(13枚): 待ち s5, s8 (選択肢の列にあるのは s5 のみ)
//   TEST_Q4(14枚): p2 捨て→両面(p3, p6)、p5 捨て→カンチャン(p3)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, seatMarks, sharo, show, term, three, wait } from '../script';

/** 両面待ちの例(13枚)。4・5のピンズで3か6待ち */
const H_RYANMEN = ['m1', 'm2', 'm3', 'p4', 'p5', 's2', 's3', 's4', 's7', 's8', 's9', 'z5', 'z5'];
const H_RYANMEN_G = ['m1', 'm2', 'm3', '_', 'p4', 'p5', '_', 's2', 's3', 's4', '_', 's7', 's8', 's9', '_', 'z5', 'z5'];
/** カンチャン待ちの例(13枚)。4・6のピンズで5待ち */
const H_KANCHAN_G = ['m2', 'm3', 'm4', '_', 'p4', 'p6', '_', 's3', 's4', 's5', '_', 's7', 's8', 's9', '_', 'z6', 'z6'];
/** ペンチャン待ちの例(13枚)。1・2のマンズで3待ち */
const H_PENCHAN_G = ['m1', 'm2', '_', 'p3', 'p4', 'p5', '_', 's4', 's5', 's6', '_', 's7', 's8', 's9', '_', 'z7', 'z7'];
/** 練習1(13枚): 3・5のソーズで4のソーズ待ち(カンチャン) */
const PRAC_WAIT1 = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's3', 's5', 's8', 's8', 'z6', 'z6', 'z6'];
const PRAC_WAIT1_OPTS = ['s2', 's4', 's6', 's7'];
/** シャンポン待ちの例(13枚)。1のピンズと白のペア2組 */
const H_SHANPON_G = ['m2', 'm3', 'm4', '_', 'p4', 'p5', 'p6', '_', 's3', 's4', 's5', '_', 'p1', 'p1', '_', 'z5', 'z5'];
/** 単騎待ちの例(13枚)。8のピンズ単騎 */
const H_TANKI_G = ['m1', 'm2', 'm3', '_', 'p4', 'p5', 'p6', '_', 's2', 's3', 's4', '_', 'z7', 'z7', 'z7', '_', 'p8'];
/** 広い待ちを選ぶ練習(14枚)。7のピンズを捨てると4・5の両面待ち */
const H_CHOOSE_WAIT = ['m2', 'm3', 'm4', 'p4', 'p5', 'p7', 's3', 's4', 's5', 's8', 's8', 'z5', 'z5', 'z5'];
/** 3種類待ちパズル(13枚)。2・3・4・5・6のマンズで1・4・7待ち */
const H_MULTI = ['m2', 'm3', 'm4', 'm5', 'm6', 'p5', 'p6', 'p7', 's3', 's4', 's5', 'z6', 'z6'];
const H_MULTI_A = ['m2', 'm3', '_', 'm4', 'm5', 'm6', '_', 'p5', 'p6', 'p7', '_', 's3', 's4', 's5', '_', 'z6', 'z6'];
const H_MULTI_B = ['m2', 'm3', 'm4', '_', 'm5', 'm6', '_', 'p5', 'p6', 'p7', '_', 's3', 's4', 's5', '_', 'z6', 'z6'];
/** フリテン実戦の手牌(13枚)。役牌(發)がすでにある */
const H_F1 = ['m2', 'm3', 'm4', 'm8', 'p3', 'p5', 'p5', 's3', 's4', 's5', 'z6', 'z6', 'z6'];
/** フリテン確認クイズの手牌(13枚)。3・4のソーズで2か5待ち、捨て牌に2のソーズあり */
const H_FURITEN2 = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's3', 's4', 's8', 's8', 'z5', 'z5', 'z5'];
/** テスト2(13枚): 6・7のソーズで5か8のソーズ待ち */
const TEST_Q2 = ['m1', 'm2', 'm3', 'm9', 'm9', 'p4', 'p5', 'p6', 's6', 's7', 'z5', 'z5', 'z5'];
const TEST_Q2_OPTS = ['s4', 's5', 's9', 'm8'];
/** テスト4(14枚): 2のピンズを捨てると4・5の両面待ち */
const TEST_Q4 = ['m2', 'm3', 'm4', 'p2', 'p4', 'p5', 's2', 's2', 's6', 's7', 's8', 'z7', 'z7', 'z7'];

/** 席ごとの風(席 0:自分 1:右 2:向かい 3:左 → 0:東 1:南 2:西 3:北)。向かいが東(親) */
const W = [2, 3, 0, 1];
const MEMBERS_F1: [Who, Who, Who] = ['rize', 'cocoa', 'sharo'];

const draw = (seat: number, code?: string): Cmd => three('draw', { seat, code });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const turn = (seat: number | null): Cmd => seatMarks(undefined, seat);

const cafeIntro: Cmd[] = [show('chino', 'left'), show('cocoa', 'center'), show('sharo', 'right')];
const cafeBreak: Cmd[] = [show('chiya', 'left', 'normal'), show('chino', 'center', 'normal'), show('sharo', 'right', 'normal')];
const cafeSecond: Cmd[] = [show('rize', 'left', 'normal'), show('cocoa', 'center', 'normal'), show('sharo', 'right', 'normal')];
const cafeMatomeA: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeEnd: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

/** フリテン実戦の途中まで(furitenReveal の続きから用) */
const K_F1_B: Cmd[] = [
  draw(2),
  discard(2, 'm9'),
  draw(3),
  discard(3, 's1'),
  draw(0, 'm8'),
  discard(0, 'p3'),
  draw(1),
  discard(1, 'z4'),
  draw(2),
  discard(2, 'p9'),
  draw(3),
  discard(3, 'm1'),
  draw(0, 'p4'),
  discard(0, 'p5'),
  draw(1),
  discard(1, 'p6'),
];

const kyokuF1 = (moves: Cmd[], turnSeat: number | null = null, view = 'table'): Cmd[] => [
  ...cafeSecond,
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: turnSeat, members: MEMBERS_F1 },
  three('deal', { hand: H_F1, dealer: 2 }),
  three('dora', { code: 'z1' }),
  ...moves,
  three('view', { name: view }),
];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const chapter6: Chapter = {
  id: 'ch6',
  title: '第6章　テンパイと待ち、フリテン',
  script: [
    // ---- 導入 ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第6章', main: 'テンパイと待ち、フリテン' },
    n('閉店後のラビットハウス。\n5人がそろい、テーブルにはいつもの牌が並んでいる。'),
    show('chiya', 'left', 'smile', 'left'),
    show('sharo', 'right', 'normal', 'right'),
    chiya('あら、シャロちゃん。\n今日はきれいなノートまで持ってきたのね。', { face: 'smile' }),
    sharo('だって、ポンとかチーとか\nちゃんと整理しておきたいじゃない！', { face: 'proud' }),
    show('rize', 'center', 'smile', 'right'),
    rize('感心だな、シャロ。\n予習も復習もばっちりじゃないか。', { face: 'smile' }),
    sharo('そ、そんな！\nリゼ先輩に褒められるなんて……！', { face: 'smile', emote: 'sparkle', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'normal', 'left'),
    hide('rize'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('よし、みんなそろったね！\n{n}も準備はいいかな？', { face: 'smile', jump: true }),
    cocoa('今日は、あがる直前の「形」を\nじっくり見ていくよ！', { face: 'proud' }),
    cocoa('あと1枚で「4面子＋1雀頭」の\nあがりの形になる状態を「テンパイ」って呼ぶの。'),
    term('tenpai'),
    chino('これまで「あと1枚であがりの形」と\n呼んでいた状態に、名前がつくんですね。'),
    cocoa('そう！　そして、テンパイのときに\n来ればあがりの形になる牌が「[待|ま]ち」だよ！'),
    term('machi'),
    chino('ココアさん。実際にあがるには役もいりますが、\n役がなくても形があと1枚ならテンパイですか？', { emote: 'question' }),
    cocoa('いい質問だね、チノちゃん！\nテンパイは「形」だけの話だから、\n役がまだなくても、あと1枚ならテンパイだよ！', { face: 'smile', emote: 'sparkle' }),
    sharo('なるほど！　実際にあがるには「形と役」が\nどっちもいるけど、テンパイは形だけで言うのね。\nメモメモ……'),
    cocoa('後半は「フリテン」っていう、\nせっかくテンパイしてもロンできなくなる\n大事なルールも教えるね！'),
    choice(
      ['待ちの見分け方、知りたい！', [cocoa('まかせて！　パズルみたいに\n楽しく見分けられるようになるよ！', { face: 'smile', emote: 'heart' })]],
      ['フリテンって言葉が気になる……', [cocoa('知らないと、うっかり引っかかっちゃう\nルールなんだ。後半で体験してもらうね！', { emote: 'note' })]],
    ),
    cocoa('まずは基本の待ちの形から！\nぜんぶで5種類あるよ。卓を見てね！', { face: 'smile' }),

    // ---- 基本の待ち①: 両面・カンチャン・ペンチャン ----
    scene('waits1', onMat(cafeIntro, [])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_RYANMEN] }),
    cocoa('1つめ！　この13枚の手牌、\n組に分けてみるよ〜。'),
    three('arrange', { rows: [H_RYANMEN_G] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/1', text: '両面待ち' }] }),
    cocoa('光っているのは4と5のピンズ。\nここに3か6のピンズが来れば順子ができるよね！'),
    cocoa('並んだ2枚の*両側*を待つ形だから\n「[両面|リャンメン]待ち」って呼ぶの！'),
    term('ryanmen'),
    sharo('3のピンズも6のピンズも4枚ずつあるから……\n合わせると最大で*8枚*もチャンスがあるのね！', { emote: 'sparkle' }),
    cocoa('おおっ、シャロちゃん計算が早い！\n両面待ちは、基本の待ちの中で\nいちばん待ち牌が多い形なんだよ！', { face: 'smile', emote: 'note' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_KANCHAN_G] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/1', text: 'カンチャン待ち' }] }),
    cocoa('2つめはこれ！\n4と6のピンズが並んでいるよ。'),
    chino('1つ数字が飛んでいますね。\nあいだの5のピンズだけが待ちになります。'),
    cocoa('そう！　あいだの1枚を待つ形は\n「カンチャン待ち」！'),
    term('kanchan'),
    chiya('4と6のあいだに5をはさむのね。\n最中のあんこみたいで、なんだかおいしそうだわ。', { face: 'smile', emote: 'note' }),
    sharo('何でも和菓子にたとえないの！\n……でも、待ちが1種類だから最大4枚なのね。', { face: 'trouble' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_PENCHAN_G] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: 'ペンチャン待ち' }] }),
    cocoa('3つめは1と2のマンズ！\nはしの2枚が残っている形だよ。'),
    rize('1の隣には0がないからな。\n3のマンズしか待てないわけか。'),
    cocoa('そのとおり！　1・2に3を待ったり、\n8・9に7を待つ、はしの片側だけの待ちを\n「ペンチャン待ち」って呼ぶよ！'),
    term('penchan'),
    chino('これも待ちは1種類、最大4枚ですね。\n両面待ちの半分しかありません。'),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [PRAC_WAIT1, PRAC_WAIT1_OPTS] }),
    cocoa('じゃあここでさっそく練習！\n上の13枚の手牌、テンパイしているよ。', { face: 'smile' }),
    cocoa('待ち牌は下の4枚のうちどれかな？'),
    pick('この手牌の待ち牌をえらんでね', ['s4'], [
      cocoa('上の手牌を左から組に分けてみて！\nあと1枚で順子になりそうな2枚があるよ。'),
    ]),
    cocoa('正解！　3と5のソーズのあいだの\n4のソーズを待つ、カンチャン待ちだね！', { face: 'smile', emote: 'sparkle' }),
    sharo('1つ飛んだ2枚を探せばいいのね。\nなんだか見つけるコツがわかってきたわ！', { face: 'smile', emote: 'note' }),
    chino('順子を作る待ちが3つありましたね。\nほかにはどんな待ち方があるんでしょう？', { emote: 'question' }),
    cocoa('ふふっ、残る2つは\n刻子や雀頭を作る待ちだよ！', { face: 'smile' }),

    // ---- 基本の待ち②: シャンポン・単騎・広い待ち選び ----
    scene('waits2', onMat(cafeIntro, [H_SHANPON_G])),
    three('lay', { rows: [H_SHANPON_G] }),
    three('hl', { at: ['0/3', '0/4'] }),
    three('label', { items: [{ at: '0/3', text: 'ペア' }, { at: '0/4', text: 'ペア' }] }),
    cocoa('4つめはこれ！\n1のピンズのペアと、白のペアが2組あるよ。'),
    chino('どちらが来ても3枚の刻子になって、\n残ったほうが雀頭になりますね。'),
    cocoa('そう！　ペア2組のどちらかを待つ形が\n「シャンポン待ち」だよ！'),
    term('shanpon'),
    cocoa('ここで問題！　シャンポン待ちも\n2種類で待てるよね。'),
    cocoa('じゃあ、これから来てくれる待ち牌は\n最大で何枚あるかな？'),
    quiz(['8枚', '◎4枚', '2枚'], [
      cocoa('同じ牌は全部で4枚ずつあるよ。\nでも手牌にすでに2枚ずつ持っているから……？'),
    ]),
    cocoa('大正解！　4枚のうち2枚は自分で持ってるから\nまだ見えていないのは2枚ずつ、最大*4枚*なの！', { emote: 'heart' }),
    sharo('2種類あるから広そうに見えるけど、\n実はカンチャンやペンチャンと同じ4枚なのね！', { face: 'proud' }),
    sharo('手牌に2枚ずつ使ってるぶん、\nほかにあるのは半分ってわけね。'),
    chino('シャロさん、説明がとても分かりやすいです。', { face: 'smile' }),
    sharo('えっ！？　そ、そうかな……\nチノちゃんに褒められると照れるじゃない！', { face: 'smile', emote: 'heart' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_TANKI_G] }),
    three('hl', { at: ['0/4'] }),
    three('label', { items: [{ at: '0/4', text: '単騎待ち' }] }),
    cocoa('そして基本の5つめ！\nもう4つの面子が全部できているよ。'),
    cocoa('残る1枚と同じ牌を引いて雀頭にする形を\n「[単騎|タンキ]待ち」って呼ぶの！'),
    term('tanki'),
    rize('単騎待ち……一騎打ちみたいで\n潔い響きだな。', { face: 'proud' }),
    chino('同じ牌は4枚ですが、自分で1枚持っているので\nまだ見えていないのは最大*3枚*ですね。'),
    cocoa('そう！　5つの基本の待ちの中で\n枚数が一番少ないのは単騎待ちなんだよ。'),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    rize('両面は最大8枚。\nカンチャン・ペンチャン・シャンポンは4枚。\n単騎は3枚、と。'),
    cocoa('だから迷ったら*両面待ち*を残すのが\nあがりやすくなるコツなんだよ！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [H_CHOOSE_WAIT] }),
    cocoa('さっそく試してみよう！\n14枚の手牌から1枚捨ててテンパイにするよ。'),
    cocoa('いちばん広い待ちになる牌は\nどれを捨てればいいかな？'),
    pick('いちばん広い待ちになる捨て牌をえらんでね', ['p7'], [
      cocoa('4・5・7のピンズのどれかを捨ててみて。\n両側を待てる両面待ちが残るのは……？'),
    ]),
    cocoa('お見事！　7のピンズを捨てれば\n4と5のピンズが残って、3か6の両面待ちだね！', { emote: 'heart' }),
    rize('4のピンズを捨ててもテンパイだが、\n5と7のカンチャン待ちになってしまう。\n待ち牌の数は、最大で倍も違うんだな。'),
    chino('ただ、たとえ両面待ちでも\nその牌がもう捨て牌にたくさん出ていたら\nあがれる牌は減ってしまいますよね。'),
    cocoa('チノちゃん鋭い！\n自分の手牌にも、捨て牌やドラ表示にも出ていない\n*まだ見えていない枚数*が、本当のチャンスなんだよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- ちょっと応用: 3種類待ちパズル ----
    scene('multi', onMat(cafeIntro, [H_MULTI])),
    three('lay', { rows: [H_MULTI] }),
    cocoa('ここでチノちゃんも喜びそうな\nミニパズルを1つだけ！', { face: 'smile', emote: 'note' }),
    cocoa('この13枚の手牌、\n待ち牌は何種類あると思う？'),
    quiz(['1種類', '2種類', '◎3種類'], [
      cocoa('左の2・3・4・5・6のマンズに注目！\n順子の分け方を変えてみてね。'),
    ]),
    cocoa('正解！　じつは*1・4・7のマンズ*の\n3種類も待てるんだよ！', { emote: 'sparkle' }),
    three('arrange', { rows: [H_MULTI_A] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: '1か4待ち' }, { at: '0/1', text: '順子' }] }),
    cocoa('4・5・6を順子と見ると\n残る2・3で*1か4*の両面待ち！'),
    chino('……待ってください。\n2・3・4を順子と見ることもできますよね。', { emote: 'sparkle' }),
    three('arrange', { rows: [H_MULTI_B] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/0', text: '順子' }, { at: '0/1', text: '4か7待ち' }] }),
    chino('そうすると残るのは5・6で、\n*4か7*の両面待ちになります。'),
    cocoa('さすがチノちゃん！　分け方を変えると\n待ちが3種類あるってわかるんだよ！', { face: 'smile', emote: 'heart' }),
    chino('パズルみたいで面白いです。', { face: 'smile', emote: 'sparkle' }),
    chiya('うふふ、チノちゃん目がキラキラしてるわね。', { face: 'smile' }),
    cocoa('難しい名前は覚えなくて大丈夫！\n「3つ以上待てる形もあるんだな」って\n知ってるだけでバッチリだよ！', { face: 'smile' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),

    // ---- ひと休み＆中間復習 ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。チノが焼きたてのクッキーを運んできた。'),
    prop('cookie'),
    chiya('わあ、いい香りね。\nさっきの待ちの形、なんだか和菓子の名前を\nつけたくなってきたわ。', { face: 'smile', emote: 'note' }),
    sharo('また始まった……\n今度はどんな名前にするつもりよ？', { face: 'trouble' }),
    chiya('両面待ちは「両翼の白うさぎ」、\nカンチャン待ちは「月見最中」なんてどうかしら？', { face: 'smile' }),
    sharo('それじゃ麻雀のルールが\nまったく伝わらないでしょ……！', { face: 'trouble', emote: 'sweat' }),
    chino('……少しおしゃれかもしれません。', { face: 'smile' }),
    sharo('チノちゃんまで感心しないで！\n……ねえ{n}、覚えてるか\nちょっと試しに聞いてもいい？', { face: 'trouble' }),
    prop(null),
    sharo('基本の5つの待ちのうち、自分で1枚持っているぶん\n見えていないのが最大3枚の待ちは、何待ちだった？'),
    quiz(['カンチャン待ち', 'ペンチャン待ち', '◎単騎待ち'], [
      sharo('4つの面子がもうできていて、\n雀頭のペアを作るための1枚を待つ形よ！'),
    ]),
    sharo('正解よ！　単騎待ちは最大3枚ね。\nしっかり頭に入ってるじゃない！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'normal', 'right'),
    rize('よし、待ちのほうはバッチリだな。'),
    cocoa('じゃあここから後半！\n大事な落とし穴のお話だよ。', { face: 'smile' }),
    sharo('落とし穴……？', { emote: 'question' }),
    cocoa('うん！　せっかくテンパイして役もあるのに\n*ロンできなくなる*ルールがあるんだよ。'),
    cocoa('さっそく4人で卓を囲んで\n実際に体験してみよう！', { face: 'smile' }),

    // ---- フリテン実戦①: 捨て牌フリテン ----
    scene('furiten1', cafeSecond),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_F1 },
    three('deal', { hand: H_F1, dealer: 2 }),
    three('dora', { code: 'z1' }),
    cocoa('東1局スタート！　今度はリゼちゃんと\nシャロちゃんも一緒に卓に入るよ〜！', { face: 'smile' }),
    sharo('リゼ先輩と同じ卓で打てますね！\nよろしくお願いします！', { face: 'smile', emote: 'sparkle' }),
    rize('ああ、手加減はしないぞ、シャロ！', { face: 'proud' }),
    turn(2),
    draw(2),
    cocoa('まずは親の私から！'),
    discard(2, 'm9'),
    turn(3),
    draw(3),
    sharo('私はこれにするわ！'),
    discard(3, 's1'),
    turn(0),
    cocoa('次は{n}の番だよ！\nもう發の刻子があるから、役はバッチリだね。'),
    three('view', { name: 'hand' }),
    draw(0, 'm8'),
    cocoa('おっ、8のマンズが重なってペアが2つ！\nいらない3のピンズを捨てて\nシャンポン待ちでテンパイしよう！', { face: 'smile', emote: 'sparkle' }),
    discard(0, 'p3'),
    chino('これで8のマンズと5のピンズの\nシャンポン待ちになりましたね。'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('よし、私の番だな。'),
    discard(1, 'z4'),
    turn(2),
    draw(2),
    cocoa('うーん、これかな！'),
    discard(2, 'p9'),
    turn(3),
    draw(3),
    sharo('なかなかそろわないわね……えいっ！'),
    discard(3, 'm1'),
    turn(0),
    three('view', { name: 'hand' }),
    draw(0, 'p4'),
    cocoa('あっ、4のピンズが来たよ！\n5のピンズを捨てれば、4・5のピンズで\n*3か6の両面待ち*に変えられるね！', { face: 'smile', emote: 'bang' }),
    sharo('シャンポン待ちより両面待ちのほうが\n待ち牌が多いものね！', { face: 'smile' }),
    cocoa('うん！　5のピンズを捨てて\n両面待ちに変えちゃおう！', { face: 'smile' }),
    discard(0, 'p5'),
    three('view', { name: 'table' }),
    turn(1),
    draw(1),
    rize('ふむ……これでいくぞ。'),
    discard(1, 'p6'),

    // ---- フリテン種明かし＆ツモあがり ----
    scene('furitenReveal', kyokuF1(K_F1_B, 1)),
    cocoa('あっ！　リゼちゃんが6のピンズを捨てたよ！', { emote: 'bang' }),
    choice(
      ['やった、ロン！', [cocoa('あわわ、ちょっとストップ！', { face: 'surprise', emote: 'bang' })]],
      ['……あれ？　ロンできる？', [cocoa('いい勘してるね〜！　じつは……', { emote: 'sparkle' })]],
    ),
    cocoa('いまの手牌、發の役もあるのに\n*6のピンズではロンできない*の！', { face: 'trouble' }),
    sharo('ええっ！？　4と5のピンズがあるのに\nどうして6でロンできないのよ！？', { face: 'surprise', emote: 'bang' }),
    three('view', { name: 'pond' }),
    three('pondHl', { seat: 0, codes: ['p3'], label: 'さっき捨てた牌' }),
    chino('あっ……{n}の捨て牌に\nさっき自分で捨てた*3のピンズ*があります。', { emote: 'bang' }),
    cocoa('チノちゃん、よく見つけたね！\n今の待ちは3か6のピンズ。\n3のピンズは、もう自分で捨てているよね。'),
    cocoa('自分の待ち牌が自分の捨て牌にある状態を\n「フリテン」って呼ぶんだよ！'),
    term('furiten'),
    cocoa('フリテンになると、*ロンができなくなる*の！', { face: 'trouble' }),
    sharo('ちょ、ちょっと待ってよ！\n捨てたのは3のピンズなのに、\n6のピンズまでロンできないの！？', { face: 'surprise', emote: 'sweat' }),
    cocoa('そうなの。ここがいちばん大事なところ！\n待ち牌のうち*1種類でも*自分の捨て牌にあると、\nどの待ち牌でもロンできなくなるんだよ。'),
    cocoa('じつはね……これを体験してほしくて\nわざと両面待ちに変えてもらったの！', { face: 'smile', emote: 'note' }),
    sharo('もう、ココアったら！\n本気でびっくりしたじゃない！', { face: 'trouble', emote: 'sweat' }),
    rize('なるほど、ココアの仕掛けだったのか。', { face: 'smile' }),
    cocoa('待ちを変えるときは、新しい待ち牌が\n自分の捨て牌にないか、見てみてね！'),
    cocoa('それに、あきらめるのはまだ早いよ！\nフリテンでも、*ツモならあがれる*の！', { face: 'smile', emote: 'sparkle' }),
    chiya('あら、そうなの？\n自分で引いてくれば大丈夫なのね！', { face: 'smile' }),
    three('pondHl', { seat: 0, codes: [] }),
    three('view', { name: 'table' }),
    turn(2),
    draw(2),
    cocoa('そのまま続けてみよう！　私はこれ！'),
    discard(2, 's9'),
    turn(3),
    draw(3),
    sharo('お願い、{n}のところに\nいい牌が行って……！'),
    discard(3, 'z3'),
    turn(0),
    three('view', { name: 'hand' }),
    draw(0, 'p6'),
    cocoa('来たーーーっ！\n自分で6のピンズを引いたよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    choice(
      ['ツモ！', [se('sparkle'), cocoa('やったー！　見事なツモあがりだよ！', { emote: 'heart', jump: true })]],
      ['フリテンでもツモ！', [rize('おお、しっかり覚えていたか！\n見事なツモあがりだな！', { face: 'smile', emote: 'sparkle' })]],
    ),
    turn(null),
    se('fanfare'),
    sharo('よかったあ……！\nフリテンでもツモならあがれるのね！', { face: 'smile', emote: 'heart' }),
    chiya('うふふ、シャロちゃんったら、対戦相手なのに\nずっと{n}の応援をしてたのね。', { face: 'smile', emote: 'note' }),
    rize('たしかに、ツモられて点数を払う側なのに\n一番うれしそうだな。', { face: 'smile' }),
    sharo('はっ……！　つ、つい{n}と一緒に\n見入ってしまって……！\n練習なんだからいいじゃない！', { face: 'trouble', emote: 'sweat', shake: true }),
    cocoa('もう1つ。捨てた牌が誰かに鳴かれて\n捨て牌の列から消えていても、\nそれが待ち牌なら、やっぱりフリテンだよ。'),
    sharo('じゃあ、自分の捨て牌だけじゃなくて\nほかの人が自分から鳴いた牌も\n気にしておかないといけないのね……！', { emote: 'question' }),
    cocoa('そのとおり！　自分が捨てた牌を鳴かれたときは\nうっかり忘れやすいから気をつけてね！'),
    chino('フリテンになったら、その局は\nもうずっとロンできないんですか？', { emote: 'question' }),
    cocoa('ううん。リーチ前なら手牌を組み替えて\n捨て牌にない待ちに変えれば、\nまたロンできるようになるよ！'),

    // ---- 見逃しフリテン＆確認 ----
    scene('furiten2', onMat(cafeSecond, [['p6'], H_RYANMEN])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [['p6'], H_RYANMEN] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: 'ほかの人の捨て牌' }] }),
    cocoa('フリテンになる理由は、もう1つあるんだよ。'),
    cocoa('ほかの人が捨てた待ち牌で\nロンせずに*見逃した*ときもフリテンになるの！'),
    rize('役がなくてロンできなかったときは\nどうなるんだ？', { emote: 'question' }),
    cocoa('それも見逃したことになるよ。\n役があるかどうかは関係ないの。'),
    chino('見逃しのフリテンは\nいつまで続くんですか？', { emote: 'question' }),
    cocoa('リーチ前なら、次に自分の番が来て\n1枚捨てれば、元に戻るよ。'),
    cocoa('でもね……*リーチしたあと*に見逃すと\nその局が終わるまでずっとフリテンなの！', { face: 'trouble', emote: 'sweat' }),
    sharo('ひぇっ、リーチのあとにうっかり見逃したら\nずっとツモしかできなくなるのね……！', { face: 'surprise', emote: 'sweat' }),
    cocoa('じゃあ、しっかり頭に入ったか確認クイズ！', { face: 'smile' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['s2'], H_FURITEN2] }),
    three('label', { items: [{ at: '0/0', text: '自分の捨て牌' }] }),
    cocoa('待ちが「2と5のソーズ」のとき、\n自分の捨て牌に「2のソーズ」があるよ。'),
    cocoa('ほかの人が「5のソーズ」を捨てたら\nロンできるかな？'),
    quiz(['ロンできる', '◎ロンできない', 'ツモもできない'], [
      cocoa('待ち牌のうち1種類でも\n自分の捨て牌にあると……？'),
    ]),
    cocoa('正解！　捨てていない5のソーズでも\nフリテンだからロンできないよ！', { face: 'smile' }),
    rize('私からも1つ聞いていいか？\n同じ場面で、自分で5のソーズを引いたらどうなる？'),
    quiz(['◎ツモであがれる', 'フリテンだからダメ'], [
      rize('フリテンでできなくなるのはロンだけだったな。\n自分で引いたときはどうだった？'),
    ]),
    rize('よし、完璧だ！\nフリテンでも役があればツモであがれるぞ！', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeSecond, [H_RYANMEN])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_RYANMEN] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nいつものように牌の補助表示はかくすよ！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('前回みたいに、今日もみんなで\n順番に問題を出していこうか！', { face: 'smile', emote: 'note' }),
    sharo('ノートにまとめたばっかりだから、\nいい問題が出せそうよ！', { face: 'proud', emote: 'sparkle' }),
    chiya('うふふ、みんな張り切ってるわね。\n深呼吸して、ゆっくり考えてね、{n}。', { face: 'smile', emote: 'note' }),
    cocoa('第1問！　あと1枚であがりの形になる状態を\n何と呼ぶんだったかな？'),
    quiz(['◎テンパイ', 'フリテン', '門前'], [
      cocoa('リーチを宣言する条件でもあった\n「あと1枚」の状態の名前だよ！'),
    ]),
    cocoa('バッチリ！　テンパイだね！', { face: 'smile' }),
    three('lay', { rows: [TEST_Q2, TEST_Q2_OPTS] }),
    chino('第2問です。上の13枚の手牌はテンパイです。\n下の4枚から待ち牌をえらんでください。'),
    pick('この手牌の待ち牌をえらんでね', ['s5'], [
      chino('左から組に分けてみましょう。\nソーズの2枚とくっついて順子になる牌はどれでしょう？'),
    ]),
    chino('正解です。6・7のソーズの両面待ちなので、\n5のソーズと8のソーズが待ち牌ですね。', { face: 'smile' }),
    three('lay', { rows: [['p4', 'p5', '_', 'p4', 'p6', '_', 'm1', 'm2', '_', 'p1', 'p1', 'z5', 'z5', '_', 'p8']] }),
    sharo('第3問よ！　5つの基本の待ちの中で、\n待ち牌が最大8枚と一番多いのは？'),
    quiz(['◎両面待ち', 'カンチャン待ち', 'シャンポン待ち'], [
      sharo('並んだ2枚の数牌の両側を待てる形よ！\n2種類×4枚で最大8枚になる待ちは……？'),
    ]),
    sharo('大正解！　迷ったら両面待ちね！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q4] }),
    rize('第4問だ！　この14枚の手牌から1枚捨てて\nいちばん広い両面待ちにするなら、どれを捨てる？'),
    pick('いちばん広い待ちになる捨て牌をえらんでね', ['p2'], [
      rize('ピンズの3枚をよく見てみろ。\nどの1枚を捨てれば、並んだ2枚が残る？'),
    ]),
    rize('見事だ！　2のピンズを捨てれば\n4・5のピンズの両面待ちになるな！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [['p6'], H_RYANMEN] }),
    three('label', { items: [{ at: '0/0', text: '見逃した待ち牌' }] }),
    chiya('第5問よ。リーチしたあと、ほかの人が\n捨てた待ち牌を、見逃してしまったわ。'),
    chiya('次に自分が1枚捨てたら、\nまたロンできるようになるかしら？'),
    quiz(['ロンできるようになる', '◎この局はもうロンできない'], [
      chiya('リーチの前とあとで、違いがあったわよね。\nリーチしたあとに見逃すと……？'),
    ]),
    chiya('うふふ、大正解！　リーチしたあとの見逃しは\nその局が終わるまでずっとフリテンなのよね。', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [['s2'], H_FURITEN2] }),
    three('label', { items: [{ at: '0/0', text: '自分の捨て牌' }] }),
    cocoa('ラスト、第6問！\nフリテンの状態でも、役があるときにできる\nあがり方はどれかな？'),
    quiz(['ロンだけ', '◎ツモだけ', 'どちらもできない'], [
      cocoa('フリテンで禁止されるのは人の捨て牌からのロン。\n自分で引いてきたときは……？'),
    ]),
    cocoa('正解！　フリテンでできなくなるのはロンだけ。\n役があれば、自分で引く*ツモ*なら\nちゃんとあがれるんだよね！', { face: 'smile' }),
    three('label', { items: [] }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\n{n}、待ちもフリテンも\nもうバッチリ完璧だよ！', { emote: 'sparkle', jump: true }),
    chino('これだけ待ちが見えれば、\n対局でも自信を持って打てますね。', { face: 'smile' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第6章', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n今日覚えたことをふりかえろう！', { face: 'smile', jump: true }),
    cocoa('あと1枚であがりの形になる状態が「テンパイ」。\n来ればあがりの形になる牌が「[待|ま]ち」だったね！'),
    chino('並んだ2枚の両側を待つ「[両面|リャンメン]待ち」は\n最大8枚で、いちばん広い待ちです。'),
    rize('あいだを待つ「カンチャン待ち」、\nはしの片側を待つ「ペンチャン待ち」は最大4枚だ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('ペア2組の「シャンポン待ち」も最大4枚。\n雀頭の1枚を待つ「[単騎|タンキ]待ち」は最大3枚よ！'),
    chiya('そして、待ち牌が自分の捨て牌にあるときや\n見逃したときに起きるのが「フリテン」ね。'),
    cocoa('フリテンだとロンはできないけど、役があれば\n*ツモならあがれる*！　これも忘れずにね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    sharo('待ちの種類まで分かると、\n手牌の見え方がぜんぜん違ってくるわね！', { face: 'smile' }),
    chiya('うふふ、シャロちゃんのノートも\nずいぶんぎっしり埋まったわね。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすごい成長だよ〜！\nお姉ちゃん感動しちゃった！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('これで形も鳴きも待ちも一通りそろったな。\nそろそろ、もっと色んな役も覚えてみたいぞ！', { face: 'proud' }),
    chino('今はまだ4つの役だけですからね。\nよく出る役を増やせれば、さらに楽しそうです。', { face: 'smile' }),
    cocoa('よ〜し！　次回はよく出る役をどーんと紹介！\nいろんなあがり方を覚えちゃおう！', { face: 'proud', emote: 'sparkle' }),
    n('次回、『役を増やそう』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
