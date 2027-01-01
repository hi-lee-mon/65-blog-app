# デプロイの前に解析用の値の形を検査し、テストは Vitest で書く

- 日付: 2027-01-01
- 状態: 採用
- 関連: ADR `20270101-0130-deploy-to-cloudflare-with-opennext.md`（解析の値を `.env.cloudflare` から渡すと決めた）、ADR `20261115-2106-component-tests-with-addon-vitest.md`（部品のテスト。2-7）

## 背景

Cloudflare へ移した日に、解析用の値で2回つまずいた。1回目は `.env.cloudflare` の名前の末尾に空白が入り、解析のスクリプトが出なかった。2回目は `CF_WEB_ANALYTICS_TOKEN` に API トークンを入れてしまい、本番の HTML に公開した。どちらもビルドとデプロイは成功し、画面を見ても気づけなかった。

## 決めたこと

- `bun run dp` の最初に `bun run c:env` を実行し、値がないか形が違えば、ビルドの前に止める
- `CF_WEB_ANALYTICS_TOKEN` は32桁の16進数、`UMAMI_WEBSITE_ID` は UUID の形だけを通す
- 止めたときは、どの変数が違うかと正しい値の場所を出す。値そのものは出さない
- 検査は `lib/findAnalyticsEnvProblems.ts` に置き、Vitest 5.1.2 でテストする。`bun run t` で走らせる

## 採らなかった案

- **API トークンの接頭辞（`cfut_` など）だけを弾く。** 接頭辞のない古い形のトークンや、ほかのサービスの鍵を見逃す
- **ビルドした HTML から秘密の値を探す。** 探す形をあらかじめ知っている値しか見つけられず、ビルドが終わるまで分からない
- **テストに `node:test` を使う。** 依存は増えないが、Vitest は 2-7 でも使う予定で、道具が2つになる

## 影響と残る課題

- Cloudflare が Web Analytics の token の形を変えると、正しい値でも止まる。そのときは検査の形を直す
- 2-7 の ADR は `vitest` を 5.1.0 と書いている。着手するときに `@vitest/browser-playwright` の版をここに合わせる
- `dp` を通さずに `opennextjs-cloudflare deploy` を直接実行すると、検査は走らない
- テストはコミット前のフックに入れていない
