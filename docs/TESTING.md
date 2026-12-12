# ビルドと動作確認

## 最初の準備

リポジトリの直下で作業します。Node.js 24 と npm で動作確認しています。コマンド例は Bash 用です。

```sh
npm ci
npm run verify
```

`verify` は `typecheck` → `check:text` → `check:match` → `build` の順です。ブラウザは起動しません。ビルドは毎回 `dist/` と `dist-web/` を作り直します。

| 出力先 | 使い道 |
| --- | --- |
| `dist/index.html` | フォント同梱のオフライン版。通常の画面テストもこちらを使う |
| `dist-web/index.html` | 旧確認版向けにフォントを CDN から読むビルド。開発用タブと「確認版」表記あり |
| `.tmp/scenario-text/index.html` | `npm run text` で作る本文確認用ページ。出力時のメッセージ数を `check:text` と照合する |
| `cocoa-mahjong-netlify.zip` | `npm run zip:site` で直前の `dist/` を梱包。説明書を除きライセンス文書を含む。公開操作は別途必要 |

## 開発確認版と公開版

作者専用サイトと Netlify 公開版はフォントを同梱します。どちらも対象のコミットで `npm run verify` が通った後に `npm run zip:site` を実行します。

| 対象 | 使うファイルと確認点 |
| --- | --- |
| 開発確認版 | ZIP を掲載用の別フォルダに展開し、そこの `index.html` の `<html lang="ja">` だけを `<html lang="ja" data-build="web">` に変更します。`fonts.css` を残し、既存の作者専用サイトを同じ公開範囲で更新します。タイトルに「確認版」、設定に「開発用」が出ます。 |
| Netlify 公開版 | 元の ZIP を作者が配置します。通常の URL では「確認版」表記と開発用タブは出ません。開発用タブだけを表示するには `?dev=1` か `#dev` を付けます。 |

`static/index.html` や公開用 ZIP は編集しません。サイトごとにブラウザの保存先が違うため、試遊では同じ URL を使います。フリー対局は再読み込みで中断するので、試遊中の更新には注意してください。

## 画面テストの準備

`play:*` と `test:text-page` は Playwright と Chrome または Chromium を使います。Playwright は通常の依存関係に含まれません。手元でのみ追加する例です。

```sh
npm install --no-save --package-lock=false playwright
# Chrome の標準パス以外を使うとき。実際の場所に合わせる
export CHROME_PATH=/usr/bin/chromium
npm run play:progress
```

`play:*` は通常、ビルド済みのファイルを直接開きます。ファイルの直接表示が制限される環境では `SHOT_HTTP=1 npm run play:progress` のように実行します。Playwright がブラウザのリクエストにビルド済みフォルダから応答するので、サーバーの起動は不要です。この方法では `file://` 固有の挙動は検証できません。

先に `verify` を実行し、画面テスト中はそのフォルダを再生成しないでください。スクリーンショットの保存先は環境変数 `SHOT_DIR` で指定します。既定は OS の一時フォルダの `shots/` です。

## 変更箇所に合わせて選ぶ

| コマンド | 用途 | 実行目安 |
| --- | --- | --- |
| `npm run verify` | 型チェック、テキスト検証（行長26/26/24字、選択肢長、用語・まとめ網羅、3D演出名、卓非表示中の待機演出、目印一致）、対局の固定ケース、ビルド | **全変更で必須** |
| `npm run check:match` | 赤5の打牌、鳴きと役の有無、河底ロンの補助表示、応用4・5と卒業対局の点数、ロン後の点差、旧セーブと既読の移行を検証 | 対局や例題の修正中に単独で再実行 |
| `node scripts/shot.mjs dist/index.html` | タイトルの6項目、初回と保存後の「つづきから」、読み直した後の名前・再開位置、保存警告を確認。軽量版は `URL_SUFFIX='?lite=1'` を付け、開発確認版は掲載用フォルダの `index.html` を指定する | タイトルや起動処理の変更時 |
| `npm run play:progress` | 章を飛ばした場合の役一覧と「鳴きと翻」、セーブ失敗と復旧、別タブからの更新保護を検証 | 役の解放・セーブ処理変更時 |
| `npm run test:text-page` | 本文を出力し直し、スマホ幅で下書きの保護・全件コピー・コメントの分割・送信失敗後の復元を検証。送信先とクリップボードはテスト用に置換 | 修正指示ツール変更時 |
| `npm run sim -- <局数> <シード>` | 画面なしのCPU自動対局（牌数136・点数合計10万・停止しないことの検証） | ルール・CPU変更時 |
| `npm run seattest -- [局数] [シード] [advice]` | 主人公席ロジックおよび「ココアに聞く」の検証（成績比較は乱数振れが大きいため**シード5種以上**で実施） | 対局・補助ロジック変更時 |
| `SCENES='ch8:matchRule' npm run play:scene` | 指定場面のみ実行（問題・牌選択は2回誤答してヒントと正解ハイライトを検証） | 特定場面・問題修正時 |
| `CHAPTER=adv1 npm run play:chapter` | 指定章の通し検証 | 章単位の修正時 |
| `npm run play:full` | オープニング〜応用5までの全16章通し検証（所要時間は描画環境による） | 大規模改修・節目のみ |
| `CASES='ch4:riichi:3' npm run play:resume` | 自動セーブ「つづきから」およびリロード復帰の画面状態差分検証。`CASES` を省略すると第3章の10か所を実行する | シナリオ・復元処理変更時 |
| `npm run play:match` / `play:match-panels` | フリー対局の自動プレイ検証／各種結果モーダルの撮影と、役の解説を開いて戻ったときの結果・記録の照合 | 対局UI・進行変更時 |
| `ADVICE_CASE=red npm run play:advice` | 「ココアに聞く」の画面検証。`red`・`call`・`fold`・`dama`・`ron` は1件ずつ指定して実行。`call` は対局が乱数で進むため、時間内に対象の場面が来ずNGになることがある（再実行する） | ヒントUI・ロジック変更時 |
| `npm run play:panels` | 設定・用語集・章セレクト等のモーダル撮影 | UI・CSS変更時 |
| `npm run play:gpu` / `npm run play:draw-sig` / `SLOW=1 npm run play:draw-idle` | GPUリソース・WebGL復帰・描画間引きの検証。`play:draw-idle` は `SLOW=1` 必須 | 3Dレンダリング変更時 |
| `npm run play:turn` / `play:set-close` / `play:unlock` | 縦持ち90度回転／モーダル外クリック閉じ／未解放章クリック解放の検証 | 該当機能変更時 |
| `npm run text` | スマホ向けシナリオテキスト確認HTML（`.tmp/scenario-text/index.html`）生成 | シナリオ本文変更時 |
| `npm run build && npm run zip:site` | Netlify公開用ZIPの生成。`zip:site` 自体は再ビルドしない | 公開版作成時 |

## 結果の読み方

- `play:*` の最終行は `result: OK` または `result: NG` です。ページエラーや想定外の警告、撮影の目印の欠落は終了コード 1 になります。
- 通常の通しプレイは高速モードで、会話の選択肢は最初の答えを選びます。別の分岐は `CHOICE=2 SCENES='章ID:場面ID' npm run play:scene` で個別に確認します。絵の重なりは撮影結果を目視してください。
- `sim` と `seattest` は対局の最後まで打つため、指定局数を少し超えることがあります。終了時の局数とシードを記録してください。
- `play:match` は実際にキーとマウスで操作します。短い再現には `MATCH_RIG=1 MATCH_HANDS=2 npm run play:match` が使えます。既定の画面サイズは 1920×1080 です。
- ブラウザのテストは1本ずつ動かします。高速モードでは演出の待ち時間を省くため、音や実機の発熱、iPhone のメモリ不足は別途確認が必要です。

[開発ガイドの動作確認](DEVELOPMENT.md#動作確認)に、判定の詳細と既知の復元差分があります。
