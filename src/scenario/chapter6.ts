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
    n('閉店後のラビットハウス。\n5人がそろい、テーブルに牌が並んでいる。'),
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
    cocoa('今日はあがる直前の「形」を見ていくよ！', { face: 'proud' }),
    cocoa('あと1枚であがりの形になる状態を\n「テンパイ」って呼ぶの。'),
    term('tenpai'),
    chino('「あと1枚」の状態に名前がつくんですね。'),
    cocoa('そう！　来ればあがりの形になる牌が\n「[待|ま]ち」だよ！'),
    term('machi'),
    chino('役がなくても、形があと1枚なら\nテンパイですか？', { emote: 'question' }),
    cocoa('いい質問！　テンパイは形だけの話だから\n役がなくてもテンパイだよ！', { face: 'smile', emote: 'sparkle' }),
    sharo('あがるには「形と役」がいるけど\nテンパイは形だけで言うのね。メモメモ……'),
    cocoa('後半は、テンパイしてもロンできなくなる\n「フリテン」も教えるね！'),
    choice(
      ['待ちの見分け方、知りたい！', [cocoa('まかせて！　パズルみたいに\n楽しく見分けられるよ！', { face: 'smile', emote: 'heart' })]],
      ['フリテンって言葉が気になる……', [cocoa('うっかり引っかかりやすいルールだから\n後半で体験しようね！', { emote: 'note' })]],
    ),
    cocoa('まずは基本の待ち5種類から見ていこう！', { face: 'smile' }),

    // ---- 基本の待ち①: 両面・カンチャン・ペンチャン ----
    scene('waits1', onMat(cafeIntro, [])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_RYANMEN] }),
    cocoa('1つめ！　13枚を組に分けてみるよ。'),
    three('arrange', { rows: [H_RYANMEN_G] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/1', text: '両面待ち' }] }),
    cocoa('4・5のピンズに、3か6が来れば順子になるね！'),
    cocoa('並んだ2枚の*両側*を待つ形だから\n「[両面|リャンメン]待ち」って呼ぶの！'),
    term('ryanmen'),
    sharo('3も6も4枚ずつあるから\n合わせて最大*8枚*もあるのね！', { emote: 'sparkle' }),
    cocoa('計算が早いね！　基本の待ちの中で\nいちばん待ち牌が多い形だよ！', { face: 'smile', emote: 'note' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_KANCHAN_G] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/1', text: 'カンチャン待ち' }] }),
    cocoa('2つめはこれ！　4と6のピンズだよ。'),
    chino('1つ飛んでいますね。\nあいだの5のピンズだけが待ちです。'),
    cocoa('そう！　あいだの1枚を待つ形は\n「カンチャン待ち」！'),
    term('kanchan'),
    chiya('4と6のあいだに5をはさむのね。\n最中のあんこみたいでおいしそうだわ。', { face: 'smile', emote: 'note' }),
    sharo('和菓子にたとえないの！\n……でも1種類だから最大4枚ね。', { face: 'trouble' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_PENCHAN_G] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: 'ペンチャン待ち' }] }),
    cocoa('3つめは1・2のマンズ！\nはしの2枚の形だよ。'),
    rize('0はないから3のマンズしか待てないな。'),
    cocoa('1・2で3、8・9で7を待つ\n片側だけの形を「ペンチャン待ち」って呼ぶよ！'),
    term('penchan'),
    chino('これも1種類で最大4枚、両面待ちの半分ですね。'),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [PRAC_WAIT1, PRAC_WAIT1_OPTS] }),
    cocoa('さっそく練習！　上の手牌はテンパイだよ。', { face: 'smile' }),
    cocoa('待ち牌は下の4枚のうちどれかな？'),
    pick('この手牌の待ち牌をえらんでね', ['s4'], [
      cocoa('あと1枚で順子になる2枚を探してみて！'),
    ]),
    cocoa('正解！　3と5のあいだの4のソーズを待つ\nカンチャン待ちだね！', { face: 'smile', emote: 'sparkle' }),
    sharo('1つ飛んだ2枚を探せばいいのね！', { face: 'smile', emote: 'note' }),
    chino('順子の待ちが3つ出ましたね。\nほかにはどんな待ちがあるんでしょう？', { emote: 'question' }),
    cocoa('残る2つは刻子や雀頭を作る待ちだよ！', { face: 'smile' }),

    // ---- 基本の待ち②: シャンポン・単騎・広い待ち選び ----
    scene('waits2', onMat(cafeIntro, [H_SHANPON_G])),
    three('lay', { rows: [H_SHANPON_G] }),
    three('hl', { at: ['0/3', '0/4'] }),
    three('label', { items: [{ at: '0/3', text: 'ペア' }, { at: '0/4', text: 'ペア' }] }),
    cocoa('4つめは1のピンズと白、ペアが2組ある形！'),
    chino('どちらが来ても刻子になって\n残ったほうが雀頭になりますね。'),
    cocoa('そう！　ペア2組のどちらかを待つ形が\n「シャンポン待ち」だよ！'),
    term('shanpon'),
    cocoa('ここで問題！　シャンポン待ちも2種類だよね。'),
    cocoa('これから来てくれる待ち牌は最大で何枚かな？'),
    quiz(['8枚', '◎4枚', '2枚'], [
      cocoa('4枚ずつのうち、手牌にもう2枚ずつあるよ！'),
    ]),
    cocoa('大正解！　まだ見えていないのは最大*4枚*なの！', { emote: 'heart' }),
    sharo('2種類あるけど、自分で2枚ずつ持ってるぶん……', { face: 'proud' }),
    sharo('カンチャンたちと同じ最大4枚になるのね！'),
    chino('シャロさん、説明がとても分かりやすいです。', { face: 'smile' }),
    sharo('そ、そうかな……褒められると照れるじゃない！', { face: 'smile', emote: 'heart' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    three('lay', { rows: [H_TANKI_G] }),
    three('hl', { at: ['0/4'] }),
    three('label', { items: [{ at: '0/4', text: '単騎待ち' }] }),
    cocoa('5つめ！　4面子がもうできているよ。'),
    cocoa('残る1枚と同じ牌を引いて雀頭にする\n「[単騎|タンキ]待ち」だよ！'),
    term('tanki'),
    rize('単騎待ち……一騎打ちみたいで潔いな。', { face: 'proud' }),
    chino('1枚持っているので、まだ見えていないのは\n最大*3枚*ですね。'),
    cocoa('そう、基本の5つで一番少ない待ちだよ。'),
    three('label', { items: [] }),
    three('hl', { codes: [] }),
    rize('両面8枚、カンチャン・ペンチャン・シャンポン4枚、\n単騎3枚か。'),
    cocoa('迷ったら*両面待ち*を残すのがコツだよ！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [H_CHOOSE_WAIT] }),
    cocoa('試してみよう！　1枚捨ててテンパイにするよ。'),
    cocoa('いちばん広い待ちになる牌はどれかな？'),
    pick('広い待ちになる捨て牌をえらんでね', ['p7'], [
      cocoa('4・5・7のピンズから、両面待ちが残る捨て牌は？'),
    ]),
    cocoa('お見事！　7のピンズを捨てれば\n4・5が残って両面待ちだね！', { emote: 'heart' }),
    rize('4を捨てると5・7のカンチャン待ちで\n枚数が最大で倍も違うな。'),
    chino('ただ、両面待ちでも捨て牌にたくさん出ていたら\nあがれる牌は減りますよね。'),
    cocoa('鋭い！　手牌や捨て牌、ドラ表示に出ていない\n*まだ見えていない枚数*が本当のチャンスだよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- ちょっと応用: 3種類待ちパズル ----
    scene('multi', onMat(cafeIntro, [H_MULTI])),
    three('lay', { rows: [H_MULTI] }),
    cocoa('ここでミニパズルを1つ！', { face: 'smile', emote: 'note' }),
    cocoa('この手牌、待ちは何種類あると思う？'),
    quiz(['1種類', '2種類', '◎3種類'], [
      cocoa('2〜6のマンズで順子の分け方を変えてみて！'),
    ]),
    cocoa('正解！　*1・4・7のマンズ*の3種類だよ！', { emote: 'sparkle' }),
    three('arrange', { rows: [H_MULTI_A] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: '1か4待ち' }, { at: '0/1', text: '順子' }] }),
    cocoa('4・5・6を順子と見ると\n残る2・3で*1か4*の両面待ち！'),
    chino('……2・3・4を順子と見ることもできますね。', { emote: 'sparkle' }),
    three('arrange', { rows: [H_MULTI_B] }),
    three('hl', { at: ['0/1'] }),
    three('label', { items: [{ at: '0/0', text: '順子' }, { at: '0/1', text: '4か7待ち' }] }),
    chino('そうすると残るのは5・6で\n*4か7*の両面待ちです。'),
    cocoa('さすがチノちゃん！\n分け方で3種類待てるとわかるんだよ！', { face: 'smile', emote: 'heart' }),
    chino('パズルみたいで面白いです。', { face: 'smile', emote: 'sparkle' }),
    chiya('うふふ、チノちゃん目がキラキラしてるわね。', { face: 'smile' }),
    cocoa('「3つ以上待てる形もある」と知っていれば\nバッチリだよ！', { face: 'smile' }),
    three('label', { items: [] }),
    three('hl', { codes: [] }),

    // ---- ひと休み＆中間復習 ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'mode3d', on: false },
    wait(400),
    n('ひと休み。チノがクッキーを運んできた。'),
    prop('cookie'),
    chiya('いい香りね。さっきの待ちにも\n和菓子の名前をつけたくなってきたわ。', { face: 'smile', emote: 'note' }),
    sharo('また始まった……どんな名前にする気？', { face: 'trouble' }),
    chiya('両面は「両翼の白うさぎ」、\nカンチャンは「月見最中」なんてどう？', { face: 'smile' }),
    sharo('ルールがまったく伝わらないでしょ……！', { face: 'trouble', emote: 'sweat' }),
    chino('……少しおしゃれかもしれません。', { face: 'smile' }),
    sharo('チノちゃんまで感心しないで！\n……ねえ{n}、1つ確認していい？', { face: 'trouble' }),
    prop(null),
    sharo('基本の5つで、見えていない枚数が\n最大3枚の待ちは何だった？'),
    quiz(['カンチャン待ち', 'ペンチャン待ち', '◎単騎待ち'], [
      sharo('雀頭になる1枚を待つ形よ！'),
    ]),
    sharo('正解よ！　単騎待ちは最大3枚ね！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'normal', 'right'),
    rize('よし、待ちのほうはバッチリだな。'),
    cocoa('後半は大事な落とし穴のお話だよ！', { face: 'smile' }),
    sharo('落とし穴……？', { emote: 'question' }),
    cocoa('テンパイして役もあるのに\n*ロンできなくなる*ルールがあるの。'),
    cocoa('4人で卓を囲んで体験してみよう！', { face: 'smile' }),

    // ---- フリテン実戦①: 捨て牌フリテン ----
    scene('furiten1', cafeSecond),
    three('fieldPrep'),
    { t: 'mode3d', on: true },
    three('field', { round: '東1局' }),
    { t: 'seats', on: true, winds: W, turn: null, members: MEMBERS_F1 },
    three('deal', { hand: H_F1, dealer: 2 }),
    three('dora', { code: 'z1' }),
    cocoa('東1局スタート！\nリゼちゃんとシャロちゃんも卓に入るよ！', { face: 'smile' }),
    sharo('リゼ先輩と同じ卓ですね！　よろしくお願いします！', { face: 'smile', emote: 'sparkle' }),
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
    cocoa('{n}の番！　發の刻子でもう役はあるね。'),
    three('view', { name: 'hand' }),
    draw(0, 'm8'),
    cocoa('8のマンズが重なったね！　3のピンズを捨てて\nシャンポン待ちでテンパイしよう！', { face: 'smile', emote: 'sparkle' }),
    discard(0, 'p3'),
    chino('8のマンズと5のピンズのシャンポン待ちですね。'),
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
    cocoa('4のピンズが来た！　5のピンズを捨てれば\n*3か6の両面待ち*に変えられるね！', { face: 'smile', emote: 'bang' }),
    sharo('両面待ちのほうが枚数が多いものね！', { face: 'smile' }),
    cocoa('5のピンズを捨てて変えちゃおう！', { face: 'smile' }),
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
    cocoa('發の役はあるけど*6のピンズではロンできない*の！', { face: 'trouble' }),
    sharo('ええっ、どうしてロンできないの！？', { face: 'surprise', emote: 'bang' }),
    three('view', { name: 'pond' }),
    three('pondHl', { seat: 0, codes: ['p3'], label: 'さっき捨てた牌' }),
    chino('あっ……{n}の捨て牌に\nさっき自分で捨てた*3のピンズ*があります。', { emote: 'bang' }),
    cocoa('よく見つけたね！　3か6の待ちのうち\n3のピンズをもう自分で捨てているよね。'),
    cocoa('待ち牌が自分の捨て牌にある状態を\n「フリテン」って呼ぶの！'),
    term('furiten'),
    cocoa('フリテンになると、*ロンができなくなる*の！', { face: 'trouble' }),
    sharo('捨てたのは3なのに、6でもロンできないの！？', { face: 'surprise', emote: 'sweat' }),
    cocoa('そう！　待ち牌が*1種類でも*捨て牌にあると\nどの待ち牌でもロンできないの。'),
    cocoa('これを体験してほしくて\nわざと両面待ちに変えてもらったんだ！', { face: 'smile', emote: 'note' }),
    sharo('もう、びっくりしたじゃない！', { face: 'trouble', emote: 'sweat' }),
    rize('なるほど、ココアの仕掛けだったのか。', { face: 'smile' }),
    cocoa('待ちを変えるときは自分の捨て牌を確かめてね！'),
    cocoa('でもフリテンでも*ツモならあがれる*よ！', { face: 'smile', emote: 'sparkle' }),
    chiya('自分で引いてくれば大丈夫なのね！', { face: 'smile' }),
    three('pondHl', { seat: 0, codes: [] }),
    three('view', { name: 'table' }),
    turn(2),
    draw(2),
    cocoa('そのまま続けてみよう！　私はこれ！'),
    discard(2, 's9'),
    turn(3),
    draw(3),
    sharo('お願い、{n}にいい牌が行って……！'),
    discard(3, 'z3'),
    turn(0),
    three('view', { name: 'hand' }),
    draw(0, 'p6'),
    cocoa('来たっ！　自分で6のピンズを引いたよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    choice(
      ['ツモ！', [se('sparkle'), cocoa('やったー！　見事なツモあがりだよ！', { emote: 'heart', jump: true })]],
      ['フリテンでもツモ！', [rize('おお、しっかり覚えていたか！\n見事なツモあがりだな！', { face: 'smile', emote: 'sparkle' })]],
    ),
    turn(null),
    se('fanfare'),
    sharo('よかったあ……！\nフリテンでもツモならあがれるのね！', { face: 'smile', emote: 'heart' }),
    chiya('うふふ、シャロちゃん対戦相手なのに\nずっと{n}を応援してたわね。', { face: 'smile', emote: 'note' }),
    rize('点数を払う側なのに一番うれしそうだな。', { face: 'smile' }),
    sharo('つ、つい見入っちゃっただけよ！', { face: 'trouble', emote: 'sweat', shake: true }),
    cocoa('なお、捨てた牌を鳴かれて列から消えていても\n待ち牌ならフリテンになるよ。'),
    sharo('鳴かれた牌も覚えておかないとね！', { emote: 'bang' }),
    cocoa('そう、うっかり忘れやすいから気をつけてね！'),
    chino('その局はずっとロンできないんですか？', { emote: 'question' }),
    cocoa('リーチ前なら、捨て牌にない待ちに変えれば\nまたロンできるよ！'),

    // ---- 見逃しフリテン＆確認 ----
    scene('furiten2', onMat(cafeSecond, [['p6'], H_RYANMEN])),
    { t: 'seats', on: false },
    three('mat'),
    wait(300),
    three('lay', { rows: [['p6'], H_RYANMEN] }),
    three('hl', { at: ['0/0'] }),
    three('label', { items: [{ at: '0/0', text: 'ほかの人の捨て牌' }] }),
    cocoa('フリテンになる理由はもう1つあるよ。'),
    cocoa('人の捨てた待ち牌を*見逃した*ときも\nフリテンになるの！'),
    rize('役がなくてロンできなかったときは？', { emote: 'question' }),
    cocoa('それも見逃しと同じでフリテンになるよ。'),
    chino('見逃しのフリテンは\nいつまで続くんですか？', { emote: 'question' }),
    cocoa('リーチ前なら、次に1枚捨てれば元に戻るよ。'),
    cocoa('でも*リーチしたあとに見逃すと*\nその局はずっとフリテンなの！', { face: 'trouble', emote: 'sweat' }),
    sharo('ひぇっ、リーチ後の見逃しはずっとツモだけなのね！', { face: 'surprise', emote: 'sweat' }),
    cocoa('じゃあ確認クイズ！', { face: 'smile' }),
    three('hl', { codes: [] }),
    three('lay', { rows: [['s2'], H_FURITEN2] }),
    three('label', { items: [{ at: '0/0', text: '自分の捨て牌' }] }),
    cocoa('2と5のソーズ待ちで、自分の捨て牌に\n2のソーズがあるよ。'),
    cocoa('人が5のソーズを捨てたらロンできる？'),
    quiz(['ロンできる', '◎ロンできない', 'ツモもできない'], [
      cocoa('待ち牌のうち1種類でも\n自分の捨て牌にあると……？'),
    ]),
    cocoa('正解！　捨てていない5のソーズでも\nロンできないよ！', { face: 'smile' }),
    rize('同じ場面で、自分で5のソーズを引いたら？'),
    quiz(['◎ツモであがれる', 'フリテンだからダメ'], [
      rize('フリテンでできなくなるのはロンだけだぞ。'),
    ]),
    rize('完璧だ！　役があればツモであがれるぞ！', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeSecond, [H_RYANMEN])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_RYANMEN] }),
    cocoa('仕上げのおさらいテスト！\n牌の補助表示はかくすね！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('今日もみんなで順番に出題しよう！', { face: 'smile', emote: 'note' }),
    sharo('ノートにまとめたからいい問題が出せそうよ！', { face: 'proud', emote: 'sparkle' }),
    chiya('ゆっくり考えてね、{n}。', { face: 'smile', emote: 'note' }),
    cocoa('第1問！　あと1枚であがりの形になる状態は？'),
    quiz(['フリテン', '◎テンパイ', '門前'], [
      cocoa('リーチの条件でもある「あと1枚」の名前だよ！'),
    ]),
    cocoa('バッチリ！　テンパイだね！', { face: 'smile' }),
    three('lay', { rows: [TEST_Q2, TEST_Q2_OPTS] }),
    chino('第2問です。上の手牌はテンパイです。\n下の4枚から待ち牌をえらんでください。'),
    pick('この手牌の待ち牌をえらんでね', ['s5'], [
      chino('ソーズの2枚と順子になる牌はどれでしょう？'),
    ]),
    chino('正解です。6・7の両面待ちで5と8が待ちですね。', { face: 'smile' }),
    three('lay', { rows: [['p4', 'p5', '_', 'p4', 'p6', '_', 'm1', 'm2', '_', 'p1', 'p1', 'z5', 'z5', '_', 'p8']] }),
    sharo('第3問よ！　基本の5つの待ちで\n最大8枚と一番多いのは？'),
    quiz(['カンチャン待ち', 'シャンポン待ち', '◎両面待ち'], [
      sharo('並んだ2枚の両側を待つ形よ！'),
    ]),
    sharo('大正解！　迷ったら両面待ちね！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q4] }),
    rize('第4問！　1枚捨てていちばん広い両面待ちに\nするなら、どれを捨てる？'),
    pick('広い待ちになる捨て牌をえらんでね', ['p2'], [
      rize('ピンズ3枚のうち、どれを捨てれば並んだ2枚が残る？'),
    ]),
    rize('見事だ！　2のピンズを捨てれば\n4・5のピンズの両面待ちになるな！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [['p6'], H_RYANMEN] }),
    three('label', { items: [{ at: '0/0', text: '見逃した待ち牌' }] }),
    chiya('第5問よ。リーチ後に待ち牌を見逃したわ。'),
    chiya('次に1枚捨てたら、またロンできるかしら？'),
    quiz(['ロンできるようになる', '◎この局はもうロンできない'], [
      chiya('リーチしたあとに見逃すとどうなったかしら？'),
    ]),
    chiya('大正解！　リーチ後の見逃しは\nその局ずっとフリテンなのよね。', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [['s2'], H_FURITEN2] }),
    three('label', { items: [{ at: '0/0', text: '自分の捨て牌' }] }),
    cocoa('ラスト、第6問！　フリテンでも\n役があるときにできるあがり方は？'),
    quiz(['ロンだけ', '◎ツモだけ', 'どちらもできない'], [
      cocoa('ロンはできないけど、自分で引いたときは？'),
    ]),
    cocoa('正解！　役があれば*ツモ*ならあがれるよ！', { face: 'smile' }),
    three('label', { items: [] }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\n待ちもフリテンもバッチリだよ！', { emote: 'sparkle', jump: true }),
    chino('これなら対局でも自信を持って打てますね。', { face: 'smile' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第6章', main: '今日のまとめ' },
    cocoa('今日覚えたことをふりかえろう！', { face: 'smile', jump: true }),
    cocoa('あと1枚の形が「テンパイ」、\n来ればそろう牌が「[待|ま]ち」だね！'),
    chino('両側を待つ「[両面|リャンメン]待ち」は最大8枚で一番広いです。'),
    rize('あいだの「カンチャン待ち」と\n片側の「ペンチャン待ち」は最大4枚だ。'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('ペア2組の「シャンポン待ち」は最大4枚、\n雀頭を待つ「[単騎|タンキ]待ち」は最大3枚よ！'),
    chiya('待ち牌が自分の捨て牌にあるときや\n見逃したときは「フリテン」ね。'),
    cocoa('フリテンはロンできないけど\n*ツモならあがれる*！　これも忘れずにね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    sharo('待ちが分かると手牌の見え方が変わるわね！', { face: 'smile' }),
    chiya('シャロちゃんのノートもぎっしりね。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすごい成長だよ〜！\nお姉ちゃん感動しちゃった！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('そろそろ、もっと色んな役も覚えたいぞ！', { face: 'proud' }),
    chino('今は4つだけですから、増えると楽しそうです。', { face: 'smile' }),
    cocoa('次回はよく出る役をどーんと紹介するよ！', { face: 'proud', emote: 'sparkle' }),
    n('次回、『役を増やそう』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
