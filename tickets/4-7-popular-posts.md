# 4-7: Cloudflare にたまった表示回数から、よく読まれている記事の上位3本をトップページに出す

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）。計画になかった回で、本人の依頼（2026-12-12）で足す
- ADR: `docs/adr/20261213-1143-popular-posts-from-cloudflare.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

4-0 のあとの改善の途中に、計画になかった1回を足す。番号は 4-7 だが、4-3c、4-4、4-5 より先に進める。

| Step | 内容                                                  | 進捗           |
| ---- | ----------------------------------------------------- | -------------- |
| 4-3d | URL をそのままリンクの文字にした原稿を、lint で止める | ■■■ 完了       |
| 4-3c | 記事の見出し全体を、その節へのリンクにする            | □□□            |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く        | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                | □□□            |
| 4-6  | Mermaid の図を描く                                    | ■■■ 完了       |
| 3-5b | 共有画像にアイコンとデザインを当てる                  | □□□            |
| 4-7  | よく読まれている記事の上位3本をトップページに出す     | □□□ ← いまここ |

この回で扱わないもの: 表示回数の数字の表示、記事ページや `/posts` への「よく読まれている記事」、Umami の API、プレビューデプロイでの表示を数えないようにすること、CSS で番号を消したリストの Safari での読み上げ。

## なぜこれをやるか

トップページには「最新の記事」しかない。初めて来た読者はどの記事から読むかを日付でしか選べない。よく読まれている記事が並んでいれば、ほかの読者が実際に読んだ記事から入れる。

数はすでにある。1-10 で入れた Cloudflare Web Analytics が、記事ごとの表示回数を毎日ためている。2026-12-12 に Umami の API を検討したが、無料プランでは使えなかった。そこで Cloudflare の GraphQL API を curl で試し、無料のまま30日分の記事ごとの回数を取れることを確かめた（2026-12-13、実測）。

この回で学ぶことは2つある。1つは、外の API から届いたデータを、valibot で検品してから使うこと。もう1つは、Cache Components を有効にした Next.js で外からデータを取るとき、「キャッシュするか、毎回取るか」を決めることだ。決めずに `fetch` すると、ビルドが止まる。手順 5 で、わざとその状態にして、Next.js が何を求めているのかを見る。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  R["読者のブラウザ"] -->|"ページを開くたびに<br/>beacon が知らせる"| CF["Cloudflare Web Analytics<br/>表示回数をためる"]
  subgraph next["Next.js のサーバー（ビルド時と1時間ごとの作り直し）"]
    PAGE["app/page.tsx<br/>use cache と cacheLife"]
    LIB["lib/fetchPopularPaths.ts<br/>問い合わせと検品"]
    MDX["content/*.mdx<br/>公開中の記事"]
  end
  PAGE --> LIB
  LIB -->|"GraphQL で POST<br/>トークンを添える"| API["GraphQL API<br/>api.cloudflare.com"]
  API -->|"読み出す"| CF
  PAGE -->|"突き合わせる"| MDX
  PAGE -->|"作った HTML を<br/>使い回して返す"| R
```

図から分かること:

- 数をためる側（beacon と Web Analytics）は、1-10 で入れたものがすでに動いている。この回で足すのは、ためた数を読み出す側だけ
- API を呼ぶのは Next.js のサーバーだけで、読者のブラウザは呼ばない。だからトークンがブラウザに渡らない
- 読者が何人来ても、API を呼ぶのはページを作り直すときだけ。キャッシュがなければ、ページが開かれるたびに API を呼ぶことになる

### 用語

| 用語               | たとえ                                             | 正確な意味                                                                                                                                            | この回での出番 |
| ------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| GraphQL            | 注文票に欲しい品目だけを書いて渡す窓口             | 1つの URL に「どのデータの、どの項目が欲しいか」を書いた問い合わせ文を POST で送ると、書いた形どおりの JSON が返ってくる API の方式                   | 手順 1         |
| 変数（variables）  | 注文票の空欄と、空欄に入れる値の紙を分けて渡す     | 問い合わせ文に `$accountTag` のような空欄を作り、値は `variables` として別に送る仕組み。値に記号が入っても、問い合わせ文が崩れない                    | 手順 1         |
| `requestPath_like` | 「〜で始まるもの」で探す                           | Cloudflare の GraphQL の絞り込み。`%` は「何文字でも合う」印で、`/posts/%` は `/posts/` の後ろに何かが続くパスに合う                                  | 手順 1         |
| API トークン       | 開けられる部屋を決めて作った合鍵                   | API を呼ぶ人を証明する文字列。`Authorization: Bearer <トークン>` のヘッダーで送る。今回のトークンは「Account Analytics: Read」だけを許している        | 手順 1、6、7   |
| Account ID         | 住所の番地                                         | Cloudflare のアカウントごとの番号。GraphQL では `accountTag` という名前で渡す                                                                         | 手順 1         |
| サンプリング       | 世論調査。全員に聞かずに一部に聞き、全体を見積もる | 集計の一部だけを数えて、全体を推定すること。Web Analytics は、7日より古いデータを約10%に間引いて残す                                                  | 準備、確認事項 |
| スキーマの検品     | 届いた荷物を開ける前に、伝票と中身を照らし合わせる | 外から届いたデータが、決めておいた形をしているかを実行中に確かめること。1-4 で frontmatter に使った valibot を、ここでも使う                          | 手順 2、3      |
| `cacheLife`        | 作り置きの賞味期限                                 | `use cache` で保存した結果を、いつ作り直すかを決める Next.js の関数。`"hours"` を渡すと、1時間たったあとの最初のアクセスで作り直しが始まる            | 手順 4、5      |
| プリレンダリング   | 開店前の仕込み                                     | ビルド時にページの HTML を作っておくこと。Cache Components を有効にしていると、キャッシュしていないデータ取得がここで見つかった時点で、ビルドが止まる | 手順 5         |

### 設計の考え方

**API を呼ぶのはサーバーだけにする。** Cloudflare の API はトークンがないと答えない。ブラウザから呼ぶと、トークンを JavaScript に入れて配ることになり、誰でも開発者ツールで読めてしまう。Next.js は、名前が `NEXT_PUBLIC_` で始まる環境変数だけをブラウザに渡す（出典: `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`）。`CF_API_TOKEN` はこの形ではないので、Server Component の中で読む限り、ブラウザには届かない。

**数はキャッシュして使い回す。** GraphQL API には「5分間に300回まで」という呼び出しの上限がある（出典: [GraphQL Analytics API の上限](https://developers.cloudflare.com/analytics/graphql-api/limits/)）。上限より大事なのは、30日分の順位は数分では変わらないことだ。読者が開くたびに問い合わせても、毎回同じ答えが返るだけで、表示が遅くなる。

このリポジトリは Cache Components（`next.config.ts` の `cacheComponents: true`）を有効にしている。この設定では、ページの中でデータを取るとき、Next.js が「キャッシュするのか、毎回取るのか」をはっきりさせるよう求める。どちらも書かずに `fetch` すると、ビルドが止まる。手順 5 で、わざとこの状態にして確かめる。

**表示回数ではなく、順位だけを出す。** Cloudflare は7日より古いデータを約10%に間引いて残す（出典: [Web Analytics の FAQ](https://developers.cloudflare.com/web-analytics/faq/)）。2026-12-13 に30日分を問い合わせると、回数はすべて10の倍数で返ってきた（実測）。間引いた1件を10回分として数えた推定値なので、「130回」と表示すると実際と違う数を見せることになる。順位であれば、上位の記事ほど件数が多く、推定の誤差に埋もれにくい。

**問い合わせの部品はフレームワークから切り離す。** `lib/fetchPopularPaths.ts` は Next.js の機能を使わず、`fetch` と valibot だけで書く。キャッシュの長さや失敗したときの振る舞いは、呼び出す側の `app/page.tsx` が決める。原稿の読み込みを Next.js に依存させないというこのリポジトリの方針（CLAUDE.md）と同じ考え方で、フレームワークを替えても `lib/` はそのまま使える。手順 1 で、Next.js を起動せずに `bun -e` で動かせるのもこのためだ。

### ベストプラクティス

- **`use cache` のたびに `cacheLife` を書く。** Next.js の公式ドキュメントは、省略すると既定の設定（15分ごとに作り直し）が暗黙に使われ、入れ子のキャッシュで動きを追いにくくなるとして、毎回書くよう勧めている（出典: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cacheLife.md`）。トップページは今まで書いていなかったので、この回で `cacheLife("hours")` を足す
- **GraphQL の値は変数で渡す。** 問い合わせ文に値を文字列でつなぐと、値に `"` が入ったときに文が壊れる。GraphQL の公式の解説も、値は変数で渡す形を示している（出典: [GraphQL, Variables](https://graphql.org/learn/queries/#variables)）。2026-12-13 に、変数を使った問い合わせが Cloudflare で通ることを確かめた（実測）
- **外から届いたデータは境界で検品する。** `response.json()` の戻り値は `any` で、TypeScript は中身を何も保証しない。valibot で形を確かめてから使えば、その先のコードには型が付く。1-4 で frontmatter に `as` を使わず valibot を通したのと同じ方針で、この回でも採る
- **トークンには要る権限だけを付ける。** Cloudflare は GraphQL Analytics API 用のトークンに「Account Analytics: Read」を付けるよう案内している（出典: [API トークンの作り方](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/)）。読み取りだけなので、漏れても設定を書き換えられることはない。作成済みのトークンはこの形になっている

### 比較（表示回数をどこから取るか）

**決めること:** 記事ごとの表示回数は Cloudflare Web Analytics（1-10）と Umami Cloud（1-12）の両方にたまっている。どちらから読み出すか、あるいは自分で数えるかを決める。

#### Cloudflare の GraphQL API（この回で採る）

- **何をするものか:** Web Analytics にたまった表示回数を、パスやホスト名で絞り込んで読み出す
- **なぜ候補になるのか:** 1-10 で入れたときから、パスごとの数は GraphQL API で取れると分かっていた（ADR `20260925-1906-access-analytics.md`）。無料のまま使える
- **使う場面:** すでに Cloudflare で計測していて、順位が分かれば十分なとき
- **避ける場面:** 正確な回数を表示したいとき。7日より古いデータは間引かれていて、回数は推定値になる
- **今回の判断:** 採る。2026-12-13 に、無料プランのまま30日分の記事ごとの回数を取れた（実測）
- **判断が変わる条件:** 回数そのものを表示したくなったら、間引かれていない直近7日だけを使うか、ほかの案に移る

#### Umami の API（採らない）

- **何をするものか:** Umami にたまったページごとの表示回数を、`/websites/{id}/metrics?type=path` で読み出す
- **なぜ候補になるのか:** Umami はこのサイトにすでに入っていて、ダッシュボードで記事ごとの数を見られる
- **使う場面:** Umami の有料プラン（Pro 以上）を契約しているとき、または Umami を自分のサーバーで動かしているとき
- **避ける場面:** Umami Cloud の無料プラン（Hobby）。料金ページの表で、Hobby の「API access」は No になっている（出典: [Umami の料金](https://umami.is/pricing)、2026-12-12 確認）
- **今回の判断:** 採らない。このサイトの Umami Cloud は Hobby プランのまま
- **判断が変わる条件:** Umami を有料プランにするか、自分のサーバーで動かすことにしたら移れる

#### 自分で数える（採らない）

- **何をするものか:** 記事が開かれるたびにサーバーで回数を1つ足し、データベースに保存する
- **なぜ候補になるのか:** 間引きのない正確な数が手に入り、ほかのサービスの料金や仕様に左右されない
- **使う場面:** 回数そのものを表示したいとき、「いいね」のように読者の操作と組み合わせたいとき
- **避ける場面:** データベースを持っていないサイト。保存先の用意、ボットの除外、同じ人の連続アクセスの扱いを、すべて自分で作ることになる
- **今回の判断:** 採らない。このサイトはデータベースを持たず、数はすでに Cloudflare にたまっている
- **判断が変わる条件:** 回数の表示や「いいね」のような機能を足すと決めたら考え直す

**見分け方:**

| 状況                                                             | 選ぶ案                    |
| ---------------------------------------------------------------- | ------------------------- |
| すでに Cloudflare Web Analytics で数えていて、順位だけを出したい | Cloudflare の GraphQL API |
| Umami の有料プランを使っているか、Umami を自分で動かしている     | Umami の API              |
| 正確な回数を表示したい、またはデータベースがすでにある           | 自分で数える              |

### 比較（順位をいつ作り直すか）

**決めること:** 30日分の順位を、どのくらいの間隔で問い合わせ直すかを決める。トップページは今、`"use cache"` だけで `cacheLife` を書いておらず、既定の15分ごとの作り直しになっている。

#### `cacheLife("hours")` でページごと1時間ごとに作り直す（この回で採る）

- **何をするものか:** 1時間たったあとの最初のアクセスで、裏でページを作り直す。作り直しが終わるまでは、前の HTML を返す
- **なぜ候補になるのか:** Next.js の公式ドキュメントが「1日に何度か変わるもの」の例として挙げている設定（出典: `cacheLife.md` のプロファイル一覧）
- **使う場面:** 数時間で少しずつ変わる情報。人気の順位、在庫の目安など
- **避ける場面:** 数分で変わる情報。1時間前の古い表示が残る
- **今回の判断:** 採る。30日分の順位は1時間では入れ替わりにくく、API の呼び出しも1日に最大24回で済む。トップページのほかの部分（最新の記事とふせん）はデプロイのときにしか変わらず、デプロイするとキャッシュは作り直される（出典: `use-cache.md` の Runtime caching considerations）ので、1時間にしても古くならない
- **判断が変わる条件:** 新しい記事が人気になったことを、すぐに反映したくなったら短くする

#### `cacheLife("days")` で1日ごとに作り直す（採らない）

- **何をするものか:** 1日たったあとの最初のアクセスで、裏でページを作り直す
- **なぜ候補になるのか:** Next.js の公式ドキュメントが、ブログの記事の例に挙げている設定
- **使う場面:** 1日に1回変われば十分な情報
- **避ける場面:** 公開した日のうちに、新しい記事の順位を見たいとき
- **今回の判断:** 採らない。呼び出しを減らしても、`hours` の1日24回はすでに上限よりはるかに少ない
- **判断が変わる条件:** API の呼び出しに料金がかかるようになったら移る

#### キャッシュせず、アクセスのたびに取る（採らない）

- **何をするものか:** `<Suspense>` で囲んだ部分だけを、アクセスのたびにサーバーで作る。ほかの部分はキャッシュした HTML から先に表示される
- **なぜ候補になるのか:** Cache Components で、キャッシュできないデータを扱うための正式な形
- **使う場面:** ログインした人ごとに違う内容や、秒単位で変わる数字
- **避ける場面:** 全員に同じ内容を見せるもの。アクセスのたびに API の往復を待つことになり、読者が多い日は「5分間に300回」の上限に近づく
- **今回の判断:** 採らない。順位は全員に同じで、1時間ずれても困らない
- **判断が変わる条件:** 読者ごとに違うおすすめを出すようになったら、この形になる

**見分け方:**

| 状況                                         | 選ぶ案                      |
| -------------------------------------------- | --------------------------- |
| 全員に同じ内容で、数時間ずれても困らない     | `cacheLife("hours")`        |
| 全員に同じ内容で、1日ずれても困らない        | `cacheLife("days")`         |
| 読者ごとに内容が違う、または数秒の遅れも困る | キャッシュせず `<Suspense>` |

### 比較（API から取れなかったときにどうするか）

**決めること:** トークンが切れた、Cloudflare が落ちている、応答の形が変わった。こうした理由で順位を取れなかったとき、トップページをどうするかを決める。順位はビルド時と1時間ごとの作り直しで取る。

#### 節ごと出さず、ログに残す（この回で採る）

- **何をするものか:** 取れなかったら空の配列を返し、「よく読まれている記事」の節を描かない。原因は `console.error` でログに出す
- **なぜ候補になるのか:** 本来の目的（記事を読んでもらうこと）に関係しない飾りの部分が、ページ全体を止めないようにする作り方
- **使う場面:** なくてもページの役目を果たせる部分。おすすめ、人気、関連リンクなど
- **避ける場面:** なければページの意味がなくなる部分。記事の本文が取れないのに空のページを出すと、壊れたことに誰も気づかない
- **今回の判断:** 採る。順位がなくても、トップページには最新の記事とふせんが出る
- **判断が変わる条件:** 順位がトップページの主役になったら、取れないことに早く気づける形に変える

#### 例外を投げて、ビルドを止める（採らない）

- **何をするものか:** 取れなかったらエラーにする。ビルド時なら、デプロイが失敗する
- **なぜ候補になるのか:** 壊れたことにすぐ気づける。設定の誤りを本番に出さずに済む
- **使う場面:** その値がないとサイトが成り立たないとき
- **避ける場面:** 外のサービスの都合で落ちうる、飾りの部分。Cloudflare が止まっている間、記事を直して公開することもできなくなる
- **今回の判断:** 採らない。人気の順位のために、記事の公開まで止めたくない
- **判断が変わる条件:** なし

#### 節は残し、「取得できませんでした」と書く（採らない）

- **何をするものか:** 見出しは出したまま、中に取れなかったことを書く
- **なぜ候補になるのか:** 読者にも書き手にも、壊れていることが見える
- **使う場面:** 読者が操作した結果を待っているとき。読者は次に何をすればよいかを知りたい
- **避ける場面:** 読者が頼んでいない部分。読者にできることは何もなく、ページの最初の印象が悪くなるだけ
- **今回の判断:** 採らない
- **判断が変わる条件:** 読者が自分で「人気の記事を見る」ボタンを押す形にしたら、この形にする

**見分け方:**

| 状況                           | 選ぶ案                   |
| ------------------------------ | ------------------------ |
| なくてもページの役目を果たせる | 節ごと出さず、ログに残す |
| ないとサイトが成り立たない     | ビルドを止める           |
| 読者が操作した結果を待っている | 取得できなかったと書く   |

### 比較（順位の並びをどの要素で表すか）

**決めること:** 3本の記事カードを並べる。トップページの「最新の記事」は `<ul>`（順序のないリスト）で並べている。順位を表す今回の並びを、何で組むかを決める。

#### `<ol>`（この回で採る）

- **何をするものか:** 順序に意味のあるリストであることを、ブラウザと支援技術に伝える
- **なぜ候補になるのか:** HTML の仕様が、順番を入れ替えると意味が変わるリストに使う要素として定めている（出典: [HTML Standard, The ol element](https://html.spec.whatwg.org/multipage/grouping-content.html#the-ol-element)）
- **使う場面:** 順位、手順、時系列のように、上から読む順番そのものが情報になるとき
- **避ける場面:** 並べ替えても意味が変わらないとき。タグの一覧などに使うと、順番に意味があるかのように伝わる
- **今回の判断:** 採る。1位と3位を入れ替えると、伝える内容が変わる
- **判断が変わる条件:** 順位ではなく「おすすめの記事」として、順不同で見せることにしたら `<ul>` に変える

#### `<ul>`（採らない）

- **何をするものか:** 順序に意味のないリストであることを伝える
- **なぜ候補になるのか:** すぐ上の「最新の記事」が `<ul>` で、書き方をそろえられる
- **使う場面:** 項目の順番を入れ替えても意味が変わらないとき
- **避ける場面:** 順位のように順番が情報になるとき。見た目では上から並んでいても、構造としては順不同として伝わる
- **今回の判断:** 採らない
- **判断が変わる条件:** 上と同じ

**見分け方:**

| 状況                               | 選ぶ案 |
| ---------------------------------- | ------ |
| 項目を入れ替えると意味が変わる     | `<ol>` |
| 項目を入れ替えても意味が変わらない | `<ul>` |

### a11y の解説

この回で足す節は、見出し（`<h2>`・`<h3>`）、名前の付いた `<section>`、`<ol>` でできている。どれもすぐ上の「最新の記事」と同じ組み方で、違いは `<ol>` と説明の1文だけになる。

| 実装                                              | 入れたとき、どう伝わるか                                                             | 入れないと、どうなるか                                 | 誰が困るか                                       | 根拠                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------ | -------------------------------------- |
| `<h2>よく読まれている記事</h2>` と各記事の `<h3>` | 見出しの一覧に「よく読まれている記事」が載り、そこへ直接移動できる                   | 見出しで移動する人は、節の存在に気づかずに通り過ぎる   | 読み上げソフトで見出しから見出しへ移動して読む人 | WCAG 2.2 の 1.3.1、2.4.6               |
| `<section aria-labelledby="popular-posts">`       | 見出しの文言を名前にした区画（ランドマーク）になり、ランドマークの一覧から移動できる | 区画として一覧に出ない                                 | ランドマークで移動する人                         | WAI-ARIA 1.2 の region                 |
| `<ol>`                                            | 順序つきのリストとして伝わる                                                         | 順不同のリストとして伝わる                             | 画面を見ずに、構造から並びの意味を知る人         | HTML Standard の ol、WCAG 2.2 の 1.3.1 |
| 説明の1文「直近30日間に多く読まれた順です。」     | 何を基準に並べた順位かが、見出しの直後に分かる                                       | 「よく読まれている」が、いつの何を数えたのか分からない | すべての読者                                     | WCAG 2.2 の 2.4.6                      |

見出しで移動する場面を描くと、違いが分かりやすい。読み上げソフトを使う人の多くは、ページに着くと見出しの一覧を開いて、全体の構成をつかんでから読む場所を選ぶ（出典: [WebAIM Screen Reader User Survey #10](https://webaim.org/projects/screenreadersurvey10/)、2023年12月〜2024年1月の調査。長いページで情報を探すとき最初にすることとして、71.6% が「見出しで移動する」を選び、もっとも多かった）。そこに「よく読まれている記事」が見出しとして載っていれば、最新の記事を飛ばして人気の記事へ直接進める。

ランドマークの数にも気をつける。トップページの区画は、ヘッダー、メインメニュー、`main`、名前付きの `section` が2つ、フッターの6つある（2026-12-13 にコードで数えた）。この回で7つになる。ADR `20261123-1531-post-first-publish-improvements.md` に書いたとおり、W3C の APG は1ページ7個以下を目安にしている。7個は目安の上限なので、トップページに次の節を足すときは、`aria-labelledby` を外して区画にしない形も考える。

Safari と VoiceOver の組み合わせには、注意点が1つある。CSS で番号や黒丸を消したリストは、リストとして読み上げられないことがある。WebKit が意図して入れた動きで、`role="list"` を明示すると戻る（出典: [Scott O'Hara, "Fixing" Lists](https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html)、2023-01-30 更新）。Panda CSS のリセットはすべてのリストの番号を消しているので、このサイトでは「最新の記事」の `<ul>` も同じ状態にある。サイト全体のリストに関わるので、この回では直さない。VoiceOver で実際にどう読まれるかは未確認で、受け入れ条件で確かめる。

### 現時点のバージョン（2026-12-13 確認）

| パッケージ | バージョン | この回での扱い                                                                                                                |
| ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| next       | 16.4.6     | そのまま                                                                                                                      |
| valibot    | 1.5.0      | そのまま（1-4 で入れたもの）                                                                                                  |
| bun        | 1.4.5      | そのまま。`.env.local` を自動で読む（出典: [Bun, Environment variables](https://bun.com/docs/runtime/environment-variables)） |

新しく入れるパッケージはない。

## 作業手順（全体の地図）

1. `lib/fetchPopularPaths.ts` を作り、Cloudflare から生の応答を取る
2. valibot で応答を検品し、パスと回数の配列にする
3. 検品をわざと壊し、形の違う応答がどこで止まるかを見る
4. トップページに「よく読まれている記事」の節を足す
5. キャッシュを外し、Next.js にビルドを止められる（本題）
6. トークンを壊しても、トップページが出ることを確かめる
7. Vercel に環境変数を足す

## 確認事項

- [ ] **表示回数をどこから取るか** 推奨案「Cloudflare の GraphQL API」で作成。理由は無料プランのまま30日分を取れたため（実測）。ただし7日より古いデータは約10%に間引かれ、回数は推定値になる（比較「表示回数をどこから取るか」）
- [ ] **どこに出すか** 推奨案「トップページの『最新の記事』と『最新のふせん』の間」で作成。理由は初めて来た読者が最初に見るページだから。ただしトップページが縦に長くなり、スマートフォンではふせんまでのスクロールが増える。記事ページと `/posts` には出さない
- [ ] **何を何本出すか** 推奨案「上位3本の記事カード。回数は出さない」で作成。本人が決めた（2026-12-12）。理由は回数が推定値で、表示すると実際と違う数を見せるため。ただし記事どうしにどれくらい差があるかは伝わらない
- [ ] **何日分で順位を決めるか** 推奨案「直近30日」で作成。理由は間引きのない直近7日だけでは件数が少なく、1件の差で順位が入れ替わるため。ただし30日のうち7日より古い分は推定値で、公開したばかりの記事は日数が足りず不利になる
- [ ] **順位をどのくらいの間隔で作り直すか** 推奨案「トップページに `cacheLife("hours")`」で作成。理由は30日分の順位は1時間では入れ替わりにくく、API の呼び出しも1日に最大24回で済むため。ただし表示は最大で1時間ほど古くなる（比較「順位をいつ作り直すか」）
- [ ] **API から取れなかったとき** 推奨案「節ごと出さず、`console.error` でログに残す」で作成。理由は人気の順位のために記事の公開まで止めたくないため。ただし画面からは壊れたことに気づけず、Vercel のログを見る必要がある（比較「API から取れなかったときにどうするか」）
- [ ] **並べる要素** 推奨案「`<ol>`」で作成。理由は順位は入れ替えると意味が変わる並びだから。ただし CSS で番号を消しているので、Safari と VoiceOver ではリストとして読まれないことがある（未確認。比較「順位の並びをどの要素で表すか」）
- [ ] **「最新の記事」と同じ記事が入ったとき** 推奨案「両方に出す」で作成。理由は順位を手で間引くと、よく読まれている順ではなくなるため。ただし公開してすぐ人気になった記事は、同じカードが2回並ぶ
- [ ] **公開中の記事との突き合わせ** 推奨案「Cloudflare から10件取り、`content/` にある記事と一致したものから3本選ぶ」で作成。理由は下書きに戻した `/posts/blog` が3位に入っていたため（2026-12-13、実測）。ただし10件のうち公開中の記事が3本に満たない日は、3本より少なくなる
- [ ] **Vercel のどの環境に入れるか** 推奨案「Production と Preview」で作成。理由は`dev` に push したときのプレビューで節を確かめられるため。ただしプレビューのビルドもトークンを使う。1-12 の Umami は Production だけにしたが、あちらは数える側で、プレビューで数えると本番の数に混ざるという理由だった。今回は読むだけなので、混ざる心配はない
- [ ] **環境変数の名前** 推奨案「`.env.local` に書いた `CF_API_TOKEN` と `CF_ACCOUNT_ID` をそのまま使う」で作成。理由はすでに本人が用意していて、curl での確認にも使ったため。ただし `CF_API_TOKEN` は、名前だけでは何に使うトークンかが分かりにくい。1-10 の `CF_WEB_ANALYTICS_TOKEN`（計測用の beacon に渡す値）とも紛らわしい
- [ ] **【標準ルールからの逸脱】テストを書かない** 学習チケットでは TDD を適用しない（本人の判断、2026-11-03）

## ハンズオン

出力は 2026-12-13 に macOS、Bun 1.4.5、Next.js 16.4.6 で写した（実測）。Cloudflare に問い合わせる手順は、本物の API の代わりに、同じ日に本人の環境で返ってきた数字をそのまま返す偽物の応答で動かした。自分の環境では、その日の数字が出る。

---

### 準備：この回で何をするのか

Cloudflare Web Analytics には、記事ごとの表示回数がたまっている。この回では、それを GraphQL API で読み出す小さな関数を `lib/` に作り、トップページから呼ぶ。読み出す処理は Next.js に頼らず書き、まず `bun -e` で単体で動かす。そのあとトップページにつなぎ、キャッシュの設定と、失敗したときの振る舞いを確かめる。

#### Cloudflare の API に、どう問い合わせるのか

```mermaid
sequenceDiagram
  participant P as app/page.tsx
  participant L as lib/fetchPopularPaths.ts
  participant C as Cloudflare GraphQL API
  P->>L: トークン、Account ID、ホスト名、日数、件数
  L->>C: POST 問い合わせ文と変数<br/>Authorization: Bearer トークン
  C-->>L: JSON（パスと回数の組が回数の多い順に並ぶ）
  L-->>P: { path, count } の配列
  P->>P: 公開中の記事と突き合わせて上位3本
```

図から分かること:

- Cloudflare に送るのは、問い合わせ文（何が欲しいか）と変数（どのアカウントの、いつからいつまでか）の2つ
- `lib/` の関数は Cloudflare の答えを検品して平らな配列に直すところまでを受け持つ。どの記事を出すかは、記事の一覧を知っている `app/page.tsx` が決める

問い合わせ文の骨組みは次のとおり。上から「自分（viewer）の、このアカウント（accounts）の、ページ表示のデータ（rumPageloadEventsAdaptiveGroups）を、パス（requestPath）ごとに数えて（count）」と読む。

| 部品                              | 意味                                                                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `rumPageloadEventsAdaptiveGroups` | RUM（Real User Monitoring。実際の読者のブラウザから集めた計測）のうち、ページ表示の記録を、グループに分けて数えたもの。Adaptive は、データ量に合わせて間引きの割合を自動で決めるという意味 |
| `dimensions { requestPath }`      | グループ分けの軸。パスごとに1行になる                                                                                                                                                      |
| `count`                           | そのグループの件数。間引いたデータから見積もった値                                                                                                                                         |
| `filter`                          | 絞り込み。日付、ホスト名、パスの形で絞る                                                                                                                                                   |
| `orderBy: [count_DESC]`           | 件数の多い順に並べる                                                                                                                                                                       |

#### 用意するもの

- リポジトリ直下の `.env.local` に `CF_API_TOKEN` と `CF_ACCOUNT_ID`（2026-12-13 に用意済み）
- Vercel のダッシュボードに入れる権限（手順 7）

---

### 手順 1：`lib/fetchPopularPaths.ts` を作り、Cloudflare から生の応答を取る

`lib/fetchPopularPaths.ts` を新しく作り、次の内容を書く。

```ts
const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";

const QUERY = `
  query PopularPaths(
    $accountTag: string!
    $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!
    $limit: uint64!
  ) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        rumPageloadEventsAdaptiveGroups(limit: $limit, filter: $filter, orderBy: [count_DESC]) {
          count
          dimensions {
            requestPath
          }
        }
      }
    }
  }
`;

type FetchPopularPathsOptions = {
  apiToken: string;
  accountId: string;
  host: string;
  pathPattern: string;
  days: number;
  limit: number;
};

function toDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function fetchPopularPaths({
  apiToken,
  accountId,
  host,
  pathPattern,
  days,
  limit,
}: FetchPopularPathsOptions) {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - days);

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        accountTag: accountId,
        limit,
        filter: {
          date_geq: toDateString(start),
          date_leq: toDateString(end),
          requestHost: host,
          requestPath_like: pathPattern,
        },
      },
    }),
  });

  return response.json();
}
```

**なぜ** — 問い合わせ文 `QUERY` には `$accountTag` のような空欄だけを書き、値は `variables` に入れて別に送る。値を文字列で埋め込むと、値に `"` が入ったときに問い合わせ文が壊れる。`string!` の `!` は「空にできない」という印で、型の名前は Cloudflare が決めている。2026-12-13 に、この形で通ることを確かめた（実測）。

日付は `toISOString()` で UTC（世界標準時）の日付にしている。Cloudflare の `date` も UTC で数えているので、日本時間の朝9時より前に動かすと「今日」が1日ずれて見えるが、そろえておけば数え漏れは起きない。

まだ `response.json()` をそのまま返している。何が返ってくるのかを、まず自分の目で見るためだ。出力が長くならないよう、ここでは3件だけ頼む（`limit: 3`）。次のコマンドで動かす。

```bash
bun -e 'import { fetchPopularPaths } from "./lib/fetchPopularPaths"; const result = await fetchPopularPaths({ apiToken: process.env.CF_API_TOKEN ?? "", accountId: process.env.CF_ACCOUNT_ID ?? "", host: "www.65banseki.dev", pathPattern: "/posts/%", days: 30, limit: 3 }); console.log(JSON.stringify(result, null, 2));'
```

期待される出力:

```
{
  "data": {
    "viewer": {
      "accounts": [
        {
          "rumPageloadEventsAdaptiveGroups": [
            {
              "count": 130,
              "dimensions": {
                "requestPath": "/posts/understanding-quality"
              }
            },
            {
              "count": 90,
              "dimensions": {
                "requestPath": "/posts/navigation-testing"
              }
            },
            {
              "count": 60,
              "dimensions": {
                "requestPath": "/posts/blog"
              }
            }
          ]
        }
      ]
    }
  },
  "errors": null
}
```

**なぜ** — `bun -e` は、引用符の中の TypeScript をその場で動かす。Bun は `.env.local` を自動で読むので、トークンをコマンドに書かずに済む。Next.js を起動せずに動かせるのは、この関数が Next.js の機能を使っていないからだ（周辺知識「設計の考え方」）。

出力を見ると、欲しい「パスと回数」は `data.viewer.accounts[0].rumPageloadEventsAdaptiveGroups` の奥にある。3位の `/posts/blog` は、今は `content/draft/` に戻した記事で、開くと 404 になる。この2つは、手順 2 と手順 4 でそれぞれ片付ける。

---

### 手順 2：valibot で応答を検品し、パスと回数の配列にする

`lib/fetchPopularPaths.ts` に3か所足す。まず、先頭に valibot を読み込む行を足す。

```ts
import * as v from "valibot";

const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
```

次に、`type FetchPopularPathsOptions = {` の直前に、応答の形を書いたスキーマを足す。

```ts
const ResponseSchema = v.object({
  data: v.nullish(
    v.object({
      viewer: v.object({
        accounts: v.array(
          v.object({
            rumPageloadEventsAdaptiveGroups: v.array(
              v.object({
                count: v.number(),
                dimensions: v.object({ requestPath: v.string() }),
              }),
            ),
          }),
        ),
      }),
    }),
  ),
  errors: v.nullish(v.array(v.object({ message: v.string() }))),
});

type FetchPopularPathsOptions = {
```

**なぜ** — `response.json()` の戻り値は `any` で、TypeScript は中身を何も保証しない。スキーマに照らして確かめれば、その先のコードには型が付く。`data` と `errors` は `v.nullish`（`null` でも、項目ごとなくてもよい）にしてある。成功したときの応答は `"errors": null` で、失敗したときは `data` が空になることがあるからだ。

最後に、関数の最後の `return response.json();` を、次の内容に置き換える。

```ts
if (!response.ok) {
  throw new Error(`Cloudflare の API が ${response.status} を返しました`);
}

const result = v.safeParse(ResponseSchema, await response.json());
if (!result.success) {
  throw new Error(`Cloudflare の API の応答が想定と違う形です\n${v.summarize(result.issues)}`);
}

const { data, errors } = result.output;
if (errors && errors.length > 0) {
  const messages = errors.map(({ message }) => message).join(" / ");
  throw new Error(`Cloudflare の API がエラーを返しました: ${messages}`);
}

const groups = data?.viewer.accounts[0]?.rumPageloadEventsAdaptiveGroups ?? [];
return groups.map(({ count, dimensions }) => ({ path: dimensions.requestPath, count }));
```

**なぜ** — 失敗には3つの段がある。HTTP の段で失敗する（`response.ok` が偽）、届いた JSON の形が違う（スキーマに合わない）、形は合っているが GraphQL がエラーを返した（`errors` に中身がある）。GraphQL は、問い合わせの誤りや権限の不足を、HTTP の 200 のまま `errors` で知らせることがある。だから `response.ok` だけでは足りない。最後の行で、奥にある配列を `{ path, count }` の平らな配列に直す。

同じコマンドで動かす。今度は `JSON.stringify` を外し、`console.log(result)` にする。

```bash
bun -e 'import { fetchPopularPaths } from "./lib/fetchPopularPaths"; const result = await fetchPopularPaths({ apiToken: process.env.CF_API_TOKEN ?? "", accountId: process.env.CF_ACCOUNT_ID ?? "", host: "www.65banseki.dev", pathPattern: "/posts/%", days: 30, limit: 10 }); console.log(result);'
```

期待される出力:

```
[
  {
    path: "/posts/understanding-quality",
    count: 130,
  }, {
    path: "/posts/navigation-testing",
    count: 90,
  }, {
    path: "/posts/blog",
    count: 60,
  }, {
    path: "/posts/ai-tests-need-spec",
    count: 60,
  }, {
    path: "/posts/why-do-we-test",
    count: 50,
  }, {
    path: "/posts/find-test-gaps-with-quality-characteristics",
    count: 30,
  }, {
    path: "/posts/find-test-gaps-with-test-viewpoints",
    count: 30,
  }, {
    path: "/posts/static-vs-dynamic-testing",
    count: 20,
  }, {
    path: "/posts/rem",
    count: 10,
  }, {
    path: "/posts/parent-component-mobile-testing",
    count: 10,
  }
]
```

---

### 手順 3：検品をわざと壊し、形の違う応答がどこで止まるかを見る

Cloudflare が、ある日から `count` を文字列で返すようになったとする。その状況を作るために、スキーマの `count` の行を次のように変える。

```ts
count: v.string(),
```

手順 2 と同じコマンドで動かす。

```bash
bun -e 'import { fetchPopularPaths } from "./lib/fetchPopularPaths"; const result = await fetchPopularPaths({ apiToken: process.env.CF_API_TOKEN ?? "", accountId: process.env.CF_ACCOUNT_ID ?? "", host: "www.65banseki.dev", pathPattern: "/posts/%", days: 30, limit: 10 }); console.log(result);'
```

期待される出力（抜粋）:

```
error: Cloudflare の API の応答が想定と違う形です
× Invalid type: Expected string but received 130
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.0.count
× Invalid type: Expected string but received 90
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.1.count
× Invalid type: Expected string but received 60
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.2.count
× Invalid type: Expected string but received 60
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.3.count
× Invalid type: Expected string but received 50
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.4.count
× Invalid type: Expected string but received 30
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.5.count
× Invalid type: Expected string but received 30
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.6.count
× Invalid type: Expected string but received 20
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.7.count
× Invalid type: Expected string but received 10
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.8.count
× Invalid type: Expected string but received 10
  → at data.viewer.accounts.0.rumPageloadEventsAdaptiveGroups.9.count
```

**なぜ** — 届いたデータが想定と違うことを、受け取った境目で止めている。どの項目が（`→ at data.viewer.accounts.0...count`）、何を期待して何が来たか（`Expected string but received 130`）まで分かる。検品がなければ、文字列の `"130"` がそのまま先へ進み、順位を比べる処理や画面のどこかで、原因の分かりにくい誤りになる。

確かめたら、`count: v.string(),` を `count: v.number(),` に戻す。完成した `lib/fetchPopularPaths.ts` は次のとおり。

```ts
import * as v from "valibot";

const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";

const QUERY = `
  query PopularPaths(
    $accountTag: string!
    $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!
    $limit: uint64!
  ) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        rumPageloadEventsAdaptiveGroups(limit: $limit, filter: $filter, orderBy: [count_DESC]) {
          count
          dimensions {
            requestPath
          }
        }
      }
    }
  }
`;

const ResponseSchema = v.object({
  data: v.nullish(
    v.object({
      viewer: v.object({
        accounts: v.array(
          v.object({
            rumPageloadEventsAdaptiveGroups: v.array(
              v.object({
                count: v.number(),
                dimensions: v.object({ requestPath: v.string() }),
              }),
            ),
          }),
        ),
      }),
    }),
  ),
  errors: v.nullish(v.array(v.object({ message: v.string() }))),
});

type FetchPopularPathsOptions = {
  apiToken: string;
  accountId: string;
  host: string;
  pathPattern: string;
  days: number;
  limit: number;
};

function toDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function fetchPopularPaths({
  apiToken,
  accountId,
  host,
  pathPattern,
  days,
  limit,
}: FetchPopularPathsOptions) {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - days);

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        accountTag: accountId,
        limit,
        filter: {
          date_geq: toDateString(start),
          date_leq: toDateString(end),
          requestHost: host,
          requestPath_like: pathPattern,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Cloudflare の API が ${response.status} を返しました`);
  }

  const result = v.safeParse(ResponseSchema, await response.json());
  if (!result.success) {
    throw new Error(`Cloudflare の API の応答が想定と違う形です\n${v.summarize(result.issues)}`);
  }

  const { data, errors } = result.output;
  if (errors && errors.length > 0) {
    const messages = errors.map(({ message }) => message).join(" / ");
    throw new Error(`Cloudflare の API がエラーを返しました: ${messages}`);
  }

  const groups = data?.viewer.accounts[0]?.rumPageloadEventsAdaptiveGroups ?? [];
  return groups.map(({ count, dimensions }) => ({ path: dimensions.requestPath, count }));
}
```

---

### 手順 4：トップページに「よく読まれている記事」の節を足す

`app/page.tsx` に5か所足す。

#### 4-a：読み込みを足す

`import { Metadata } from "next";` から `../lib/siteMetadata` を読み込む行までの3行を、次の5行に置き換える。`cacheLife` と、手順 1 の関数と、サイトの URL を読み込む。

```tsx
import { Metadata } from "next";
import { cacheLife } from "next/cache";
import { createNoteReader, createPostReader } from "../lib/createPostReader";
import { fetchPopularPaths } from "../lib/fetchPopularPaths";
import { feedAlternateTypes, SITE_NAME, SITE_URL, siteOpenGraph } from "../lib/siteMetadata";
```

#### 4-b：出す本数を決める

`const LATEST_COUNT = 3;` の下に1行足す。

```tsx
const LATEST_COUNT = 3;
const POPULAR_COUNT = 3;
```

#### 4-c：順位から記事を選ぶ関数を足す

`export const metadata: Metadata = {` の直前に、次の関数を足す。

```tsx
type PostSummary = Awaited<ReturnType<typeof postReader.getAllPosts>>[number];

async function getPopularPosts(allPosts: PostSummary[]) {
  const apiToken = process.env.CF_API_TOKEN;
  const accountId = process.env.CF_ACCOUNT_ID;
  if (!apiToken || !accountId) return [];

  try {
    const paths = await fetchPopularPaths({
      apiToken,
      accountId,
      host: new URL(SITE_URL).host,
      pathPattern: "/posts/%",
      days: 30,
      // 下書きに戻した記事や、名前を変える前のパスも返ってくる。3件ちょうどで頼むと足りなくなる
      limit: 10,
    });
    return paths
      .flatMap(({ path }) => {
        const post = allPosts.find(({ slug }) => `/posts/${slug}` === path);
        return post ? [post] : [];
      })
      .slice(0, POPULAR_COUNT);
  } catch (error) {
    // 投げ直すと、解析の API が止まっただけでビルドが落ち、記事の公開まで止まる
    console.error("よく読まれている記事を取得できませんでした", error);
    return [];
  }
}

export const metadata: Metadata = {
```

**なぜ** — この関数は3つのことをする。

- トークンか Account ID がなければ、何もせず空の配列を返す。`.env.local` のない環境（ほかの人が clone したときなど）でも、トップページは今までどおり出る
- Cloudflare のパスを、`content/` にある公開中の記事と突き合わせる。手順 1 で見た `/posts/blog` は、ここで外れる。外れる分を見込んで、Cloudflare には3件ではなく10件を頼んでいる
- 取れなかったときは、`console.error` でログに残して空の配列を返す（確認事項「API から取れなかったとき」）

`host` は `lib/siteMetadata.ts` の `SITE_URL` から作る。手順 1 では `"www.65banseki.dev"` と直接書いたが、正式な住所は1-11 で1か所に決めてあるので、それを使う。

#### 4-d：キャッシュの長さを決め、順位を取る

`Home` の冒頭の `"use cache";` から `const posts = ...` の行までを、次のように置き換える。

```tsx
"use cache";
cacheLife("hours");

const allPosts = await postReader.getAllPosts();
const posts = allPosts.slice(0, LATEST_COUNT);
const popularPosts = await getPopularPosts(allPosts);
```

**なぜ** — `cacheLife("hours")` で、このページの作り置きを1時間ごとに作り直す（比較「順位をいつ作り直すか」）。今までは `cacheLife` を書いておらず、既定の15分ごとになっていた。Next.js の公式ドキュメントは、`use cache` のたびに `cacheLife` を書くよう勧めている。`getAllPosts()` は「最新の記事」と突き合わせの両方で使うので、1回だけ呼んで変数に入れる。

#### 4-e：節を足す

`<section aria-labelledby="latest-notes">` の直前に、次を足す。

```tsx
{popularPosts.length > 0 && (
  <section aria-labelledby="popular-posts" className={css({ marginBlockEnd: "48" })}>
    <h2 id="popular-posts" className={css({ textStyle: "heading.2", marginBlockEnd: "8" })}>
      よく読まれている記事
    </h2>
    <p className={css({ color: "fg.muted", marginBlockEnd: "16" })}>
      直近30日間に多く読まれた順です。
    </p>
    <ol className={css({ display: "flex", flexDirection: "column", gap: "16" })}>
      {popularPosts.map(({ slug, frontmatter }) => (
        <li key={slug}>
          <PostCard slug={slug} headingLevel="h3" {...frontmatter} />
        </li>
      ))}
    </ol>
  </section>
)}
<section aria-labelledby="latest-notes">
```

**なぜ** — `popularPosts.length > 0 &&` で、1本も取れなかったときは見出しごと出さない。見出しだけが残って中身が空だと、読者は壊れたページだと思う。並びは `<ol>` にする（比較「順位の並びをどの要素で表すか」）。見出しの直後の1文は、何を基準にした順位かを伝える（周辺知識「a11y の解説」）。

完成した `app/page.tsx` は次のとおり。

```tsx
import path from "node:path";
import { Metadata } from "next";
import { cacheLife } from "next/cache";
import { createNoteReader, createPostReader } from "../lib/createPostReader";
import { fetchPopularPaths } from "../lib/fetchPopularPaths";
import { feedAlternateTypes, SITE_NAME, SITE_URL, siteOpenGraph } from "../lib/siteMetadata";
import { css } from "../styled-system/css";
import { AppLink } from "./_components/app-link";
import { linkStyle } from "./_components/style/link";
import { NoteCard } from "./_components/note-card";
import { PageContainer } from "./_components/page-container";
import { PostCard } from "./_components/post-card";
import Image from "next/image";
import avatar from "./_assets/avatar.png";

const LATEST_COUNT = 3;
const POPULAR_COUNT = 3;
const postReader = createPostReader(path.join(process.cwd(), "content"));
const noteReader = createNoteReader(path.join(process.cwd(), "content", "notes"));

type PostSummary = Awaited<ReturnType<typeof postReader.getAllPosts>>[number];

async function getPopularPosts(allPosts: PostSummary[]) {
  const apiToken = process.env.CF_API_TOKEN;
  const accountId = process.env.CF_ACCOUNT_ID;
  if (!apiToken || !accountId) return [];

  try {
    const paths = await fetchPopularPaths({
      apiToken,
      accountId,
      host: new URL(SITE_URL).host,
      pathPattern: "/posts/%",
      days: 30,
      // 下書きに戻した記事や、名前を変える前のパスも返ってくる。3件ちょうどで頼むと足りなくなる
      limit: 10,
    });
    return paths
      .flatMap(({ path }) => {
        const post = allPosts.find(({ slug }) => `/posts/${slug}` === path);
        return post ? [post] : [];
      })
      .slice(0, POPULAR_COUNT);
  } catch (error) {
    // 投げ直すと、解析の API が止まっただけでビルドが落ち、記事の公開まで止まる
    console.error("よく読まれている記事を取得できませんでした", error);
    return [];
  }
}

export const metadata: Metadata = {
  alternates: { canonical: "/", types: feedAlternateTypes },
  openGraph: { ...siteOpenGraph, type: "website", url: "/" },
};

export default async function Home() {
  "use cache";
  cacheLife("hours");

  const allPosts = await postReader.getAllPosts();
  const posts = allPosts.slice(0, LATEST_COUNT);
  const popularPosts = await getPopularPosts(allPosts);
  const latestNotes = (await noteReader.getAllPosts()).slice(0, LATEST_COUNT);
  const notes = await Promise.all(
    latestNotes.map(async ({ slug }) => ({
      slug,
      note: await noteReader.getPost(slug),
    })),
  );

  return (
    <PageContainer>
      <header
        className={css({
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "16",
          marginBlockEnd: "48",
        })}
      >
        <Image
          src={avatar}
          // アバターは読み上げる必要ないのでaltはあえて空文字にする
          alt=""
          width={96}
          height={96}
          placeholder="blur"
          className={css({ borderRadius: "full" })}
        />
        <div>
          <h1 className={css({ textStyle: "heading.1" })}>{SITE_NAME}</h1>
          <p>フロントエンドを中心に技術的な記事を投稿しています。</p>
        </div>
      </header>
      <section aria-labelledby="latest-posts" className={css({ marginBlockEnd: "48" })}>
        <h2 id="latest-posts" className={css({ textStyle: "heading.2", marginBlockEnd: "16" })}>
          最新の記事
        </h2>
        <ul
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "16",
          })}
        >
          {posts.map(({ slug, frontmatter }) => (
            <li key={slug}>
              <PostCard slug={slug} headingLevel="h3" {...frontmatter} />
            </li>
          ))}
        </ul>
        <p className={css({ marginBlockStart: "16" })}>
          <AppLink href="/posts" className={linkStyle}>
            記事をすべて見る
          </AppLink>
        </p>
      </section>
      {popularPosts.length > 0 && (
        <section aria-labelledby="popular-posts" className={css({ marginBlockEnd: "48" })}>
          <h2 id="popular-posts" className={css({ textStyle: "heading.2", marginBlockEnd: "8" })}>
            よく読まれている記事
          </h2>
          <p className={css({ color: "fg.muted", marginBlockEnd: "16" })}>
            直近30日間に多く読まれた順です。
          </p>
          <ol className={css({ display: "flex", flexDirection: "column", gap: "16" })}>
            {popularPosts.map(({ slug, frontmatter }) => (
              <li key={slug}>
                <PostCard slug={slug} headingLevel="h3" {...frontmatter} />
              </li>
            ))}
          </ol>
        </section>
      )}
      <section aria-labelledby="latest-notes">
        <h2 id="latest-notes" className={css({ textStyle: "heading.2", marginBlockEnd: "16" })}>
          最新のふせん
        </h2>
        <ul
          className={css({
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 16rem), 1fr))",
            gap: "16",
          })}
        >
          {notes.map(({ slug, note }) =>
            note ? (
              <li key={slug}>
                <NoteCard
                  slug={slug}
                  title={note.frontmatter.title}
                  date={note.frontmatter.date}
                  headingLevel="h3"
                >
                  <note.Content />
                </NoteCard>
              </li>
            ) : null,
          )}
        </ul>
        <p className={css({ marginBlockStart: "16" })}>
          <AppLink href="/notes" className={linkStyle}>
            ふせんをすべて見る
          </AppLink>
        </p>
      </section>
    </PageContainer>
  );
}
```

#### 4-f：動かす

開発サーバーを起動し、ブラウザで http://localhost:3000 を開く。

```bash
bun run d
```

「最新の記事」の下に「よく読まれている記事」の見出しがあり、記事カードが3枚並んでいれば成功。偽物の応答で確かめたときは、上から「品質を理解する」「ナビゲーションはどうやってテストするのか」「AIに書かせたそのテスト意味ありそ？」の順になった（実測）。`/posts/blog` は出ていない。

本番と同じ形でビルドし、キャッシュの設定も確かめる。開発サーバーは Ctrl + C で止めておく。

```bash
bun run b
```

期待される出力（抜粋）:

```
Route (app)                                                               Revalidate  Expire
┌ ○ /                                                                             1h      1d
```

`/` の行の `1h` と `1d` が `cacheLife("hours")` の中身で、1時間たったら作り直し（Revalidate）、1日アクセスがなければ捨てる（Expire）という意味になる。ほかのページは既定の `15m` のままだ。

**なぜ** — `bun run b` の中で、Next.js はトップページの HTML を作るために Cloudflare に1回問い合わせる。`.env.local` は `next build` でも読まれる。読者が来たときには、この HTML を返すだけで、Cloudflare には問い合わせない。

---

### 手順 5：この回の本題。キャッシュを外し、Next.js にビルドを止められる

`Home` の冒頭から、次の2行を消す。

```tsx
"use cache";
cacheLife("hours");
```

ビルドする。

```bash
bun run b
```

ビルドが止まる。期待される出力（抜粋）:

```
Error: Route "/": Next.js encountered uncached or runtime data during prerendering.
`fetch(...)`, `cookies()`, `headers()`, `params`, `searchParams`, or `connection()` accessed outside of `<Suspense>` prevents the route from being prerendered, blocking the page load and leading to a slower user experience.
Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [cache] For uncached data (`fetch`, database calls): cache the access with `"use cache"` (does not apply to `connection()`)
  - [block] Set `export const instant = false` to allow a blocking route
```

**なぜ止まるのか** — Next.js はビルドのとき、ページを先に HTML にしておこうとする（プリレンダリング）。キャッシュの指示がない `fetch` は「毎回取るもの」として扱われ、ビルドの時点では中身を決められない。Cache Components では、Next.js はここで黙って毎回取る形にはせず、どうするかを書き手に決めさせる。エラーに並んだ3つが選択肢になる。

| 選択肢     | すること                                                | この回で採らなかった理由、採った理由                  |
| ---------- | ------------------------------------------------------- | ----------------------------------------------------- |
| `[stream]` | `<Suspense>` で囲み、その部分だけアクセスのたびに取る   | 順位は全員に同じで、毎回取る必要がない                |
| `[cache]`  | `"use cache"` で作り置きにする                          | 採った。1時間ごとに作り直せば十分                     |
| `[block]`  | `export const instant = false` で、ページ全体を毎回作る | トップページ全体が、Cloudflare の応答を待つことになる |

出力の上のほうには「よく読まれている記事を取得できませんでした Error: During prerendering, fetch() rejects when the prerender is complete.」という行も出る（実測）。Next.js がビルド中に、キャッシュされていない `fetch` を途中で打ち切り、それを 4-c の `catch` が受け止めて書いた行だ。`catch` で受け止めても、Next.js はビルドを止める。キャッシュのし忘れは、`try` で囲んでも隠せない。

この一点が分かると、この先で外のデータを使うときの考え方がそろう。

- 記事に「いいね」の数を出す → 全員に同じで少し古くてよいなら `[cache]`
- ログインした人の名前を出す → 人ごとに違うので `[stream]`
- 外の API の数字を出す → まず「何分古くてよいか」を決め、それを `cacheLife` に書く

確かめたら、消した2行を元の場所に戻す。

---

### 手順 6：トークンを壊しても、トップページが出ることを確かめる

`.env.local` を開き、`CF_API_TOKEN=` の値の末尾に `x` を1文字足して保存する。ビルドする。

```bash
bun run b
```

ビルドは最後まで通り、途中に次の形の行が出る。

```
よく読まれている記事を取得できませんでした Error: Cloudflare の API ...
```

`Cloudflare の API` のあとに続く文は、Cloudflare が HTTP のエラーで返すか、`errors` で返すかによって変わる。どちらになるかは未確認。偽物の応答で `errors` を返したときは、ビルドが通り、トップページから節が消えた（実測）。

本番の形で起動し、http://localhost:3000 を開く。

```bash
bun run s
```

「最新の記事」と「最新のふせん」は出ていて、「よく読まれている記事」の節だけがないことを確かめる。

**なぜ** — 順位はトップページの飾りの部分で、なくてもページの役目は果たせる。トークンが切れた日や Cloudflare が止まった日に、記事の公開まで止まらないようにしている。代わりに、壊れたことは画面からは分からない。Vercel では、デプロイのログ（Build Logs）に同じ行が出る。

確かめたら、サーバーを Ctrl + C で止め、`.env.local` の `x` を消して保存する。

---

### 手順 7：Vercel に環境変数を足す

Vercel のダッシュボードでこのプロジェクトを開き、1-12 で `UMAMI_WEBSITE_ID` を入れたのと同じ環境変数の画面で、次の2つを足す。

| Key             | Value                 | 環境                  |
| --------------- | --------------------- | --------------------- |
| `CF_API_TOKEN`  | `.env.local` と同じ値 | Production と Preview |
| `CF_ACCOUNT_ID` | `.env.local` と同じ値 | Production と Preview |

**なぜ** — `.env.local` は `.gitignore` で除外していて、Vercel には届かない。Vercel のビルドでも順位を取るには、同じ値を Vercel 側に入れる。Preview にも入れるのは、`dev` に push したときのプレビューで節を確かめるため（確認事項「Vercel のどの環境に入れるか」）。環境変数は、入れたあとのビルドから効く。先に入れておけば、このあとの push で作られるプレビューに節が出る。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                                  | 原因と対処                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error: Cloudflare の API の応答が想定と違う形です`                                   | 手順 3 の `count: v.string(),` を戻し忘れている。戻しても出るなら、Cloudflare の応答の形が変わった。`× ` と `→ at` の行で、どの項目がどう違うかを見る                                                           |
| `Cloudflare の API がエラーを返しました:` に続く文                                    | トークンか Account ID が違う、またはトークンに「Account Analytics: Read」の権限がない。`.env.local` の値を見直す                                                                                                |
| `Cloudflare の API が 400 を返しました` のように数字が出る                            | 上と同じ。数字が 401 か 403 ならトークンの誤り                                                                                                                                                                  |
| `Error: Route "/": Next.js encountered uncached or runtime data during prerendering.` | 手順 5 で消した `"use cache";` と `cacheLife("hours");` を戻し忘れている                                                                                                                                        |
| エラーは出ないのに節が出ない                                                          | 環境変数が読まれていない。`.env.local` の名前の綴りを見る。`bun run d` は起動したときに `.env.local` を読むので、書き換えたら起動し直す。Vercel では、環境変数を入れる前のビルドには節が出ない                  |
| ビルドし直しても順位が変わらない、または節が消えたまま戻らない                        | 同じ問い合わせへの応答は `.next/cache/fetch-cache` に15分残り、次のビルドで使い回される。HTTP 200 で返った `errors` の応答も同じように残る（どちらも実測。保存期間は 900 秒だった）。15分待ってからビルドし直す |
| カードが3枚より少ない                                                                 | Cloudflare から取った10件のうち、公開中の記事が3本に満たない。4-c の `limit` を増やす                                                                                                                           |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] `bun run d` で http://localhost:3000 を開くと、「最新の記事」と「最新のふせん」の間に「よく読まれている記事」の見出しと、記事カードが3枚並ぶ
- [ ] 3枚の順番が、手順 2 の出力から公開中でない記事（`/posts/blog` など）を除いた上位3本と同じになっている
- [ ] `bun run b` の Route の表で、`/` の行の Revalidate が `1h`、Expire が `1d` になっている
- [ ] 手順 6 でトークンを壊すと、ビルドは通り、ログに「よく読まれている記事を取得できませんでした」が出て、`bun run s` のトップページから節だけが消える。トークンを戻すと節が戻る
- [ ] ブラウザの開発者ツールの Network タブで、トップページを開いたときに `api.cloudflare.com` への通信が1件もない
- [ ] Safari の VoiceOver で見出しの一覧（VO + U のローター）を開くと、「よく読まれている記事」が見出しとして並ぶ。カードの並びがリストとして読まれたかどうかを、この下に書き残す
- [ ] Safari の幅 320px でも、カードの折り返しと余白が「最新の記事」と同じに見える
- [ ] Vercel の Production と Preview に `CF_API_TOKEN` と `CF_ACCOUNT_ID` が入り、push したあとのプレビューのトップページに節が出る
- [ ] 静的検証とテストが通り、push している

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] GraphQL の問い合わせ文と値を、変数で分けて送る理由を自分の言葉で説明できる
- [ ] `response.json()` の結果を valibot で検品しないと、どこで何が困るかを説明できる
- [ ] Cache Components で外からデータを取るときに Next.js が示す3つの選択肢（stream・cache・block）と、この回で cache を選んだ理由を説明できる
- [ ] Cloudflare の回数が10の倍数になる理由と、それでも順位なら使える理由を説明できる
- [ ] トークンがブラウザに渡らない理由を説明できる

## 参考

- Cloudflare, GraphQL Analytics API: https://developers.cloudflare.com/analytics/graphql-api/
- Cloudflare, GraphQL の絞り込み（`like` と `%`）: https://developers.cloudflare.com/analytics/graphql-api/features/filtering/
- Cloudflare, GraphQL の並べ替え: https://developers.cloudflare.com/analytics/graphql-api/features/sorting/
- Cloudflare, GraphQL Analytics API の上限: https://developers.cloudflare.com/analytics/graphql-api/limits/
- Cloudflare, API トークンの作り方: https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/
- Cloudflare, Web Analytics の FAQ（間引きと保存期間）: https://developers.cloudflare.com/web-analytics/faq/
- Next.js, `cacheLife`: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cacheLife.md`
- Next.js, `use cache`: `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-cache.md`
- Next.js, 環境変数: `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`
- GraphQL, Variables: https://graphql.org/learn/queries/#variables
- Bun, Environment variables: https://bun.com/docs/runtime/environment-variables
- Umami の料金（API access）: https://umami.is/pricing
- HTML Standard, The ol element: https://html.spec.whatwg.org/multipage/grouping-content.html#the-ol-element
- Scott O'Hara, "Fixing" Lists: https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html
- WebAIM, Screen Reader User Survey #10: https://webaim.org/projects/screenreadersurvey10/
