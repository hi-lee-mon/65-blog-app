# Node.js・Bun・開発ツールを上げ、bun audit の指摘をなくす

- 日付: 2026-11-30
- 状態: 採用
- 関連: ADR `20261103-1657-supply-chain-hardening.md`（3日待つルール）、ADR `20261102-0033-patch-oct-2026-vulnerabilities.md`（前回の脆弱性対応）

## 背景

2026-11-11 に Node.js のセキュリティリリースがあり、`mise.toml` で固定していた 24.22.1 は修正前の版になっていた。24.22.3 では High の CVE 7件を含む脆弱性が直っている（[リリースノート](https://github.com/nodejs/node/releases/tag/v24.22.3)）。

`bun audit` には moderate が2件残っていた。どちらも開発用の markuplint から入る。

- glob 13.0.7（GHSA-3g3m-2fjr-6pw4）
- minimatch 10.2.6（GHSA-g3hv-75wg-m249）

## 決めたこと

| 対象                                                   | 前                  | 後               |
| ------------------------------------------------------ | ------------------- | ---------------- |
| Node.js（`mise.toml`）                                 | 24.22.1             | 24.22.3          |
| Bun（`mise.toml` と `packageManager`）                 | 1.4.4               | 1.4.5            |
| markuplint と、その jsx-parser・mdx-parser・react-spec | 5.4.0               | 5.5.0            |
| minimatch（`overrides` で固定）                        | 10.2.6 と 11.0.8    | 11.0.9           |
| oxlint・@oxlint/plugins                                | 1.90.0              | 1.95.0           |
| oxfmt                                                  | 0.75.0              | 0.80.0           |
| tsrs                                                   | 0.20.1-ts7.1.0-beta | 7.1.0-beta.tsrs5 |
| @pandacss/dev・@pandacss/preset-base                   | 2.5.0               | 2.6.0            |
| vite                                                   | 8.3.7               | 8.4.0            |
| @types/node                                            | 20.19.43            | 24.19.4          |
| @types/react                                           | 19.3.0              | 19.3.3           |
| @playwright/test                                       | 1.65.0              | 1.65.1           |
| @axe-core/playwright                                   | 4.14.0              | 4.14.1           |
| lefthook                                               | 2.2.2               | 2.2.4            |
| @shikijs/rehype                                        | 4.5.0               | 4.6.0            |

どの版も公開から3日以上たっている。

## 理由

### markuplint を 5.6.1 でなく 5.5.0 にした理由

5.6.0 から、`app/layout.tsx` の `<html>` に `<head>` がないというエラーが出る（5.4.0〜5.6.1 を1つずつ入れて確かめた）。`<head>` は Next.js が差し込むもので、ビルドした HTML には入っている。5.6 系にするには、ルールを緩めるか `layout.tsx` に手を入れることになる。glob と minimatch への対応は 5.5.0 にも入っているので、設定を変えずに済む 5.5.0 にした。

### minimatch を overrides で固定した理由

markuplint 5.5.0 が使う `@typescript-eslint/typescript-estree` 8.72.1 は `minimatch@^10.2.2` を求めるので、更新だけでは指摘が1件残る。typescript-estree は 8.73.0 で minimatch 11 に移ったが、その変更は `package.json` の版を上げただけで、コードは変えていない（[typescript-eslint#13145](https://github.com/typescript-eslint/typescript-eslint/pull/13145)）。8.73.0 を使う markuplint 5.7.0 は公開当日で、3日待つルールに反する。

### Node.js を 24 系にとどめた理由

26 系も 2026-10-28 に LTS になったが、今回の目的は脆弱性の修正で、24 系のサポートは 2028-04-30 まで続く。メジャー版を変えるなら Vercel 側の Node.js の版も合わせて確かめる必要があり、別の作業にする。`@types/node` は実行する Node.js に合わせて 24 系にした。

## 採らなかった案

- **markuplint 5.7.0 を `minimumReleaseAgeExcludes` で先に入れる。** 指摘は開発用の依存の moderate で、3日のルールを破るほど急がない
- **Storybook を 11.0.0-rc.1 に上げる。** audit の指摘はなく、保留中のチケット 2-7 が beta.1 を前提にしている

## 確かめたこと

Node.js 24.22.3 と Bun 1.4.5 で、別の作業ツリーに入れ直して確かめた。

- `bun audit` が0件になる
- `bun run tc`、`bun run l`、`bun run fc`、`bun run b`、`bun run b:sb` が通る。markuplint の警告2件は更新前と同じ
- `bun run ay` の8件が通る
- 型の誤り、`canonical` の書き忘れ、許されない入れ子をわざと入れると、tsrs・oxlint・markuplint がそれぞれエラーを出す

## 影響

- `bun run ay` は Playwright 1.65.1 の Chromium を使う。入っていない環境では `bun run playwright install chromium-headless-shell` を実行する
- チケット 2-7 の手順にある `@types/node` の更新は済んだことになる。再開するときに版の表を見直す
- markuplint 5.7.0 以降に上げられるようになったら、`overrides` の minimatch を外し、`<head>` のエラーが出るかを確かめる
