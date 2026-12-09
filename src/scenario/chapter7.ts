// 第7章 役を増やそう。よく出る8つの役(ピンフ、イーペーコー、三色同順、イッツー、トイトイ、チートイツ、ホンイツ、チンイツ)と役満の紹介。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: ピンフ、イーペーコー、三色同順、イッツー、トイトイ、チートイツ、ホンイツ、チンイツ、役満
// まだ出さない用語: 翻、符、満貫、跳満、倍満、点数計算、流局、ノーテン、ノーテン罰符(第8章)
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
//
// 手牌はすべて @kobalab/majiang-core (赤各1・クイタンあり、東1局・南家)で確かめてある:
//   H_PINFU_13 + p6: 平和
//   H_PINFU_NG_13 + p5: 役なし(4・6のカンチャン待ちのためピンフ不成立)
//   H_IIPEIKOU_G (s5 あがり): 平和・一盃口
//   H_SANSHOKU_G: 三色同順(鳴いても成立)
//   H_ITTSU_G: 一気通貫(鳴いても成立)
//   PRAC_SANSHOKU + s7: 三色同順 / + s4: 役なし
//   H_TOITOI_G (m9 ポン): 対々和
//   H_CHIITOI_G: 七対子
//   H_CHIITOI_NG (m3 が4枚): 役なし(同じ牌4枚はペア2組に数えられない)
//   H_HONITSU_G (z5 ポン): 混一色・翻牌 白
//   H_CHINITSU_G: 清一色・平和
//   PRAC_HONITSU_NG (p5 を捨てて m9 あがり): 混一色・翻牌 白
//   H_DAISANGEN_G: 大三元(役満)
//   TEST_Q1_G: 三色同順(2・3・4) / TEST_Q2_G: 一気通貫(ピンズ) / TEST_Q3_G: 七対子
//   TEST_Q4_G: 対々和(s3 ポン) / TEST_Q5_G: 混一色(ソーズ＋白ポン) / TEST_Q6_13 + p3: 役なし(白の雀頭でピンフ不成立)
import { type Chapter, type Cmd, chino, chiya, choice, cocoa, hide, n, pick, prop, quiz, rize, scene, se, sharo, show, term, three, tippy, wait } from '../script';

/** ピンフの例(13枚・4・5ピンズ両面待ち＋あがり牌6p) */
const H_PINFU_13 = ['m1', 'm2', 'm3', '_', 'p4', 'p5', '_', 's3', 's4', 's5', '_', 's7', 's8', 's9', '_', 's8', 's8'];
/** ピンフにならない例(13枚・4・6ピンズ カンチャン待ち＋あがり牌5p) */
const H_PINFU_NG_13 = ['m1', 'm2', 'm3', '_', 'p4', 'p6', '_', 's3', 's4', 's5', '_', 's7', 's8', 's9', '_', 's8', 's8'];
/** イーペーコーの例(14枚・234マンズが2組) */
const H_IIPEIKOU_G = ['m2', 'm3', 'm4', '_', 'm2', 'm3', 'm4', '_', 'p5', 'p6', 'p7', '_', 's3', 's4', 's5', '_', 's9', 's9'];
/** 三色同順の例(14枚・345が3種類) */
const H_SANSHOKU_G = ['m3', 'm4', 'm5', '_', 'p3', 'p4', 'p5', '_', 's3', 's4', 's5', '_', 'p7', 'p8', 'p9', '_', 'z1', 'z1'];
/** イッツーの例(14枚・マンズ1〜9) */
const H_ITTSU_G = ['m1', 'm2', 'm3', '_', 'm4', 'm5', 'm6', '_', 'm7', 'm8', 'm9', '_', 'p5', 'p6', 'p7', '_', 'z4', 'z4'];
/** 練習2(13枚): 567マンズ・567ピンズ・56ソーズ。s7 で三色同順、s4 は三色にならない */
const PRAC_SANSHOKU = ['m5', 'm6', 'm7', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 's5', 's6', 'z5', 'z5'];
const PRAC_SANSHOKU_OPTS = ['s4', 's7', 'm8', 'p2'];
/** トイトイの例(14枚・右はし9mポン) */
const H_TOITOI_G = ['m2', 'm2', 'm2', '_', 'p5', 'p5', 'p5', '_', 's8', 's8', 's8', '_', 'z6', 'z6', '_', 'm9', 'm9', 'm9'];
/** チートイツの例(14枚・違う種類のペア7組) */
const H_CHIITOI_G = ['m1', 'm1', '_', 'm6', 'm6', '_', 'p2', 'p2', '_', 'p9', 'p9', '_', 's4', 's4', '_', 'z1', 'z1', '_', 'z5', 'z5'];
/** チートイツにならない例(14枚・3mが4枚) */
const H_CHIITOI_NG = ['m3', 'm3', '_', 'm3', 'm3', '_', 'p2', 'p2', '_', 'p8', 'p8', '_', 's5', 's5', '_', 'z2', 'z2', '_', 'z7', 'z7'];
/** ホンイツの例(14枚・ピンズ＋白ポン) */
const H_HONITSU_G = ['p1', 'p2', 'p3', '_', 'p3', 'p4', 'p5', '_', 'p7', 'p8', 'p9', '_', 'p8', 'p8', '_', 'z5', 'z5', 'z5'];
/** チンイツの例(14枚・すべてソーズ) */
const H_CHINITSU_G = ['s1', 's2', 's3', '_', 's3', 's4', 's5', '_', 's5', 's6', 's7', '_', 's6', 's7', 's8', '_', 's9', 's9'];
/** 練習4(14枚): マンズと字牌の中に5pだけ混ざっている */
const PRAC_HONITSU_NG = ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm9', 'm9', 'p5', 'z1', 'z1', 'z5', 'z5', 'z5'];
/** 役満・大三元の例(14枚) */
const H_DAISANGEN_G = ['z5', 'z5', 'z5', '_', 'z6', 'z6', 'z6', '_', 'z7', 'z7', 'z7', '_', 'm2', 'm3', 'm4', '_', 'p8', 'p8'];

/** テスト1(14枚): 2・3・4の三色同順 */
const TEST_Q1_G = ['m2', 'm3', 'm4', '_', 'p2', 'p3', 'p4', '_', 's2', 's3', 's4', '_', 'm7', 'm8', 'm9', '_', 'z4', 'z4'];
/** テスト2(14枚): ピンズのイッツー */
const TEST_Q2_G = ['p1', 'p2', 'p3', '_', 'p4', 'p5', 'p6', '_', 'p7', 'p8', 'p9', '_', 's3', 's4', 's5', '_', 'z4', 'z4'];
/** テスト3(14枚): チートイツ */
const TEST_Q3_G = ['m2', 'm2', '_', 'm8', 'm8', '_', 'p3', 'p3', '_', 'p7', 'p7', '_', 's1', 's1', '_', 'z2', 'z2', '_', 'z6', 'z6'];
/** テスト4(14枚): トイトイ(右はし3sポン) */
const TEST_Q4_G = ['m2', 'm2', 'm2', '_', 'p4', 'p4', 'p4', '_', 's7', 's7', 's7', '_', 'z5', 'z5', '_', 's3', 's3', 's3'];
/** テスト5(14枚): ソーズと白ポンのホンイツ */
const TEST_Q5_G = ['s2', 's3', 's4', '_', 's5', 's6', 's7', '_', 's7', 's8', 's9', '_', 's2', 's2', '_', 'z5', 'z5', 'z5'];
/** テスト6(13枚＋あがり牌3p): 順子4つ＆両面待ちだが雀頭が白のためピンフ不成立 */
const TEST_Q6_13 = ['m1', 'm2', 'm3', '_', 'p4', 'p5', '_', 's2', 's3', 's4', '_', 's6', 's7', 's8', '_', 'z5', 'z5'];

const cafeIntro: Cmd[] = [show('chino', 'left'), show('cocoa', 'center'), show('sharo', 'right')];
const cafeBreak: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'normal')];
const cafeSecond: Cmd[] = [show('rize', 'left'), show('cocoa', 'center'), show('sharo', 'right')];
const cafeMatomeA: Cmd[] = [show('chino', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('rize', 'right', 'normal')];
const cafeEnd: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const chapter7: Chapter = {
  id: 'ch7',
  title: '第7章　役を増やそう',
  script: [
    // ---- 導入 ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第7章', main: '役を増やそう' },
    n('閉店後のラビットハウス。\n5人が集まり、テーブルには牌が並んでいる。'),
    show('cocoa', 'center', 'smile'),
    show('sharo', 'right', 'proud', 'right'),
    prop('notebook', 'sharo'),
    sharo('新しいページも用意したわよ！\n今日は役をたくさん覚えるのよね！', { face: 'proud', jump: true }),
    show('chiya', 'left', 'smile', 'left'),
    chiya('気合い十分ね。\n前のページもきれいに色分けしてあるわ。', { face: 'smile', emote: 'note' }),
    sharo('名前と条件が混ざったら大変だもの！', { face: 'normal' }),
    prop(null),
    hide('chiya'),
    show('chino', 'left', 'normal', 'left'),
    chino('ここまでの役はリーチ、メンゼンツモ、\nタンヤオ、役牌の4つでしたね。'),
    cocoa('今日はよく出る*8つの役*を紹介するよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    choice(
      ['いろんな役、早く知りたい！', [cocoa('役が増えると手牌作りがぐんと楽しくなるよ！', { face: 'smile', emote: 'heart' })]],
      ['8個も覚えられるかな……', [cocoa('似た仲間で2個ずつ、4チームに分けて教えるね！', { face: 'smile', emote: 'note' })]],
    ),
    cocoa('「門前だけ」か「鳴いても作れる」かも\nいっしょに見ていこう！', { face: 'smile' }),

    // ---- チーム①: 門前の順子チーム(ピンフ・イーペーコー) ----
    scene('shuntsuYaku', onMat(cafeIntro, [['p6'], H_PINFU_13])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [['p6'], H_PINFU_13] }),
    three('hl', { at: ['1/1'] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }, { at: '1/1', text: '両面待ち' }] }),
    cocoa('1チームめは順子の仲間！\n1つめはよく出る定番の役「ピンフ」、\n漢字では「[平和|ピンフ]」だよ。', { face: 'smile' }),
    term('pinfu'),
    cocoa('ピンフは*門前限定*で条件が3つ！'),
    cocoa('①4面子がぜんぶ順子。\n②雀頭が役牌じゃない。'),
    cocoa('③最後の待ちが両面待ち！'),
    chino('前回習った両面待ちが条件になるんですね！', { emote: 'bang' }),
    cocoa('この手牌は4面子が順子で\n雀頭の8のソーズも役牌じゃないよね。'),
    cocoa('4・5の両面待ちに6のピンズでピンフ完成！', { face: 'smile', emote: 'sparkle' }),
    sharo('リーチやタンヤオとも重なりやすいわね！', { emote: 'note' }),
    cocoa('さっそく練習してみよう！'),
    three('hl', { codes: [] }),
    three('lay', { rows: [['p5'], H_PINFU_NG_13] }),
    three('hl', { at: ['1/1'] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }] }),
    cocoa('門前のこの手、5のピンズであがったよ。\nピンフになるかな？'),
    quiz(['ピンフになる', '◎ピンフにならない'], [
      cocoa('4・6に5を待つ形は何待ちだったかな？'),
    ]),
    cocoa('大正解！　カンチャン待ちだから\nピンフにはならないの！', { face: 'smile' }),
    rize('両面待ちをねらえばピンフもつきやすいな！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_IIPEIKOU_G] }),
    three('hl', { at: ['0/0', '0/1'] }),
    three('label', { items: [{ at: '0/0', text: '同じ順子' }, { at: '0/1', text: '同じ順子' }] }),
    cocoa('2つめは「イーペーコー」！\n漢字は「[一盃口|イーペーコー]」で、*門前限定*だよ！', { face: 'smile' }),
    term('iipeikou'),
    cocoa('同じ種類・同じ数字の順子を\n*2組*そろえる役なの！'),
    sharo('2・3・4のマンズが2組ならんでるわね！', { emote: 'sparkle' }),
    chino('全部順子で雀頭は9のソーズ……\n両面待ちならピンフとも重なりますか？', { emote: 'question' }),
    cocoa('鋭い！　両方重なって点数も高くなるよ！', { face: 'smile', emote: 'heart' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),

    // ---- チーム②: 3つの順子がそろう大ワザ(三色同順・イッツー) ----
    scene('threeShuntsu', onMat(cafeIntro, [H_SANSHOKU_G])),
    three('lay', { rows: [H_SANSHOKU_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '3・4・5' }, { at: '0/1', text: '3・4・5' }, { at: '0/2', text: '3・4・5' }] }),
    cocoa('2チームめは3つの順子をそろえる役！', { face: 'smile' }),
    cocoa('3つめは「[三色同順|サンショクドウジュン]」！\n略して「サンショク」とも呼ぶよ！'),
    term('sanshoku'),
    cocoa('麻雀では数牌の種類を「色」って呼ぶの。'),
    cocoa('3色ぜんぶで*同じ数字の順子*をそろえる役だよ！'),
    chiya('3色で3・4・5が並んで三色の和菓子みたいね。', { face: 'smile', emote: 'note' }),
    cocoa('*鳴いても作れる*よ！\n門前のほうが点数は高いけどね。', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_ITTSU_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '1・2・3' }, { at: '0/1', text: '4・5・6' }, { at: '0/2', text: '7・8・9' }] }),
    cocoa('4つめは「イッツー」、\n正式名は「[一気通貫|イッキツウカン]」だよ！', { face: 'smile' }),
    term('ittsu'),
    cocoa('同じ色で1・2・3、4・5・6、7・8・9と\n*1から9まで一気に通す*役なの！'),
    rize('1から9まで貫くのか。爽快だな！', { face: 'proud', emote: 'sparkle' }),
    cocoa('イッツーも*鳴いてもOK*で、門前のほうが高いよ！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [PRAC_SANSHOKU, PRAC_SANSHOKU_OPTS] }),
    cocoa('練習！　5・6のソーズの両面待ちで\n4でも7でもあがれるよ。'),
    cocoa('*三色同順がつく*待ち牌は下のどれかな？'),
    pick('三色同順がつく待ち牌をえらんでね', ['s7'], [
      cocoa('マンズとピンズの順子はどちらも5・6・7だよ！'),
    ]),
    cocoa('お見事！　7のソーズで5・6・7が三色そろうね！', { face: 'smile', emote: 'heart' }),
    sharo('4のソーズだと4・5・6で三色にならないのね！'),

    // ---- ひと休み＆中間復習(新小物: 和菓子) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\n千夜がテーブルにお皿を並べた。'),
    prop('wagashi'),
    chiya('甘兎庵から三色団子に桜餅を持ってきたわよ〜。', { face: 'smile', emote: 'note' }),
    cocoa('わーい！　三色団子、三色同順みたいだね！', { face: 'smile', emote: 'heart', jump: true }),
    sharo('もう、食べるのが早すぎ！', { face: 'trouble', emote: 'sweat' }),
    hide('cocoa'),
    show('chino', 'center', 'smile', 'right'),
    chino('お団子とコーヒーも合いますね。\nごちそうさまです。', { face: 'smile' }),
    tippy('ワシは渋いお茶がよいのう……'),
    chino('……コホン。少し喉が渇いただけです。', { emote: 'sweat' }),
    prop(null),
    sharo('忘れないうちに前半の4つを復習しよう！'),
    sharo('*鳴いても作れる*のはどっちの組み合わせだった？'),
    quiz(['ピンフとイーペーコー', '◎三色同順とイッツー', '4つとも鳴ける'], [
      sharo('ピンフとイーペーコーは門前限定だったわよね！'),
    ]),
    sharo('バッチリ！　三色同順とイッツーは鳴けるわね！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('後半の4つは刻子・ペアと、色の役だよ！', { face: 'smile', jump: true }),

    // ---- チーム③: 刻子とペアのチーム(トイトイ・チートイツ) ----
    scene('koutsuPair', onMat(cafeSecond, [H_TOITOI_G])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_TOITOI_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('3チームめ！　5つめは「トイトイ」！\n正式名は「[対々和|トイトイホー]」だよ。', { face: 'smile' }),
    term('toitoi'),
    cocoa('4面子をぜんぶ*刻子*でそろえる役だよ！\nカンの4枚組が入ってもOK。'),
    cocoa('*鳴いてもOK*だからポンでどんどん作れるよ！', { emote: 'sparkle' }),
    rize('ポンで刻子を並べるのか。私好みだな！', { face: 'proud', emote: 'sparkle' }),
    sharo('ペアが多い手牌なら狙いやすいわね！'),
    three('label', { items: [] }),
    three('lay', { rows: [H_CHIITOI_G] }),
    cocoa('6つめ！　前に4面子＋1雀頭を\n「基本の形」って言ったの覚えてる？', { face: 'smile' }),
    chino('「基本」ということは、ほかの形もあるんですか？', { emote: 'question' }),
    cocoa('それがこれ！　*違う種類のペアを7組*そろえる\n「チートイツ」だよ！', { face: 'smile', emote: 'sparkle' }),
    term('chiitoitsu'),
    cocoa('漢字では「[七対子|チートイツ]」。\n面子を作らずペアだけを7組集めるの！'),
    rize('2枚×7組で14枚か！　発想が違って面白いな。', { face: 'surprise' }),
    cocoa('注意は2つ！　①*門前限定*で鳴けないこと。'),
    cocoa('②*同じ牌4枚をペア2組にはできない*こと！\n7組ぜんぶ違う牌にするよ。'),
    chino('6組と1枚でテンパイなので\n必ず単騎待ちになりますね。'),
    cocoa('ここでひっかけクイズ！'),
    three('lay', { rows: [H_CHIITOI_NG] }),
    cocoa('この手牌、チートイツになるかな？'),
    quiz(['チートイツになる', '◎チートイツにならない'], [
      cocoa('左の2組を見て！　3のマンズが何枚あるかな？'),
    ]),
    three('hl', { at: ['0/0', '0/1'] }),
    cocoa('正解！　3のマンズが4枚あるから\nチートイツにはならないよ！', { face: 'smile' }),
    three('hl', { codes: [] }),

    // ---- チーム④: 色のチーム(ホンイツ・チンイツ) ----
    scene('colorYaku', onMat(cafeSecond, [H_HONITSU_G])),
    three('lay', { rows: [H_HONITSU_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('最後の4チームめは「色」をそろえる仲間！', { face: 'smile' }),
    cocoa('7つめは「ホンイツ」！\n正式名は「[混一色|ホンイーソー]」だよ。'),
    term('honitsu'),
    cocoa('*1種類の数牌*と*字牌*だけで手牌を作る役なの！'),
    cocoa('これはピンズと白だけ。*鳴いてもOK*で\n役牌とも相性バッチリだよ！', { emote: 'sparkle' }),
    sharo('いらない牌がひと目でわかりやすいわね！', { face: 'smile' }),
    three('label', { items: [] }),
    three('lay', { rows: [H_CHINITSU_G] }),
    cocoa('8つめは「チンイツ」！\n正式名は「[清一色|チンイーソー]」！', { face: 'proud', emote: 'sparkle' }),
    term('chinitsu'),
    cocoa('字牌も入れず*1種類の数牌だけ*で作る大ワザだよ！'),
    rize('14枚ぜんぶソーズか！　圧巻だな！', { face: 'surprise', emote: 'bang' }),
    cocoa('*鳴いてもOK*で、門前ならさらにすごい！\n8つの中でもずば抜けて高い役だよ！', { face: 'smile', emote: 'heart' }),
    chino('待ちを見抜くのは頭を使いそうですね。'),
    three('lay', { rows: [PRAC_HONITSU_NG] }),
    cocoa('ここで練習！　マンズと字牌のホンイツを目指す手だよ。'),
    cocoa('ホンイツのじゃまをしている牌はどれかな？'),
    pick('ホンイツのじゃまな牌をえらんでね', ['p5'], [
      cocoa('マンズでも字牌でもない牌が1枚あるよ！'),
    ]),
    cocoa('正解！　5のピンズを捨てればホンイツだね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 番外編: ロマンの役満 ----
    scene('yakuman', onMat(cafeSecond, [H_DAISANGEN_G])),
    three('lay', { rows: [H_DAISANGEN_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '白の刻子' }, { at: '0/1', text: '發の刻子' }, { at: '0/2', text: '中の刻子' }] }),
    cocoa('おまけで夢のある役も1つ紹介するね！', { face: 'smile' }),
    cocoa('めったに出ないかわりにそれだけで大逆転できる役を\n「[役満|ヤクマン]」って呼ぶの！', { emote: 'sparkle' }),
    term('yakuman'),
    cocoa('三元牌を全部刻子にする「[大三元|ダイサンゲン]」や、\n1・9と字牌を集める「[国士無双|コクシムソウ]」が有名だよ！'),
    chiya('大三元に国士無双……ロマンあふれる役ね！', { face: 'smile', emote: 'sparkle' }),
    chiya('いつか私も役満であがってみたいわ〜！', { face: 'smile', emote: 'heart' }),
    sharo('すぐロマンに飛びつくんだから……\nでも決まったら気持ちよさそうね！', { face: 'smile' }),
    cocoa('今は覚えなくて大丈夫！　フリー対局であがると\n「記録」に名前が残るよ！', { face: 'smile', emote: 'note' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeSecond, [TEST_Q1_G])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_Q1_G] }),
    cocoa('仕上げのおさらいテスト！\n牌の補助表示はかくすね！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('今日もみんなで1問ずつ出題リレーしよう！', { face: 'smile', emote: 'note' }),
    rize('よし、自分の復習も兼ねていくぞ！'),
    cocoa('第1問！　2・3・4の順子が3種類そろった\nこの役は？'),
    quiz(['イッツー', 'トイトイ', '◎三色同順'], [
      cocoa('3色で同じ数字の順子がそろっているよ！'),
    ]),
    cocoa('早いね！　三色そろってきれいだよ！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q2_G] }),
    chino('第2問です。ピンズで1から9まで通したこの役は？'),
    quiz(['イーペーコー', '◎イッツー', 'ホンイツ'], [
      chino('同じ色で1〜9を一気に通す役でしたね。'),
    ]),
    chino('さすがです。1から9まで一直線ですね。', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q3_G] }),
    sharo('第3問よ！　違う種類のペアを7組そろえる役は？'),
    quiz(['トイトイ', 'ピンフ', '◎チートイツ'], [
      sharo('ペア7組の門前限定の役で、「七」がつくわ！'),
    ]),
    sharo('バッチリ！　7組のペアを見抜けたわね！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q4_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    rize('第4問！　4つの面子がぜんぶ刻子のこの役は？'),
    quiz(['◎トイトイ', 'イーペーコー', 'ピンフ'], [
      rize('刻子だけで4面子をそろえる役だぞ！'),
    ]),
    rize('よしっ、ポンでも作れる頼もしい役だ！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q5_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    chiya('第5問よ。数牌1種類と字牌だけで作るこの役は？'),
    quiz(['チンイツ', '◎ホンイツ', 'タンヤオ'], [
      chiya('字牌なしがチンイツ、字牌ありが……？'),
    ]),
    chiya('うふふ、ソーズの緑に白が映えてきれいね。', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [['p3'], TEST_Q6_13] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }] }),
    cocoa('第6問！　門前で4・5の両面待ちに\n3のピンズであがったよ。ピンフになる？'),
    quiz(['ピンフになる', '◎ピンフにならない'], [
      cocoa('一番右の雀頭が「白」になっているよ！'),
    ]),
    cocoa('お見事！　雀頭が役牌の「白」だから\nピンフにはならないの！', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！　定番の12役マスターだよ！', { emote: 'sparkle', jump: true }),
    sharo('すごい、私のノートより頭に入ってるかも！', { face: 'smile', emote: 'heart' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第7章', main: '今日のまとめ' },
    cocoa('今日の8役と役満をふりかえろう！', { face: 'smile', jump: true }),
    chino('門前限定の順子チームは「ピンフ」と、\n同じ順子2組の「イーペーコー」でした。'),
    rize('3色で同じ順子の「三色同順」と1〜9の「イッツー」は\nどちらも鳴いてもOKだ！'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('4刻子の「トイトイ」は鳴きOK、\nペア7組の「チートイツ」は門前限定よ！'),
    chiya('1色＋字牌が「ホンイツ」、1色だけが「チンイツ」、\n夢の大物が「[役満|ヤクマン]」ね！'),
    cocoa('手牌を見て「これ狙えるかも！」って\n気づけたら大成功だよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    sharo('12役も知ると配られた手牌を見るのが楽しいわ！', { face: 'smile' }),
    chiya('ノートも立派な麻雀辞典になってきたわね。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすっかり一人前みたいだね〜！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('ココア、次はいよいよ何の授業だ？', { face: 'proud' }),
    cocoa('次は「点数の感覚と勝ち負け」！\n点数の増え方や山がなくなったときを教えるよ！', { face: 'smile', emote: 'note' }),
    chino('実戦の仕上げですね。次回もよろしくお願いします。', { face: 'smile' }),
    n('次回、『点数の感覚と勝ち負け』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
