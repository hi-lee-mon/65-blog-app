# 4-5: 記事の末尾に X の共有リンクを置き、関連記事は本文ではなく front matter の slug から並べる

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）の 4-5「記事の末尾に修正の提案と関連記事を置く」を、本人の依頼（2026-12-13）で「X の共有と関連記事」に組み替えた。修正の提案はあとの回に回す
- ADR: `docs/adr/20261213-1403-share-and-related-posts.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

2026-12-13 の依頼6件を、4枚の新しいチケットと、作成済みの 4-3c に振り分けた。どの回も別の場所を触るので、どの順に進めてもよい（4枚の最終形を1つの複製に重ねて、ぶつからないことを確かめた）。関連記事のカードは記事カード（`PostCard`）をそのまま使うので、4-2b を先に終えていれば、関連記事のカードも全体を押せるようになる。

| Step | 内容                                                               | 進捗           |
| ---- | ------------------------------------------------------------------ | -------------- |
| 4-2b | 記事のカードのどこを押しても記事が開くようにする                   | □□□            |
| 4-3c | 記事の見出し全体を、その節へのリンクにする（作成済み）             | □□□            |
| 4-3e | 目次で、いま読んでいる節を示す                                     | □□□            |
| 4-5  | 記事の末尾に X の共有リンクと、front matter で選んだ関連記事を置く | □□□ ← いまここ |
| 4-8  | 配色を「端末に合わせる・ライト・ダーク」から選べるようにする       | □□□            |

この回で扱わないもの: 修正の提案（GitHub の原稿へのリンク）、X 以外の共有先、Zenn と Qiita に配る原稿での関連記事の扱い、関連記事をタグから自動で選ぶこと。

## なぜこれをやるか

いまの記事には、読み終えたあとの行き先が2つ欠けている。

1つは共有だ。記事を X で紹介したい読者は、アドレスバーの URL をコピーし、X を開き、題を打ち直す。記事の最後に共有のリンクがあれば、押すだけで題と URL が入った投稿の画面が開く。

もう1つは関連記事だ。今は12本の記事の本文の最後に、`## 次に読む` という節を手で書いている。本文の一部なので、リンク先の記事の題が変わっても気づけず、まだ書いていない記事は `[wip:仮の題]` のような仮のリンクのまま残る。front matter（原稿の先頭の `---` で囲まれた設定の欄）に slug だけを書けば、題や説明は相手の記事から取ってくるので、題を変えても書き直さなくてよい。書き間違えた slug は、ビルドの時点でエラーにできる。

この回で学ぶことは2つある。1つは、`URLSearchParams` で外のサービスに渡す URL を安全に組み立てること。もう1つは、原稿の設定（front matter）を valibot で検品し、「ほかの記事を指している」という原稿どうしの関係まで、ビルドの時点で確かめることだ。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  subgraph build["ビルド時（Node.js）"]
    MDX["content/*.mdx<br/>front matter の related"]
    READER["lib/createPostReader.ts<br/>valibot で検品<br/>getRelatedPosts で相手を探す"]
    PAGE["app/posts/[slug]/page.tsx"]
  end
  subgraph html["できあがる記事ページ"]
    ART["article<br/>本文 → footer（X で共有）"]
    REL["section（関連記事）<br/>PostCard を並べる"]
  end
  X["x.com/intent/tweet<br/>投稿の画面"]
  MDX --> READER --> PAGE
  PAGE --> ART
  PAGE --> REL
  ART -->|"読者が押す"| X
```

図から分かること:

- 関連記事はビルドの時点で front matter の slug から相手の記事を探して並べる。相手が見つからなければビルドが止まるので、壊れたリンクが公開されることはない
- 共有のリンクは記事（`article`）の最後に、関連記事は記事の外の後ろに置く。共有は「この記事について」の操作で、関連記事は「次にどこへ行くか」の案内だからだ
- X へは、読者が押したときに初めて移る。ページを開いただけでは X に何も送らない

### 用語

| 用語               | たとえ                                                   | 正確な意味                                                                                | この回での出番 |
| ------------------ | -------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------- |
| Web Intent         | 宛名と本文を書き込んだ状態で渡す、はがきの下書き         | 決まった形の URL を開くと、中身を入れた状態で X の投稿の画面が開く仕組み                  | 手順 1、2      |
| クエリ文字列       | 注文票の「品名=○○、数=△」の欄                            | URL の `?` より後ろの `名前=値&名前=値` の部分                                            | 手順 2         |
| URL エンコード     | 封筒に入れられない形の荷物を、決まった梱包に包み直すこと | URL に直接書けない文字（日本語、`?`、`&` など）を `%E3%81%AA` のような形に置き換えること  | 手順 2         |
| `URLSearchParams`  | クエリ文字列を組み立てる専用の道具                       | 名前と値の組を渡すと、エンコードしたクエリ文字列を作るブラウザと Node.js の組み込みの機能 | 手順 1、2      |
| front matter       | 原稿の表紙。題名や日付を書く欄                           | MDX の先頭の `---` で囲まれた YAML の設定。`vfile-matter` が読み取る                      | 手順 4、7      |
| YAML の配列        | 箇条書きのメモ                                           | `- 値` を行ごとに並べると、値の一覧（配列）として読まれる                                 | 手順 4、7      |
| valibot のスキーマ | 荷物の検品表                                             | 値の形（文字列か、何文字までか、どんな文字か）を書いた決まり。合わない値はエラーにする    | 手順 3         |
| `useId`            | 席の番号札。同じ部屋で重ならない番号を配る               | React が、1つのページの中で重ならない `id` を作るフック                                   | 手順 6         |

### 設計の考え方

関連記事を front matter に移すと、「何を並べるか」と「どう見せるか」が分かれる。原稿に書くのは相手の slug だけで、題・説明・タグ・日付は相手の記事の front matter から取る。記事の題を変えたとき、それを関連記事に挙げているほかの記事を書き直さなくてよい。

引き換えに、原稿どうしの関係を確かめる仕事がコードに移る。本文の Markdown のリンクなら、相手がなくてもビルドは通り、押して 404 になって初めて気づく。front matter の slug は、ビルドのときに `getRelatedPosts` で相手を探すので、見つからなければその場で止められる。valibot が確かめるのは「slug の形をしているか」（英小文字・数字・ハイフンだけか）までで、「その記事があるか」は別の記事を読まないと分からない。だから検品を2段に分けている。

共有のリンクは X の Web Intent の URL を `a` で開くだけにする。X が配っている共有ボタンの部品（JavaScript）は読み込まない。外部のスクリプトを読み込むと、ページを開いただけで読者のブラウザが X のサーバーに接続する。このサイトは `/privacy` で送っている情報を書いているので、増やすならそこも書き直すことになる。

### ベストプラクティス

X の公式ドキュメントは、投稿の画面を開く URL を `https://x.com/intent/tweet` とし、`text`（本文）と `url`（共有する URL）をクエリ文字列で渡す形を示している。値は URL エンコードし、本文・ハッシュタグ・URL を合わせて 280 文字に収めるよう書いている（出典: [X for Websites: Web Intent](https://docs.x.com/x-for-websites/post-button/guides/web-intent)、2026-12-13 確認）。新しいタブで開くかどうかは書いていない。

このリポジトリでは、URL エンコードを手で書かず `URLSearchParams` に任せる。記事の題には `？` や `！` が入り、手で `encodeURIComponent` を呼び分けると漏れが出やすい。リンクは同じタブで開く。フッターの X のリンクも同じタブで開いており、読者はブラウザの「戻る」で記事に戻れる。

### 比較（共有の作り）

**決めること:** 記事の最後に、X で共有する入口を置く。どの仕組みで X の投稿の画面を開くかを選ぶ。

#### X の Web Intent の URL を `a` で開く（この回で採る）

- **何をするものか:** `https://x.com/intent/tweet?text=題&url=記事の URL` へのリンクを置く。押すと、題と URL が入った投稿の画面が開く
- **なぜ候補になるのか:** X の公式ドキュメントが示す方法。JavaScript も外部のスクリプトも要らない
- **使う場面:** 共有先が決まっていて、サーバーコンポーネントのまま済ませたいとき
- **避ける場面:** 共有先を読者に選ばせたいとき。X 以外にも送りたい読者には、別のリンクを並べることになる
- **今回の判断:** 採る。依頼は X の共有で、記事ページはサーバーコンポーネントのまま、`/privacy` の書き直しも要らない
- **判断が変わる条件:** 共有先を3つ以上並べたくなったら、下の Web Share API を検討する

#### Web Share API（`navigator.share`）で端末の共有メニューを開く（採らない）

- **何をするものか:** スマートフォンの「共有」ボタンと同じメニューを開き、読者が LINE やメールなどの送り先を選ぶ
- **なぜ候補になるのか:** ブラウザの標準の機能で、送り先を選べる。MDN が使い方を説明している
- **使う場面:** スマートフォンで読まれることが多く、送り先を限らないとき
- **避ける場面:** 対応していないブラウザがある場面。ブラウザによって対応が違い（MDN の互換性の表）、対応していなければ別の入口を用意する必要がある。押したときに動く JavaScript が要るので、部品がクライアントコンポーネントになる
- **今回の判断:** 採らない。依頼は X への共有で、送り先を選ばせる必要がない
- **判断が変わる条件:** 「LINE でも送りたい」のように、X 以外の送り先を求められたら、対応しているブラウザでだけ出す形で足す

#### X 公式の共有ボタンの部品（`widgets.js`）を読み込む（採らない）

- **何をするものか:** X が配っている JavaScript を読み込み、X のロゴ付きのボタンを描かせる
- **なぜ候補になるのか:** X の公式ドキュメントが「Post button」として紹介している
- **使う場面:** X の見た目そのままのボタンを置きたいとき
- **避ける場面:** 外部のスクリプトを増やしたくないとき。ページを開いただけで読者のブラウザが X に接続する
- **今回の判断:** 採らない。このサイトは解析のスクリプトも最小限にしており、送る情報を `/privacy` に書いている
- **判断が変わる条件:** なし。見た目が欲しいだけなら、この回のようにロゴの SVG を自分で置ける

**見分け方:**

| 状況                                                           | 選ぶ案                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------- |
| 共有先が1つに決まっている                                      | Web Intent の URL                                       |
| 送り先を読者に選ばせたい                                       | Web Share API（対応しないブラウザ向けの入口も用意する） |
| 外部のスクリプトを読み込んでよく、公式の見た目そのままにしたい | 公式の部品                                              |

### 比較（関連記事の決め方）

**決めること:** 12本の記事の本文の最後に `## 次に読む` を手で書いている。どこで、どう関連記事を決めるかを選ぶ。

#### front matter に slug を並べる（この回で採る）

- **何をするものか:** `related:` に相手の slug を並べ、ページは相手の記事の題・説明・タグをカードで出す
- **なぜ候補になるのか:** 本人の依頼。並べる記事は書き手が選び、見せ方はコードが受け持つ
- **使う場面:** 記事の数が数十本で、書き手が関連を選びたいとき
- **避ける場面:** 記事が数百本を超え、手で選ぶのが追いつかないとき
- **今回の判断:** 採る。13本の記事は同じ連載（テストと品質）で、書き手が読む順番を考えて選んでいる
- **判断が変わる条件:** 記事が増えて選ぶ手間が負担になったら、タグからの自動の候補を足し、front matter で上書きできる形にする

#### 本文に `## 次に読む` を書く（今の形。採らない）

- **何をするものか:** Markdown のリンクと、記事ごとの一言の説明を本文に書く
- **なぜ候補になるのか:** 何も作らなくてよく、関連の理由を記事ごとに一言で書ける。Zenn や Qiita に配っても、そのまま読める
- **使う場面:** 関連の理由（「この記事の前提になる」など）を記事ごとに書き分けたいとき
- **避ける場面:** 相手の題を変えることがあるとき。リンクの文字は書いた時点の題のまま残る。相手の slug を書き間違えても、ビルドは通る
- **今回の判断:** 採らない。本人が本文での管理をやめたいと依頼した
- **判断が変わる条件:** 一言の説明がないと関連の理由が伝わらない、と感じたら、front matter に説明の欄を足す

#### タグが重なる記事を自動で選ぶ（採らない）

- **何をするものか:** 同じタグを持つ記事を、日付の新しい順などで自動で並べる
- **なぜ候補になるのか:** 書き手が何もしなくても関連記事が出る。多くのブログの仕組みが備えている
- **使う場面:** 記事が多く、タグが細かく付いているとき
- **避ける場面:** タグが少数に偏っているとき。今は13本のうち12本が `test`、9本が `qa` を持ち、ほぼ全記事が並んでしまう
- **今回の判断:** 採らない。書き手が選んだ順番（前提になる記事、次に読む記事）が消える
- **判断が変わる条件:** タグを細かく付け直したら、手で選んでいない記事の代わりとして使える

**見分け方:**

| 状況                                 | 選ぶ案                                             |
| ------------------------------------ | -------------------------------------------------- |
| 書き手が読む順番まで選びたい         | front matter の slug                               |
| 記事ごとに関連の理由を一言で書きたい | 本文に書く（または front matter に説明の欄を足す） |
| 記事が多く、選ぶ手間をかけられない   | タグから自動                                       |

### a11y の解説

| 実装                                                 | 入れたとき、どう伝わるか                                                         | 入れないと、どうなるか                                                                                                                 | 誰が困るか                                                                                       | 根拠                                       |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| 共有を `a` にする（`button` にしない）               | 読み上げソフトは「X でシェアする、リンク」と読み、押すと別のページへ移ると分かる | `button` にすると「ボタン」と読まれ、押すとその場で何かが起きると期待される。実際はページが移るので、予想と違う                        | 読み上げソフトの人、キーボードの人（リンクは Enter、ボタンは Enter と Space で押すと覚えている） | WAI-ARIA APG の Link と Button の使い分け  |
| ロゴの `svg` に `aria-hidden="true"`                 | 読み上げは文字の「X でシェアする」だけになる                                     | ロゴに名前がないと、読み上げソフトによっては「画像」と余計に読まれる                                                                   | 読み上げソフトの人                                                                               | WCAG 1.1.1（飾りの画像は支援技術から外す） |
| 文字「X でシェアする」をロゴと並べる                 | ロゴを知らない人にも、何のリンクかが分かる                                       | ロゴだけだと、X のロゴを見慣れない人には意味が伝わらない。音声入力の人は、見えている文字を言ってリンクを押すので、文字がないと押せない | ロゴを見慣れない人、音声入力で操作する人                                                         | WCAG 2.5.3（ラベルを名前に含める）         |
| 関連記事を `aria-labelledby` 付きの `section` にする | 名前「関連記事」の区画（region）になり、読み上げソフトの区画の一覧から直接飛べる | 本文の後ろにある関連記事まで、見出しを1つずつたどって探すことになる                                                                    | 読み上げソフトで長い記事を読む人                                                                 | WAI-ARIA APG の Landmark Regions           |
| 関連記事のカードの見出しを `h3` にする               | 「関連記事」（`h2`）の下の項目として、見出しの一覧で入れ子に並ぶ                 | `h2` のままだと、関連記事のカードが記事の節と同じ深さに並び、どこまでが本文か分からない                                                | 見出しの一覧で記事の構成をつかむ人                                                               | WCAG 1.3.1（情報と関係性）                 |

読み上げの文言は VoiceOver では確かめていない（未確認）。

### 現時点のバージョン（2026-12-13 確認）

| パッケージ   | バージョン              | この回での扱い |
| ------------ | ----------------------- | -------------- |
| valibot      | 1.5.0                   | そのまま       |
| vfile-matter | 5.0.1                   | そのまま       |
| next         | 16.4.6（最新は 16.5.1） | そのまま       |
| react        | 19.3.1                  | そのまま       |

新しく入れるパッケージはない。X のロゴの形は simple-icons 16.40.0 の `icons/x.svg` から写した（SVG のデータは CC0。ロゴの商標は X が持つ）。

## 作業手順（全体の地図）

1. X の共有リンクの部品 `ShareOnX` を作り、記事の最後に置く
2. 共有リンクの URL がどうエンコードされるかを見る
3. front matter に `related` の欄を足し、相手の記事を探す `getRelatedPosts` を作る
4. `why-do-we-test.mdx` の「次に読む」を front matter へ移す
5. slug をわざと書き間違えて、ビルドの前に止まるのを見る（この回の本題）
6. 書き間違いを戻し、記事ページに関連記事を並べる
7. 残りの11本の「次に読む」を front matter へ移す

## 確認事項

- [ ] **共有の作り** 推奨案「X の Web Intent（`https://x.com/intent/tweet`）へのリンク」で作成。理由は、外部のスクリプトを読み込まず、サーバーコンポーネントのまま済むから（比較を参照）。ただし、送り先は X だけになる
- [ ] **共有リンクを開くタブ** 推奨案「同じタブで開く（`target="_blank"` を付けない）」で作成。理由は、フッターの X のリンクと動きがそろい、読者がブラウザの「戻る」で記事に戻れるから。ただし、投稿を終えた読者が記事に戻るには「戻る」を押す必要がある
- [ ] **共有の本文** 推奨案「記事の題と URL だけ。`via`（作者のアカウント）やハッシュタグは付けない」で作成。理由は、読者が自分の言葉を足しやすく、280 文字の上限にも余裕が残るから。ただし、作者は自分の記事が共有されたことに通知で気づけない
- [ ] **ロゴを置くか** 推奨案「X のロゴの SVG を文字の前に置き、`aria-hidden="true"` で読み上げから外す」で作成。理由は、共有の入口だと一目で分かるから。ただし、X がロゴを変えたら、SVG を手で差し替える必要がある
- [ ] **関連記事の書き方** 推奨案「front matter の `related` に slug を YAML の配列で並べる。書いた順に表示し、上限は5本」で作成。理由は、題や説明を相手の記事から取るので、題を変えても書き直さなくてよいから（比較を参照）。ただし、今の「次に読む」にある記事ごとの一言の説明は消え、カードには相手の記事の説明（`description`）が出る
- [ ] **存在しない slug の扱い** 推奨案「ビルドを止める」で作成。理由は、書き間違いや、消した記事への参照を公開前に見つけられるから。ただし、まだ書いていない記事（今の `[wip:仮の題]`）は `related` に書けない。公開したときに、関連させたい記事の `related` に足すことになる
- [ ] **今の仮のリンクの行き先** 推奨案「公開済みの記事へのリンクだけを移し、仮のリンクは消す。ただし、題から同じ記事だと判断できた2件は公開済みの記事に置き換える」で作成。理由は、`related` には公開済みの記事しか書けないから。ただし、仮のリンクが「次に書く記事」のメモになっていた場合、そのメモは原稿から消える。消える仮のリンクは手順 7 の表に並べてある
- [ ] **【スキルの書き換え】finalize-article の扱い** 推奨案「この回を完了したら、Claude が `.claude/skills/finalize-article/SKILL.md` の「次に読む」の仮のリンクを埋める手順を、front matter の `related` に slug を足す手順に書き換える」で作成。理由は、スキルが今の書き方（本文の「次に読む」）を前提にしており、そのままだと移した後の原稿と食い違うから。ただし、書き換えるまでは、記事を公開するときに `related` を手で足す必要がある
- [ ] **関連記事の区画** 推奨案「`aria-labelledby` で見出し「関連記事」から名前を付けた `section`（region）。見出しの `id` は `useId` で作り、部品 `RelatedPosts` に分ける」で作成。理由は、読み上げソフトの区画の一覧から直接飛べ、`id` を直接書いたときの markuplint の警告（`react/no-hard-code-id`）も出ないから。ただし、記事ページの区画が1つ増える。トップページは `id` を直接書いて警告を外しているので、書き方が2通りになる

## ハンズオン

出力は検証用に複製したリポジトリで実際に動かして写した（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / valibot 1.5.0）。記事ページの見た目（共有リンクが記事の最後にあること、関連記事の区画に3本のカードが並ぶこと）は、4つの回を重ねた本番ビルドを Playwright の Chromium で開いて確かめた。X の投稿の画面が実際に開くかは確かめていない（未確認。X へのログインが要る）。

---

### 準備：この回で何をするのか

前半（手順 1〜2）で共有のリンクを、後半（手順 3〜7）で関連記事を作る。後半は、まず仕組みを作って1本だけ移し、わざと壊して検品が効くことを確かめてから、残りの11本を移す。

#### 用意するもの

開発サーバーを起動し、ブラウザで `http://localhost:3000/posts/why-do-we-test` を開いておく。

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun run d
```

---

### 手順 1：X の共有リンクの部品を作り、記事の最後に置く

#### 1-a：部品を作る

`app/_components/share-on-x.tsx` を作り、次の内容にする。

```tsx
import { css } from "../../styled-system/css";

// X の公式ドキュメント（X for Websites の Web Intent）にある、投稿画面を開く入口
const X_INTENT_URL = "https://x.com/intent/tweet";

type ShareOnXProps = { title: string; url: string };

export function ShareOnX({ title, url }: ShareOnXProps) {
  // 題に「？」や「&」があっても URL が壊れないよう、URLSearchParams に符号化を任せる
  const params = new URLSearchParams({ text: title, url });

  return (
    <a
      href={`${X_INTENT_URL}?${params}`}
      className={css({
        display: "inline-flex",
        alignItems: "center",
        gap: "8",
        paddingInline: "16",
        paddingBlock: "8",
        borderWidth: "1",
        borderColor: "border.default",
        borderRadius: "full",
        _hover: { bg: "bg.surface" },
      })}
    >
      {/* ロゴは飾り。リンクの名前は後ろの文字で伝わるので、読み上げから外す */}
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
        <path
          fill="currentColor"
          d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"
        />
      </svg>
      X でシェアする
    </a>
  );
}
```

**なぜ** — 共有は「X の投稿の画面へ移る」ことなので、`button` ではなく `a` にする（周辺知識の「a11y の解説」）。`"use client"` を書いていないのは、押したときに動く JavaScript がなく、ただのリンクだからだ。ロゴの `path` は X のロゴの形を数字で書いたもので、`fill="currentColor"` で文字と同じ色になる。

#### 1-b：記事ページに置く

`app/posts/[slug]/page.tsx` で3か所を変える。

1か所目。`siteMetadata` の import に `SITE_URL` を足す。

```tsx
import { feedAlternateTypes, SITE_URL, siteOpenGraph } from "../../../lib/siteMetadata";
```

2か所目。`prose` の import の次の行に、`ShareOnX` の import を足す。

```tsx
import { prose } from "../../_components/style/prose";
import { ShareOnX } from "../../_components/share-on-x";
```

3か所目。本文（`<Content />`）を包む `div` の後ろ、`</article>` の前に `footer` を足す。

```tsx
  <div className={prose}>
    <Content />
  </div>
  {/* 読み終えたところで共有できるよう、本文のすぐ後ろに置く。article の中の footer はページのフッターにならない */}
  <footer
    className={css({
      marginBlockStart: "48",
      paddingBlockStart: "32",
      borderBlockStartWidth: "1",
      borderColor: "border.subtle",
    })}
  >
    <ShareOnX title={frontmatter.title} url={`${SITE_URL}/posts/${slug}`} />
  </footer>
</article>
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

ブラウザで記事の一番下までスクロールする。参考文献の後ろに線が引かれ、X のロゴと「X でシェアする」の文字のリンクが並ぶ。

**なぜ** — `footer` を `article` の中に置くと、「この記事の末尾の情報」という意味になる。ページ全体のフッター（コンテンツ情報のランドマーク）にはならない。URL は `SITE_URL` から組み立て、`https://www.65banseki.dev/posts/…` の本番の URL を渡す。開発サーバーで押しても、共有されるのは本番の URL だ。

---

### 手順 2：共有リンクの URL がどうエンコードされるかを見る

この手順では、コードは変えない。部品に題と URL を渡して、できあがる `href` を表示する。

```bash
bun -e 'import { ShareOnX } from "./app/_components/share-on-x"; import { renderToStaticMarkup } from "react-dom/server"; const html = renderToStaticMarkup(ShareOnX({ title: "なぜテストをするの？", url: "https://www.65banseki.dev/posts/why-do-we-test" })); console.log(html.match(/href="([^"]*)"/)[1]);'
```

期待される出力:

```
https://x.com/intent/tweet?text=%E3%81%AA%E3%81%9C%E3%83%86%E3%82%B9%E3%83%88%E3%82%92%E3%81%99%E3%82%8B%E3%81%AE%EF%BC%9F&amp;url=https%3A%2F%2Fwww.65banseki.dev%2Fposts%2Fwhy-do-we-test
```

**なぜ** — 題の「なぜテストをするの？」は `%E3%81%AA…` に、URL の `https://` は `https%3A%2F%2F` に置き換わっている。途中の `&amp;` は、HTML の属性の中で `&` を書くときの形だ。ブラウザは `&` として読むので、押したときに開く URL は `…%9F&url=https…` になる。URL の中では `?`・`&`・`=`・`/` が区切りの意味を持つので、値の中に同じ文字があると、どこまでが値なのかが分からなくなる。題に「&」が入った記事を共有すると、エンコードしなければ X は `&` の後ろを別の値と読む。

`URLSearchParams` に名前と値を渡せば、この置き換えを漏れなく行う。手で `"?text=" + title` とつなぐと、この置き換えを忘れやすい。

---

### 手順 3：front matter に `related` の欄を足し、相手を探す関数を作る

`lib/createPostReader.ts` で4か所を変える。

1か所目。`DESCRIPTION_MAX_LENGTH` の次に、上限の数を足す。

```ts
// 一覧のカードが長くなりすぎないよう、上限を決めておく
const DESCRIPTION_MAX_LENGTH = 120;
// 記事の末尾にカードを並べるので、スマートフォンで縦に長くなりすぎない数にする
const RELATED_MAX_LENGTH = 5;
```

2か所目。`PostFrontmatterSchema` の `description` の次に、`related` を足す。

```ts
  description: v.pipe(v.string(), v.nonEmpty(), v.maxLength(DESCRIPTION_MAX_LENGTH)),
  // 記事の末尾に出す関連記事の slug。書いた順に並べる。書かなければ空の配列になる
  related: v.optional(
    v.pipe(v.array(v.pipe(v.string(), v.regex(SLUG_PATTERN))), v.maxLength(RELATED_MAX_LENGTH)),
    [],
  ),
});
```

3か所目。`getPostsByTag` の前に、`getRelatedPosts` を足す。

```ts
// slug の書き間違いや、消した記事への参照を、ビルドの時点で止める
async function getRelatedPosts(slug: string, relatedSlugs: string[]) {
  const posts = await getAllPosts();
  return relatedSlugs.map((relatedSlug) => {
    const post = posts.find((candidate) => candidate.slug === relatedSlug);
    if (!post) {
      throw new Error(`${slug}.mdx の related にある「${relatedSlug}」の記事がありません`);
    }
    return post;
  });
}

async function getPostsByTag(tag: string) {
```

4か所目。最後の `return` に `getRelatedPosts` を足す。

```ts
return { getPost, getAllSlugs, getAllPosts, getAllTags, getPostsByTag, getRelatedPosts };
```

```bash
bun run tc
```

期待される出力（最後の行）:

```
✓ Types generated successfully
```

**なぜ** — `v.optional(…, [])` は「書かれていなければ空の配列にする」指定だ。13本すべてに `related` を書く前でもビルドが通り、ページのコードは「`related` は必ず配列」として書ける。`v.regex(SLUG_PATTERN)` で slug の形（英小文字・数字・ハイフン）だけを許す。

`getRelatedPosts` を `createPostReader.ts` に置くのは、原稿を読む処理を Next.js に依存させない決まりがあるからだ（`CLAUDE.md` の「守るべき制約」）。ページは結果を受け取って並べるだけにする。

---

### 手順 4：1本の記事の「次に読む」を front matter へ移す

`content/why-do-we-test.mdx` で2か所を変える。

1か所目。front matter の `tags:` の次に、`related:` を足す。今の「次に読む」にある、公開済みの3本の slug を同じ順で並べる。

```yaml
tags: [test, qa]

related:
  - understanding-quality
  - ai-tests-need-spec
  - unit-tests-for-sustainable-growth
```

2か所目。本文の最後にある `## 次に読む` から、`## 参考文献` の手前の空行までを消す。消すのは次の部分で、消したあとは、その前の段落の次に空行を1つはさんで `## 参考文献` が来る。

```mdx
## 次に読む

- [品質を理解する](/posts/understanding-quality)
  - テストで守る価値を、だれにとっての、どんな価値かから決める
- [AIに書かせたそのテスト意味ありそ？](/posts/ai-tests-need-spec)
  - 期待値を仕様から決めないと、実装が間違っていても落ちないテストになる
- [プロジェクトを成長させたいならテストを書こう](/posts/unit-tests-for-sustainable-growth)
  - 単体テストがプロジェクトの成長を持続可能にするしくみ
- [wip:良い単体テストの4本の柱]
  - 前と比べるテストに求める条件を、トレードオフとあわせて評価する
- [wip:テストは「バグがないこと」を証明できない]
  - テストで確かめられる範囲の限界
- [wip:リスクベースドテスト]
  - どこまで厚く確かめるかをリスクで決める
```

関連記事を取り出してみる。

```bash
bun -e 'import { createPostReader } from "./lib/createPostReader"; const reader = createPostReader("content"); const { frontmatter } = (await reader.getAllPosts()).find((post) => post.slug === "why-do-we-test"); for (const post of await reader.getRelatedPosts("why-do-we-test", frontmatter.related)) console.log(post.slug, "|", post.frontmatter.title);'
```

期待される出力:

```
understanding-quality | 品質を理解する
ai-tests-need-spec | AIに書かせたそのテスト意味ありそ？
unit-tests-for-sustainable-growth | プロジェクトを成長させたいならテストを書こう
```

**なぜ** — 配列を `related: [a, b, c]` と1行で書くこともできるが、slug は長いので、1行に並べると 100 文字を超えて読みにくい。oxfmt も長い1行を折り返す。`- slug` を行ごとに書けば、1本足すときの差分も1行で済む。

ブラウザの記事ページにはまだ関連記事は出ない。ページから `getRelatedPosts` を呼ぶのは手順 6 だ。

---

### 手順 5：この回の本題。slug をわざと書き間違えて、止まるのを見る

`content/why-do-we-test.mdx` の `related` の1行目を、`understanding-qualty`（`i` が抜けている）に書き換える。

```yaml
- understanding-qualty
```

手順 4 と同じコマンドを実行する。

```bash
bun -e 'import { createPostReader } from "./lib/createPostReader"; const reader = createPostReader("content"); const { frontmatter } = (await reader.getAllPosts()).find((post) => post.slug === "why-do-we-test"); for (const post of await reader.getRelatedPosts("why-do-we-test", frontmatter.related)) console.log(post.slug, "|", post.frontmatter.title);'
```

期待される出力（抜粋）:

```
error: why-do-we-test.mdx の related にある「understanding-qualty」の記事がありません
```

**なぜ** — `understanding-qualty` は slug の形としては正しいので、valibot の検品は通る。止めたのは `getRelatedPosts` で、13本の記事の中に `understanding-qualty.mdx` がないことを見つけた。

本文に Markdown のリンクで書いていたころは、同じ書き間違いをしてもビルドは通り、公開した記事のリンクが 404 になって初めて気づいた。front matter に移したことで、原稿どうしの関係（この記事はあの記事を指している）を、ビルドの時点で確かめられるようになった。この考え方は、ほかの欄にも使える。たとえばタグの一覧を別のファイルに決めておき、front matter のタグがその一覧にあるかを確かめれば、タグの書き間違いも止められる。

---

### 手順 6：書き間違いを戻し、記事ページに関連記事を並べる

#### 6-a：書き間違いを戻す

```yaml
- understanding-quality
```

#### 6-b：関連記事の部品を作る

`app/_components/related-posts.tsx` を作り、次の内容にする。

```tsx
import { useId, type ComponentProps } from "react";
import { css } from "../../styled-system/css";
import { PostCard } from "./post-card";

type RelatedPost = {
  slug: string;
  frontmatter: Omit<ComponentProps<typeof PostCard>, "slug" | "headingLevel">;
};

export function RelatedPosts({ posts }: { posts: RelatedPost[] }) {
  // 見出しの id を直接書くと、部品を2回使ったときに重複する。useId はページの中で重ならない id を作る
  const headingId = useId();

  if (posts.length === 0) return null;

  return (
    // 名前を付けた section は区画（region）になり、読み上げソフトの区画の一覧から飛べる
    <section aria-labelledby={headingId} className={css({ marginBlockStart: "64" })}>
      <h2 id={headingId} className={css({ textStyle: "heading.2", marginBlockEnd: "16" })}>
        関連記事
      </h2>
      <ul className={css({ display: "flex", flexDirection: "column", gap: "16" })}>
        {posts.map(({ slug, frontmatter }) => (
          <li key={slug}>
            <PostCard slug={slug} headingLevel="h3" {...frontmatter} />
          </li>
        ))}
      </ul>
    </section>
  );
}
```

**なぜ** — 見出しの `id` を `"related-posts"` のように直接書くと、markuplint が `react/no-hard-code-id`（id の直書き）の警告を出す。同じ部品を1ページに2回描くと `id` が重なるからだ。`useId` は React が重ならない `id` を配るフックで、サーバーコンポーネントでも使える。トップページは `async` の部品で `useId` を呼べないため、警告を外す設定にしている（ADR `20261201-1208-top-page-heading-ids.md`）。この部品は `async` ではないので、外さずに済む。

`frontmatter` の型を `ComponentProps<typeof PostCard>` から作るのは、`PostCard` が受け取る形が変わったとき、ここも一緒に変わるようにするためだ。

#### 6-c：記事ページから使う

`app/posts/[slug]/page.tsx` で4か所を変える。

1か所目。`ShareOnX` の import の次の行に、`RelatedPosts` の import を足す。

```tsx
import { ShareOnX } from "../../_components/share-on-x";
import { RelatedPosts } from "../../_components/related-posts";
```

2か所目。`createPostReader` から `getRelatedPosts` も受け取る。

```tsx
const { getAllSlugs, getPost, getRelatedPosts } = createPostReader(
  path.join(process.cwd(), "content"),
);
```

3か所目。`post` を分けて受け取る行の次で、関連記事を探す。

```tsx
const { frontmatter, Content, headings } = post;
const relatedPosts = await getRelatedPosts(slug, frontmatter.related);
```

4か所目。`</article>` の後ろに、関連記事の部品を置く。

```tsx
    <ShareOnX title={frontmatter.title} url={`${SITE_URL}/posts/${slug}`} />
  </footer>
</article>
<RelatedPosts posts={relatedPosts} />
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 62 files checked, 0 problems
```

ブラウザで `/posts/why-do-we-test` を開き直し、一番下までスクロールする。共有のリンクの下に「関連記事」の見出しがあり、3本のカードが並ぶ。カードの説明は、相手の記事の front matter の `description` だ。ほかの記事（たとえば `/posts/understanding-quality`）には、まだ何も出ない。

---

### 手順 7：残りの11本の「次に読む」を front matter へ移す

11本それぞれで、手順 4 と同じ2つのことをする。

1. front matter の `tags:` の次の行に空行を1つ入れ、`related:` と、下の表の slug を `  - slug` の形で1行ずつ足す
2. 本文の `## 次に読む` から、`## 参考文献` の手前までを消す。`parent-component-mobile-testing.mdx` には参考文献がないので、`## 次に読む` からファイルの最後までを消す

| 記事                                          | `related` に並べる slug（この順）                                                                                                   | 消える仮のリンク                                                                                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ai-tests-need-spec`                          | `understanding-quality`、`why-do-we-test`（※1）                                                                                     | `[wip:品質は要求から始まる]`                                                                                                                                                        |
| `find-test-gaps-with-quality-characteristics` | `understanding-quality`、`split-static-and-dynamic-testing`、`linters-formatters-and-review`、`find-test-gaps-with-test-viewpoints` | `[リンク: リスクベースドテスト]`                                                                                                                                                    |
| `find-test-gaps-with-test-viewpoints`         | `find-test-gaps-with-quality-characteristics`、`why-do-we-test`、`shift-left-to-find-spec-gaps`                                     | `[リンク: テスト観点の洗い出しと整理]`、`[リンク: 同値分割法と境界値分析]`                                                                                                          |
| `linters-formatters-and-review`               | `split-static-and-dynamic-testing`、`tests-type-checking-can-replace`、`shift-left-to-find-spec-gaps`                               | `[wip:lintでテストの代わりに規約を守る]`                                                                                                                                            |
| `parent-component-mobile-testing`             | `why-do-we-test`、`navigation-testing`                                                                                              | なし                                                                                                                                                                                |
| `shift-left-to-find-spec-gaps`                | `find-test-gaps-with-test-viewpoints`、`split-static-and-dynamic-testing`                                                           | `[リンク: BDDと振る舞いの仕様]`、`[リンク: 十分な品質でリリースし、すぐ直せるようにする]`                                                                                           |
| `split-static-and-dynamic-testing`            | `understanding-quality`、`tests-type-checking-can-replace`（※2）、`linters-formatters-and-review`、`shift-left-to-find-spec-gaps`   | `[wip:テスティングトロフィー]`                                                                                                                                                      |
| `tests-type-checking-can-replace`             | `split-static-and-dynamic-testing`、`linters-formatters-and-review`、`shift-left-to-find-spec-gaps`                                 | `[リンク: 同じ型の値を型で区別する(branded型)]`                                                                                                                                     |
| `understanding-quality`                       | `why-do-we-test`（※1）                                                                                                              | `[wip:静的テスト（型検査、lint、formatter）に何を任せるか]`（※3）、`[wip:テストで何を確かめるかは、入力と出力で決める]`、`[wip:リスクベースドテスト]`、`[wip:品質は要求から始まる]` |
| `unit-tests-for-sustainable-growth`           | `why-do-we-test`、`what-makes-a-unit-test`                                                                                          | `[リンク: 良い単体テストの4本の柱]`、`[リンク: コードの4象限]`                                                                                                                      |
| `what-makes-a-unit-test`                      | `unit-tests-for-sustainable-growth`                                                                                                 | `[リンク: 古典学派とロンドン学派]`、`[リンク: 良い単体テストの4本の柱]`、`[リンク: テストの独立性]`、`[リンク: 統合テストは何を確かめるのか]`                                       |

- ※1 仮のリンク `[wip:なぜテストをするのか（テストの目的は1つではない）]` を、公開済みの `why-do-we-test`（題「なぜテストをするの？」）と同じ記事と判断して置き換えた。題からの推測なので、違えば消す
- ※2 仮のリンク `[wip:「形か、中身か」から、型チェックに任せるものを決める]` を `tests-type-checking-can-replace` に置き換えた。`/release` のスキルの説明に、この仮のリンクがこの記事を指していたと書かれている
- ※3 `split-static-and-dynamic-testing`（題「テストを静的テストと動的テストに分けて開発を加速させる」）を指していた可能性がある。同じ記事なら `related` に足す

1本だけ、書いたあとの形を示す。`parent-component-mobile-testing.mdx` の front matter はこうなる。

```yaml
tags: [test, css]

related:
  - why-do-we-test
  - navigation-testing
```

11本を書き終えたら、全記事の関連記事を一覧にする。

```bash
grep -l "^## 次に読む" content/*.mdx || echo "「## 次に読む」の見出しは残っていない"
bun -e 'import { createPostReader } from "./lib/createPostReader"; const reader = createPostReader("content"); for (const { slug, frontmatter } of await reader.getAllPosts()) { const related = await reader.getRelatedPosts(slug, frontmatter.related); console.log(slug, "→", related.map((post) => post.slug).join(", ") || "（なし）"); }'
```

期待される出力:

```
「## 次に読む」の見出しは残っていない
shift-left-to-find-spec-gaps → find-test-gaps-with-test-viewpoints, split-static-and-dynamic-testing
what-makes-a-unit-test → unit-tests-for-sustainable-growth
unit-tests-for-sustainable-growth → why-do-we-test, what-makes-a-unit-test
find-test-gaps-with-test-viewpoints → find-test-gaps-with-quality-characteristics, why-do-we-test, shift-left-to-find-spec-gaps
find-test-gaps-with-quality-characteristics → understanding-quality, split-static-and-dynamic-testing, linters-formatters-and-review, find-test-gaps-with-test-viewpoints
parent-component-mobile-testing → why-do-we-test, navigation-testing
linters-formatters-and-review → split-static-and-dynamic-testing, tests-type-checking-can-replace, shift-left-to-find-spec-gaps
tests-type-checking-can-replace → split-static-and-dynamic-testing, linters-formatters-and-review, shift-left-to-find-spec-gaps
split-static-and-dynamic-testing → understanding-quality, tests-type-checking-can-replace, linters-formatters-and-review, shift-left-to-find-spec-gaps
why-do-we-test → understanding-quality, ai-tests-need-spec, unit-tests-for-sustainable-growth
ai-tests-need-spec → understanding-quality, why-do-we-test
navigation-testing → （なし）
understanding-quality → why-do-we-test
```

**なぜ** — 1行目の `grep` は、`## 次に読む` の見出しが残っている記事の名前を出す。何も残っていなければ `||` の後ろが動き、「残っていない」と表示される。2行目は、13本すべてで `getRelatedPosts` を呼ぶ。1本でも slug を書き間違えていれば、手順 5 と同じエラーで止まる。`navigation-testing` はもともと「次に読む」がなかったので「（なし）」になる。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                                    | 原因と対処                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `error: why-do-we-test.mdx の related にある「understanding-qualty」の記事がありません` | `related` の slug が、`content/` にある記事のファイル名と一致していない。手順 5 のエラーと同じ（実測）                                                       |
| `….mdx の frontmatter が正しくありません` で止まる                                      | `related` の slug に大文字や `_` が入っている、または6本以上並べている。英小文字・数字・ハイフンで、5本までにする（続きに出る valibot の説明の文面は未確認） |
| `bun run fc` が `content/….mdx` の整形のずれを出す                                      | `related: [a, b, c, d]` と1行で書き、100 文字を超えている。`- slug` の形で1行ずつ書く（実測）                                                                |
| `bun run l` が `warning: It is hard-coded (react/no-hard-code-id)` を出す               | 関連記事の見出しに `id="related-posts"` と直接書いている。`useId` で作る（実測。警告なので lint 自体は止まらない）                                           |
| 記事ページに関連記事が出ない                                                            | その記事の front matter に `related` がない。手順 7 の表を見直す                                                                                             |
| 共有のリンクを押すと、X のログインの画面が出る                                          | X にログインしていない。ログインすれば投稿の画面に進む（未確認）                                                                                             |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] `/posts/why-do-we-test` の一番下、参考文献の後ろに「X でシェアする」のリンクがあり、記事（`article`）の最後の要素になっている
- [ ] 共有のリンクの `href` が `https://x.com/intent/tweet?text=` で始まり、`url=` に本番の記事の URL がエンコードされて入っている
- [ ] 共有のリンクを押すと、X の投稿の画面に記事の題と URL が入っている（X にログインして確かめる）
- [ ] `/posts/why-do-we-test` の共有のリンクの下に「関連記事」の見出しと3本のカードが並び、カードの見出しが `h3` になっている
- [ ] 手順 7 のコマンドで「「## 次に読む」の見出しは残っていない」と表示され、13本すべての関連記事が一覧になる
- [ ] `related` の slug を1文字変えると、ビルドの前（手順 4 のコマンド）で記事の名前と slug を含むエラーが出る
- [ ] VoiceOver のローターの「ランドマーク」に「関連記事」が出る
- [ ] 静的検証とテストが通り、push している

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] `URLSearchParams` を使わずに題をつなぐと、題に `&` があったとき何が起きるかを説明できる
- [ ] slug の書き間違いを、valibot ではなく `getRelatedPosts` で見つける理由を説明できる
- [ ] 関連記事を front matter に移して、得たもの（題の変更に強い、書き間違いを止められる）と失ったもの（記事ごとの一言の説明、仮のリンク）を説明できる
- [ ] 共有を `button` ではなく `a` にする理由を説明できる

## 参考

- [X for Websites: Web Intent](https://docs.x.com/x-for-websites/post-button/guides/web-intent)
- [X for Websites: Parameter reference](https://docs.x.com/x-for-websites/post-button/guides/parameter-reference)
- [MDN「URLSearchParams」](https://developer.mozilla.org/ja/docs/Web/API/URLSearchParams)
- [MDN「Navigator.share()」](https://developer.mozilla.org/ja/docs/Web/API/Navigator/share)
- [valibot「optional」](https://valibot.dev/api/optional/)
- [React「useId」](https://ja.react.dev/reference/react/useId)
- [WAI-ARIA APG「Landmark Regions」](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/)
- [simple-icons（X のロゴの SVG）](https://github.com/simple-icons/simple-icons)
