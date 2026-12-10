// 第2章 あがりの形。3枚の組(面子)4つと、2枚の組(雀頭)1つで、あがり。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: 手牌、あがり、面子、順子、刻子、雀頭
// まだ出さない用語: 引く・捨てるの流れ(第3章)、役(第4章)、鳴き(第5章)、テンパイ・待ち(第6章)
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
// 卓の並べ方: '_' はすき間で、組の区切りになる。'0/2' は「1列目の3組目」(数えはじめは0)。
import { type Chapter, type Cmd, chino, choice, cocoa, n, pick, pickAt, prop, quiz, rize, scene, se, show, term, three, tippy, wait } from '../script';

/** 1つめのあがりの形(並べたまま) */
const HAND1 = ['m2', 'm3', 'm4', 'p5', 'p5', 'p5', 'p7', 'p8', 'p9', 's3', 's4', 's5', 'z6', 'z6'];
/** 1つめのあがりの形(組に分けた) */
const HAND1_G = ['m2', 'm3', 'm4', '_', 'p5', 'p5', 'p5', '_', 'p7', 'p8', 'p9', '_', 's3', 's4', 's5', '_', 'z6', 'z6'];
/** 雀頭を探す手牌 */
const HAND2 = ['m1', 'm2', 'm3', 'p2', 'p3', 'p4', 's5', 's5', 's6', 's7', 's8', 'z3', 'z3', 'z3'];
const HAND2_G = ['m1', 'm2', 'm3', '_', 'p2', 'p3', 'p4', '_', 's5', 's5', '_', 's6', 's7', 's8', '_', 'z3', 'z3', 'z3'];
/** あと少しで、あがりの形にならない手牌 */
const HAND3 = ['m1', 'm1', 'm1', 'm4', 'm5', 'm6', 'p2', 'p3', 'p4', 's7', 's8', 's9', 'z2', 'z3'];
const HAND3_G = ['m1', 'm1', 'm1', '_', 'm4', 'm5', 'm6', '_', 'p2', 'p3', 'p4', '_', 's7', 's8', 's9', '_', 'z2', '_', 'z3'];
const HAND3_OK = ['m1', 'm1', 'm1', '_', 'm4', 'm5', 'm6', '_', 'p2', 'p3', 'p4', '_', 's7', 's8', 's9', '_', 'z2', 'z2'];
/** 同じ順子が2つ入った手牌(パズル) */
const HAND4 = ['m9', 'm9', 'p1', 'p1', 'p2', 'p2', 'p3', 'p3', 's4', 's5', 's6', 'z7', 'z7', 'z7'];
const HAND4_G = ['m9', 'm9', '_', 'p1', 'p2', 'p3', '_', 'p1', 'p2', 'p3', '_', 's4', 's5', 's6', '_', 'z7', 'z7', 'z7'];
/** テストの手牌 */
const TEST_KOUTSU = ['m2', 'm3', 'm4', 'p6', 'p7', 'p8', 's1', 's1', 's5', 's6', 's7', 'z4', 'z4', 'z4'];
const TEST_TRAP = ['m2', 'm3', 'm4', 'p5', 'p6', 'p7', 's3', 's3', 's7', 's8', 's9', 'z1', 'z2', 'z3'];

const cafe: Cmd[] = [show('cocoa', 'center'), show('chino', 'left'), show('rize', 'right')];
/** 途中から再開するときの舞台づくり: 3人を立たせ、卓に牌を並べる */
const onTable = (rows: string[][]): Cmd[] => [...cafe, three('mat'), { t: 'mode3d', on: true }, three('lay', { rows })];

export const chapter2: Chapter = {
  id: 'ch2',
  title: '第2章　あがりの形',
  script: [
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '第2章', main: 'あがりの形' },
    n('次の日。開店前のラビットハウス。'),
    show('chino', 'left'),
    show('rize', 'right'),
    rize('ココアのやつ、今日は遅いな。'),
    chino('ゆうべは遅くまで\n部屋の明かりがついていました。'),
    se('step'),
    show('cocoa', 'center', 'trouble', 'right'),
    cocoa('おはよう〜……', { face: 'trouble' }),
    rize('……ココア。\nほっぺたに何か付いてるぞ。', { emote: 'question' }),
    chino('四角い跡が並んでいますね。\nよく見たら「萬」の字に見えます……'),
    cocoa('えへへ……\n牌を並べて予習してたら寝ちゃった。', { emote: 'sweat' }),
    chino('牌を枕にする人は初めて見ました。', { face: 'trouble', emote: 'dots' }),
    rize('まあ、それだけ準備してくれたんだな。\nありがとう、ココア。', { face: 'smile' }),
    cocoa('ふふっ、おかげで\n今日の授業の準備はバッチリだよ！', { face: 'proud', jump: true }),
    rize('前回の続きだな。\n「ある形」にそろえた人の勝ち、だったか。'),
    cocoa('そう！　今日はその形を教えるね。', { face: 'smile' }),
    choice(
      ['楽しみ！', [cocoa('ふふっ、期待しててね！', { emote: 'note' })]],
      ['むずかしそう……', [cocoa('大丈夫！\nパズルみたいで楽しいんだよ。', { emote: 'heart' })]],
    ),
    chino('パズルなら少し得意です。', { emote: 'sparkle' }),

    scene('hand', [...cafe, three('mat'), { t: 'mode3d', on: true }]),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(400),
    three('lay', { rows: [HAND1] }),
    cocoa('じゃーん！\nこれが勝ちの形のひとつだよ。', { face: 'proud' }),
    cocoa('自分の前に並べて持つ牌を\n「[手牌|テハイ]」って呼ぶの。'),
    term('tehai'),
    cocoa('手牌を決まった形にそろえることを\n「あがり」って言うんだよ。'),
    term('agari'),
    chino('……でも、ばらばらに見えます。', { emote: 'question' }),
    cocoa('ふふっ、見ててね。\nこうやって分けてみると……', { face: 'smile' }),
    three('arrange', { rows: [HAND1_G] }),
    rize('おお、5つに分かれた！', { emote: 'bang' }),
    three('focus', { at: ['0/0', '0/1', '0/2', '0/3'] }),
    cocoa('3枚の組が4つ。'),
    three('focus', { at: ['0/4'] }),
    cocoa('それと、2枚の組が1つ。'),
    three('focus', {}),
    cocoa('3枚の組を4つと2枚の組を1つ。\nこれがあがりの基本の形なんだよ。', { face: 'proud' }),
    chino('パズルの完成図みたいなものですね。\n少し興味がわいてきました。', { face: 'smile' }),
    rize('4つの組と1組の相棒か。わかりやすいぞ。', { face: 'smile' }),
    chino('でもココアさん。\n前回見た手牌は13枚でしたよね。'),
    cocoa('わあっ、チノちゃんよく見てたね！', { emote: 'sparkle' }),
    cocoa('ふだんの手牌は13枚。\n自分の番に1枚増えて、14枚で\nあがりの形を作るの。'),
    cocoa('どうして1枚増えるかは\n次の授業でじっくり体験しようね！', { emote: 'note' }),

    scene('shuntsu', onTable([['m6', 'm7', 'm8']])),
    three('lay', { rows: [['m6', 'm7', 'm8']] }),
    cocoa('じゃあ3枚の組を\nくわしく見ていこう！'),
    cocoa('3枚の組のことを\n「[面子|メンツ]」って呼ぶよ。'),
    term('mentsu'),
    cocoa('面子には2つの種類があるの。\nまずはこの組！'),
    rize('6、7、8のマンズ。\n数字が順番に並んでいるな。'),
    cocoa('同じ種類で数字が3つ続いた組は\n「[順子|シュンツ]」って呼ぶよ。'),
    term('shuntsu'),
    chino('順番の「順」ですね。'),
    cocoa('そのとおり！\nでも気をつけることが2つあるの。'),
    three('lay', { rows: [['m6', 'p7', 's8']] }),
    cocoa('1つめ。\n種類が混ざっていたら順子じゃないよ。'),
    rize('数字は続いていても\n種類がばらばらだからダメなのか。'),
    three('lay', { rows: [['s8', 's9', 's1']] }),
    cocoa('2つめ。\n9の次は1には戻らないの。'),
    chino('時計のようにぐるっと回っては\nいけないんですね。'),
    cocoa('うん！　8、9、1は順子じゃないよ。'),
    three('lay', { rows: [['p6', 'p7'], ['s8', 'p4', 'm8', 'p8', 'p9']] }),
    cocoa('ここで練習！\n上の2枚と順子になる牌はどれかな？'),
    pick('上の2枚と順子になる牌をえらんでね', ['p8'], [
      cocoa('上の2枚は6と7のピンズ。\nその次に続く牌を探してみて！'),
    ]),
    cocoa('正解！\n6、7、8のピンズで順子だね！', { face: 'smile', emote: 'heart', jump: true }),
    rize('待てよ。5のピンズでも\n順番になるんじゃないか？'),
    cocoa('さすがリゼちゃん、大正解！\n5、6、7でも順子になるんだよ。', { emote: 'sparkle' }),
    cocoa('これで順子はバッチリだね！', { face: 'smile' }),
    chino('ココアさん。面子には\n2つの種類があると言っていましたよね。'),
    cocoa('あっ、そうそう！\nもう1つのほうも見てみよう！'),

    scene('koutsu', onTable([['s2', 's2', 's2']])),
    three('lay', { rows: [['s2', 's2', 's2']] }),
    cocoa('もう1つの面子はこんな組だよ。'),
    chino('今度は同じ牌が3枚ですね。'),
    cocoa('同じ牌を3枚そろえた組は\n「[刻子|コーツ]」って呼ぶの。'),
    term('koutsu'),
    three('lay', { rows: [['z1', 'z1', 'z1', '_', 'z7', 'z7', 'z7']] }),
    cocoa('字牌で作れる面子は\n刻子だけなんだよ。'),
    rize('字牌には数字がないから\n順番に並べようがないんだな。'),
    three('lay', { rows: [['z1', 'z2', 'z3']] }),
    cocoa('じゃあ問題！\nこの3枚は面子になるかな？'),
    quiz(['順子になる', '刻子になる', '◎面子にならない'], [
      cocoa('字牌で作れる面子は\n刻子だけだったよね。\nこの3枚は同じ牌かな？'),
    ]),
    cocoa('正解！　東・南・西は\n順番に見えるけど面子じゃないの。', { face: 'smile', emote: 'sparkle' }),
    chino('なんだか意地悪な問題ですね……', { emote: 'sweat' }),
    cocoa('えへへ、引っかからないように練習だよ！', { face: 'smile' }),
    rize('順子と刻子。\n3枚の組はこの2つだけなんだな。'),
    cocoa('うん！　3枚の組はこれでおしまい。\n残るは2枚の組だけだよ。'),

    scene('jantou', onTable([['p3', 'p3']])),
    three('lay', { rows: [['p3', 'p3']] }),
    cocoa('最後はこの2枚の組！'),
    cocoa('同じ牌を2枚そろえた組は\n「[対子|トイツ]」って呼ぶの。'),
    term('toitsu'),
    chino('3枚なら刻子、2枚ならトイツですね。'),
    cocoa('そうそう！　そして、あがりの形に入るトイツを\n「[雀頭|ジャントウ]」って呼ぶよ。'),
    term('jantou'),
    cocoa('「アタマ」って呼ぶ人も多いかな。'),
    rize('あがりの形には\nこれが1つだけ入るんだな。'),
    three('lay', { rows: [HAND2] }),
    cocoa('この手牌もあがりの形だよ。\n雀頭はどこかわかるかな？'),
    pick('雀頭の牌をえらんでね', ['s5'], [
      cocoa('同じ牌がちょうど2枚だけ\n並んでいるところを探してみて！'),
    ]),
    cocoa('大正解！　5のソーズのトイツだね！\n組に分けるとこうなるよ。', { face: 'smile', emote: 'heart', jump: true }),
    three('arrange', { rows: [HAND2_G] }),
    three('label', { items: [{ at: '0/0', text: '順子' }, { at: '0/1', text: '順子' }, { at: '0/2', text: '雀頭' }, { at: '0/3', text: '順子' }, { at: '0/4', text: '刻子' }] }),
    chino('順子が3つと刻子が1つ。\nそれに雀頭でぴったりですね。', { face: 'smile' }),
    three('label', { items: [] }),

    scene('break', [...cafe]),
    { t: 'mode3d', on: false },
    n('ひと休み。チノがコーヒーを運んできた。'),
    prop('coffee'),
    cocoa('わーい、チノちゃんのコーヒー！', { emote: 'heart' }),
    rize('頭を使ったあとにはちょうどいいな。'),
    tippy('ワシの淹れる一杯には\nまだまだ及ばんがの。'),
    chino('……コホン。ただの腹話術です。'),
    rize('……ずいぶん渋い声の腹話術だな。', { emote: 'dots' }),
    choice(
      ['コーヒー、おいしい', [chino('ありがとうございます。\nおかわりもありますよ。', { face: 'smile' })]],
      ['麻雀、楽しくなってきた', [cocoa('でしょ〜！\nお姉ちゃんうれしいな！', { emote: 'heart' })]],
    ),
    prop(null),
    cocoa('頭もすっきりしたところで……\nチノちゃんも大好きなパズルタイム！', { emote: 'note', jump: true }),
    three('mat'),
    { t: 'mode3d', on: true },
    three('lay', { rows: [['z6', 'z6', 'z6', '_', 's4', 's6', 's8', '_', 'p7', 'p8', 'p9']] }),
    cocoa('この中で「順子」はどれかな？'),
    pickAt('順子の牌をえらんでね', ['0/2'], [
      cocoa('順子は同じ種類で\n数字が「続いている」組だったよね。'),
    ]),
    cocoa('正解！　4、6、8のソーズは\nとびとびだから順子じゃないよ。', { face: 'smile', emote: 'note' }),
    rize('1つ飛ばしでは並んでいるとは言えないからな。'),

    scene('puzzle', onTable([HAND3])),
    three('lay', { rows: [HAND3] }),
    cocoa('次はもうちょっと難しいパズル！'),
    cocoa('この手牌は\nあがりの形になってるかな？'),
    quiz(['あがりの形になっている', '◎あがりの形になっていない'], [
      cocoa('3枚の組を4つと2枚の組を1つ。\n右のはしの2枚をよく見てみて！'),
    ]),
    three('arrange', { rows: [HAND3_G] }),
    cocoa('正解！\n右の2枚がトイツになってないね。', { face: 'smile', emote: 'sparkle' }),
    chino('南と西では違う牌ですからね。'),
    cocoa('もしここが同じ牌の2枚なら……'),
    three('arrange', { rows: [HAND3_OK] }),
    cocoa('ほら、あがりの形になったよ！', { emote: 'sparkle' }),
    rize('最後の1枚であがれるかどうかが\n決まるというわけか。'),
    three('lay', { rows: [HAND4] }),
    cocoa('じゃあこれはどうかな？\nちょっとひねりがあるよ！'),
    quiz(['◎あがりの形になっている', 'あがりの形になっていない'], [
      cocoa('1、2、3のピンズが2枚ずつあるよね。\n順子を2つ作れないかな？'),
    ]),
    three('arrange', { rows: [HAND4_G] }),
    cocoa('お見事！\n同じ順子が2つ入っていたんだね！', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('並べ方を変えると隠れた形が見えてくる……\nパズルみたいでおもしろいです。', { face: 'smile' }),
    cocoa('やったー！　チノちゃんがハマってくれた！', { emote: 'heart' }),
    chino('ハ、ハマってはいません。\nただ少し楽しいだけです。', { face: 'trouble', emote: 'sweat' }),

    scene('test', onTable([['s3', 's4'], ['m5', 's7', 's5', 'p2', 's1']])),
    three('focus', {}),
    cocoa('じゃあ仕上げのミニテストだよ！', { jump: true }),
    cocoa('前回と同じでテストのあいだは\n小さな数字と読み方をかくすね。'),
    { t: 'assist', mode: 'hide' },
    rize('よし、これまでの成果を\n見せてみろ、{n}！'),
    three('lay', { rows: [['s3', 's4'], ['m5', 's7', 's5', 'p2', 's1']] }),
    cocoa('第1問！\n上の2枚と順子になる牌をえらんでね。'),
    pick('上の2枚と順子になる牌をえらんでね', ['s5'], [
      cocoa('上の2枚は竹の絵のソーズ。\n竹の本数を数えて続きを探してみて！'),
    ]),
    cocoa('ばっちり！　第2問はちょっと前の復習だよ！\n麻雀の牌は全部で何種類だったかな？', { face: 'smile', emote: 'note' }),
    quiz(['27種類', '◎34種類', '136種類'], [
      cocoa('数牌が27種類で字牌が7種類。\n合わせると……？'),
    ]),
    chino('ちゃんと覚えていますね。さすがです。', { face: 'smile' }),
    three('lay', { rows: [TEST_KOUTSU] }),
    cocoa('第3問！\nこの手牌の中から刻子をえらんでね。'),
    pick('刻子の牌をえらんでね', ['z4'], [
      cocoa('刻子は同じ牌が3枚の組。\n2枚のトイツとまちがえないでね！'),
    ]),
    rize('よし、北の3枚組を見抜いたな！', { face: 'smile', emote: 'sparkle' }),
    cocoa('第4問！\nあがりの基本の形に\n雀頭は何組入るかな？'),
    quiz(['◎1組(2枚)', '2組(4枚)', '4組(8枚)'], [
      cocoa('3枚の組を4つと2枚の組を……？'),
    ]),
    cocoa('大正解！　4つの面子に雀頭が1組！\nバッチリ覚えてたね！', { face: 'smile', emote: 'sparkle', jump: true }),
    three('lay', { rows: [TEST_TRAP] }),
    cocoa('いよいよラスト問題！\nこの手牌はあがりの形かな？', { face: 'proud' }),
    quiz(['あがりの形になっている', '◎あがりの形になっていない'], [
      cocoa('右のはしの3枚に注目！\n字牌で作れる面子は何だったかな？'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問クリア！\n{n}、もうパズル名人だね！', { face: 'smile', emote: 'heart', jump: true }),
    chino('最後のひっかけ、私でも一瞬迷いました。\nすごいですね。', { face: 'smile', emote: 'sparkle' }),
    rize('今日の特訓も上出来だな！', { face: 'proud', emote: 'sparkle' }),

    // まとめ: この章で習ったことを、全部もう一度だけ見せる
    scene('matome', onTable([HAND1])),
    { t: 'card', sub: '第2章', main: '今日のまとめ' },
    cocoa('授業のしめくくりに\n今日覚えた形をおさらいしよう！', { jump: true }),
    three('lay', { rows: [HAND1] }),
    cocoa('自分の前に並べて持つ牌が\n「[手牌|テハイ]」だったね。'),
    chino('手牌を決まった形にそろえるのが\n「あがり」です。'),
    three('arrange', { rows: [HAND1_G] }),
    three('label', { items: [{ at: '0/0', text: '順子' }, { at: '0/1', text: '刻子' }, { at: '0/2', text: '順子' }, { at: '0/3', text: '順子' }, { at: '0/4', text: '雀頭' }] }),
    rize('3枚の組が「[面子|メンツ]」。\nあがりの形には4つ入るんだったな。'),
    three('hl', { at: ['0/0', '0/2', '0/3'] }),
    cocoa('同じ種類で数字が3つ続いた面子が\n「[順子|シュンツ]」。'),
    rize('種類を混ぜない、9から1へは戻らない。\n注意はこの2つだな。'),
    three('hl', { at: ['0/1'] }),
    chino('同じ牌を3枚そろえた面子が「[刻子|コーツ]」。\n字牌の面子は刻子だけです。'),
    three('hl', { at: ['0/4'] }),
    cocoa('同じ牌2枚の組が「[対子|トイツ]」。\nあがりの形に1つだけ入るトイツが\n「[雀頭|ジャントウ]」だよ！'),
    three('hl', { codes: [] }),
    cocoa('面子4つと雀頭1つ。\nこれがあがりの基本の形だよ。', { face: 'proud' }),
    chino('ふだんの手牌は13枚で\n1枚増えた14枚であがる、でしたね。'),
    cocoa('ばっちり！\nパズルの解き方はもう完璧だね。', { emote: 'heart' }),
    three('label', { items: [] }),

    scene('end', [...cafe]),
    { t: 'mode3d', on: false },
    wait(500),
    rize('形はわかった。\nだがどうやってその形に近づけるんだ？'),
    cocoa('それはね……'),
    cocoa('次の授業のお楽しみ！', { emote: 'note', jump: true }),
    chino('ココアさんにしては\nじらし方が上手ですね。'),
    cocoa('えへへ、先生だもん！', { face: 'proud' }),
    chino('……あ。そろそろ開店の時間です。'),
    cocoa('たいへん！\nまだ開店の準備が終わってないよ〜！', { face: 'surprise', shake: true }),
    n('次回、『1局の流れ』につづく。'),
    // 章の終わりは、切り替えの幕(うさぎの形)が閉じる(main.ts と curtain.ts)
  ],
};
