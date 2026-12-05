// 第2章 あがりの形。3枚の組(面子)4つと、2枚の組(雀頭)1つで、あがり。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行。
// この章で初めて出す用語: 手牌、あがり、面子、順子、刻子、雀頭
// まだ出さない用語: 引く・捨てるの流れ(第3章)、役(第4章)、鳴き(第5章)、テンパイ・待ち(第6章)
// 問題の出し方: その場の練習は、まだ見せていない例に当てはめる。覚えているかの確認は、別の話題をはさんでから出す。
// 卓の並べ方: '_' はすき間で、組の区切りになる。'0/2' は「1列目の3組目」(数えはじめは0)。
import { type Chapter, type Cmd, chino, choice, cocoa, hide, n, pick, pickAt, prop, quiz, rize, scene, se, show, term, three, tippy, wait } from '../script';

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
    rize('ココアのやつ、遅いな。'),
    chino('ゆうべは遅くまで、\n部屋の明かりがついていました。'),
    se('step'),
    show('cocoa', 'center', 'trouble', 'right'),
    cocoa('おはよう〜……', { face: 'trouble' }),
    rize('……ココア。\nほっぺたに、何か付いてるぞ。', { emote: 'question' }),
    chino('四角い跡が、いくつも並んでいますね。'),
    cocoa('えへへ……\n牌を並べて練習してたら、寝ちゃった。', { emote: 'sweat' }),
    chino('牌を枕にする人は、初めて見ました。', { emote: 'dots' }),
    cocoa('でも、そのおかげで\n今日の授業の準備はばっちり！', { face: 'proud', jump: true }),
    rize('前回の続きだな。\n「ある形」にそろえた人が勝ち、だったか。'),
    cocoa('そう！　今日は、その形を教えるね。'),
    choice(
      ['楽しみ！', [cocoa('ふふっ、期待しててね！', { emote: 'note' })]],
      ['むずかしそう……', [cocoa('大丈夫！\nパズルみたいで、楽しいんだよ。', { emote: 'heart' })]],
    ),
    chino('パズルなら、少し得意です。', { emote: 'sparkle' }),

    scene('hand', [...cafe, three('mat'), { t: 'mode3d', on: true }]),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(400),
    three('lay', { rows: [HAND1] }),
    cocoa('じゃーん！\nこれが、勝ちの形のひとつだよ。'),
    cocoa('自分の前に並べて持つ牌を、\n「[手牌|テハイ]」って呼ぶの。'),
    term('tehai'),
    cocoa('手牌を決まった形にそろえることを、\n「あがり」って言うんだよ。'),
    term('agari'),
    chino('……でも、ばらばらに見えます。', { emote: 'question' }),
    cocoa('ふふっ、見ててね。\nこうやって、分けてみると……'),
    three('arrange', { rows: [HAND1_G] }),
    rize('おお、5つに分かれた！', { emote: 'bang' }),
    three('focus', { at: ['0/0', '0/1', '0/2', '0/3'] }),
    cocoa('3枚の組が、4つ。'),
    three('focus', { at: ['0/4'] }),
    cocoa('それと、2枚の組が、1つ。'),
    three('focus', {}),
    cocoa('3枚の組を4つと、ペアを1つ。\nこれが、あがりの基本の形なんだよ。', { face: 'proud' }),
    chino('パズルの完成図、みたいなものですね。'),
    rize('4つの小隊と、1組の相棒か。\n作戦としてはわかりやすい。'),
    chino('でも、ココアさん。\n前に見た手牌は、13枚でした。'),
    cocoa('チノちゃん、よく見てたね！', { emote: 'sparkle' }),
    cocoa('ふだんの手牌は、13枚。\nあがる時だけ、14枚になるの。'),
    cocoa('どうして増えるのかは、\n次の授業のお楽しみ！', { emote: 'note' }),

    scene('shuntsu', onTable([['m6', 'm7', 'm8']])),
    three('lay', { rows: [['m6', 'm7', 'm8']] }),
    cocoa('じゃあ、3枚の組を\nくわしく見ていこう！'),
    cocoa('3枚の組のことを、\n「[面子|メンツ]」って呼ぶよ。'),
    term('mentsu'),
    cocoa('面子には、2つの種類があるの。\nまずは、この組！'),
    rize('6、7、8のマンズ。\n数字が順番に並んでいるな。'),
    cocoa('同じ種類で、数字が3つ続いた組は\n「[順子|シュンツ]」って呼ぶよ。'),
    term('shuntsu'),
    chino('順番の「順」ですね。'),
    cocoa('そのとおり！\nでも、気をつけることが2つあるの。'),
    three('lay', { rows: [['m6', 'p7', 's8']] }),
    cocoa('1つめ。\n種類が混ざっていたら、順子じゃないよ。'),
    rize('数字は続いていても、\n部隊がばらばらだからか。'),
    three('lay', { rows: [['s8', 's9', 's1']] }),
    cocoa('2つめ。\n9の次は、1には戻らないの。'),
    chino('時計のように、\nぐるっと回ってはいけないんですね。'),
    cocoa('うん！　8、9、1は、順子じゃないよ。'),
    three('lay', { rows: [['p6', 'p7'], ['s8', 'p4', 'm8', 'p8', 'p9']] }),
    cocoa('ここで練習！\n上の2枚と順子になる牌は、どれかな？'),
    pick('上の2枚と順子になる牌をえらんでね', ['p8'], [
      cocoa('上の2枚は、6と7のピンズ。\nその次に続く牌を探してみて！'),
    ]),
    cocoa('正解！\n6、7、8のピンズで、順子だね。', { emote: 'heart' }),
    rize('5のピンズでも、\n順番になるんじゃないか？'),
    cocoa('リゼちゃん、するどい！\n5、6、7でも順子になるよ。', { emote: 'sparkle' }),

    scene('koutsu', onTable([['s2', 's2', 's2']])),
    three('lay', { rows: [['s2', 's2', 's2']] }),
    cocoa('面子の、もう1つの種類はこれ！'),
    chino('同じ牌が、3枚ですね。'),
    cocoa('同じ牌を3枚そろえた組は、\n「[刻子|コーツ]」って呼ぶの。'),
    term('koutsu'),
    three('lay', { rows: [['z1', 'z1', 'z1', '_', 'z7', 'z7', 'z7']] }),
    cocoa('字牌で作れる面子は、\n刻子だけなんだよ。'),
    rize('字牌には数字がないから、\n順番に並べようがないんだな。'),
    three('lay', { rows: [['z1', 'z2', 'z3']] }),
    cocoa('じゃあ、問題！\nこの3枚は、面子になるかな？'),
    quiz(['順子になる', '刻子になる', '◎面子にならない'], [
      cocoa('字牌で作れる面子は、\n刻子だけだったよね。\nこの3枚は、同じ牌かな？'),
    ]),
    cocoa('正解！　東・南・西は、\n順番に見えるけど面子じゃないの。'),
    chino('ひっかけ問題ですね……', { emote: 'sweat' }),

    scene('jantou', onTable([['p3', 'p3']])),
    three('lay', { rows: [['p3', 'p3']] }),
    cocoa('最後は、2枚の組！'),
    cocoa('同じ牌を2枚そろえたペアを、\n「[雀頭|ジャントウ]」って呼ぶよ。'),
    term('jantou'),
    cocoa('「アタマ」って呼ぶ人も多いかな。'),
    rize('あがりの形には、\nこれが1つだけ入るんだな。'),
    three('lay', { rows: [HAND2] }),
    cocoa('この手牌も、あがりの形だよ。\n雀頭はどこか、わかるかな？'),
    pick('雀頭の牌をえらんでね', ['s5'], [
      cocoa('同じ牌が、ちょうど2枚だけ\n並んでいるところを探してみて！'),
    ]),
    cocoa('正解！　組に分けると、\nこうなるよ。', { emote: 'heart' }),
    three('arrange', { rows: [HAND2_G] }),
    three('label', { items: [{ at: '0/0', text: '順子' }, { at: '0/1', text: '順子' }, { at: '0/2', text: '雀頭' }, { at: '0/3', text: '順子' }, { at: '0/4', text: '刻子' }] }),
    chino('順子が3つと、刻子が1つ。\nそれに雀頭で、ぴったりですね。'),
    three('label', { items: [] }),

    scene('break', [...cafe]),
    { t: 'mode3d', on: false },
    n('ひと休み。チノが、コーヒーを運んできた。'),
    prop('coffee'),
    cocoa('わーい、チノちゃんのコーヒー！', { emote: 'heart' }),
    rize('頭を使ったあとには、ちょうどいいな。'),
    tippy('わしの淹れる一杯には、\nまだまだ及ばんがの。'),
    chino('……今のは、わたしの腹話術です。', { emote: 'sweat' }),
    cocoa('チノちゃんの腹話術、\nいつ聞いても上手だね〜！'),
    choice(
      ['コーヒー、おいしい', [chino('ありがとうございます。\nおかわりもありますよ。', { face: 'smile' })]],
      ['麻雀、楽しくなってきた', [cocoa('でしょ〜！\nお姉ちゃん、うれしいな！', { emote: 'heart' })]],
    ),
    prop(null),
    cocoa('さて、ひと休みしたところで……'),
    cocoa('抜き打ちチェック！', { emote: 'bang', jump: true }),
    three('mat'),
    { t: 'mode3d', on: true },
    three('lay', { rows: [['z6', 'z6', 'z6', '_', 's4', 's6', 's8', '_', 'p7', 'p8', 'p9']] }),
    cocoa('この中で、「順子」はどれかな？'),
    pickAt('順子の牌をえらんでね', ['0/2'], [
      cocoa('順子は、同じ種類で\n数字が「続いている」組だったよね。'),
    ]),
    cocoa('正解！　4、6、8のソーズは、\nとびとびだから順子じゃないよ。'),
    rize('ひとつ飛ばしでは、隊列が乱れるからな。'),

    scene('puzzle', onTable([HAND3])),
    three('lay', { rows: [HAND3] }),
    cocoa('次は、もうちょっと難しい問題。'),
    cocoa('この手牌は、\nあがりの形になってるかな？'),
    quiz(['あがりの形になっている', '◎あがりの形になっていない'], [
      cocoa('3枚の組を4つと、ペアを1つ。\n右のはしの2枚を、よく見てみて！'),
    ]),
    three('arrange', { rows: [HAND3_G] }),
    cocoa('正解！\n右の2枚が、ペアになってないね。'),
    chino('南と西では、違う牌ですから。'),
    cocoa('もし、ここが同じ牌の2枚なら……'),
    three('arrange', { rows: [HAND3_OK] }),
    cocoa('ほら、あがりの形になったよ！', { emote: 'sparkle' }),
    rize('最後の1枚で、\nあがれるかどうかが決まるのか。'),
    three('lay', { rows: [HAND4] }),
    cocoa('じゃあ、これはどうかな？'),
    quiz(['◎あがりの形になっている', 'あがりの形になっていない'], [
      cocoa('1、2、3のピンズが、\n2枚ずつあるよね。\n順子を2つ作れないかな？'),
    ]),
    three('arrange', { rows: [HAND4_G] }),
    cocoa('正解！\n同じ順子が、2つ入っていたんだね。'),
    chino('並べ方を変えると、形が見えてくる……\nパズルみたいで、おもしろいです。', { face: 'smile' }),
    cocoa('チノちゃんが、麻雀にハマってくれた！', { emote: 'heart' }),
    chino('ハマってはいません。'),

    scene('test', onTable([['s3', 's4'], ['m5', 's7', 's5', 'p2', 's1']])),
    three('focus', {}),
    cocoa('それじゃあ、最後におさらいテスト！', { jump: true }),
    cocoa('前と同じで、\n牌の小さな数字と読み方はかくすね。'),
    { t: 'assist', mode: 'hide' },
    cocoa('{n}、いくよ〜！'),
    three('lay', { rows: [['s3', 's4'], ['m5', 's7', 's5', 'p2', 's1']] }),
    cocoa('第1問！\n上の2枚と順子になる牌をえらんでね。'),
    pick('上の2枚と順子になる牌をえらんでね', ['s5'], [
      cocoa('上の2枚は、竹の絵のソーズ。\n竹の本数を数えて、続きを探してみて！'),
    ]),
    cocoa('いいね！　第2問！\n麻雀の牌は、全部で何種類だったかな？'),
    quiz(['27種類', '◎34種類', '136種類'], [
      cocoa('数牌が27種類で、字牌が7種類。\n合わせると……？'),
    ]),
    three('lay', { rows: [TEST_KOUTSU] }),
    cocoa('その調子！　第3問！\nこの手牌の中の、刻子をえらんでね。'),
    pick('刻子の牌をえらんでね', ['z4'], [
      cocoa('刻子は、同じ牌が3枚の組。\nペアの2枚とまちがえないでね！'),
    ]),
    cocoa('すごい！　第4問！\nあがりの形に、雀頭はいくつ入るかな？'),
    quiz(['◎1つ', '2つ', '4つ'], [
      cocoa('3枚の組を4つと、ペアを……？'),
    ]),
    three('lay', { rows: [TEST_TRAP] }),
    cocoa('最後の問題！\nこの手牌は、あがりの形かな？'),
    quiz(['あがりの形になっている', '◎あがりの形になっていない'], [
      cocoa('右のはしの3枚に注目！\n字牌で作れる面子は、何だったかな？'),
    ]),
    { t: 'assist', mode: 'restore' },
    se('fanfare'),
    cocoa('全問正解！\n{n}、すごいよ〜！', { emote: 'heart' }),
    chino('最後の問題、わたしも迷いました。'),
    rize('今日の訓練も、上出来だな。'),

    scene('end', [...cafe]),
    { t: 'mode3d', on: false },
    wait(500),
    rize('形はわかった。\nだが、どうやってその形に近づけるんだ？'),
    cocoa('それはね……'),
    cocoa('次の授業のお楽しみ！', { emote: 'note', jump: true }),
    chino('ココアさんにしては、\nじらし方が上手ですね。'),
    cocoa('えへへ、先生だもん！', { face: 'proud' }),
    chino('……あ。そろそろ、開店の時間です。'),
    cocoa('たいへん！\nまだ着替えてないよ〜！', { face: 'surprise', shake: true }),
    n('次回、「1局の流れ」につづく。'),
    { t: 'fade', dir: 'out' },
    hide('cocoa'),
    hide('chino'),
    hide('rize'),
    wait(300),
  ],
};
