# 共有画像にアイコンを載せ、トップページに Remotion で作った og:video を付ける

- 日付: 2026-12-13
- 状態: 提案（チケット `tickets/3-5b-og-video-icon.md` の確認事項が了承されたら採用）
- 関連: ADR `20261123-1531-post-first-publish-improvements.md`（3-5b を4-0 のあとの改善の7回目に置いた）、ADR `20261103-1657-supply-chain-hardening.md`（依存の入れ方）、ADR `20260925-1907-content-in-same-repo.md`（リポジトリ直下の `public/` を Qiita CLI 用とした）

## 背景

共有画像（`app/opengraph-image.tsx`）は白地にサイト名の文字があるだけで、`alt` は「サイト名を載せた画像」と種類しか伝えていない（4-0 から持ち越し）。本人は共有されたリンクから手描きのアイコンを覚えてもらいたいと考え、`og:video` を使いたいと依頼した（2026-12-13）。あわせて、アニメーションを止めている人にもアイコンが見えることを求めた。

`og:video` を再生するかどうかは、受け取った側のアプリが決める。iPhone のメッセージは MP4 を自動で再生する（Apple TN3156）。X や Slack などは `og:image` を出す（posts.design、2026-12-02）。iPhone でも「視差効果を減らす」や低電力モードで自動再生が止まると報告されている（posts.design。Apple の資料では未確認）。

## 決定

- 1200×630、30 fps、120コマ（4秒）、音なしの動画を、Remotion 4.0.549 で `video/og-top.tsx` から書き出す。`remotion` と `@remotion/cli` を `devDependencies` に入れる
- 0コマ目と最後のコマは、アイコンとサイト名がそろった同じ絵にする。0.5秒後にアイコンが 32px と 12px の2回跳ね、1.5秒で元の位置に戻る
- 0コマ目を `app/opengraph-image.png` に書き出し、`app/opengraph-image.tsx` を消す。`alt` は `app/opengraph-image.alt.txt` に、末尾の改行なしで「65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」」と書く
- 動画は `public/og/top-v1.mp4` に置く。絵を変えたら、ファイル名の版を上げる
- `og:video` はトップページ（`app/page.tsx`）だけに、`SITE_URL` を付けた絶対 URL で書く。`type`（`video/mp4`）、`width`、`height` も書く
- `og:type` は `website` のままにする
- 書き出しは自分の Mac で `bun run og` を流して行い、PNG と MP4 をコミットする。Vercel のビルドでは Remotion を動かさない
- アイコンは `Config.setPublicDir("./app/_assets")` で `app/_assets/avatar.png` から読み、`public/` に写さない
- `trustedDependencies` は空のままにする。Remotion が初回の書き出しで落とす Chrome Headless Shell は受け入れる
- 記事の共有画像（題・アイコン・記事ごとの `alt`・日本語のフォント）は 3-5c に分ける

各案の詳しい比較はチケット `tickets/3-5b-og-video-icon.md` の周辺知識にある。

## 採らなかった案

- **ffmpeg のフィルターで作る。** 日本語の折り返しや角丸を引数で組むより、React と CSS のほうがこのリポジトリの書き方に合う
- **動画編集アプリで作る。** 作り直す手順がファイルに残らず、0コマ目と共有画像を手でそろえることになる
- **生成 AI で作る。** 手描きの線が描き直され、アイコンを覚えてもらう目的から外れる
- **寿司が画面いっぱいに降ってくる動き。** 画面全体が流れる動きは前庭障害のある人にめまいを起こしうるが、他人のアプリの中ではサイトの側から止められない
- **フェードインで現れる動き。** 自動再生が止まった人の画面に、アイコンのない0コマ目が残る
- **`ImageResponse` で同じ絵を描く。** Remotion と2か所に同じ見た目を書くことになり、片方だけ直すとずれる
- **`app/layout.tsx` に `og:video` を書く。** 記事の共有で記事の題の画像より動画が優先されうるうえ、`openGraph` を書いているページでは丸ごと置き換わって消える
- **`og:type` を `video.other` にする。** トップページの種類と合わず、Discord で要るかどうかも資料が食い違っている

## 検証したこと

`dev` の `df4b39b` を複製し、2026-12-13 に Bun 1.4.5 / Node.js 24.22.3 / Next.js 16.4.6 / Remotion 4.0.549 で確かめた。

- `bun add -d remotion@4.0.549 @remotion/cli@4.0.549` で 203 パッケージが入った。`@remotion/bundler` が持つ esbuild 0.28.1 の `postinstall` が止められたが、許さないまま書き出せた
- 初回の `bun run og` で、Chrome Headless Shell 158.0.8127.2 を `remotion.media` から 140.3 MB 落とした。`node_modules/.remotion/` は 459 MB になった
- 書き出した MP4 は H.264、yuv420p、1200×630、4.000000 秒、75,823 バイトで、音声のトラックはなかった。`moov` が `mdat` より前にあった。PNG は 232 kB だった
- `--frame=-1` で撮った最後のコマと0コマ目の PNG は、`cmp` でバイト単位まで一致した
- フェードイン（`opacity` を0コマ目で0）にすると、0コマ目の PNG からアイコンが消えた
- `app/opengraph-image.tsx` と `.png` を両方置くと、ビルドは通り、`og:image` が2つ並んで古い白い画像が先に来た
- `opengraph-image.alt.txt` の末尾に改行があると、`og:image:alt` の中身に改行が入った
- `openGraph.videos` の `url` を相対 URL で書くと、`og:video` は `/og/top-v1.mp4` のまま出力された。Next.js 16.4.6 は `images` だけを `metadataBase` で絶対 URL に直す（`resolve-opengraph.js` の 143 行目と 146 行目）
- `SITE_URL` を付けると、トップページに `og:image`・`og:image:alt`・`og:video` が1つずつ出た。`/posts` には `og:image` と `og:image:alt` だけが出た。`twitter:image` と `twitter:image:alt` にも同じ画像と `alt` が入った
- `bun run tc` と `bun run l` が通った

## 未確認のこと

- iPhone のメッセージで、このサイトの `og:video` が実際に再生されるか。繰り返し再生されるか
- 「視差効果を減らす」や低電力モードで、プレビューの自動再生が止まるか。止まったとき、0コマ目と `og:image` のどちらが見えるか
- Vercel が `public/og/top-v1.mp4` へのファイルの一部だけを求める要求（Range）に `206` で答えるか
- Discord で `og:type` が `website` のまま再生されるか
- どのアプリが `og:image:alt` を読み上げに使うか
- Remotion Studio の画面
