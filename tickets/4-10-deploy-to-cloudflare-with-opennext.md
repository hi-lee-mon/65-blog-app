# 4-10: OpenNext でブログを Cloudflare Workers に移し、www.65banseki.dev をもう一度開けるようにする

- 起票日: 2027-01-01
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）。計画になかった回で、Vercel の Hobby プランが1月15日まで止まっているために足す
- ADR: `docs/adr/20270101-0130-deploy-to-cloudflare-with-opennext.md`（この回で決めたこと。状態は「採用」）
- ステータス: 完了（手元での失敗の再現、VoiceOver、解析の管理画面の確認は未実施）

## 全体のどこか

| Step | 内容                                                         | 進捗     |
| ---- | ------------------------------------------------------------ | -------- |
| 4-0  | 最初の公開                                                   | ■■■ 完了 |
| 4-9  | 原稿から作るページに、時間では作り直さない期限を名前で付ける | ■■■ 完了 |
| 4-10 | OpenNext で Cloudflare Workers に移す                        | ■■■ 完了 |

この回で扱わないもの: push したら自動でデプロイされる仕組み、人気の記事（4-7）、Vercel のプロジェクトの削除。

## なぜこれをやるか

Vercel の Hobby プランが1月15日まで止まっていて、`https://www.65banseki.dev/` は 402 を返している。記事を書いても、それまで誰も読めない。

ドメインの DNS はすでに Cloudflare にある。同じ Cloudflare の Workers（自分のコードを Cloudflare のコンピューターで動かすサービス）にサイトを置けば、1月15日を待たずに公開を再開できる。

2026-11-03 にホスティング先を決めたときは、「Cache Components などの新しい機能が OpenNext でどこまで動くかを確かめていない」という理由で Cloudflare を見送った。OpenNext は、Next.js を Workers で動く形に変える道具である。今回、手元で動かして確かめた。**ビルドで作り終えているページは全部動き、アクセスが来てから作るページは動かない。** このブログでアクセスが来てから作るのは、存在しない記事とタグの URL だけである。そこを直すのが、この回の本題になる。

## 周辺知識

### 全体の地図

ビルドのときに、何がどこへ運ばれるか。wrangler は Cloudflare の公式のコマンドで、ログインやデプロイをする。

```mermaid
flowchart LR
  MDX["content/*.mdx<br/>原稿"] --> NB["next build"]
  APP["app/ のコード"] --> NB
  NB --> DN[".next/<br/>Node.js 向けの出力"]
  DN --> ON["OpenNext<br/>形を変える"]
  ON --> W[".open-next/worker.js<br/>Worker のコード"]
  ON --> AS[".open-next/assets/<br/>画像・CSS・ビルド済みの HTML"]
  W --> WR["wrangler<br/>送る・手元で動かす"]
  AS --> WR
  WR --> CF["Cloudflare Workers"]
```

図から分かること:

- Next.js のビルドはいままでどおり動く。OpenNext はその出力を受け取って、Workers で動く形に変える
- 原稿を読んで HTML にするのはビルドのときで、Cloudflare に着くころにはビルド済みの HTML になっている
- Cloudflare とやり取りするのは wrangler だけである。ログインやデプロイで失敗したら、OpenNext ではなく wrangler の話だと見当が付く

### 設計の考え方

なぜ OpenNext という道具を挟むのか。理由は、Workers の作りまでさかのぼると分かる。

#### Workers は EC2 と何が違うのか

自分のコードが、他社のデータセンターにあるコンピューターで動く。ここまでは EC2 と同じである。違うのは、何を借りるかだ。

|                | EC2                                        | Cloudflare Workers                                        |
| -------------- | ------------------------------------------ | --------------------------------------------------------- |
| 借りるもの     | コンピューター1台。OS の更新も自分で行う   | コードを動かす場所だけ。OS もサーバーも自分からは見えない |
| 動いている時間 | 止めるまでずっと                           | リクエストが来たとき                                      |
| 動く場所       | 自分で選んだ地域                           | 世界各地の拠点のうち、読者に近いところ                    |
| 保存したもの   | ディスクに書けば、次のリクエストでも読める | 次のリクエストまで残ることを当てにできない                |

AWS で似たものを探すなら、EC2 より Lambda のほうが近い。

#### 中で動いているのが、なぜ Node.js ではないのか

Node.js は、ふつうアプリごとに1つ起動して動かし続ける。リクエストが来た拠点でその都度起動するには重い。

Workers では、1つのプログラムの中を小さな区画（isolate）に分け、数百から数千の区画を並べて動かす。Cloudflare は、仮想マシンやコンテナで Node.js を起動するより100倍ほど速く始められると説明している（出典: [How Workers works](https://developers.cloudflare.com/workers/reference/how-workers-works/)）。この仕組みで JavaScript を動かしているプログラムが workerd である。

JavaScript を実行する部分（V8）は、Node.js も Workers も同じである。違うのは、まわりの機能になる。Workers で使えるのは `fetch` や `Response` のようなブラウザと同じ機能が中心で、Node.js の機能は一部だけが使える（出典: [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)）。

#### Next.js は Vercel でしか動かないのか

そうではない。Node.js のサーバーを置ける場所なら、`next start` を動かすだけで Next.js の全部の機能が使える（出典: `node_modules/next/dist/docs/` の `deploying-to-platforms.md`）。EC2 でも動く。

困るのは、Workers のように Node.js のサーバーを置けない場所である。たとえば Next.js は、`.next/` にあるファイルを `readFileSync` で読みながら動くが、workerd ではこの読み方ができない。

#### OpenNext は何をしているのか

`next build` の出力を受け取り、workerd で動かない部分を書き換える。大きくは次の3つになる（`@opennextjs/cloudflare` 1.21.2 のソースで確認）。

- `readFileSync` で読んでいたファイルの中身を、ビルドのときにコードへ埋め込む
- キャッシュの読み書きを、Cloudflare の保存場所への読み書きに替える
- リクエストを受け取る部分を Workers の形で用意し、Next.js へ渡す

### 前提：動くものと動かないもの

Next.js 16.5.3 と OpenNext 1.21.2 で、`next start` と、手元で動かした workerd に、同じ58個の URL を送って比べた（実測、2027-01-01）。

| 対象                                          | 結果                                           |
| --------------------------------------------- | ---------------------------------------------- |
| 記事、一覧、タグ、ふせんなどのページ          | 中身が一致し、`x-opennext-cache: HIT` が付いた |
| 記事ごとの OGP 画像、RSS、sitemap、robots.txt | 一致した                                       |
| ページの移動（ホーム → 一覧 → 記事）          | 動いた                                         |
| CSP などのヘッダー                            | 付いた                                         |
| 存在しない `/no-such-page`                    | 404 ページが出た                               |
| 存在しない `/posts/〇〇` と `/tags/〇〇`      | 200 の真っ白なページになった                   |

OpenNext はビルドのときに、Cache Components にはまだ対応しきれていないと警告する。その場でページを作れない不具合は、直すための PR が開いたままである（出典: [PR #1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)、[Issue #1558](https://github.com/opennextjs/opennextjs-cloudflare/issues/1558)、2027-01-01 確認）。

### 比較（Next.js を Cloudflare で動かす方法）

**決めること:** Next.js 16 の Cache Components を使っているこのブログを、書き換えを少なくして Cloudflare に置く。1月15日より前に公開を再開したい。

#### OpenNext（この回で採る）

- **何をするものか:** `next build` の出力を受け取り、Workers で動く形に変える。ビルドするのは本物の Next.js である
- **なぜ候補になるのか:** Vercel 以外の場所で Next.js を動かすために作られ、Cloudflare 用のアダプターが公開されている（出典: [OpenNext](https://opennext.js.org/cloudflare)）
- **使う場面:** すでに動いている Next.js のサイトを、コードをほぼ変えずに移したいとき
- **避ける場面:** Cache Components で、アクセスのたびに中身が変わるページを出したいとき。いまは真っ白になるか 500 になる
- **今回の判断:** 採る。本人の指定であり、58個の URL のうち55個が手を加えずに一致した（実測）
- **判断が変わる条件:** Next.js を上げたときに OpenNext の対応が遅れ、公開を止めることになったら vinext を試す

#### vinext（採らない）

- **何をするものか:** Next.js の API を Vite の上で作り直したもの。`app/` はそのまま使えるが、ビルドするのは Next.js ではない
- **なぜ候補になるのか:** Workers で Next.js のアプリを動かす標準の方法として、Cloudflare が勧めている（出典: [Next.js · Cloudflare Workers docs](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)）
- **使う場面:** Workers で動かすことが最初から決まっている新しいアプリ
- **避ける場面:** Next.js の新しい機能を試すこと自体が目的のとき。作り直したものなので、対応が後から付いてくる
- **今回の判断:** 採らない。`vinext check` は「92% compatible」と答えたが、`cacheComponents` は「experimental support; behavior is incomplete」で、ふせんで使っている `ViewTransition` は動きが付かない（実測、vinext 1.4.9）。このリポジトリは Next.js を学ぶ場所でもある
- **判断が変わる条件:** ベータの表記が外れ、`vinext check` で `cacheComponents` に注意書きが付かなくなったら比べ直す

#### 静的書き出し（採らない）

- **何をするものか:** `output: "export"` で、サイト全体を HTML ファイルとして書き出す。Worker のコードは要らない
- **なぜ候補になるのか:** Next.js に最初から入っている。このブログの記事はデプロイするまで変わらないので、性質としては合う
- **使う場面:** Cache Components を使っていない、静的なページだけのサイト
- **避ける場面:** `next.config.ts` の `redirects` や `headers` を使っているサイト。書き出した HTML には効かず、置き場所の側で設定し直すことになる
- **今回の判断:** 採らない。Next.js では `cacheComponents` と `output: "export"` を併用できない（4-9 の ADR）
- **判断が変わる条件:** 併用できるようになるか、`cacheComponents` をやめると決めたら、CPU の上限を気にしなくてよいこの案がいちばん軽い

**見分け方:**

| 状況                                                    | 選ぶ案       |
| ------------------------------------------------------- | ------------ |
| 動いている Next.js のサイトを、コードを変えずに移したい | OpenNext     |
| これから作るアプリで、Workers で動かすと決めている      | vinext       |
| ページがすべて静的で、`cacheComponents` を使っていない  | 静的書き出し |

### 現時点のバージョン（2027-01-01 確認）

| パッケージ             | バージョン      | この回での扱い                                               |
| ---------------------- | --------------- | ------------------------------------------------------------ |
| next                   | 16.4.6 → 16.5.3 | 上げる。OpenNext 1.21.2 が対応する Next.js 16 は 16.5.2 以降 |
| @opennextjs/cloudflare | 1.21.2          | 新しく入れる（devDependencies）                              |
| wrangler               | 4.177.0         | 新しく入れる（devDependencies）                              |

## 作業手順（全体の地図）

1. Next.js を 16.5.3 に上げる
2. OpenNext と wrangler を入れる
3. キャッシュの置き場所をわざと決めずに動かし、全ページが 500 になるのを見る
4. 置き場所を静的アセットに決めて、記事が開くのを見る
5. 存在しない記事を開き、真っ白なページを見る
6. 存在しない記事とタグを、ビルドで作った 404 ページへ回す（**この回の本題**）
7. `65banseki.dev` を `www` へ転送する
8. `workers.dev` の住所にデプロイする
9. `www.65banseki.dev` をつなぐ

## 確認事項

- [x] **Cloudflare で動かす方法。** 推奨案「OpenNext」で作成。理由は、本人の指定で、58個の URL のうち55個が手を加えずに一致したため。ただし、Cache Components への対応が途中で、Cloudflare 自身は vinext（Next.js の機能を作り直した別の道具）を勧めている（周辺知識の比較を参照）
- [x] **Next.js を 16.5.3 に上げる。** 推奨案「上げる」で作成。理由は、OpenNext 1.21.2 が 16.4 に対応していないため。ただし、移行と更新を続けて行うので、おかしくなったときに原因を分けにくい。手順 1 で、先に更新だけを確かめる
- [x] **キャッシュ（ビルドで作り終えたページ）の置き場所。** 推奨案「静的アセット（Worker と一緒に配るファイル）」で作成。理由は、作り直すページがなく、ほかのサービスの契約も要らないため。ただし、4-7 で1時間ごとに作り直すページを足すときは使えない（手順 4 の比較を参照）
- [x] **存在しない記事の URL。** 推奨案「ビルドのときの一覧をもとに、rewrite（URL は変えずに別のページを返す設定）で 404 ページへ回す」で作成。理由は、真っ白なページを出さず、ステータスも 404 にできるため。ただし、`next.config.ts` から記事の一覧を読めるように、いま動いている `createPostReader.ts` を2つのファイルに分けることになる（手順 6 の比較を参照）
- [x] **デプロイする場所。** 推奨案「手元のコマンド」で作成。理由は、足す仕組みが少なく、早く公開を再開できるため。ただし、`main` にマージしても本番は変わらなくなり、`/release` スキルの前提とずれる。コミットしていない変更が本番に出るおそれもある（手順 8 の比較を参照）
- [x] **`65banseki.dev` の転送。** 推奨案「`next.config.ts` の `redirects`」で作成。理由は、`vercel.app` からの転送と同じ場所に書け、手元で確かめられるため。ただし、転送のたびに Worker が動き、1日10万回の枠を使う
- [x] **料金プラン。** 推奨案「Free プラン」で始める。理由は、超えても課金されず、止まるだけで済むため。ただし、1回のリクエストで計算に使える時間が 10 ミリ秒までで、いちばん長い記事は手元で 15.4 ミリ秒だった
- [x] **1月15日のあと。** 推奨案「Cloudflare に置いたままにし、Vercel のプロジェクトは消さない」で作成。理由は、問題が出たときに戻せるため。ただし、Vercel が再開すると、push のたびに Vercel でもビルドが動く。戻すかどうかは本人から聞いていないので、決まっていれば教えてほしい
- [x] **【標準ルールからの逸脱】テストを書かない。** TDD で進めるルールから外れる。理由は、学習チケットではテストの回を求めないと本人が決めているため。ただし、記事とタグの一覧の間違いは、手順 6 の確認をしないと気づけない

## ハンズオン

出力は 2027-01-01 に、macOS / Node.js 26.15.0 / Bun 1.4.5 で動かしたもの。手順 8 と 9 のうち Cloudflare にログインして行う操作は、まだ誰も動かしていない。その部分は「未確認」と書く。

---

### 準備：この回で何をするのか

前半（手順 1〜7）は、手元だけで進む。本番と同じ仕組みを手元で動かし、壊れるところを見てから直す。後半（手順 8〜9）で、初めて Cloudflare に送る。

#### 用意するもの

- **Cloudflare のアカウント。** `65banseki.dev` を管理しているもの
- **きれいな作業ツリー。** 手順 8 では、手元のファイルがそのまま本番に出る。2027-01-01 の時点で、`theme/tokens.ts` など5つのファイルと `lib/cloudflare/` に作業中の変更がある。先にコミットするか、`git stash -u` でよけておく。`git stash pop` で元に戻る
- **解析用の2つの値。** `CF_WEB_ANALYTICS_TOKEN` と `UMAMI_WEBSITE_ID`。Vercel のプロジェクトの Settings → Environment Variables にある。見えなければ、前者は Cloudflare の Web Analytics の Manage site に出るスクリプトの `token`、後者は Umami のサイトの設定にある Website ID を使う

---

### 手順 1：Next.js を 16.5.3 に上げる

```bash
bun add next@16.5.3
bun run b
```

期待される出力（抜粋）:

```
▲ Next.js 16.5.3 (Turbopack)
✓ Compiled successfully in 5.6s
┌ ○ /
│ ├ ○ /posts/ai-tests-need-spec
```

表に `Revalidate` の列が出ていないことも見ておく。列がなければ、Next.js を上げても、4-9 で付けた期限なしは保たれている。

**なぜ** — OpenNext 1.21.2 が対応する Next.js 16 は、16.5.2 以降に限られる。更新と移行を一度に行うと、おかしくなったときにどちらが原因か分からない。先に更新だけで `bun run b` が通ることを確かめる。

> **OpenNext** — 規格の違うコンセントをつなぐ変換アダプター。`next build` の出力を、Workers で動く形に書き換える。Cloudflare 用のパッケージが `@opennextjs/cloudflare` である。
>
> **`next start` との違い:** `next start` は、ビルドの出力をそのまま Node.js で動かす。OpenNext は書き換えるだけで、動かすのは別の道具になる。

---

### 手順 2：OpenNext と wrangler を入れる

この回で使う2つの道具を入れる。OpenNext が書き換えたものを、wrangler が動かす。

> **wrangler** — Cloudflare 宛ての宅配便の窓口。Cloudflare の公式のコマンドで、手元での実行、ログイン、デプロイをする。Vercel でいえば `vercel` コマンドに当たる。

```bash
bun add -d @opennextjs/cloudflare@1.21.2 wrangler@4.177.0
bun run wrangler --version
```

期待される出力（最後の行）:

```
4.177.0
```

インストールの最後に「Blocked 1 postinstall」と出るが、そのままでよい。パッケージのインストール時スクリプトが止められても、手順 7 まで動いた（実測）。`trustedDependencies` は空のままにする。

続けて、`.gitignore` の `# PandaCSS` のまとまりを、次の内容に置き換える。

```
# PandaCSS
styled-system/

# OpenNext のビルドの出力と、wrangler が手元で動かすときの作業ファイル
.open-next/
.wrangler/
```

**なぜ** — `.open-next/` にはビルドのたびに大きなファイルができる。`.gitignore` に入れずに `bun run oxlint` や `bun run fc` を動かすと、この生成物まで検査して、大量のエラーが出る（実測）。

wrangler を動かすと、新しいコマンド `cf` を標準として勧める案内が出る。この回では入れない。OpenNext は内部で wrangler を呼び出してデプロイするので（`@opennextjs/cloudflare` 1.21.2 のソースで確認）、`cf` だけでは動かない。

---

### 手順 3：キャッシュの置き場所を決めずに、わざと壊す

キャッシュの置き場所をわざと決めずに動かし、何が起きるかを見る。

> **キャッシュ** — 開店前に作って並べておく弁当。ここでは、ビルドのときに作り終えたページや画像を指す。
>
> **ブラウザのキャッシュとの違い:** ブラウザのキャッシュは、一度見た人の手元に残る写しである。こちらは読者が来る前からサーバーの側にあるので、初めて来た人にもすぐ返せる。

リポジトリの直下に `wrangler.jsonc` を作る。`65-blog-app` という名前の Worker を1つ作る設定である。

> **Worker** — 注文が来たときの動き方を書いた手順書1冊。Workers にデプロイする、1つのプログラムを指す。リクエストが来ると `fetch` という関数が呼ばれ、返した値がそのまま読者への返事になる。

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "65-blog-app",
  "main": ".open-next/worker.js",
  "compatibility_date": "2026-12-17",
  "compatibility_flags": ["nodejs_compat"],
  "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
  "images": { "binding": "IMAGES" },
  "observability": { "enabled": true },
}
```

| 設定                 | 意味                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------- |
| `main`               | Worker のコードの場所。OpenNext が作る                                                |
| `compatibility_date` | Workers の動きを、この日付の時点に固定する。Cloudflare が動きを変えても影響を受けない |
| `nodejs_compat`      | Node.js の機能を Workers でも使えるようにする。Next.js が必要とする                   |
| `assets`             | 静的アセットの場所                                                                    |
| `images`             | `next/image` の画像の変換を Cloudflare に任せる。Free プランでは月5,000種類まで無料   |
| `observability`      | 本番のログを Cloudflare の画面で見られるようにする                                    |

> **静的アセット** — 店先の棚に並べたパンフレット。客が持っていくだけで、店員の手はかからない。Worker と一緒に配る、CSS や画像のようなファイルを指す。
>
> **Worker との違い:** ファイルをそのまま渡すだけで、プログラムは動かない。そのため、リクエストは無料で、回数の上限もない（出典: [Static Assets の料金](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)）。

OpenNext の公式の雛形には、ほかに `WORKER_SELF_REFERENCE` という設定がある。Worker が自分自身を呼んで、時間で作り直すページを更新するためのものである。このブログには作り直すページがないので、入れない。

次に、`open-next.config.ts` を作る。

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default {
  ...defineCloudflareConfig(),
  // 指定しないと `bun run build` を探すが、このリポジトリのスクリプト名は b
  buildCommand: "bun run b",
};
```

`package.json` の `scripts` の `ay` の行を、次の3行に置き換える。

```json
"ay": "bun run b && playwright test",
"b:cf": "opennextjs-cloudflare build",
"s:cf": "opennextjs-cloudflare preview"
```

ビルドして、手元の workerd で動かす。ビルドには1分ほどかかる。

> **workerd** — 本番の舞台と同じ寸法で作った稽古場。Workers で JavaScript を動かしているプログラムで、公開されているので手元でも動かせる（出典: [workerd](https://github.com/cloudflare/workerd)）。
>
> **Node.js との違い:** JavaScript を実行する部分（V8）は同じで、まわりの機能が違う。ファイルの読み方やコードの実行の仕方に制限があり、Node.js で動いたものが動かないことがある。
>
> **なぜ手元で使うのか:** `next dev` と `next start` は Node.js で動くので、この違いから起きる失敗が見えない。

```bash
bun run b:cf
bun run s:cf
```

`Ready on http://localhost:8787` と出たら、別のターミナルで4つの URL を確かめる。左がステータス、真ん中がキャッシュを使ったかどうかになる。

```bash
bun -e 'for (const p of ["/", "/posts/why-do-we-test", "/posts/no-such-post", "/tags/nosuchtag"]) { const r = await fetch("http://localhost:8787" + p); console.log(r.status, r.headers.get("x-opennext-cache"), p); }'
```

期待される出力:

```
500 null /
500 null /posts/why-do-we-test
500 null /posts/no-such-post
500 null /tags/nosuchtag
```

ビルドは成功したのに、全ページが 500 になる。ブラウザで開くと、`The Workers runtime canceled this request because it detected that your Worker's code had hung` というエラーが文字だけで出る。見終わったら `Ctrl + C` で止める。

読者がページを開いたときに、どこを通るかを図にする。

```mermaid
flowchart TD
  R["読者のリクエスト"] --> A{"静的ファイルに<br/>同じ名前がある？"}
  A -->|"ある（CSS・画像）"| F["そのまま返す<br/>Worker は動かない"]
  A -->|"ない（ページ）"| W["Worker が動く"]
  W --> C{"ビルド済みの HTML が<br/>ある？"}
  C -->|"ある"| H["キャッシュを返す<br/>x-opennext-cache: HIT"]
  C -->|"ない"| S["Next.js のサーバーが<br/>その場でページを作る"]
  S --> X["Cache Components では<br/>まだうまく動かない"]
```

図から分かること:

- 記事を読むだけなら、いちばん下の「その場でページを作る」までは進まない
- いまは「ビルド済みの HTML がある？」が必ず「ない」になり、どのページも右下の経路へ進む

**なぜ** — キャッシュの置き場所を決めていないので、OpenNext はキャッシュを見つけられない。その場でページを作る経路は Cache Components ではまだ動かないので、作り終えているはずのトップページまで落ちる。**ビルドが通ることは、Workers で動くことの証拠にならない。**

**ベストプラクティス** — デプロイの前に、本番に近い環境で動かして確かめる。OpenNext の `preview`（いま動かした `bun run s:cf`）は、そのために workerd を使う（出典: [Get Started](https://opennext.js.org/cloudflare/get-started)）。このリポジトリでも採る。見た目だけを直しているときは、`bun run d` のほうが速い。

---

### 手順 4：キャッシュの置き場所を決めて、記事を開く

手順 3 で全ページが 500 になったのは、キャッシュをどこに置くかを決めていなかったからである。置き場所を選ぶ。Vercel が代わりに決めていたので、いままで考えなくてよかった。

#### 比較（キャッシュの置き場所）

**決めること:** ビルドで作った53個のページと画像を、Worker がどこから読むか。

##### 静的アセット（この回で採る）

- **何をするものか:** キャッシュを、CSS や画像と同じように Worker と一緒に配る。読むだけで、書き換えはできない
- **なぜ候補になるのか:** OpenNext が SSG（ページを全部ビルドで作っておく形）のサイト向けに勧めている（出典: [Caching](https://opennext.js.org/cloudflare/caching)）
- **使う場面:** デプロイするまで中身が変わらないブログや、会社の案内サイト
- **避ける場面:** 1時間ごとに作り直すページがあるとき。新しい結果を書き込む場所がない
- **今回の判断:** 採る。4-9 で全ページを期限なしにしたので、書き込みは起きない。ほかのサービスの契約も要らない
- **判断が変わる条件:** 人気の記事（4-7）に着手したとき。トップページを1時間ごとに作り直す予定なので、この置き場所では足りない

##### R2（採らない）

- **何をするものか:** Cloudflare のファイル置き場にキャッシュを入れる。Worker から書き換えられる
- **なぜ候補になるのか:** 時間で作り直すサイト向けに、OpenNext が Queue と組み合わせて勧めている
- **使う場面:** 在庫や価格のように、デプロイしなくても変わる内容を載せるページ
- **避ける場面:** 作り直しがないサイト。R2 の保存場所と、作り直しの順番を管理する仕組み（Queue）まで用意しても、使う場面がない
- **今回の判断:** 採らない。作り直すページが1つもない
- **判断が変わる条件:** 4-7 に着手し、かつ「その場でページを作る」不具合が直ったとき。両方そろわないと、R2 に変えても動かない

##### 何も設定しない（採らない）

- **何をするものか:** `defineCloudflareConfig()` を引数なしで呼ぶ。キャッシュを読まず、毎回その場でページを作る
- **なぜ候補になるのか:** 設定がいちばん短い。すべてのページをアクセスのたびに作るアプリなら、これで足りる
- **使う場面:** ログインした人ごとに中身が変わる管理画面のように、キャッシュがないアプリ
- **避ける場面:** ビルドで作ったページを配りたいサイト
- **今回の判断:** 採らない。全ページが 500 になる（実測。手順 3 で見た）
- **判断が変わる条件:** このブログでは変わらない。キャッシュを配ることが前提だからである

**見分け方:**

| 状況                                                | 選ぶ案       |
| --------------------------------------------------- | ------------ |
| ビルドの表に Revalidate の列が出ない                | 静的アセット |
| ビルドの表に `1h` のような Revalidate が1つでも出る | R2           |
| ビルドの表のページがすべて `ƒ`（Dynamic）           | 設定しない   |

#### 静的アセットに置いて、動かす

`open-next.config.ts` を次の内容に置き換える。

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default {
  ...defineCloudflareConfig({
    // ビルドで作ったページを、Worker と一緒に配る静的ファイルとして置く
    incrementalCache: staticAssetsIncrementalCache,
    // 保存済みのページは、Next.js のサーバーを動かさずに返す
    enableCacheInterception: true,
  }),
  // 指定しないと `bun run build` を探すが、このリポジトリのスクリプト名は b
  buildCommand: "bun run b",
};
```

もう一度ビルドして動かす。

```bash
bun run b:cf
bun run s:cf
```

別のターミナルで、4つの URL を確かめる。

```bash
bun -e 'for (const p of ["/", "/posts/why-do-we-test", "/posts/no-such-post", "/tags/nosuchtag"]) { const r = await fetch("http://localhost:8787" + p); console.log(r.status, r.headers.get("x-opennext-cache"), p); }'
```

期待される出力:

```
200 HIT /
200 HIT /posts/why-do-we-test
200 null /posts/no-such-post
200 null /tags/nosuchtag
```

上の2つが `200 HIT` になった。ブラウザで `http://localhost:8787/` を開き、記事の一覧から記事へ進めることも見る。サーバーは止めずに、次の手順へ進む。

**なぜ** — `HIT` は、キャッシュをそのまま返したという意味である。記事の変換も Next.js のサーバーも動いていない。Free プランの CPU 時間に収めるには、この状態を保つことが要る。

> **CPU 時間** — 作業の記録のうち、実際に手を動かした時間。コードが計算に使った時間を指し、Free プランでは1リクエストあたり 10 ミリ秒までである。
>
> **かかった時間との違い:** ほかのサーバーの返事を待っている時間は入らない。1秒待っても、計算が 2 ミリ秒なら CPU 時間は 2 ミリ秒になる。

4-9 で期限なしにしておいたことも、ここで生きる。期限があると、切れたあとのアクセスで作り直しが走る。作り直しは「その場でページを作る」経路なので、いまの OpenNext では動かない。

**ベストプラクティス** — 静的なサイトでは、キャッシュを静的アセットに置き、cache interception を有効にする（出典: [Caching](https://opennext.js.org/cloudflare/caching)）。`enableCacheInterception: true` がそれで、キャッシュがあるときに Next.js のサーバーを起動せずに返す。採る。公式には「PPR（ページの一部だけをアクセスのときに作る仕組み）では動かない」とあるが、このブログのページは中身がすべてビルドで決まるので動いた（実測）。

**あとで R2 に変えるときの注意** — Next.js 16.5 では、`use cache` の結果を見分ける鍵が変わった。16.4 まではビルドの番号が入っていたが、16.5 からは関数のコードなどをもとに決まる（出典: [Next.js 16.5](https://nextjs.org/blog/next-16-5)）。鍵に原稿の中身は入らない。デプロイをまたいで残る場所（R2 など）に結果を置くと、4-9 の期限なしと重なって、書き直した記事が古いまま出るおそれがある。静的アセットのキャッシュはビルドごとに別のフォルダへ入るので、この問題は起きない。

---

### 手順 5：存在しない記事を開いて、真っ白なページを見る

手順 4 の出力の下の2つは、`200` なのに `null` だった。ブラウザで次の2つを開いて比べる。

- `http://localhost:8787/no-such-page`
- `http://localhost:8787/posts/no-such-post`

1つ目には「ページが見つかりません」と出る。2つ目は真っ白になる。ブラウザで調べると、タイトルも見出しも `lang` もない。

```
200 /posts/no-such-post title: "" h1: [] lang: null
```

見終わったら `Ctrl + C` で止める。

**なぜ** — `/no-such-page` はどのページにも当てはまらないので、ビルドで作った 404 ページが返る。`/posts/no-such-post` は `/posts/[slug]` に当てはまる。Next.js から見ると「まだ作っていない記事かもしれない」ので、その場で作ろうとして、動かない経路に入る。しかもステータスは `200` なので、検索エンジンやリンク切れの検査には正常なページに見える。

#### a11y の解説

真っ白なページは見た目だけの問題ではない。ページが見つからないときに読者を助けている情報が、丸ごとなくなる。

| 実装               | 入れたとき、どう伝わるか                           | 入れないと、どうなるか                                     | 誰が困るか                                   | 根拠                                |
| ------------------ | -------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------- | ----------------------------------- |
| `<title>`          | タブと読み上げで「ページが見つかりません」と分かる | タイトルが空になり、開いたページが何かを知る手がかりがない | 読み上げで使う人、タブをいくつも開いて使う人 | WCAG 2.2 の 2.4.2（ページタイトル） |
| `<h1>`             | 見出しへ移動すると、何が起きたかが最初に分かる     | 移動できる見出しが1つもない                                | 見出しを頼りに読む、読み上げの利用者         | WCAG 2.2 の 1.3.1（情報及び関係性） |
| `<html lang="ja">` | 日本語の発音で読まれる                             | 何語で読むかをブラウザが宣言していない状態になる           | 読み上げで使う人                             | WCAG 2.2 の 3.1.1（ページの言語）   |
| 戻るためのリンク   | トップ、記事一覧、タグ一覧へ進める                 | ブラウザの「戻る」しか手段がない                           | 検索やほかのサイトのリンクから直接来た人     | このサイトの 404 ページの設計       |

画面が見えている人は「真っ白だから壊れている」と気づける。読み上げで使う人には、読むものが何もないページが届くだけで、読み込みの途中なのか、壊れているのか、自分の操作が違ったのかを区別する材料がない。手順 6 では、この4つが戻ったことを確かめる。VoiceOver での読み上げは未確認なので、受け入れ条件で自分の耳で確かめる。

---

### 手順 6：この回の本題。存在しない記事を、ビルドで作った 404 ページへ回す

動かない経路を直すのは OpenNext の仕事で、こちらではできない。代わりに、**その経路へ入る前に行き先を変える。** 記事はデプロイしないと増えないので、正しい URL の一覧はビルドのときに作れる。行き先を変えるには、Next.js の rewrite を使う。

> **rewrite** — 宛先を書き換えて、別の部屋へ回す内線。届いた URL とは別のページの中身を返す、Next.js の設定である。
>
> **redirect との違い:** redirect は「こちらの URL を開き直してください」とブラウザに返事をする。ブラウザが開き直すので、アドレスバーの URL も変わる。rewrite はサーバーの中で行き先を替えるだけなので、ブラウザには分からず、URL も変わらない。
>
> **なぜあるのか:** 読者に見せる URL と、中身を作る場所を別々に決められるようにするため。たとえば、古いサイトを少しずつ Next.js へ移すとき、まだ移していない URL だけを古いサイトへ回せる（出典: `node_modules/next/dist/docs/` の `rewrites.md`）。

#### 比較（存在しない記事の URL の扱い）

**決めること:** `/posts/no-such-post` のような URL が 200 の真っ白なページになる。古いリンクや打ち間違いで来た人に「ページが見つかりません」を見せたい。

##### ビルドのときに一覧を作り、rewrite で 404 ページへ回す（この回で採る）

- **何をするものか:** `next.config.ts` で、原稿にない記事名とタグを見分ける。当てはまる URL にはビルドで作った 404 ページを返す
- **なぜ候補になるのか:** rewrite は Next.js の標準の機能で、ページを作る前に働く（出典: [rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites)）
- **使う場面:** ありうる URL がビルドのときに全部分かっているサイト
- **避ける場面:** 利用者の投稿のように、デプロイのあとで URL が増えるサイト。新しいページまで 404 になる
- **今回の判断:** 採る。記事は `content/` のファイルがすべてで、デプロイしないと増えない。ステータスも 200 から 404 に直る
- **判断が変わる条件:** PR #1318 が取り込まれた OpenNext で、真っ白にならないと確かめられたら、この設定は消す

##### OpenNext の修正を待つ（採らない）

- **何をするものか:** 何もせず、PR #1318 が取り込まれるのを待つ
- **なぜ候補になるのか:** 直すべき場所は OpenNext で、こちらで回避策を持たずに済む
- **使う場面:** 公開を急がず、その URL に来る人がほとんどいないとき
- **避ける場面:** 公開を再開する日が決まっているとき
- **今回の判断:** 採らない。PR は競合したままで、いつ入るか分からない。直っても、その場で作る処理が Free プランの CPU 10 ミリ秒に収まらないおそれがある。別の設定（`ensureStatic`）で試したときは、存在しない記事を1回開くのに約120ミリ秒を使って失敗した（実測）
- **判断が変わる条件:** 公開を1月15日の Vercel の再開まで待つと決めたら、対応自体が要らない

##### `cacheComponents` を切る（採らない）

- **何をするものか:** Next.js の従来のキャッシュの仕組みに戻す。その場でページを作る経路も、OpenNext が以前から対応している形になる
- **なぜ候補になるのか:** 不具合の原因そのものを避けられる
- **使う場面:** Cache Components をまだ使い始めたばかりで、戻す量が少ないとき
- **避ける場面:** `use cache` を多くの場所に書いているとき
- **今回の判断:** 採らない。10か所の `use cache` と 4-9 の `cacheLife` を書き直すことになり、学ぶために入れた機能も失う
- **判断が変わる条件:** キャッシュのあるページまで動かなくなり、OpenNext の側で直る見込みがなくなったとき

**見分け方:**

| 状況                             | 選ぶ案                                            |
| -------------------------------- | ------------------------------------------------- |
| URL の一覧をビルドのときに作れる | rewrite                                           |
| URL がデプロイのあとで増える     | OpenNext の修正を待つか、`cacheComponents` を切る |

#### この手順の進め方

6-a と 6-b のコードは、2027-01-01 にリポジトリへ入れてある。読んで仕組みを確かめたら、6-c へ進む。

#### 6-a：一覧を読む処理を、`next.config.ts` から読めるファイルに分ける

記事とタグの一覧を返す `getAllSlugs()` と `getAllTags()` は、`lib/createPostReader.ts` にすでにある。ところが、`next.config.ts` から `createPostReader.ts` を読み込むとエラーになる。このファイルは図を描く `beautiful-mermaid` も読み込んでいて、それが `next.config.ts` の読み込み方（CommonJS）に対応していないからである。

そこで、ファイルを2つに分ける。

```mermaid
flowchart LR
  NC["next.config.ts"] --> L["createPostListReader.ts<br/>frontmatter と一覧"]
  PG["app/ のページ"] --> P["createPostReader.ts<br/>本文の変換"]
  P --> L
  P --> M["beautiful-mermaid・Shiki"]
```

図から分かること:

- `next.config.ts` からは、`beautiful-mermaid` にたどり着かない
- ページは、いままでどおり `createPostReader.ts` だけを読み込む。`app/` のコードは変えなくてよい

`lib/createPostListReader.ts` を作り、frontmatter の検査と一覧の処理を移す。

> **frontmatter** — 本の奥付。原稿の先頭にある、題や日付、タグを書いた部分を指す。
>
> **VFile** — 書類と付せんをまとめて入れる封筒。ファイルの中身とパス、取り出したデータを1つにまとめて持つ。`vfile-matter` の `matter()` に渡すと、frontmatter が取り出されて中に入る。前から使っている。

```ts
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { VFile } from "vfile";
import { matter } from "vfile-matter";
import * as v from "valibot";

// next.config.ts からも読むので、ここに本文の変換（createPostReader）を足さない。
// next.config.ts は CommonJS として読まれ、図を描く beautiful-mermaid が CommonJS に対応していない

const TAG_PATTERN = /^[a-z0-9]{1,18}$/;
// 一覧のカードが長くなりすぎないよう、上限を決めておく
const DESCRIPTION_MAX_LENGTH = 120;

export const NoteFrontmatterSchema = v.object({
  title: v.pipe(v.string(), v.nonEmpty()),
  date: v.pipe(v.string(), v.isoDate()),
  tags: v.pipe(v.array(v.pipe(v.string(), v.regex(TAG_PATTERN))), v.minLength(1), v.maxLength(5)),
});

// ふせんは本文がそのまま一覧に出るので、説明は記事にだけ求める
export const PostFrontmatterSchema = v.object({
  ...NoteFrontmatterSchema.entries,
  description: v.pipe(v.string(), v.nonEmpty(), v.maxLength(DESCRIPTION_MAX_LENGTH)),
});

export type BaseFrontmatter = v.InferOutput<typeof NoteFrontmatterSchema>;

export function createListReader<T extends BaseFrontmatter>(
  contentDir: string,
  schema: v.GenericSchema<unknown, T>,
) {
  async function readPostFile(slug: string) {
    const filePath = path.join(contentDir, `${slug}.mdx`);
    const file = new VFile({
      path: filePath,
      value: await readFile(filePath, "utf8"),
    });
    matter(file, { strip: true });
    const result = v.safeParse(schema, file.data.matter);

    if (!result.success) {
      throw new Error(
        `${slug}.mdx の frontmatter が正しくありません\n${v.summarize(result.issues)}`,
      );
    }

    return { file, frontmatter: result.output };
  }

  async function getAllSlugs(): Promise<string[]> {
    const files = await readdir(contentDir);
    return files.filter((file) => file.endsWith(".mdx")).map((file) => file.replace(/\.mdx$/, ""));
  }

  async function getAllPosts() {
    const slugs = await getAllSlugs();
    const posts = await Promise.all(
      slugs.map(async (slug) => {
        const { frontmatter } = await readPostFile(slug);
        return { slug, frontmatter };
      }),
    );
    return posts.toSorted((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));
  }

  async function getAllTags() {
    const posts = await getAllPosts();
    const tags = posts.flatMap((post) => post.frontmatter.tags);
    return [...new Set(tags)].toSorted();
  }

  async function getPostsByTag(tag: string) {
    const posts = await getAllPosts();
    return posts.filter((post) => post.frontmatter.tags.includes(tag));
  }

  return { readPostFile, getAllSlugs, getAllPosts, getAllTags, getPostsByTag };
}

export function createPostListReader(contentDir: string) {
  return createListReader(contentDir, PostFrontmatterSchema);
}
```

`lib/createPostReader.ts` を次の内容に置き換える。本文の変換だけが残る。

```ts
import { evaluate } from "@mdx-js/mdx";
import rehypeShiki, { RehypeShikiOptions } from "@shikijs/rehype";
import * as runtime from "react/jsx-runtime";
import type { GenericSchema } from "valibot";
import rehypeSlug from "rehype-slug";
import {
  type BaseFrontmatter,
  createListReader,
  NoteFrontmatterSchema,
  PostFrontmatterSchema,
} from "./createPostListReader";
import { rehypeCollectHeadings } from "./rehypeCollectHeadings";
import { rehypeMermaid } from "./rehypeMermaid";
import remarkGfm from "remark-gfm";

const SLUG_PATTERN = /^[a-z0-9-]+$/;

type ShikiTransformer = NonNullable<RehypeShikiOptions["transformers"]>[number];

const nameCodeBlock: ShikiTransformer = {
  pre(node) {
    const { lang } = this.options;
    node.properties.role = "group";
    node.properties["aria-label"] = lang === "text" ? "コード例" : `${lang} のコード例`;
  },
};

function isFileNotFound(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function createReader<T extends BaseFrontmatter>(
  contentDir: string,
  schema: GenericSchema<unknown, T>,
) {
  const { readPostFile, ...listReader } = createListReader(contentDir, schema);

  async function getPost(slug: string) {
    if (!SLUG_PATTERN.test(slug)) return null;
    try {
      const { file, frontmatter } = await readPostFile(slug);

      const { default: Content } = await evaluate(file, {
        ...runtime,
        rehypePlugins: [
          rehypeSlug,
          remarkGfm,
          rehypeCollectHeadings,
          // Shiki より後に置くと、Mermaid のコードが先に色付きのコードブロックになってしまう
          rehypeMermaid,
          [
            rehypeShiki,
            {
              themes: {
                light: "github-light-high-contrast",
                dark: "github-dark-high-contrast",
              },
              defaultColor: "light-dark()",
              // 言語の指定がないコードブロックも Shiki に通し、キーボードで横にスクロールできるようにする
              defaultLanguage: "text",
              transformers: [nameCodeBlock],
            },
          ],
        ],
      });

      return { frontmatter, Content, headings: file.data.headings ?? [] };
    } catch (error) {
      if (isFileNotFound(error)) return null;
      throw error;
    }
  }

  return { getPost, ...listReader };
}

export function createPostReader(contentDir: string) {
  return createReader(contentDir, PostFrontmatterSchema);
}

export function createNoteReader(contentDir: string) {
  return createReader(contentDir, NoteFrontmatterSchema);
}
```

一覧が読めるかを、単体で動かして確かめる。

```bash
bun -e 'import { createPostListReader } from "./lib/createPostListReader"; const r = createPostListReader("content"); console.log((await r.getAllSlugs()).length, (await r.getAllTags()).length);'
```

記事とタグの数が並ぶ。2027-01-01 の時点では、次のようになる。

```
15 11
```

**なぜ** — 一覧の処理を `next.config.ts` のためにもう1つ書くと、原稿の置き方を変えるときに両方を直すことになる。片方を忘れると、あるはずの記事が 404 になる。分けて共有すれば、直す場所は1つで済む。

#### 6-b：一覧にない URL を 404 ページへ回す

`next.config.ts` の先頭の import の行を、次の2行に置き換える。

```ts
import type { NextConfig } from "next";
import { createPostListReader } from "./lib/createPostListReader";
```

`const nextConfig` の行を、次の内容に置き換える。`noneOf` という関数が上に増える。

```ts
// 一覧のどれとも一致しない1区切りの文字列に一致する
function noneOf(names: string[]) {
  return `((?!(?:${names.join("|")})$)[^/]+)`;
}

const nextConfig: NextConfig = {
```

`async headers() {` の行を、次の内容に置き換える。`rewrites` が上に増える。

```ts
async rewrites() {
  // 開発サーバーは起動時に一度しか読まないので、書き足した記事が 404 になってしまう
  if (process.env.NODE_ENV === "development") return [];

  const { getAllSlugs, getAllTags } = createPostListReader("content");
  const [slugs, tags] = await Promise.all([getAllSlugs(), getAllTags()]);
  return {
    // Cloudflare Workers では、ビルドで作っていないページを描画できない。
    // 原稿にない記事とタグは描画させず、ビルドで作った 404 ページを返す
    beforeFiles: [
      { source: `/posts/:slug${noneOf(slugs)}`, destination: "/_not-found" },
      { source: `/tags/:tag${noneOf(tags)}`, destination: "/_not-found" },
    ],
    afterFiles: [],
    fallback: [],
  };
},
async headers() {
```

`noneOf` が作るのは、「一覧のどれとも一致しないなら当てはまる」という正規表現である。記事が `a` と `b` だけなら、次のように働く。

| URL          | `((?!(?:a\|b)$)[^/]+)` に                                          | 行き先       |
| ------------ | ------------------------------------------------------------------ | ------------ |
| `/posts/a`   | 当てはまらない                                                     | いつもの記事 |
| `/posts/ab`  | 当てはまる（`$` があるので、`a` で始まるだけでは記事とみなさない） | 404 ページ   |
| `/posts/zzz` | 当てはまる                                                         | 404 ページ   |

#### 6-c：直ったことを確かめる

```bash
bun run b:cf
bun run s:cf
```

別のターミナルで、4つの URL を確かめる。

```bash
bun -e 'for (const p of ["/", "/posts/why-do-we-test", "/posts/no-such-post", "/tags/nosuchtag"]) { const r = await fetch("http://localhost:8787" + p); console.log(r.status, r.headers.get("x-opennext-cache"), p); }'
```

期待される出力:

```
200 HIT /
200 HIT /posts/why-do-we-test
404 HIT /posts/no-such-post
404 HIT /tags/nosuchtag
```

ブラウザで `http://localhost:8787/posts/no-such-post` を開くと、「ページが見つかりません」と戻るためのリンクが出る。手順 5 で空だったタイトル、見出し、`lang` も戻っている。

```
404 /posts/no-such-post title: "ページが見つかりません | 65banseki の技術ブログ" h1: ["ページが見つかりません"] lang: ja
404 /tags/nosuchtag title: "ページが見つかりません | 65banseki の技術ブログ" h1: ["ページが見つかりません"] lang: ja
404 /posts/Why-Do-We-Test title: "ページが見つかりません | 65banseki の技術ブログ" h1: ["ページが見つかりません"] lang: ja
```

3行目のように、大文字と小文字だけが違う URL も 404 になる。確かめたら `Ctrl + C` で止める。

**なぜ** — `beforeFiles` に書いた rewrite は、Next.js がどのページかを決めるより先に働く。だから `/posts/[slug]` に届かず、ビルドで作った 404 ページが `HIT` で返る。

この回でいちばん大事なのは、**「いつ作るか」で動く場所が変わる**ことである。ここから、次の話がつながる。

- 記事の変換はビルドで終わらせる → このブログは MDX をコードに変えて実行し、記事を作っている。Workers では `eval()` のように文字列をコードとして実行することが禁止されていて（出典: [Web standards](https://developers.cloudflare.com/workers/runtime-apis/web-standards/)）、CPU も 10 ミリ秒しか使えないから
- 人気の記事（4-7）は、このままでは足せない → 1時間ごとの作り直しは、アクセスが来てから動くから
- 期限なし（4-9）にしたページは移しやすい → 作り直しがなければ、置き場所はファイルを返すだけで済むから

---

### 手順 7：`65banseki.dev` を `www` へ転送する

`next.config.ts` の `redirects` で、`permanent: true, // 308` の行とその下の `},` を、次の内容に置き換える。転送が1つ増える。

```ts
  permanent: true, // 308（恒久的な転送）にする
},
{
  source: "/:path*",
  has: [{ type: "host", value: "65banseki\\.dev" }],
  destination: "https://www.65banseki.dev/:path*",
  permanent: true,
},
```

```bash
bun run b:cf
bun run s:cf
```

別のターミナルで、`65banseki.dev` に来たふりをして確かめる。

```bash
bun -e 'const r = await fetch("http://localhost:8787/posts/why-do-we-test", { headers: { Host: "65banseki.dev" }, redirect: "manual" }); console.log(r.status, r.headers.get("location"));'
```

期待される出力:

```
308 https://www.65banseki.dev/posts/why-do-we-test
```

確かめたら `Ctrl + C` で止める。

**なぜ** — いままでこの転送は Vercel の画面で設定していた。Vercel から離れると、その設定も効かなくなる。コードに書いておけば、置き場所を変えても一緒に付いてくる。

---

### 手順 8：`workers.dev` の住所にデプロイする

いきなり本番のドメインをつながず、Cloudflare が用意する仮の住所で先に確かめる。その前に、どこからデプロイするかを決める。

#### 比較（どこからデプロイするか）

**決めること:** いまは `main` に push すると Vercel が本番に出す。Cloudflare では、誰がビルドして送るのか。

##### 手元のコマンド（この回で採る）

- **何をするものか:** 自分の Mac でビルドし、wrangler で送る
- **なぜ候補になるのか:** 足す仕組みがいちばん少ない。OpenNext の Get Started もこの形で説明している
- **使う場面:** 1人で運用していて、最初の1回を目で確かめながら進めたいとき
- **避ける場面:** 複数人で触るとき。コミットしていない変更が混ざったまま本番に出せてしまう
- **今回の判断:** 採る。まず公開を再開する。何が送られるかを自分で見ておくと、自動化したときにどこで失敗したかが分かる
- **判断が変わる条件:** コミットし忘れた変更を本番に出してしまうか、Cloudflare に置き続けると決めたら自動化する

##### Workers Builds（採らない）

- **何をするものか:** GitHub への push を受けて、Cloudflare がビルドしてデプロイする
- **なぜ候補になるのか:** Vercel の使い心地にいちばん近い。Free プランでも月3,000分まで使える（出典: [Limits & pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)）
- **使う場面:** Cloudflare に置き続けると決めていて、GitHub とつなぐだけで済ませたいとき
- **避ける場面:** デプロイの前に、独自の検査を何段も挟みたいとき
- **今回の判断:** この回では採らない。1月15日のあとに Vercel へ戻すかが決まっていない
- **判断が変わる条件:** Cloudflare に置き続けると決めたとき。次の回の第一候補になる

##### GitHub Actions（採らない）

- **何をするものか:** GitHub のマシンでビルドし、Cloudflare の API トークンを使って送る
- **なぜ候補になるのか:** テストとデプロイを1本の流れにつなげられる。このリポジトリでも、Zenn と Qiita 向けの変換に使う予定がある
- **使う場面:** axe の検査が通ったときだけ本番に出す、のような条件を付けたいとき
- **避ける場面:** API トークンを GitHub に預けたくないとき
- **今回の判断:** 採らない。トークンの発行と権限の絞り込みを先に学ぶ必要があり、公開の再開が遅れる
- **判断が変わる条件:** デプロイの前に必ず通したい検査ができたとき

**見分け方:**

| 状況                                           | 選ぶ案         |
| ---------------------------------------------- | -------------- |
| 初めてのデプロイで、置き続けるかも決めていない | 手元           |
| push したら出てほしい。前に挟む検査は少ない    | Workers Builds |
| 検査が通ったときだけ出したい                   | GitHub Actions |

#### 8-a：デプロイのコマンドを足す

`package.json` の `s:cf` の行を、次の2行に置き換える。

```json
"s:cf": "opennextjs-cloudflare preview",
"dp": "bun --env-file=.env.cloudflare run b:cf && opennextjs-cloudflare deploy"
```

リポジトリの直下に `.env.cloudflare` を作り、用意した2つの値を `CF_WEB_ANALYTICS_TOKEN=値` と `UMAMI_WEBSITE_ID=値` の形で1行ずつ書く。

git に入らないことを確かめる。

```bash
git check-ignore -v .env.cloudflare
```

期待される出力:

```
.gitignore:11:.env.*	.env.cloudflare
```

**なぜ** — 解析のスクリプトは、ビルドのときに2つの値があるときだけ HTML に入る。いままでは Vercel の本番のビルドだけに渡していた。`.env` や `.env.production` に書くと、Next.js が手元のすべてのビルドで読み、`bun run ay` の検査で開いたページまで解析に数えられるおそれがある。`.env.cloudflare` は Next.js が読まない名前なので、`dp` で渡したときだけ入る。

#### 8-b：ログインする（未確認）

```bash
bun run wrangler login
```

ブラウザが開き、Cloudflare が wrangler に許可を与えてよいかを聞いてくる。許可したら、つながったアカウントを確かめる。

```bash
bun run wrangler whoami
```

#### 8-c：送るものを確かめて、デプロイする（未確認）

```bash
git status --short
```

並ぶのがこの回で変えたファイルだけならよい。書きかけの記事などが混ざっていたら、先によけておく。

```bash
bun run dp
```

初めてのときは、`workers.dev` で使う名前を決めるよう聞かれることがある。終わると、`https://65-blog-app.<決めた名前>.workers.dev` の形の住所が出る。ブラウザで開き、次の4つを見る。

- トップページ、記事、タグが開く
- `/posts/no-such-post` で「ページが見つかりません」と出る
- トップページの画像が出る
- ページのソースを表示すると、解析のスクリプトが入っている

**なぜ** — ここまでは手元の workerd での確認で、本番との違いは残っている。CPU の上限と画像の変換は、本番に出して初めて確かめられる。ドメインをつなぐ前なら、何が起きても読者には影響しない。

---

### 手順 9：`www.65banseki.dev` をつなぐ

ここから先は、本番の住所の行き先が変わる。いまは 402 が返っているので、失敗しても読者から見た状態は悪くならない。

#### 9-a：いまの DNS を控えて、消す（未確認）

Cloudflare の画面で `65banseki.dev` → DNS → Records を開く。`www` と `65banseki.dev`（`@`）の行の、種類・値・プロキシの状態を控える。Vercel に戻すときに、この控えを使う。

控えたら、その2行を消す。ほかの行（メールの設定など）には触らない。次に使う Custom Domain が、DNS の行を自分で作るためである。

> **Custom Domain** — 借りた店に自分の看板を掛ける。自分のドメインを Worker に直接つなぐ設定である。
>
> **DNS を手で書くのとの違い:** いままでは、`www` の行き先として Vercel の住所を自分で書いていた。Custom Domain では、DNS の行も HTTPS の証明書も Cloudflare が作る。

**なぜ** — Custom Domain は、CNAME レコードが残っているホスト名には作れない（出典: [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)）。新しい DNS のレコードと証明書は、次のデプロイで Cloudflare が作る。

#### 9-b：ドメインを書いて、デプロイする（未確認）

`wrangler.jsonc` の `observability` の行を、次の内容に置き換える。

```jsonc
"observability": { "enabled": true },
"routes": [
  { "pattern": "www.65banseki.dev", "custom_domain": true },
  { "pattern": "65banseki.dev", "custom_domain": true },
],
```

```bash
bun run dp
```

証明書ができるまで、数分かかることがある。そのあとで確かめる。

```bash
bun -e 'for (const u of ["https://www.65banseki.dev/", "https://www.65banseki.dev/posts/no-such-post", "https://65banseki.dev/posts"]) { const r = await fetch(u, { redirect: "manual" }); console.log(r.status, r.headers.get("x-opennext-cache"), r.headers.get("location"), u); }'
```

上から `200`、`404`、`308` になれば、つながっている。`308` の行には `https://www.65banseki.dev/posts` も出る。

**なぜ** — `routes` を書くと、`workers.dev` の住所は次のデプロイで閉じる。同じ記事が2つの住所で読める状態は残らない。

#### 9-c：Cloudflare の画面で2つ見る（未確認）

1. **解析が二重になっていないか。** Web Analytics の Manage site を開き、「Enable with JS Snippet installation」になっているかを見る。違っていたら変える
2. **CPU 時間が収まっているか。** いちばん長い `/posts/find-test-gaps-with-quality-characteristics` を何度か開いてから、Workers の `65-blog-app` の Metrics を見る。「Exceeded CPU limit」が出ていなければよい

**なぜ** — いままで Cloudflare は DNS だけを受け持っていた。Custom Domain にすると、ページそのものが Cloudflare を通る。すると Web Analytics は、設定によってはスクリプトを自動で差し込む。手で入れたものと重なると、解析が正しく取れなくなるおそれがある。

**CPU 時間を見る理由** — Workers の Free プランでは、CPU 時間は1リクエストあたり 10 ミリ秒までである。たまに超えるぶんには余裕を持たせてあるが、超え続けると打ち切られ、読者には Error 1102 が出る（出典: [Limits](https://developers.cloudflare.com/workers/platform/limits/)）。

手元の workerd で測ると、次のようになった（実測、2027-01-01。`wrangler dev` が中継に使うぶんも含むので、本番より大きめに出ている可能性がある）。

| ページ                                                                   | HTML の大きさ | CPU 時間（1回あたり） |
| ------------------------------------------------------------------------ | ------------- | --------------------- |
| `/robots.txt`                                                            | 0.1 KB        | 5.0 ミリ秒            |
| `/`                                                                      | 40 KB         | 6.5 ミリ秒            |
| `/posts/why-do-we-test`                                                  | 122 KB        | 7.7 ミリ秒            |
| `/posts/find-test-gaps-with-quality-characteristics`（いちばん長い記事） | 356 KB        | 15.4 ミリ秒           |

長い記事は上限に近い。本番の値は手元では分からないので、ここで初めて確かめられる。

超えていたら、次の手は Workers Cache になる。Worker の手前で応答を覚えておき、2回目からは Worker を動かさずに返す機能で、`wrangler.jsonc` に `"cache": { "enabled": true }` を足すと有効になる。デプロイするたびに空になるので、古い記事が残る心配はない。引き換えに、いままで無料で数えられなかった CSS や画像へのリクエストも、1日10万回の枠に入る（出典: [Workers Cache](https://developers.cloudflare.com/workers/cache/)）。手元では動きを確かめられないので、この回では入れない。

---

### 完成形

`wrangler.jsonc`:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "65-blog-app",
  "main": ".open-next/worker.js",
  "compatibility_date": "2026-12-17",
  "compatibility_flags": ["nodejs_compat"],
  "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
  "images": { "binding": "IMAGES" },
  "observability": { "enabled": true },
  "routes": [
    { "pattern": "www.65banseki.dev", "custom_domain": true },
    { "pattern": "65banseki.dev", "custom_domain": true },
  ],
}
```

`open-next.config.ts`:

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default {
  ...defineCloudflareConfig({
    // ビルドで作ったページを、Worker と一緒に配る静的ファイルとして置く
    incrementalCache: staticAssetsIncrementalCache,
    // 保存済みのページは、Next.js のサーバーを動かさずに返す
    enableCacheInterception: true,
  }),
  // 指定しないと `bun run build` を探すが、このリポジトリのスクリプト名は b
  buildCommand: "bun run b",
};
```

`next.config.ts`:

```ts
import type { NextConfig } from "next";
import { createPostListReader } from "./lib/createPostListReader";

const CONTENT_SECURITY_POLICY =
  "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

// 一覧のどれとも一致しない1区切りの文字列に一致する
function noneOf(names: string[]) {
  return `((?!(?:${names.join("|")})$)[^/]+)`;
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // next build の型検査は `typescript` パッケージ（markuplint のため TS 6）を使ってしまう。
  // 型検査は build スクリプトで tsrs に任せるので、ここではignoreする
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    turbopackRustReactCompiler: true, // https://nextjs.org/blog/next-16-3
    useOffline: true, // https://nextjs.org/blog/next-16-3
  },
  cacheLife: {
    // 原稿（content/）だけから作る結果は、デプロイしないと変わらない。
    // デプロイすれば前の結果は使われないので、時間では作り直さない
    content: { revalidate: Infinity, expire: Infinity },
  },
  async redirects() {
    //
    return [
      {
        source: "/:path*", // 全てのパスを対象にする
        has: [{ type: "host", value: "65-blog-app\\.vercel\\.app" }], // host名が左記のときだけ発動
        destination: "https://www.65banseki.dev/:path*",
        permanent: true, // 308（恒久的な転送）にする
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "65banseki\\.dev" }],
        destination: "https://www.65banseki.dev/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    // 開発サーバーは起動時に一度しか読まないので、書き足した記事が 404 になってしまう
    if (process.env.NODE_ENV === "development") return [];

    const { getAllSlugs, getAllTags } = createPostListReader("content");
    const [slugs, tags] = await Promise.all([getAllSlugs(), getAllTags()]);
    return {
      // Cloudflare Workers では、ビルドで作っていないページを描画できない。
      // 原稿にない記事とタグは描画させず、ビルドで作った 404 ページを返す
      beforeFiles: [
        { source: `/posts/:slug${noneOf(slugs)}`, destination: "/_not-found" },
        { source: `/tags/:tag${noneOf(tags)}`, destination: "/_not-found" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }],
      },
    ];
  },
};

export default nextConfig;
```

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### Vercel に戻すとき

1. `wrangler.jsonc` の `routes` を消し、`bun run dp` でデプロイする
2. Cloudflare の画面で、Workers の `65-blog-app` → Settings → Domains & Routes に残っている2つのドメインを消す
3. 手順 9-a の控えのとおりに、DNS のレコードを DNS only で作り直す

`next.config.ts` の変更は、Vercel でもそのまま動く見込みである（未確認）。OpenNext を使わなくなっても消さなくてよい。

### うまくいかないとき

| 症状                                                                                      | 原因と対処                                                                                                                                                         |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `error: Script not found "build"`                                                         | `open-next.config.ts` の `buildCommand` がない。手順 3 の内容と見比べる                                                                                            |
| ビルドのときに `Cache Components are not fully supported on Cloudflare yet` と出る        | 正しい動き。OpenNext がまだ対応しきれていないという知らせで、ビルドは続く                                                                                          |
| 全ページが 500 になり、`your Worker's code had hung` と出る                               | キャッシュの置き場所が決まっていない。手順 4 の `incrementalCache` があるかを見る                                                                                  |
| `Address already in use`                                                                  | 前の `bun run s:cf` が残っている。そのターミナルで `Ctrl + C` を押す                                                                                               |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` で `next.config.ts` が読めない                            | `next.config.ts` から `createPostReader` を読み込んでいる。`createPostListReader` に変える。`createPostListReader.ts` に本文の変換を足したときも、同じエラーになる |
| `cf` を勧める案内が出る                                                                   | そのままでよい。OpenNext が wrangler を使うので、この回では wrangler で進める                                                                                      |
| 新しく書いた記事が 404 になる                                                             | ビルドし直していない。一覧はビルドのときに作られる                                                                                                                 |
| 公開したページに解析のスクリプトが入っていない                                            | `.env.cloudflare` がないか、名前が違う。Bun はファイルが見つからなくても、何も言わずにビルドを進める（実測）                                                       |
| デプロイ中に `You already have DNS records that conflict for these Custom Domains` と出る | 手順 9-a で消していないレコードがある。いったん `n` で止め、控えてから消す                                                                                         |
| 公開したあと Error 1102 が出る                                                            | CPU 時間が上限を超えている。手順 9-c の最後に書いた Workers Cache を試すか、相談する                                                                               |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] キャッシュの置き場所を決めないと全ページが 500 になり、決めると `200 HIT` になるのを見た（未確認。本人が了承してコミットした）
- [ ] 手元の workerd で `/posts/no-such-post` を開き、直す前は真っ白、直したあとは「ページが見つかりません」と出るのを見た（未確認。本人が了承してコミットした）
- [ ] VoiceOver（⌘ + F5）で `/posts/no-such-post` を開き、見出しとリンクが日本語で読まれるのを聞いた（未確認。本人が了承してコミットした）
- [x] `https://www.65banseki.dev/` が 200 を返し、トップページの画像と記事が見える
- [x] `https://www.65banseki.dev/posts/no-such-post` が 404 を返す
- [x] `https://65banseki.dev/posts` が `https://www.65banseki.dev/posts` へ 308 で転送される
- [ ] Cloudflare の Web Analytics と Umami の両方に、自分のアクセスが1回ずつ記録された（2つとも送信の成功は確かめた。管理画面での記録は未確認のまま、本人が了承してコミットした）
- [x] いちばん長い記事を開いても、Metrics に「Exceeded CPU limit」が出ていない
- [x] `.env.cloudflare` が `git status` に出てこない
- [ ] 静的検証とテストが通り、push している（lint と型検査は通った。axe の検査と push はコミットのあと）

## この回で理解したこと

- [ ] `next build` の出力をそのまま Workers に置けない理由を説明できる
- [ ] キャッシュの置き場所を決めないと、なぜ全ページが 500 になるのかを説明できる
- [ ] `/no-such-page` は 404 になり、`/posts/no-such-post` は真っ白になる違いを説明できる
- [ ] rewrite と redirect の違いを、この回の2つの使い道で説明できる
- [ ] 人気の記事（4-7）を足すときに、この構成の何を変える必要があるかを説明できる

## 参考

- [OpenNext: Cloudflare](https://opennext.js.org/cloudflare)、[Caching](https://opennext.js.org/cloudflare/caching)、[Environment variables](https://opennext.js.org/cloudflare/howtos/env-vars)
- [PR #1318: Cache Components への対応](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)、[Issue #1558](https://github.com/opennextjs/opennextjs-cloudflare/issues/1558)、[Issue #1450](https://github.com/opennextjs/opennextjs-cloudflare/issues/1450)
- [Cloudflare Workers: Limits](https://developers.cloudflare.com/workers/platform/limits/)、[Static Assets の料金](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)、[Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Workers Cache](https://developers.cloudflare.com/workers/cache/)、[Cloudflare Images の料金](https://developers.cloudflare.com/images/pricing/)、[Web Analytics の FAQ](https://developers.cloudflare.com/web-analytics/faq/)
- [Next.js 16.5](https://nextjs.org/blog/next-16-5)
- `node_modules/next/dist/docs/` の `rewrites.md` と `typescript.md`
