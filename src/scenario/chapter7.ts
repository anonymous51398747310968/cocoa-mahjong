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
    sharo('さあ、新しいページも用意したわよ！\n今日は新しい役をたくさん覚えるのよね！', { face: 'proud', jump: true }),
    show('chiya', 'left', 'smile', 'left'),
    chiya('うふふ、シャロちゃんったら気合い十分ね。\n前のページもきれいに色分けしてあるわ。', { face: 'smile', emote: 'note' }),
    sharo('だって、役の名前と条件がごちゃ混ぜに\nなったら大変じゃない！', { face: 'normal' }),
    prop(null),
    hide('chiya'),
    show('chino', 'left', 'normal', 'left'),
    chino('ここまで習った役は、リーチ、メンゼンツモ、\nタンヤオ、役牌の4つでしたね。'),
    cocoa('そう！　今日はよく出る*8つの役*を\nどーんと紹介しちゃうよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    choice(
      ['いろんな役、早く知りたい！', [cocoa('いい意気込み！　役が増えると\n手牌作りがぐんと楽しくなるよ！', { face: 'smile', emote: 'heart' })]],
      ['8個も覚えられるかな……', [cocoa('だいじょうぶ！　似た仲間どうしで\n2個ずつ4チームに分けて教えるからね！', { face: 'smile', emote: 'note' })]],
    ),
    cocoa('「門前だけの役」か「鳴いても作れる役」かも\nいっしょにチェックしていこう！\nさっそく卓を見てね！', { face: 'smile' }),

    // ---- チーム①: 門前の順子チーム(ピンフ・イーペーコー) ----
    scene('shuntsuYaku', onMat(cafeIntro, [['p6'], H_PINFU_13])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [['p6'], H_PINFU_13] }),
    three('hl', { at: ['1/1'] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }, { at: '1/1', text: '両面待ち' }] }),
    cocoa('まずは1チームめ、順子の仲間！\n1つめはよく出る定番の役、「ピンフ」！\n漢字では「[平和|ピンフ]」って書くよ。', { face: 'smile' }),
    term('pinfu'),
    cocoa('ピンフは*門前限定*で、\n条件が3つあるよ！'),
    cocoa('①4つの面子がぜんぶ「順子」であること。\n②雀頭が「役牌」じゃないこと。'),
    cocoa('そして③、最後の待ちが「両面待ち」で\nあがることだよ！'),
    chino('前回習った両面待ちが、\nここでそのまま条件になるんですね！', { emote: 'bang' }),
    cocoa('そうなの！　この手牌は4つの面子がぜんぶ順子で、\n雀頭は8のソーズだから役牌じゃないよね。'),
    cocoa('そして4・5のピンズの両面待ちで\n6のピンズであがっているから、ピンフ完成！', { face: 'smile', emote: 'sparkle' }),
    sharo('なるほど……面子も待ちもすっきりしていて、\nリーチやタンヤオとも重なりやすいのね！', { emote: 'note' }),
    cocoa('そうそう！　ここでさっそく練習してみよう！'),
    three('hl', { codes: [] }),
    three('lay', { rows: [['p5'], H_PINFU_NG_13] }),
    three('hl', { at: ['1/1'] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }] }),
    cocoa('この門前の手牌、5のピンズであがったよ。\nピンフになるかな？'),
    quiz(['ピンフになる', '◎ピンフにならない'], [
      cocoa('ピンフの3つの条件を思い出して！\n光っている4・6のピンズに5を待つ形は……？'),
    ]),
    cocoa('大正解！　4・6のあいだを待つカンチャン待ちだから、\n両面待ちの条件をみたさずピンフにならないの！', { face: 'smile' }),
    rize('両面待ちをねらうクセをつけておけば、\n自然とピンフもつきやすくなるわけだな！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_IIPEIKOU_G] }),
    three('hl', { at: ['0/0', '0/1'] }),
    three('label', { items: [{ at: '0/0', text: '同じ順子' }, { at: '0/1', text: '同じ順子' }] }),
    cocoa('お次は2つめ、「イーペーコー」！\n漢字では「[一盃口|イーペーコー]」。\nこれも*門前限定*の役だよ！', { face: 'smile' }),
    term('iipeikou'),
    cocoa('同じ種類・同じ数字の順子を\n*2組*そろえるとイーペーコーになるの！'),
    sharo('あっ、2・3・4のマンズの順子が\nまるごと2組ならんでいるわね！', { emote: 'sparkle' }),
    chino('……あれ？　この手牌、全部が順子で\n雀頭も9のソーズですね。もし両面待ちなら\nピンフとも重なりますか？', { emote: 'question' }),
    cocoa('チノちゃん鋭い！\nピンフとイーペーコーが同時に重なって、\n点数もぐんと高くなるよ！', { face: 'smile', emote: 'heart' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),

    // ---- チーム②: 3つの順子がそろう大ワザ(三色同順・イッツー) ----
    scene('threeShuntsu', onMat(cafeIntro, [H_SANSHOKU_G])),
    three('lay', { rows: [H_SANSHOKU_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '3・4・5' }, { at: '0/1', text: '3・4・5' }, { at: '0/2', text: '3・4・5' }] }),
    cocoa('さあ2チームめ！　今度は3つの順子が\nきれいにそろう役だよ！', { face: 'smile' }),
    cocoa('3つめは「[三色同順|サンショクドウジュン]」！\n略して「サンショク」って呼ぶことも多いよ！'),
    term('sanshoku'),
    cocoa('麻雀ではマンズ・ピンズ・ソーズの\n数牌の種類のことを「色」って呼ぶの。'),
    cocoa('3種類ぜんぶで*同じ数字の順子*を\n1組ずつそろえると、三色同順だよ！'),
    chiya('3・4・5が3つの種類できれいに並んでいるわね。\nなんだか三色の和菓子みたいで華やかだわ〜。', { face: 'smile', emote: 'note' }),
    cocoa('しかも三色同順は、*鳴いても作れる*んだよ！\n門前のほうが点数は高いけど、\nチーして決めに行くこともできるの！', { emote: 'sparkle' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [H_ITTSU_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '1・2・3' }, { at: '0/1', text: '4・5・6' }, { at: '0/2', text: '7・8・9' }] }),
    cocoa('4つめは「イッツー」！\n正式には「[一気通貫|イッキツウカン]」って言うの。', { face: 'smile' }),
    term('ittsu'),
    cocoa('同じ種類の数牌で、\n1・2・3、4・5・6、7・8・9と\n*1から9まで一気に通す*役だよ！'),
    rize('1から9まで一直線に貫く……\n名前も形も爽快だな！', { face: 'proud', emote: 'sparkle' }),
    cocoa('イッツーも三色同順と同じで、\n*鳴いてもOK*！　門前のほうが点数は高いよ！'),
    three('hl', { codes: [] }),
    three('label', { items: [] }),
    three('lay', { rows: [PRAC_SANSHOKU, PRAC_SANSHOKU_OPTS] }),
    cocoa('ここで練習！　上の13枚は5・6のソーズの両面待ち。\n4と7のソーズ、どちらでもあがりの形になるよ。'),
    cocoa('このうち、*三色同順がつく*待ち牌は\n下の4枚のどれかな？'),
    pick('三色同順がつく待ち牌をえらんでね', ['s7'], [
      cocoa('マンズとピンズの順子の数字を見て！\nどちらも「5・6・7」になっているよね。'),
    ]),
    cocoa('お見事！　7のソーズなら5・6・7が3種類そろって\n三色同順になるね！', { face: 'smile', emote: 'heart' }),
    sharo('同じ両面待ちでも、4のソーズだと4・5・6になって\n三色同順がつかないのね。気をつけなくちゃ！'),

    // ---- ひと休み＆中間復習(新小物: 和菓子) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\n千夜がテーブルにお皿を並べた。'),
    prop('wagashi'),
    chiya('今日は甘兎庵から、三色団子に桜餅、\n色とりどりの和菓子を持ってきたわよ〜。', { face: 'smile', emote: 'note' }),
    cocoa('わーい！　千夜ちゃんの和菓子だーっ！\n三色団子、ちょうど三色同順みたいだね！', { face: 'smile', emote: 'heart', jump: true }),
    sharo('も、もうココアったら食べるのが早すぎ！\n……でも、たしかに美味しそうね。', { face: 'trouble', emote: 'sweat' }),
    hide('cocoa'),
    show('chino', 'center', 'smile', 'right'),
    chino('お団子とコーヒーも意外と合いますね。\nごちそうさまです、千夜さん。', { face: 'smile' }),
    tippy('わしは渋いお茶がよいのう……'),
    chino('……コホン。少し喉が渇いただけです。', { emote: 'sweat' }),
    prop(null),
    sharo('よし、忘れないうちに私も確かめておきたいの！\n{n}、前半の4つの役を\nいっしょに復習しよう！'),
    sharo('前半の4つのうち、*鳴いても作れる*のは\nどっちの組み合わせだった？'),
    quiz(['ピンフとイーペーコー', '◎三色同順とイッツー', '4つとも鳴ける'], [
      sharo('ピンフとイーペーコーは門前限定だったわよね！\nチーして鳴いても作れた2つは……？'),
    ]),
    sharo('バッチリよ！　三色同順とイッツーは\n鳴いても作れるのよね。私もノートに印をつけとこ！', { face: 'proud', emote: 'sparkle' }),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    hide('chino'),
    show('cocoa', 'center', 'smile', 'right'),
    cocoa('さあ後半戦！　残りの4つは\n順子じゃない役や、色を集める役だよ！', { face: 'smile', jump: true }),

    // ---- チーム③: 刻子とペアのチーム(トイトイ・チートイツ) ----
    scene('koutsuPair', onMat(cafeSecond, [H_TOITOI_G])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_TOITOI_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('3チームめ、刻子とペアの仲間！\n5つめは「トイトイ」！\n正式には「[対々和|トイトイホー]」って呼ぶよ。', { face: 'smile' }),
    term('toitoi'),
    cocoa('4つの面子をぜんぶ*刻子*でそろえる役なの！\nカンで作った4枚組が入っていてもOKだよ。'),
    cocoa('もちろん*鳴いてもOK*！\nポンでどんどん刻子を増やして作れるんだよ！', { emote: 'sparkle' }),
    rize('ポンを活かして刻子だらけで攻め切るのか！\nこれは私好みの豪快な役だな！', { face: 'proud', emote: 'sparkle' }),
    sharo('ペアがいくつも手牌にあるときは、\nトイトイを狙ってポンしていくのも面白いわね！'),
    three('label', { items: [] }),
    three('lay', { rows: [H_CHIITOI_G] }),
    cocoa('お次は6つめ！　じつはずっと前に、\n4面子＋1雀頭は「基本の形」って言ったの\n覚えているかな？', { face: 'smile' }),
    chino('はい……「基本」ということは、\nほかの形もあるんですか？', { emote: 'question' }),
    cocoa('その特別な形がこれ！\n*違う種類のペアを7組*そろえる役、\n「チートイツ」だよ！', { face: 'smile', emote: 'sparkle' }),
    term('chiitoitsu'),
    cocoa('正式には「[七対子|チートイツ]」。\n面子は作らず、2枚ずつのペアだけを7組集めるの！'),
    rize('2枚×7組で、ちゃんと14枚になるな！\n発想がまるで違って面白いな。', { face: 'surprise' }),
    cocoa('気をつける決まりが2つあるよ！\n①チートイツは*門前限定*。鳴きはできないの。'),
    cocoa('②*同じ牌4枚をペア2組には数えられない*よ！\n7組ぜんぶ、違う種類の牌にしないとダメなの。'),
    chino('6組のペアと残る1枚でテンパイですから、\n最後は必ず単騎待ちになるんですね。'),
    cocoa('そのとおり！　じゃあここでひっかけクイズ！'),
    three('lay', { rows: [H_CHIITOI_NG] }),
    cocoa('ペアが7組ならんでいるように見えるこの手牌。\nチートイツになるかな？'),
    quiz(['チートイツになる', '◎チートイツにならない'], [
      cocoa('一番左の2組をよく見てみて！\n3のマンズが何枚入っているかな？'),
    ]),
    three('hl', { at: ['0/0', '0/1'] }),
    cocoa('正解！　3のマンズが4枚入っているからダメ！\n7組ぜんぶ違う牌じゃないとチートイツにならないよ！', { face: 'smile' }),
    three('hl', { codes: [] }),

    // ---- チーム④: 色のチーム(ホンイツ・チンイツ) ----
    scene('colorYaku', onMat(cafeSecond, [H_HONITSU_G])),
    three('lay', { rows: [H_HONITSU_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    cocoa('いよいよ最後の4チームめ、\n数牌の種類＝「色」をそろえる仲間だよ！', { face: 'smile' }),
    cocoa('7つめは「ホンイツ」！\n正式には「[混一色|ホンイーソー]」って呼ぶの。'),
    term('honitsu'),
    cocoa('数牌はマンズ・ピンズ・ソーズの*1種類だけ*。\nそれに*字牌*を混ぜて14枚ぜんぶを作る役だよ！'),
    cocoa('この手牌はピンズと字牌の白だけだよね。\nしかも*鳴いてもOK*！　役牌とも相性バッチリだよ！', { emote: 'sparkle' }),
    sharo('ピンズと字牌だけなら、いらない牌が\nパッと見てわかりやすいわね！', { face: 'smile' }),
    three('label', { items: [] }),
    three('lay', { rows: [H_CHINITSU_G] }),
    cocoa('そして8つめは「チンイツ」！\n正式には「[清一色|チンイーソー]」！', { face: 'proud', emote: 'sparkle' }),
    term('chinitsu'),
    cocoa('ホンイツから字牌までぜんぶなくして、\n*1種類の数牌だけ*で14枚ぜんぶを作る大ワザだよ！'),
    rize('おおっ……14枚ぜんぶソーズだけか！\n見ているだけで圧巻だな！', { face: 'surprise', emote: 'bang' }),
    cocoa('チンイツも*鳴いてもOK*だけど、門前だとさらにすごい！\n今日覚えた8つの役の中でも、\nずば抜けて点数が高い大物なんだよ！', { face: 'smile', emote: 'heart' }),
    chino('同じ種類ばかり並ぶので、待ちを見抜くのは\nパズルみたいに頭を使いそうですね。'),
    three('lay', { rows: [PRAC_HONITSU_NG] }),
    cocoa('じゃあここで練習！\nマンズと字牌でホンイツを作っている手牌だよ。'),
    cocoa('ホンイツのじゃまをしている牌が1枚だけあるよ。\nどれかな？'),
    pick('ホンイツのじゃまな牌をえらんでね', ['p5'], [
      cocoa('ホンイツは「数牌1種類＋字牌」だよ。\nマンズでも字牌でもない牌が1枚混ざっているよ！'),
    ]),
    cocoa('正解！　5のピンズさえ捨てれば、\nあとはマンズと字牌だけのホンイツだね！', { face: 'smile', emote: 'sparkle' }),

    // ---- 番外編: ロマンの役満 ----
    scene('yakuman', onMat(cafeSecond, [H_DAISANGEN_G])),
    three('lay', { rows: [H_DAISANGEN_G] }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/0', text: '白の刻子' }, { at: '0/1', text: '發の刻子' }, { at: '0/2', text: '中の刻子' }] }),
    cocoa('これでよく出る8つの役はぜんぶ！\n……あ、おまけでもう1つだけ夢のある話をしようか！', { face: 'smile' }),
    cocoa('チンイツよりさらに上、めったに出ないかわりに\nあがるとそれだけで大逆転できる特別な役を\n「[役満|ヤクマン]」って呼ぶんだよ！', { emote: 'sparkle' }),
    term('yakuman'),
    cocoa('たとえば白・發・中の三元牌を全部刻子にする\n「[大三元|ダイサンゲン]」や、1と9と字牌を1枚ずつ集める\n「[国士無双|コクシムソウ]」なんかが有名だよ！'),
    chiya('大三元に国士無双……名前まで雅で、\nなんてロマンあふれる役なのかしら！', { face: 'smile', emote: 'sparkle' }),
    chiya('めったに出ないからこそ夢があるわよね。\nいつか私も役満であがってみたいわ〜！', { face: 'smile', emote: 'heart' }),
    sharo('千夜はすぐロマンに飛びつくんだから……\nでも、たしかにあがれたら気持ちよさそうね！', { face: 'smile' }),
    cocoa('役満は今すぐ覚えなくて大丈夫！\nフリー対局であがると「記録」に残るから、\nいつか出会えたらラッキーだね！', { face: 'smile', emote: 'note' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeSecond, [TEST_Q1_G])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_Q1_G] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nいつものように牌の補助表示はかくすよ！', { face: 'smile', jump: true }),
    { t: 'assist', mode: 'hide' },
    cocoa('役もたっぷり増えたし、今日もみんなで\n1問ずつ出題リレーをしてみようか！', { face: 'smile', emote: 'note' }),
    rize('よし、自分の復習も兼ねていくぞ！'),
    cocoa('第1問！　2・3・4の順子が3種類そろった\nこの手牌についている役はどれかな？'),
    quiz(['◎三色同順', 'イッツー', 'トイトイ'], [
      cocoa('マンズ・ピンズ・ソーズの3種類で、\n同じ数字の順子がそろっているよ！'),
    ]),
    cocoa('おお〜っ、一瞬でピンと来たね！\n2・3・4が三色そろって、\nさっきのお団子みたいにきれいだよ！', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q2_G] }),
    chino('第2問です。ピンズで1から9まで\nひと続きになっていますね。この役は何でしょう？'),
    quiz(['イーペーコー', '◎イッツー', 'ホンイツ'], [
      chino('同じ種類の数牌で、\n1・2・3、4・5・6、7・8・9と\n一気に通してそろえる役でしたね。'),
    ]),
    chino('さすがです、{n}。\n1から9まで気持ちいいくらい一直線で、\n見ているとパズルが解けた気分になりますね。', { face: 'smile', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q3_G] }),
    sharo('第3問よ！　4面子＋1雀頭じゃない特別な形！\n違う種類のペアを7組そろえるこの役は？'),
    quiz(['トイトイ', 'ピンフ', '◎チートイツ'], [
      sharo('2枚ずつのペアを7組集める門前限定の役よ！\n名前に「七」がつく役だったわね。'),
    ]),
    sharo('お見事！　私のノートでもそこは\n赤ペンでぐるぐる囲ったところなのよ！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q4_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    rize('第4問だ！　4つの面子がぜんぶ刻子の手牌。\nポンして鳴いても作れるこの役は何だ？'),
    quiz(['◎トイトイ', 'イーペーコー', 'ピンフ'], [
      rize('順子を1つも入れず、刻子だけで4面子を\nそろえる豪快な役だったな！'),
    ]),
    rize('よしっ、見抜いたな！\nポンで刻子を並べまくるトイトイ、\n実戦でも頼もしい相棒になるぞ！', { face: 'proud', emote: 'sparkle' }),
    three('lay', { rows: [TEST_Q5_G] }),
    three('label', { items: [{ at: '0/4', text: 'ポンした組' }] }),
    chiya('第5問よ。ソーズと字牌の白だけでそろえた手牌。\n数牌1種類と字牌で作るこの役は何かしら？'),
    quiz(['チンイツ', '◎ホンイツ', 'タンヤオ'], [
      chiya('字牌も混ざっているのがポイントよ。\n字牌なしがチンイツ、字牌ありが……？'),
    ]),
    chiya('うふふ、お見通しね〜。\nソーズの緑に白が映えて、なんだか\n抹茶と白玉みたいに見えてきちゃったわ。', { face: 'smile', emote: 'heart' }),
    three('lay', { rows: [['p3'], TEST_Q6_13] }),
    three('label', { items: [{ at: '0/0', text: 'あがり牌' }] }),
    cocoa('ラスト、第6問！　門前のこの手牌、\n4・5のピンズの両面待ちで3のピンズであがったよ。\nピンフになるかな？'),
    quiz(['ピンフになる', '◎ピンフにならない'], [
      cocoa('順子4つで両面待ち……でも一番右を見て！\n雀頭が「白」のペアになっているよ。'),
    ]),
    cocoa('ひっかけにも乗らないなんてすごい！\n順子4つで両面待ちだけど、雀頭が役牌の「白」。\n「役牌じゃないペア」もピンフの条件だったね！', { face: 'smile', emote: 'sparkle' }),
    three('label', { items: [] }),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリアーっ！\nこれで定番の12役、ぜんぶマスターだよ！', { emote: 'sparkle', jump: true }),
    sharo('すごいじゃない、{n}！\n私のノートよりも頭に入ってるかも！', { face: 'smile', emote: 'heart' }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatomeA,
    scene('matome', cafeMatomeA),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '第7章', main: '今日のまとめ' },
    cocoa('たくさん覚えたね！\n今日習った8つの役と役満をふりかえろう！', { face: 'smile', jump: true }),
    chino('門前限定の順子チームは、4順子・役牌以外の雀頭・\n両面待ちの「ピンフ」と、同じ順子2組の\n「イーペーコー」でした。'),
    rize('3順子チームは、3種類で同じ数字の「三色同順」と\n1〜9を通す「イッツー」。どちらも鳴いてもOKだ！'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    sharo('刻子4つの「トイトイ」は鳴いてもOK。\n違うペア7組の「チートイツ」は門前限定よ！'),
    chiya('数牌1種類＋字牌が「ホンイツ」、\n字牌なしが「チンイツ」。そして夢の大物が\n「[役満|ヤクマン]」ね！'),
    cocoa('全部いっぺんに狙わなくて大丈夫！\n手牌を見ながら「あ、これ狙えるかも！」って\n見つけられたら大成功だよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- 次回へ ----
    scene('end', cafeEnd),
    sharo('役が12個に増えたら、配られた手牌を見るのが\n前よりずっと楽しみになってきたわ！', { face: 'smile' }),
    chiya('うふふ、シャロちゃんのノートも\n立派な麻雀辞典になってきたわね。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすっかり一人前みたいだね〜！', { face: 'smile', emote: 'heart', jump: true }),
    hide('chiya'),
    show('chino', 'left', 'smile', 'left'),
    hide('sharo'),
    show('rize', 'right', 'proud', 'right'),
    rize('これで役のバリエーションもぐんと増えたな。\nココア、次はどんな授業なんだ？', { face: 'proud' }),
    cocoa('次はね、いよいよ「点数の感覚と勝ち負け」！\n役が重なると点数がどれくらい上がるのかや、\n山の牌がなくなったときのルールを教えるよ！', { face: 'smile', emote: 'note' }),
    chino('いよいよ実戦の仕上げですね。\n次回もよろしくお願いします。', { face: 'smile' }),
    n('次回、『点数の感覚と勝ち負け』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
