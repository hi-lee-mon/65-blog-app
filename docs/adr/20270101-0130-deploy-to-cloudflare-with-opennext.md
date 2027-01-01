# OpenNext でブログを Cloudflare Workers に移す

- 日付: 2027-01-01
- 状態: 採用
- 関連: ADR `20261103-2241-host-on-vercel.md`（Vercel で公開した。この ADR でホスティング先を置き換える）、ADR `20261217-2353-content-cache-life-unlimited.md`（Cloudflare への移行を見送り、期限なしにした）、ADR `20261213-1143-popular-posts-from-cloudflare.md`（人気の記事。4-7）

## 背景

Vercel の Hobby プランが 2027-01-15 まで止まっており、`https://www.65banseki.dev/` は HTTP 402 を返している。2026-12-17 には Cloudflare への移行を見送ったが、2027-01-01 に本人が OpenNext を使って Cloudflare にデプロイすると決めた。

2026-11-03 に Cloudflare を採らなかった理由は、`cacheComponents` などの新しい機能が OpenNext でどこまで動くかを確かめていないことだった。今回、手元の workerd で確かめた。

## 決めたこと

| 項目                 | 決めたこと                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 変換の道具           | `@opennextjs/cloudflare` 1.21.2 と `wrangler` 4.177.0。Next.js は 16.5.3 に上げる                                       |
| キャッシュの置き場所 | Workers の静的アセット。cache interception を有効にする                                                                 |
| 存在しない記事とタグ | `next.config.ts` の `rewrites` で、ビルドで作った 404 ページへ回す。一覧は `lib/createPostListReader.ts` で原稿から作る |
| デプロイ             | 手元で `bun run dp` を実行する。自動化は、Cloudflare に置き続けると決めたあとに考える                                   |
| ドメイン             | `www.65banseki.dev` と `65banseki.dev` を Custom Domain にする。`www` への転送は `next.config.ts` に書く                |
| 解析の値             | `.env.cloudflare` に書き、`dp` のときだけ渡す                                                                           |
| 料金プラン           | Free プランで始める                                                                                                     |
| Vercel               | プロジェクトは消さずに残す                                                                                              |

## 理由

- キャッシュがあるページは、手を加えずに動いた。58個の URL を `next start` と比べて、違ったのは存在しない記事とタグの3個だけだった
- 4-9 で全ページを期限なしにしたので、作り直しが起きない。書き込みのできない静的アセットで足りる
- 存在しない記事は、OpenNext の不具合で 200 の真っ白なページになる。記事の一覧はビルドのときに決まるので、ページを作る前に行き先を変えられる

## 採らなかった案

各案の説明と、判断が変わる条件はチケットの比較にある。

- **vinext で動かす。** `vinext check` で、`cacheComponents` は「experimental support; behavior is incomplete」だった。Cloudflare はこちらを標準として勧めている
- **静的書き出しにする。** `cacheComponents` と併用できない
- **キャッシュを R2 に置く。** 作り直すページがない
- **OpenNext の修正（PR #1318）を待つ。** 競合したままで、取り込まれる時期が分からない
- **`ensureStatic = "navigation"` を使う。** Next.js の設定だけで直せるかを試したが、存在しない記事が 500 になった
- **wrangler の代わりに `cf` を使う。** Cloudflare は `cf` を標準として勧めているが、OpenNext が内部で wrangler を呼び出すので、`cf` だけでは動かない。OpenNext が `cf` に対応したら見直す
- **一覧を作る処理を `next.config.ts` 用に別に書く。** `createPostReader.ts` と重複する。`next.config.ts` から読めないのは `beautiful-mermaid` を読み込む部分だけなので、一覧の処理を `createPostListReader.ts` に分けて共有する
- **`cacheComponents` を切る。** 10か所の `use cache` と 4-9 の変更を書き直すことになる
- **Workers Builds か GitHub Actions でデプロイする。** 1月15日のあとに Vercel へ戻すかが決まっていない

## 検証したこと

`dev` の `cf59778` を複製して、手元で確かめた（2027-01-01、macOS、Node.js 26.15.0、Bun 1.4.5）。

- キャッシュの置き場所を決めないと、全ページが 500 になった
- 静的アセットに置くと、生成済みのページと画像はすべて `next start` と一致した。CSP のヘッダーも付いた
- rewrite を足すと、`/posts/no-such-post` と `/tags/nosuchtag` が 404 になり、ビルドで作った 404 ページが返った
- `Host: 65banseki.dev` のリクエストは、`https://www.65banseki.dev/` の同じパスへ 308 で転送された
- CPU 時間は、`/` が 6.5 ミリ秒、いちばん長い記事が 15.4 ミリ秒だった。`wrangler dev` の中継のぶんも含む
- `trustedDependencies` は空のままで動いた
- すべての変更を入れた状態で、型検査、oxlint、markuplint、oxfmt と、`bun run ay`（axe の検査8件）が通った

デプロイしたあと、本番で確かめた（2027-01-01）。

- `/` と記事は 200、`/posts/no-such-post` は 404、`65banseki.dev/posts` は `www` への 308 を返した
- いちばん長い記事を何度か開いても、Metrics に「Exceeded CPU limit」は出なかった。デプロイから数時間ぶんの結果である
- Web Analytics と Umami への送信が成功した。スクリプトは1つずつで、二重に入っていない

## 影響と残る課題

- **ADR `20261217-2353` の前提が変わる。** 「`use cache` の鍵にはビルドの番号が入る」と書いたが、Next.js 16.5 からは関数のコードなどをもとに決まり、原稿の中身は入らない。静的アセットのキャッシュはビルドごとに分かれるので、いまの構成では困らない。R2 のようにデプロイをまたいで残る場所へ移すときは、古い記事が出ないかを先に確かめる
- **人気の記事（4-7）は、この構成のままでは足せない。** 1時間ごとの作り直しに、書き込める置き場所と、PR #1318 の修正の両方が要る
- **`/release` スキルの前提がずれる。** `main` にマージしても Cloudflare には出ない。本番に出すには `bun run dp` が要る
- **PR #1318 が取り込まれたら、`rewrites` を消せるかを見直す。** `createPostListReader.ts` は `createPostReader.ts` も使うので、残す

- **`.env.cloudflare` の誤りは、ビルドでは気づけない。** ファイル名の末尾に空白が入っていて解析が動かず、次に `CF_WEB_ANALYTICS_TOKEN` へ API トークンを入れて本番の HTML に公開してしまった（トークンは無効化した）。このあと、値の形をデプロイの前に検査するようにした（ADR `20270101-1936-check-analytics-env-before-deploy.md`）

## 未確認のこと

- 読者のアクセスが増えたときの、本番での CPU 時間。上限の 10 ミリ秒を超え続けるなら、Workers Cache を試す
- `next.config.ts` の変更が、Vercel でも同じように動くか
