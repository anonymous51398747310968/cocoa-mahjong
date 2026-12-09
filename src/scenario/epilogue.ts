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
    n('雲ひとつない青空の下。\n商店街の広場はたくさんの人で\nにぎわっていた。'),
    n('旗が風になびき、テントの下には\n麻雀卓がずらりと並んでいる。'),
    show('cocoa', 'center', 'smile'),
    show('chino', 'left', 'normal', 'left'),
    show('rize', 'right', 'normal', 'right'),
    cocoa('わあ、すごい人！\n商店街じゅうから集まってるよ！', { face: 'smile', emote: 'sparkle', jump: true }),
    chino('みなさん、ずいぶん気合が入っていますね。'),
    tippy('昔なじみの顔ぶれもおるぞ。熱い大会になりそうじゃ！'),
    rize('見ろ、ステージに\nうさぎの形のトロフィーが飾ってあるぞ！', { face: 'proud', emote: 'bang' }),
    rize('……金色で、なかなか愛らしい形じゃないか。', { face: 'smile', emote: 'note' }),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'normal', 'right'),
    chiya('うふふ、リゼちゃんも目がキラキラね。\n隣には甘兎庵のあんみつも並んでいるわよ。', { face: 'smile', emote: 'heart' }),
    sharo('私もきのうノートを読み返してきたわ。\n緊張するけど……がんばるわよ！', { face: 'proud', emote: 'sparkle' }),
    cocoa('まずは別々の卓で東風戦を打って、\n勝った人が決勝卓に進むんだって！', { face: 'smile' }),
    choice(
      ['よし、決勝卓で会おう！', [
        cocoa('うん、先生も勝ち上がって決勝で勝負するからね！', { face: 'proud', emote: 'sparkle', jump: true }),
      ]],
      ['トロフィーを持ち帰ろう！', [
        sharo('ええ！　みんなで特訓したんだもの、\n絶対だれか優勝するわよ！', { face: 'smile', emote: 'sparkle' }),
      ]],
    ),
    n('開会の合図とともに、麻雀大会が始まった！'),

    // ---- 大会のハイライト ----
    { t: 'fade', dir: 'out' },
    se('tiles'),
    wait(500),
    { t: 'clearChars' },
    show('rize', 'left', 'proud'),
    show('sharo', 'center', 'smile'),
    show('chiya', 'right', 'smile'),
    { t: 'fade', dir: 'in' },
    n('広場に牌を混ぜる音が響き、\nそれぞれの卓で特訓の成果が花開いた。'),
    rize('白をポンしてトイトイを決めたぞ！\nスピード勝負ならベテランにも負けないな！', { face: 'proud', emote: 'sparkle' }),
    sharo('さすがリゼ先輩です！\n私もタンヤオとピンフで初戦1位でしたよ！', { face: 'smile', emote: 'heart', jump: true }),
    chiya('私はあと1枚で*大三元*だったのよ〜。\n……最後でロンされちゃったけど。', { face: 'smile', emote: 'note' }),
    sharo('千夜、欲ばりすぎよ！\nでもホンイツで特別賞をもらってたわね。', { face: 'surprise', emote: 'sweat' }),
    hide('rize'),
    show('chino', 'left', 'smile', 'left'),
    hide('chiya'),
    show('cocoa', 'right', 'proud', 'right'),
    chino('私は相手の捨て牌をよく見て\nフリテンで当たらない牌を選んで守りました。', { face: 'smile', emote: 'note' }),
    cocoa('みんなすごい！\n先生もリーチを決めて決勝まで来たよ！', { face: 'proud', emote: 'sparkle', jump: true }),
    n('決勝卓はココア、リゼ、ベテラン店主との4人。'),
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
    n('拍手に包まれ、\n黄金に輝くうさぎのトロフィーが手渡された！'),
    cocoa('優勝おめでとう、{n}！！\n本当に取っちゃったね！！', { face: 'smile', emote: 'sparkle', jump: true }),
    rize('決勝でリベンジしたかったが……\n最後の一打、お見事だったぞ！', { face: 'proud', emote: 'sparkle' }),
    chino('おめでとうございます、{n}。\n最後まで落ち着いた打ち方で胸が熱くなりました。', { face: 'smile', emote: 'heart' }),
    tippy('立派な優勝じゃ！　ワシも鼻が高いのう！'),
    hide('chino'),
    show('chiya', 'left', 'smile', 'left'),
    hide('rize'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('優勝賞品のスイーツ詰め合わせよ〜。\n特製あんみつもたっぷり入ってるわ！', { face: 'smile', emote: 'heart' }),
    sharo('ベテランさんたちに勝つなんて、教室の誇りね！', { face: 'smile', emote: 'sparkle' }),
    cocoa('うさぎのトロフィー、キラキラでかわいいね〜！', { face: 'smile', emote: 'heart', jump: true }),
    choice(
      ['トロフィー、お店に飾ろう！', [
        cocoa('やったー！　お店の一番目立つ棚に飾ろうね！', { face: 'smile', emote: 'heart', jump: true }),
      ]],
      ['スイーツ、みんなで食べよう！', [
        chiya('うれしいわ！　さっそくお店で祝勝会にしましょう！', { face: 'smile', emote: 'note' })]],
    ),
    prop(null),
    n('トロフィーとスイーツを抱え、\nみんなでラビットハウスへ戻った。'),

    // ---- ラビットハウスでの祝勝会: みんな麻雀にハマった！ ----
    { t: 'fade', dir: 'out' },
    { t: 'clearChars' },
    ...cafeParty,
    { t: 'fade', dir: 'in' },
    scene('after', cafeParty),
    prop('trophy'),
    n('閉店後のラビットハウス。\nカウンターの真ん中にうさぎのトロフィーが輝き、\nテーブルにあんみつとお茶が並ぶ。'),
    cocoa('みんなの卒業と{n}の優勝を祝って……\nかんぱーい！！', { face: 'smile', emote: 'sparkle', jump: true }),
    sharo('かんぱーい！　あんみつが疲れた体に染みるわ〜！', { face: 'smile', emote: 'heart' }),
    chiya('うふふ、大会ってあんなに燃えるのね！', { face: 'smile', emote: 'note' }),
    prop(null),
    sharo('実は帰り道に、もう2冊目のノートを買っちゃった！', { face: 'smile', emote: 'sparkle' }),
    cocoa('えっ、もう2冊目！？', { face: 'surprise', emote: 'bang' }),
    sharo('もっと役や戦い方をメモしたくて、\nすっかりハマっちゃったみたい！', { face: 'smile', emote: 'heart' }),
    chiya('私も逃した大三元をいつか決めたいし、\n次は*国士無双*もねらおうかしら〜。', { face: 'smile', emote: 'sparkle' }),
    sharo('いきなり一番むずかしい役！？\nロマンに走りすぎよ！', { face: 'surprise', emote: 'sweat' }),
    hide('chiya'),
    show('rize', 'left', 'proud', 'left'),
    hide('sharo'),
    show('chino', 'right', 'smile', 'right'),
    rize('私も負けたままじゃ終われないぞ！\nなあココア、まだ習っていない役もあるんだろう？', { face: 'proud', emote: 'sparkle' }),
    cocoa('気づいちゃった？　面白い役も奥深い作戦も\nまだまだあるんだよ！', { face: 'proud', emote: 'note' }),
    chino('私も今ではパズルやチェスみたいに夢中です。', { face: 'smile', emote: 'note' }),
    chino('次の「応用編」もぜひ開いてください、ココア先生。', { face: 'smile', emote: 'heart' }),
    tippy('ワシも混ぜてほしいのう！\n見ているだけでは物足りんわい！'),
    chino('おじいちゃん……ティッピーは牌を持てないでしょう。', { face: 'trouble', emote: 'sweat' }),
    cocoa('あはは、みんなすっかりハマっちゃったね！', { face: 'smile', emote: 'sparkle', jump: true }),
    cocoa('「ココア先生のまーじゃん教室」は\nまだまだ終わらないよ！', { face: 'proud', emote: 'heart', jump: true }),
    cocoa('さっそくもう一局打っちゃおう！\nこれからも*フリー対局*でいつでも勝負しようね！', { face: 'smile', emote: 'sparkle' }),
    choice(
      ['よし、もう一局打とう！', [
        rize('受けて立つぞ！　リベンジマッチ開始だ！', { face: 'proud', emote: 'sparkle' }),
      ]],
      ['応用編も楽しみにしてるよ！', [
        cocoa('まかせて！　もっと楽しい特訓を考えておくね！', { face: 'smile', emote: 'heart', jump: true }),
      ]],
    ),
    hide('rize'),
    show('chiya', 'left', 'smile', 'left'),
    hide('chino'),
    show('sharo', 'right', 'smile', 'right'),
    chiya('毎日がもっとにぎやかになりそうね。', { face: 'smile', emote: 'heart' }),
    sharo('さあ{n}、席につきましょ！', { face: 'smile', emote: 'sparkle' }),
    cocoa('準備はいい？　今夜も楽しく打っちゃおう！！', { face: 'smile', emote: 'sparkle', jump: true }),
    se('tiles'),
    n('トロフィーが見守るなか、牌を混ぜる音が響く。\nラビットハウスの麻雀の夜は、これからもつづく。'),
  ],
};
