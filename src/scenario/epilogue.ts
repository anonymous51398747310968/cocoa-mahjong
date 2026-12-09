// エピローグ 商店街の麻雀大会。大会当日のにぎやかな様子と、ラビットハウスでの祝勝会。
// みんなすっかり麻雀にハマってしまい、これからの「応用編」やフリー対局へ楽しくつづく終わり方にする。
// 執筆ルール: 1メッセージに動作は1つ。1行は全角26文字以内、最大3行(3行目は24文字以内)。
// この章で初めて出す用語: なし
// 教えない用語: 符計算、一発、裏ドラ、本場、供託、放銃、振り込む、オーラス
import { type Chapter, type Cmd, bg, chino, chiya, choice, cocoa, hide, n, prop, rize, scene, se, sharo, show, tippy, wait } from '../script';

/** 表彰式(広場)の舞台 */
const festAward: Cmd[] = [
  bg('festival'),
  show('chino', 'left', 'smile'),
  show('cocoa', 'center', 'smile'),
  show('rize', 'right', 'smile'),
];

/** 祝勝会(ラビットハウス)の舞台 */
const cafeParty: Cmd[] = [
  bg('rabbithouse'),
  show('chiya', 'left', 'smile'),
  show('cocoa', 'center', 'smile'),
  show('sharo', 'right', 'smile'),
];

export const epilogue: Chapter = {
  id: 'epilogue',
  title: 'エピローグ　商店街の麻雀大会',
  script: [
    // ---- 商店街の麻雀大会・当日 ----
    scene('start', [bg('festival')]),
    bg('festival'),
    { t: 'bgm', name: 'novel' },
    { t: 'fade', dir: 'in' },
    { t: 'card', sub: 'エピローグ', main: '商店街の麻雀大会' },
    n('雲ひとつない青空の下。\n木組みの商店街の広場は、たくさんの人で\nにぎわっていた。'),
    n('色とりどりの旗が風になびき、\n特設テントの下には麻雀卓がずらりと並んでいる。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    show('rize', 'right', 'normal', 'right'),
    cocoa('わあ〜っ、すごい人だね！！\n商店街じゅうからみんな集まってるよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('テントの下に卓がたくさん並んでいますね。\nみなさん、ずいぶん気合が入っているようです。'),
    tippy('おお、昔なじみの顔ぶれもそろっておるのう！\nこれは熱い大会になりそうじゃ！'),
    rize('おい見ろ！　ステージの上の台に、\nうさぎの形のトロフィーが飾ってあるぞ！', { face: 'proud', emote: 'bang' }),
    rize('……ふっ、金色に輝いていて、\nちょこんとした姿が……っ、\nいや、優勝の証として申し分ないな！', { face: 'smile', emote: 'note' }),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'normal', 'right'),
    chiya('うふふ、リゼちゃんも目がキラキラしてるわね〜。\nそのお隣には、甘兎庵の特製あんみつも\nしっかり並んでいるわよ。', { face: 'smile', emote: 'heart' }),
    sharo('わ、私もきのう寝る前にもう一度、\nノートを最初から読み返してきたのよ！\nちょっと緊張するけど……がんばるわ！', { face: 'proud', emote: 'sparkle' }),
    cocoa('受付で組み合わせを見てきたよ！\nまずは別々の卓で東風戦を打って、\n勝ち上がった人が決勝卓に進むんだって！', { face: 'smile' }),
    choice(
      ['よし、決勝卓で会おう！', [
        cocoa('うんっ！　先生も絶対勝ち上がるからね！\n決勝でまた勝負しようね、{n}！！', { face: 'proud', emote: 'sparkle', jump: true }),
      ]],
      ['トロフィーを持ち帰ろう！', [
        sharo('ええ！　私たちみんなで特訓したんだもの、\n絶対だれか優勝するわよ！！', { face: 'smile', emote: 'sparkle' }),
      ]],
    ),
    n('開会の合図が鳴り響き――\nいよいよ商店街の麻雀大会が始まった！'),

    // ---- 大会のハイライト ----
    { t: 'fade', dir: 'out' },
    se('tiles'),
    wait(500),
    { t: 'clearChars' },
    show('rize', 'left', 'proud'),
    show('sharo', 'center', 'smile'),
    show('chiya', 'right', 'smile'),
    { t: 'fade', dir: 'in' },
    n('広場じゅうに牌を混ぜる心地よい音が響く。\nそれぞれの卓で、特訓の成果が次々と花開いた。'),
    rize('よしっ、白をポンしてトイトイまで決めてやったぞ！\nスピード勝負なら商店街のベテランにも負けないな！', { face: 'proud', emote: 'sparkle' }),
    sharo('さすがリゼ先輩、かっこよすぎます！！\n私もタンヤオとピンフをコツコツ重ねて、\n初戦を1位で抜けられたんですよ！', { face: 'smile', emote: 'heart', jump: true }),
    chiya('うふふ、私はあともう1枚で*大三元*だったのよ〜。\n……最後の最後でロンされちゃったけど。', { face: 'smile', emote: 'note' }),
    sharo('千夜、欲ばりすぎよ！\nでもホンイツで特別賞をもらってたわね。', { face: 'surprise', emote: 'sweat' }),
    hide('rize'),
    show('chino', 'left', 'smile', 'left'),
    hide('chiya'),
    show('cocoa', 'right', 'proud', 'right'),
    chino('私はリーチしてきた相手の捨て牌をよく見て、\nフリテンで当たらない牌を選びながら守り切りました。\n自分のペースで打てて楽しかったです。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすごいよーっ！！\n先生もリーチをばしばし決めて、決勝まで来たからね！', { face: 'proud', emote: 'sparkle', jump: true }),
    n('そして迎えた決勝卓。\nココア、リゼ、商店街きってのベテラン店主と\n4人で卓を囲んだ。'),
    n('接戦の最終局――みんなが見守るなか、\nピンフ・タンヤオのリーチがついに決まる！'),

    // ---- 表彰式: うさぎのトロフィー！ ----
    { t: 'fade', dir: 'out' },
    se('tiles'),
    wait(450),
    { t: 'clearChars' },
    ...festAward,
    { t: 'fade', dir: 'in' },
    scene('award', festAward),
    se('fanfare'),
    prop('trophy'),
    n('大きな拍手に包まれ、\n黄金に輝くうさぎのトロフィーが手渡された！'),
    cocoa('優勝おめでとうーーっ、{n}！！\nやったねやったね、本当に取っちゃったよ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    rize('ぐっ、決勝でリベンジするつもりだったのに……\n最後の一打、お見事だったぞ、{n}！', { face: 'proud', emote: 'sparkle' }),
    chino('おめでとうございます、{n}。\n最後の最後まで落ち着いて打っていて、\n見ていて胸が熱くなりました。', { face: 'smile', emote: 'heart' }),
    tippy('立派な優勝じゃ！　わしも鼻が高いのう！'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('はい、優勝賞品の特選スイーツ詰め合わせよ〜。\n甘兎庵の特製あんみつもたっぷり入ってるわ！', { face: 'smile', emote: 'heart' }),
    sharo('商店街のベテランさんたちに勝っちゃうなんて、\nココアの教室のみんなの誇りね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('わあ〜っ、うさぎのトロフィー、\nすっごくかわいいね〜！　キラキラしてるよ！', { face: 'smile', emote: 'heart', jump: true }),
    choice(
      ['トロフィー、お店に飾ろう！', [
        cocoa('ほんとに！？　やったーっ！！\nラビットハウスのいちばん目立つ棚に飾ろうね！！', { face: 'smile', emote: 'heart', jump: true }),
      ]],
      ['スイーツ、みんなで食べよう！', [
        chiya('まあ、うれしいわ〜！\nそれじゃあさっそく、お店で祝勝会を開きましょう！', { face: 'smile', emote: 'note' }),
      ]],
    ),
    prop(null),
    n('こうしてココアたちと一緒に、\nうさぎのトロフィーとスイーツを抱えて\nラビットハウスへと戻った。'),

    // ---- ラビットハウスでの祝勝会: みんな麻雀にハマった！ ----
    { t: 'fade', dir: 'out' },
    { t: 'clearChars' },
    ...cafeParty,
    { t: 'fade', dir: 'in' },
    scene('after', cafeParty),
    prop('trophy'),
    n('その夜――閉店後のラビットハウス。\nカウンターの真ん中にうさぎのトロフィーが輝き、\nテーブルには特製あんみつとお茶が並んでいる。'),
    cocoa('それじゃあ、みんなの卒業と大会の大健闘――\nそして{n}の優勝をお祝いして……\nかんぱーい！！', { face: 'smile', emote: 'sparkle', jump: true }),
    sharo('かんぱーい！　……んんっ、このあんみつ、\n疲れた体に染みるわあ〜！', { face: 'smile', emote: 'heart' }),
    chiya('うふふ、たくさん食べてね。\n……それにしても、大会ってあんなに燃えるのね！', { face: 'smile', emote: 'note' }),
    prop(null),
    sharo('そうそう！　実は私、大会の帰り道に……\nもう2冊目のノートを買っちゃったのよ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('えっ！？　もう2冊目！？', { face: 'surprise', emote: 'bang' }),
    sharo('もっといろんな役や戦い方をメモしたくて！\n最初はルールも知らなかったのに、\nすっかりハマっちゃったみたい……！', { face: 'smile', emote: 'heart' }),
    chiya('私もよ〜。今日あと一歩で逃した大三元、\nいつか絶対に自分の手であがってみたいわ。\n次は*国士無双*もねらってみようかしら〜。', { face: 'smile', emote: 'sparkle' }),
    sharo('いきなり一番むずかしい役！？\nロマンに走りすぎよ！', { face: 'surprise', emote: 'sweat' }),
    hide('chiya'),
    show('rize', 'left', 'proud', 'left'),
    hide('sharo'),
    show('chino', 'right', 'smile', 'right'),
    rize('私も決勝で負けたままじゃ終われないからな！\nなあココア、実はまだ教わっていない役や、\nもっと細かい点数のルールもあるんだろう？', { face: 'proud', emote: 'sparkle' }),
    cocoa('おっ、リゼちゃん気づいちゃった〜？\nじつはまだまだ、面白い役も奥深い作戦も\nたっくさんあるんだよ！', { face: 'proud', emote: 'note' }),
    chino('……私も、最初は難しそうと思っていましたが、\n今ではパズルやチェスみたいに夢中です。', { face: 'smile', emote: 'note' }),
    chino('もしよければ……次の「応用編」も、\nぜひ開いてください、*ココア先生*。', { face: 'smile', emote: 'heart' }),
    cocoa('きゃーっ！　チノちゃんに先生って呼ばれたーっ！\nお姉ちゃん、今日いちばん嬉しいかもっ！\nよし、次は「お姉ちゃん先生」って呼んでみて！', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('……やっぱり、今のなしにします。', { face: 'trouble', emote: 'sweat' }),
    tippy('わしも混ぜてほしいのう！\n頭の上から見ているだけでは物足りなくなってきたわい！'),
    chino('おじいちゃん……じゃなくて、ティッピーは\n牌を持てないでしょう。', { face: 'trouble', emote: 'sweat' }),
    cocoa('あははっ！　みんなすっかり\n麻雀にハマっちゃったんだね！！', { face: 'smile', emote: 'sparkle', jump: true }),
    cocoa('よしっ、「ココア先生のまーじゃん教室」は\nまだまだ終わらないよ！！', { face: 'proud', emote: 'heart', jump: true }),
    cocoa('それじゃあ祝勝会のあとは――\nさっそくもう一局、打っちゃおうか！\nこれからも*フリー対局*で、いつでも勝負しようね！', { face: 'smile', emote: 'sparkle' }),
    choice(
      ['よし、もう一局打とう！', [
        rize('おう、受けて立つぞ！\n決勝のリベンジマッチ、今すぐ開始だ！！', { face: 'proud', emote: 'sparkle' }),
      ]],
      ['応用編も楽しみにしてるよ！', [
        cocoa('まかせてっ！　もーっと楽しい特訓を\n考えておくから、期待しててね！！', { face: 'smile', emote: 'heart', jump: true }),
      ]],
    ),
    hide('rize'),
    show('chiya', 'left', 'smile', 'left'),
    hide('chino'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('うふふ、なんだか毎日がもっとにぎやかになりそうね。', { face: 'smile', emote: 'heart' }),
    sharo('ええ、みんなで卓を囲むのが楽しみだわ！\nさあ{n}、席につきましょ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('それじゃあみんな、準備はいい〜？\n今夜も楽しく打っちゃおうーーっ！！', { face: 'smile', emote: 'sparkle', jump: true }),
    se('tiles'),
    n('うさぎのトロフィーが見守るなか、\n今夜も牌を混ぜる心地よい音が響く。\nラビットハウスの麻雀の夜は、これからもつづく。'),
  ],
};
