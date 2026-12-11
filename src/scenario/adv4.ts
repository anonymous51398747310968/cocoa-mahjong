// 応用4 鳴くか、鳴かないか。鳴く前の3チェック・役牌ポン・門前イーシャンテン・遠いタンヤオ・終盤のテンパイ取り・チーの2枚選び・カン・食い下がり。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// 合言葉: 「鳴く前に3つ。役はつく？　近づく？　リーチより得？」
// この章で初めて出す用語(term): 食い下がり
// まだ出さない用語: 一発、裏ドラ、連荘、本場、オーラス、ダマ、供託、直撃(応用5)
//
// 手牌とチーの組み合わせ・翻数はすべて @kobalab/majiang-core で確かめてある:
//   EX_1 (役牌): m2379 p458 s349 z2 z55 + 千夜z5 → ポン(白の役確定)
//   EX_2 (門前イーシャンテン・序盤): m234 p4578 s22678 z4 + シャロp6 → パス(門前でリーチをねらう)
//   EX_3 (遠いタンヤオ): m34678 p556 s24688 + シャロm2 → チー(タンヤオが見えてイーシャンテンへ)
//   PRAC_1 (役牌): m4568 p139 s2278 z77 + 千夜z7 → ポン
//   PRAC_2 (門前イーシャンテン): m345 p2367 s45688 z4 + シャロp8 → パス
//   PRAC_3 (タンヤオ): m4568 p3477 s23568 + シャロs4 → チー
//   PRAC_4 (役が無くなる): m1239 p4578 s2267 z4 + シャロs8 → パス(1m・9m・北があり役が消える)
//   EX_4 (残り18枚・EX_2と同手): シャロp6 → チー！ 使う2枚は p7・p8(残りp4・p5で p3,p6 待ちどちらもタンヤオ)
//   PRAC_5 (残り16枚・チーの2枚): m2356 p456 s44678 z3 + シャロm4 → m2・m3(残りm5・m6で m4,m7 待ちどちらもタンヤオ)
//   山の「残り」を18枚・16枚にした卓は、捨て牌を並べていない(作中で「省いてある」と言う)
import { type Chapter, type Cmd, type Who, chino, chiya, choice, cocoa, hide, n, prop, quiz, rize, scene, se, sharo, show, term, three, wait } from '../script';

const EX_1_13 = ['m2', 'm3', 'm7', 'm9', 'p4', 'p5', 'p8', 's3', 's4', 's9', 'z2', 'z5', 'z5'];
const EX_2_13 = ['m2', 'm3', 'm4', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7', 's8', 'z4'];
const EX_3_13 = ['m3', 'm4', 'm6', 'm7', 'm8', 'p5', 'p5', 'p6', 's2', 's4', 's6', 's8', 's8'];
const PRAC_1_13 = ['m4', 'm5', 'm6', 'm8', 'p1', 'p3', 'p9', 's2', 's2', 's7', 's8', 'z7', 'z7'];
const PRAC_2_13 = ['m3', 'm4', 'm5', 'p2', 'p3', 'p6', 'p7', 's4', 's5', 's6', 's8', 's8', 'z4'];
const PRAC_3_13 = ['m4', 'm5', 'm6', 'm8', 'p3', 'p4', 'p7', 'p7', 's2', 's3', 's5', 's6', 's8'];
const PRAC_4_13 = ['m1', 'm2', 'm3', 'm9', 'p4', 'p5', 'p7', 'p8', 's2', 's2', 's6', 's7', 'z4'];
const PRAC_5_13 = ['m2', 'm3', 'm5', 'm6', 'p4', 'p5', 'p6', 's4', 's4', 's6', 's7', 's8', 'z3'];

/** 席ごとの風(席 0:自分 1:右(リゼ) 2:向かい(千夜・親) 3:左(シャロ)) */
const W = [2, 3, 0, 1];
const MEMBERS: [Who, Who, Who] = ['rize', 'chiya', 'sharo'];

const draw = (seat: number, code?: string): Cmd => three('draw', code ? { seat, code } : { seat });
const discard = (seat: number, code: string): Cmd => three('discard', { seat, code });
const meld = (seat: number, from: number, hand: string[]): Cmd => three('meld', { seat, from, hand });

const cafeTable: Cmd[] = [show('rize', 'left'), show('cocoa', 'center', 'smile'), show('chiya', 'right')];
const cafeBreak: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'normal')];
const cafeMatome: Cmd[] = [show('rize', 'left', 'proud'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];
const cafeEnd: Cmd[] = [show('chiya', 'left', 'smile'), show('cocoa', 'center', 'smile'), show('sharo', 'right', 'smile')];

/** 相手の捨て牌に鳴くかどうかを見る場面を作る */
const callBoard = (
  hand13: string[],
  doraInd: string,
  moves: Cmd[],
  opts: { remain?: number; view?: 'table' | 'hand' | 'center' } = {},
): Cmd[] => [
  three('fieldPrep'),
  { t: 'mode3d', on: true },
  three('field', { round: '東1局' }),
  { t: 'seats', on: true, winds: W, turn: 0, members: MEMBERS },
  three('deal', { hand: hand13, dealer: 2 }),
  three('dora', { code: doraInd }),
  ...moves,
  ...(opts.remain !== undefined ? [three('wall', { remain: opts.remain })] : []),
  three('view', { name: opts.view ?? 'hand' }),
];

/** 食い下がりの表を見せるための参考手牌(三色同順の例) */
const H_KUISAGARI = ['m2', 'm3', 'm4', '_', 'p2', 'p3', 'p4', '_', 's2', 's3', 's4', '_', 's8', 's8', '_', 'p6', 'p7', 'p8'];
const TEST_CALL = ['m3', 'm4', 'm5', '_', 'p3', 'p4', 'p5', '_', 's3', 's4', 's5', '_', 's6', 's6', '_', 'p6', 'p7', 'p8'];

const onMat = (chars: Cmd[], rows: string[][]): Cmd[] => [
  ...chars,
  { t: 'seats', on: false },
  three('mat'),
  { t: 'mode3d', on: true },
  ...(rows.length ? [three('lay', { rows })] : []),
];

export const adv4: Chapter = {
  id: 'adv4',
  title: '応用4　鳴くか、鳴かないか',
  group: 'adv',
  script: [
    // ---- 導入: 鳴く派 vs 鳴かない派！ ----
    scene('start'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: '応用4', main: '鳴くか、鳴かないか' },
    n('閉店後のラビットハウス。\n5人がそれぞれの打ち方について語り合っている。'),
    show('cocoa', 'center', 'smile'),
    show('rize', 'left', 'proud', 'left'),
    show('chiya', 'right', 'smile', 'right'),
    rize('私は役牌やタンヤオが見えたら、\nどんどん鳴いて速攻であがる派だ！\n相手がそろう前に決め切るのが気持ちいいからな！', { face: 'proud', emote: 'sparkle' }),
    hide('rize'),
    show('sharo', 'left', 'smile', 'left'),
    sharo('私もリゼ先輩と似てるかも！\n安くても早くあがって、コツコツ点数を\n積み上げたい派なのよね！', { face: 'smile', emote: 'note' }),
    chiya('あらあら、私はまったく逆よ〜。\n鳴かずにじっくり門前で高い手を育てたいの。\n役牌もあんまりポンしないわ〜。', { face: 'smile', emote: 'heart' }),
    cocoa('ふふっ、みんな自分のスタイルが出てきたね！\n今日はまさに*「鳴くか、鳴かないか」*の判断だよ！', { face: 'smile', jump: true }),
    cocoa('前に習った「鳴いたら役があるか」と\n「門前だけの役・鳴いても作れる役」のつづきなの！'),
    cocoa('今日の*合言葉*はこれ！\n*「鳴く前に3つ。*\n*役はつく？　近づく？　リーチより得？」*！', { face: 'proud', emote: 'sparkle' }),
    sharo('①役はつく？　②あがりに近づく？\n③リーチするより得？　……この3つを確かめるのね！', { emote: 'sparkle' }),
    choice(
      ['鳴くタイミング、はっきり知りたい！', [cocoa('うんっ！　迷いやすい場面を順番に見れば\nスッキリ決められるようになるよ！', { face: 'smile', emote: 'heart', jump: true })]],
      ['つい何でも鳴いちゃうんだよね……', [rize('分かるぞ！　私も最初は鳴きすぎて\n守れなくなったことがあったからな。', { face: 'smile', emote: 'sweat' })]],
    ),
    hide('sharo'),
    show('rize', 'left', 'normal', 'left'),
    cocoa('さっそく卓に並べて、鳴く場面とパスする場面を\n見比べてみよう！', { face: 'smile' }),

    // ---- ① 鳴く？パス？の基本判断(決まり1〜6) ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('basicCalls', [...cafeTable, ...callBoard(EX_1_13, 'm1', [draw(2), discard(2, 'z5')], { view: 'table' })]),
    ...callBoard(EX_1_13, 'm1', [draw(2), discard(2, 'z5')], { view: 'table' }),
    cocoa('まず大前提の2つ！\n①*役がつかない鳴きはしない*！\n②*あがりに近づかない鳴きはしない*！'),
    cocoa('そのうえで3つめの決まり！\n向かいの千夜ちゃんが*白*を捨てたよ！'),
    three('pondHl', { seat: 2, codes: ['z5'], label: '千夜の白！' }),
    three('view', { name: 'hand' }),
    cocoa('自分の手牌は、まだだいぶ遠いよね。\nでも、*白のトイツ*があるよ！'),
    cocoa('*役牌のトイツは、出たらポン*しよう！\nそれだけで役牌の役がつくからね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('遠い手でも、あがりから遠ざからなければ\n鳴いてOKなんだよ！'),
    three('pondHl', { seat: 2, codes: [] }),
    meld(0, 2, ['z5', 'z5']),
    discard(0, 'z2'),
    rize('これぞ役牌ポン速攻の基本だな！\n役が1つ確定すれば、あとは思い切って進められるぞ！', { face: 'proud' }),
    cocoa('そして1つ大事な続きの決まり！\n*一度鳴いたら、近づく牌はどんどん鳴く*んだよ！\nもうリーチはできないから、速さを取るの！'),
    cocoa('ただし、リーチされて守ると決めたときは別！\n前回の「遠い手なら鳴かずに守る」が先だよ。'),

    // ---- 例2: 門前イーシャンテン → パス ----
    cocoa('じゃあ次は2つめの例！\n門前のまま、左のシャロちゃんが*6のピンズ*を捨てたよ！'),
    ...callBoard(EX_2_13, 'z1', [draw(2), discard(2, 'm9'), draw(3), discard(3, 'p6')], { remain: 60, view: 'table' }),
    three('pondHl', { seat: 3, codes: ['p6'], label: 'シャロの6ピンズ' }),
    three('view', { name: 'hand' }),
    sharo('あっ、4・5や7・8のピンズがあるから、\n6のピンズをチーして北を捨てればテンパイじゃない！', { emote: 'bang' }),
    cocoa('ちょっと待って！　手牌をよく見て！\n門前のままでも、もう*イーシャンテン*だよね！'),
    cocoa('チーすればタンヤオでテンパイになるけど、\n役は*タンヤオの1翻だけ*になっちゃうの。'),
    chino('門前のままなら、*リーチ*や*メンゼンツモ*も\n付くんですよね。'),
    cocoa('そう！　だから4つめの決まり――\n*門前でテンパイかイーシャンテンなら、*\n*鳴かずにリーチをねらう*！', { face: 'proud', emote: 'sparkle' }),
    cocoa('だからここは*パス*がおすすめなの！\nただし、さっきの*役牌のポンだけは別*だよ！'),
    three('pondHl', { seat: 3, codes: [] }),
    chiya('門前でこんなに整っているのに鳴いちゃうと、\nせっかくの高い手がもったいないのよね〜。', { face: 'smile' }),

    // ---- 例3: 遠い門前のタンヤオ → チー ----
    cocoa('では3つめの例！　今度はリャンシャンテンで\nまだ遠い門前の手牌だよ！'),
    ...callBoard(EX_3_13, 'z1', [draw(2), discard(2, 'z4'), draw(3), discard(3, 'm2')], { remain: 60, view: 'table' }),
    three('pondHl', { seat: 3, codes: ['m2'], label: 'シャロの2マンズ' }),
    three('view', { name: 'hand' }),
    cocoa('左のシャロちゃんが*2のマンズ*を捨てたよ。\nこの手牌、1・9と字牌が1枚も無いよね！'),
    cocoa('5つめの決まり！　*まだ遠い門前の手は、*\n*鳴いたあとの役がはっきり見えるときだけ鳴く*の！'),
    rize('たとえばどんなときだ？', { emote: 'question' }),
    cocoa('「役牌が3枚」「ホンイツ・チンイツ」「トイトイ」、\nそして今みたいに\n*1・9・字牌が1枚までのタンヤオ*だよ！'),
    cocoa('2のマンズをチーすれば、タンヤオがはっきり見えて\nイーシャンテンに近づくから、ここは*チー*！', { face: 'smile', emote: 'sparkle' }),
    three('pondHl', { seat: 3, codes: [] }),
    meld(0, 3, ['m3', 'm4']),
    discard(0, 's2'),
    sharo('なるほど！　逆に鳴きすぎちゃうと、\nどうなるの？', { emote: 'question' }),
    cocoa('ありがちな失敗は、何でも鳴いて役が無くなったり、\n手牌が4枚になってリーチに守れなくなることだよ！'),
    cocoa('門前イーシャンテンから鳴いて\n1翻だけであがるのも、もったいないからね！'),

    // ---- 練習1〜4: 鳴く？パス？ ----
    scene('pracCalls', [...cafeTable, ...callBoard(PRAC_1_13, 'z1', [draw(2), discard(2, 'z7')], { view: 'table' })]),
    ...callBoard(PRAC_1_13, 'z1', [draw(2), discard(2, 'z7')], { view: 'table' }),
    cocoa('じゃあ練習を4問つづけてやってみよう！\n1問め！　向かいの千夜ちゃんが*中*を捨てたよ！'),
    three('pondHl', { seat: 2, codes: ['z7'], label: '千夜の中' }),
    three('view', { name: 'hand' }),
    cocoa('手牌に中のトイツがあるね。ポンする？　パスする？'),
    quiz(['◎ポンする', 'パスする'], [
      cocoa('中は三元牌の役牌だよ！\n役牌のトイツは、出たら……？'),
    ]),
    three('pondHl', { seat: 2, codes: [] }),
    cocoa('大正解！　中を*ポン*して役を確定させよう！', { face: 'smile', emote: 'sparkle' }),

    ...callBoard(PRAC_2_13, 'z1', [draw(2), discard(2, 'm9'), draw(3), discard(3, 'p8')], { remain: 60, view: 'table' }),
    three('pondHl', { seat: 3, codes: ['p8'], label: 'シャロの8ピンズ' }),
    three('view', { name: 'hand' }),
    cocoa('2問め！　左のシャロちゃんが*8のピンズ*を捨てたよ。\nまだ序盤で、門前のイーシャンテン！\nチーする？　パスする？'),
    quiz(['チーする', '◎パスする'], [
      cocoa('鳴かなくてももうテンパイが近いよ！\n門前イーシャンテンなら、リーチをねらいたいね！'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('ばっちり！　ここは*パス*してリーチをねらおう！', { face: 'smile', emote: 'note' }),

    ...callBoard(PRAC_3_13, 'z1', [draw(2), discard(2, 'z4'), draw(3), discard(3, 's4')], { remain: 60, view: 'table' }),
    three('pondHl', { seat: 3, codes: ['s4'], label: 'シャロの4ソーズ' }),
    three('view', { name: 'hand' }),
    cocoa('3問め！　まだ遠いリャンシャンテンの手牌だよ。\n左のシャロちゃんが*4のソーズ*を捨てた！\nチーする？　パスする？'),
    quiz(['◎チーする', 'パスする'], [
      cocoa('手牌に1・9・字牌が1枚も無いよ！\nタンヤオがはっきり見えているから……？'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('お見事！　*チー*してタンヤオでイーシャンテンへ！', { face: 'smile', emote: 'heart' }),

    ...callBoard(PRAC_4_13, 'z1', [draw(2), discard(2, 'z3'), draw(3), discard(3, 's8')], { remain: 60, view: 'table' }),
    three('pondHl', { seat: 3, codes: ['s8'], label: 'シャロの8ソーズ' }),
    three('view', { name: 'hand' }),
    cocoa('4問め！　左のシャロちゃんが*8のソーズ*を捨てたよ。\n6・7のソーズでチーできるけど……どうする？'),
    quiz(['チーする', '◎パスする'], [
      cocoa('鳴く前の1つめ「役はつく？」を確かめて！\n手牌に1・9のマンズと北があるから、鳴くと……？'),
    ]),
    three('pondHl', { seat: 3, codes: [] }),
    cocoa('ひっかけを見抜いたね！　鳴くとリーチができなくなって\n役がなくなっちゃうから、ここは*パス*だよ！', { face: 'smile', emote: 'sparkle' }),

    // ---- ひと休み(新小物: 甘兎庵のあんみつ！) ----
    { t: 'clearChars' },
    ...cafeBreak,
    scene('break', cafeBreak),
    { t: 'seats', on: false },
    { t: 'mode3d', on: false },
    wait(400),
    n('ここでひと休み。\n千夜が甘兎庵から持ってきた器をテーブルに並べた。'),
    prop('anmitsu'),
    chiya('みんなに差し入れよ〜！\n甘兎庵特製、名付けて――\n「翡翠の園に咲く白玉の花」よ！', { face: 'smile', emote: 'sparkle' }),
    sharo('千夜、普通に「特製あんみつ」でいいじゃない！\n……でも、抹茶の寒天と白玉がキラキラして\nすっごくおいしそうね！', { face: 'smile', emote: 'heart' }),
    cocoa('わーい、甘兎庵のあんみつだーっ！\n黒みつもたっぷりかけていただきまーす！', { face: 'smile', emote: 'sparkle', jump: true }),
    n('甘いあんみつを味わって、\n頭もすっきりリフレッシュした。'),
    prop(null),
    hide('chiya'),
    show('rize', 'left', 'normal', 'left'),
    rize('よし、後半へ行く前に1つだけ復習させてくれ！\n{n}、頼むぞ！'),
    rize('一度鳴いたあと、あがりに近づく牌が出たら\nどうするんだったかな？'),
    quiz(['◎どんどん鳴く', 'もう鳴かずに待つ', 'リーチをねらう'], [
      rize('一度鳴いたら、もうリーチはできないぞ。\nそれなら何を優先するんだった？'),
    ]),
    rize('正解だ！　もうリーチできないんだから、\n速さを取ってどんどん鳴いていくんだな！', { face: 'proud', emote: 'sparkle' }),
    hide('sharo'),
    show('chiya', 'right', 'smile', 'right'),
    cocoa('さあ後半戦！　さっきパスした門前イーシャンテン、\n*山の残り*が少なくなったらどう変わるか見てみよう！', { face: 'smile', jump: true }),

    // ---- ② 終盤のテンパイ取り ＆ チーに使う2枚選び ----
    { t: 'clearChars' },
    ...cafeTable,
    scene('lateChi', [...cafeTable, ...callBoard(EX_2_13, 'z1', [draw(2), discard(2, 'm9'), draw(3), discard(3, 'p6')], { remain: 18, view: 'center' })]),
    ...callBoard(EX_2_13, 'z1', [draw(2), discard(2, 'm9'), draw(3), discard(3, 'p6')], { remain: 18, view: 'center' }),
    cocoa('さっきパスしたのと*まったく同じ手牌*だよ！\nでも真ん中を見て！　山の残りはもう*18枚*！'),
    cocoa('ここまでのみんなの捨て牌は、\n見やすいように省いてあるよ。'),
    three('view', { name: 'hand' }),
    cocoa('ここで7つめの決まり！\n*山の「残り」が20枚以下で、*\n*鳴けば役のあるテンパイになるなら鳴く*んだよ！'),
    chino('流局が近いですから、ノーテン罰符を払わないように\nテンパイにしておくんですね！', { emote: 'bang' }),
    cocoa('そのとおり、チノちゃん！\n左のシャロちゃんが*6のピンズ*を捨てたよ。\nさあ今度こそチーするんだけど……'),
    three('hl', { codes: ['p4', 'p5', 'p7', 'p8'] }),
    cocoa('ここで超大事な8つめの決まり！！\nピンズが「4・5・7・8」とあるよね。\n*どの2枚を使って6のピンズをチーする？*', { face: 'proud', emote: 'question' }),
    sharo('わっ、本当だ！　「4・5」でも「7・8」でも、\n「5・7」でもチーできちゃうじゃない！', { face: 'surprise', emote: 'bang' }),
    cocoa('*チーに使う2枚は、鳴いたあとの待ちで選ぶ*んだよ！\n北を捨ててテンパイにすると、3通りでこう変わるの！'),
    cocoa('①*4・5*を使うと、残るのは7・8。\n待ちは6か9だけど、\n*9のピンズではタンヤオが消えて役なし*！'),
    chiya('あら、9ではあがれなくなっちゃうのね！', { emote: 'bang' }),
    cocoa('②*7・8*を使うと、残るのは4・5。\n待ちは3か6で、*どっちが来てもタンヤオ*であがれるよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('③*5・7*を使うと、4と8がバラバラに残って\nテンパイにならないよ！'),
    rize('おおっ！　同じチーでも、使う2枚を間違えると\n役なしの待ちになっちゃうのか……！', { face: 'surprise' }),
    cocoa('だから答えは*7と8のピンズ*！\n山の残りで答えが変わって、\n使う2枚で待ちも変わるんだよ！', { face: 'smile', emote: 'heart' }),
    three('hl', { codes: [] }),
    meld(0, 3, ['p7', 'p8']),
    discard(0, 'z4'),

    // ---- 練習5: チーに使う2枚は？ ----
    scene('pracChi2', [...cafeTable, ...callBoard(PRAC_5_13, 'z1', [draw(2), discard(2, 'z4'), draw(3), discard(3, 'm4')], { remain: 16, view: 'center' })]),
    ...callBoard(PRAC_5_13, 'z1', [draw(2), discard(2, 'z4'), draw(3), discard(3, 'm4')], { remain: 16, view: 'center' }),
    cocoa('じゃあ練習！　山の残りは*16枚*！\n左のシャロちゃんが*4のマンズ*を捨てたよ！'),
    three('pondHl', { seat: 3, codes: ['m4'], label: 'シャロの4マンズ' }),
    three('view', { name: 'hand' }),
    three('hl', { codes: ['m2', 'm3', 'm5', 'm6'] }),
    cocoa('チーして西を捨てて、タンヤオのテンパイにするよ！\n役のある待ちがいちばん多く残る2枚はどれかな？'),
    quiz(['◎2と3のマンズ', '5と6のマンズ', '3と5のマンズ'], [
      cocoa('5・6を使うと、残る2・3の待ちは「1と4」になって\n1のマンズではタンヤオが消えちゃうよ！\nどっちが来てもタンヤオになる組み合わせは……？'),
    ]),
    three('hl', { codes: [] }),
    three('pondHl', { seat: 3, codes: [] }),
    meld(0, 3, ['m2', 'm3']),
    discard(0, 'z3'),
    cocoa('大正解ーっ！！　*2と3のマンズ*を使えば、\n残る5・6の待ちは4でも7でもタンヤオになるね！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- ③ カンと食い下がり ----
    scene('kuisagari', onMat(cafeTable, [H_KUISAGARI])),
    { t: 'seats', on: false },
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [H_KUISAGARI] }),
    cocoa('最後にあと2つ！\nまず、千夜ちゃんが大好きな*「カン」*の判断だよ！'),
    chiya('あら、私のことかしら？\nカンってドラが増えるから、ついやりたくなるのよね〜。', { face: 'smile', emote: 'note' }),
    cocoa('カンはね、3つ覚えておけばバッチリ！\n①*門前のときに、人の捨て牌でカンはしない*！\n門前がくずれてリーチできなくなるからね！'),
    cocoa('②*リーチされているときもしない*！\n増えたドラが相手の手にも乗っちゃうかも！'),
    rize('たしかに、相手のリーチにドラをプレゼントしたら\n目も当てられないな！', { emote: 'sweat' }),
    cocoa('③*自分で4枚そろえたとき*は、\nあがりから遠ざからなければOK！　ドラが増えるよ！', { face: 'smile' }),
    cocoa('そして10個め、*鳴くと変わる役*の整理だよ！'),
    cocoa('鳴いて作ると翻が1つ下がることを\n「[食|く]い[下|さ]がり」って呼ぶんだよ！'),
    term('kuisagari'),
    chino('前に「鳴いても作れるが門前のほうが高い」と\n習った役のことですね。'),
    cocoa('そう！　この手の2・3・4をチーしたら、\nどの役が残るか見てみよう！'),
    cocoa('まずは*ピンフ*。順子が4つあっても、\n鳴いた時点で門前じゃなくなるから、\nピンフは*つかない*よ。'),
    cocoa('次は*タンヤオ*。1・9と字牌がないよね。\nこれは鳴いても*1翻のまま*！'),
    rize('チーした2・3・4も、ちゃんと\nタンヤオに使えるんだな！', { face: 'proud' }),
    three('hl', { at: ['0/0', '0/1', '0/2'] }),
    three('label', { items: [{ at: '0/1', text: '食い下がり 2→1翻' }] }),
    cocoa('3つの色で2・3・4がそろった*三色同順*は、\n門前なら2翻。チーすると*1翻に下がる*よ！\nこれが食い下がりだね！', { face: 'proud', emote: 'sparkle' }),
    sharo('消える役、そのままの役、1翻下がる役ね！\nほかの役も「役一覧・用語集」の\n「鳴きと翻」で見返せるわ！', { face: 'smile', emote: 'note' }),
    three('hl', { codes: [] }),
    three('label', { items: [] }),

    // ---- おさらいテスト ----
    scene('test', onMat(cafeTable, [TEST_CALL])),
    three('mat'),
    { t: 'mode3d', on: true },
    wait(300),
    three('lay', { rows: [TEST_CALL] }),
    cocoa('それじゃあ仕上げのおさらいテスト！\nみんなにも1問ずつ出してもらうね！', { face: 'smile', jump: true }),
    chiya('第1問よ〜。今度はこの手で\n3・4・5のマンズをチーしたとするわね。\nつかなくなる役はどれかしら？'),
    quiz(['タンヤオ', '三色同順', '◎ピンフ'], [
      chiya('順子が4つそろっていても、\n門前のままじゃないとつかない役はどれかしら？'),
    ]),
    chiya('うふふ、大正解！　鳴くとピンフは消えるけど、\nタンヤオと三色同順は残るわね。', { face: 'smile', emote: 'heart' }),
    sharo('第2問よ！　じゃあ、そのチーのあと、\nタンヤオと三色同順を合わせると何翻かしら？'),
    quiz(['1翻', '◎2翻', '3翻'], [
      sharo('タンヤオは鳴いても1翻よ。\n門前なら2翻の三色同順は、\nチーすると何翻になるんだったかしら？'),
    ]),
    sharo('ばっちりよ！　タンヤオが1翻、\n三色同順も食い下がって1翻。合わせて2翻ね！', { face: 'proud', emote: 'sparkle' }),
    rize('第3問だ！　山の残りが15枚になった。\n鳴けばタンヤオでテンパイになる牌が出たぞ。どうする？'),
    quiz(['◎鳴いてテンパイにする', 'パスして門前を守る', 'オリて流局を待つ'], [
      rize('山の残りが20枚以下で、\n鳴けば役のあるテンパイになるなら\n流局のノーテン罰符を防ぐために……？'),
    ]),
    rize('よし、正解だ！　終盤のテンパイ取り、\nしっかり身についているな！', { face: 'proud', emote: 'sparkle' }),
    chino('ラスト、第4問です。\n門前の手牌に同じ牌が3枚あります。\n人の捨てた4枚目をカンするのはどうでしょう？'),
    quiz(['どんどんカンする', '◎しないほうがいい', '必ず役満になる'], [
      chino('人の捨て牌でカンすると門前がくずれて、\nリーチができなくなってしまいますね。'),
    ]),
    chino('正解です。人の捨て牌でのカンは避けて、\n自分で4枚そろえたときに考えるのがいいですね。', { face: 'smile', emote: 'sparkle' }),
    se('fanfare'),
    cocoa('全問クリアーっ！！\n鳴くか鳴かないかの判断、もう完璧だよ！', { face: 'smile', emote: 'sparkle', jump: true }),

    // ---- まとめ ----
    { t: 'clearChars' },
    ...cafeMatome,
    scene('matome', cafeMatome),
    { t: 'mode3d', on: false },
    wait(400),
    { t: 'card', sub: '応用4', main: '今日のまとめ' },
    cocoa('今日もよくがんばったね！\n今日の*合言葉*をもう一回！', { face: 'smile', jump: true }),
    cocoa('*「鳴く前に3つ。*\n*役はつく？　近づく？　リーチより得？」*！', { face: 'proud', emote: 'sparkle' }),
    rize('役牌のトイツはポン！　門前でイーシャンテン以上なら\nパスしてリーチ、遠い手は役が見えたら鳴くんだな！'),
    sharo('山の残りが20枚以下で役ありテンパイなら鳴く！\nチーの2枚は、役のある待ちが多く残るほうを選ぶわ！'),
    cocoa('そして鳴いて翻が1つ下がるのが「[食|く]い[下|さ]がり」！\nほかにもイッツー、ホンイツ、チンイツが\n1翻ずつ下がるよ！', { face: 'smile', emote: 'note' }),

    // ---- 次回へ ----
    hide('rize'),
    show('chiya', 'left', 'smile', 'left'),
    scene('end', cafeEnd),
    sharo('次でいよいよ応用編のラストなのね……！\n私の2冊目のノートも、もう残りページわずかだわ！', { face: 'smile', emote: 'sparkle' }),
    chiya('うふふ、最後はいったい何を教えてくれるのかしら、\nココア先生？', { face: 'smile', emote: 'note' }),
    cocoa('最後はね――*「リーチの力と、最後の局」*！\n私のだーいすきなリーチの秘密と、\n最終局の逆転の数え方をぜんぶ教えちゃうよ！', { face: 'proud', emote: 'sparkle', jump: true }),
    cocoa('そして最後には、手助けなしの*締めの一局*にも\n挑戦してもらうからね！　お楽しみにっ！', { face: 'smile', emote: 'heart' }),
    n('次回、『リーチの力と、最後の局』につづく。'),
  ],
};
