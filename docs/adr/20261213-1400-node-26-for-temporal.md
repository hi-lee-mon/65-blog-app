# Node.js を 26 系に上げ、Temporal を使えるようにする

- 日付: 2026-12-13
- 状態: 採用
- 関連: ADR `20261130-2122-update-node-bun-and-audit.md`（26 系を見送った前回の判断）、ADR `20261103-1657-supply-chain-hardening.md`（3日待つルール）、ADR `20261213-1143-popular-posts-from-cloudflare.md`（人気の記事）

## 背景

2026-12-09 に Node.js のセキュリティリリースがあり、26.x・24.x・22.x で17件の CVE（High は4件）が直った（[告知](https://nodejs.org/blog/vulnerability/december-2026-security-releases)）。`mise.toml` で固定していた 24.22.3 は修正前の版になっていた。

人気の記事を Cloudflare から取る `lib/cloudflare/fetchPopularPaths.ts` では、集計期間の日付を `Date` で計算している。Temporal を使えば日付だけを UTC で扱え、`toISOString().slice(0, 10)` で文字列を切り出す処理も要らなくなる。ただ、Node.js 24 には Temporal がない（`typeof Temporal` が `undefined`）。フラグなしで使えるのは 26 からになる（[v26.0.0 のリリースノート](https://nodejs.org/en/blog/release/v26.0.0)）。

## 決めたこと

| 対象                                | 前                             | 後      |
| ----------------------------------- | ------------------------------ | ------- |
| Node.js（`mise.toml`）              | 24.22.3                        | 26.15.0 |
| Vercel の Node.js（`engines.node`） | 指定なし（プロジェクトの設定） | 26.x    |
| @types/node                         | 24.19.4                        | 26.6.11 |

Node.js 26.15.0 は 2026-12-09、@types/node 26.6.11 は 2026-11-26 の公開で、どちらも3日以上たっている。

## 理由

### 24.24.0 でなく 26 系にした理由

脆弱性だけなら 24.24.0 でも直る。前回 26 系を見送ったのは、Vercel 側の版を確かめる必要があったためだった。いまは Vercel が Node.js 26 をビルドと Functions で一般提供しており、新しいプロジェクトの既定も 26.x になっている（[changelog](https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel)、[Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)）。どのみち脆弱性の修正で上げるので、Temporal が使える 26 系にした。

### Vercel の版を `engines.node` で指定した理由

Vercel は `package.json` の `engines.node` をプロジェクトの設定より優先する。ダッシュボードで変えると、手元の `mise.toml` とずれても差分に残らない。`engines.node` なら、手元と本番の版を同じコミットで変えられる。Vercel で選べるのはメジャー版だけで、マイナー版とパッチ版は Vercel が上げる。

### @types/node を 26.6.12 にしなかった理由

26.6.12 は 2026-12-10 の公開で、まだ3日たっていない。

## 採らなかった案

- **24.24.0 に上げる。** 脆弱性は直るが、Temporal を使うためにもう一度メジャー版を上げることになる
- **Temporal の polyfill を入れる。** 依存が1つ増え、Node.js 26 に上げれば要らなくなる
- **Vercel のダッシュボードで版を変える。** 手元の版とのずれが差分に残らない

## 確かめたこと

Node.js 26.15.0 と Bun 1.4.5 で確かめた。

- `typeof Temporal` が `object` になり、`Temporal.Now.plainDateISO("UTC").subtract({ days: 7 }).toString()` が `2026-12-06` を返す
- `bun run tc`、`bun run l`、`bun run b`、`bun run b:sb` が通る
- `bun run ay` の8件が通る

## 影響

- 手元では `mise install` で Node.js 26.15.0 を入れる
- Vercel では次のデプロイから Node.js 26 で動く。デプロイのあと、ビルドのログで版を確かめる
- `bun audit` に minimatch 11.0.9 の low が1件残る（GHSA-3924-r96c-gp9w）。Node.js とは関係がないので、別に対応する
