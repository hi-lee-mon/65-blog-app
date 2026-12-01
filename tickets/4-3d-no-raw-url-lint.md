# 4-3d: URL をそのままリンクの文字にした原稿を、自作の markuplint ルールでコミット前に止める

- 起票日: 2026-12-01
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）に、4-3b、4-3c に続いて差し込む
- ADR: `docs/adr/20261201-0758-markuplint-no-raw-url-rule.md`（この回で決めたこと。状態は「提案」）
- ステータス: 完了

## 全体のどこか

4-0 のあとの改善の途中に、4-3b、4-3c に続けてもう1回を差し込む。番号は 4-3d だが、4-3c より先に進める（確認事項 9）。

| Step | 内容                                                     | 進捗           |
| ---- | -------------------------------------------------------- | -------------- |
| 4-1  | ヘッダーを短くし、固定して、スクロールで出し入れする     | ■■■ 完了       |
| 4-2  | 記事カードに説明とタグを足す                             | ■■■ 完了       |
| 4-3  | 記事の見出しを整え、目次を PC は右、スマホは冒頭に置く   | ■■■ 実装済み   |
| 4-3b | アクセス解析の説明を `/privacy` に書き、フッターから張る | ■■■ 完了       |
| 4-3c | 記事の見出し全体を、その節へのリンクにする               | □□□            |
| 4-3d | URL をそのままリンクの文字にした原稿を、lint で止める    | □□□ ← いまここ |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く           | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                   | □□□            |
| 4-6  | Mermaid の図を描く                                       | □□□            |
| 3-5b | 共有画像にアイコンとデザインを当てる                     | □□□            |

この回で扱わないもの: メールアドレスの自動リンク、JSX で書いた `<a>` が2回報告される markuplint の癖、規則の自動テスト、markuplint への不具合の報告。

## なぜこれをやるか

`849a48f` で公開した `/posts/understanding-quality` の参考文献に、URL をそのまま書いたリンクが2つあった。幅 320px のスマートフォンでは、長い URL が折り返されずに画面の外へはみ出し、横にスクロールしないと読めない。そのせいで、push の前の axe の検査も止まっている。読み上げソフトでは URL を1文字ずつ読むことがあり、最後まで聞いても行き先の名前が分からない。

この回ではまず記事のリンクを、題をリンクの文字にした `[題](URL)` の形に直す。そのうえで、同じ書き方をもう一度したときに、コミットの前に止まる規則を markuplint に足す。

飛ばすと、記事を書くたびに「URL をそのまま書かない」と思い出す必要が残る。思い出せなかった日に、同じ横スクロールと読み上げにくいリンクが、また公開される。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  MDX["原稿<br/>content/*.mdx"] --> MP["mdx-parser<br/>MDX を要素の木にする"]
  TSX["画面<br/>app/*.tsx"] --> JP["jsx-parser"]
  MP --> ML["markuplint<br/>木を歩いて規則を当てる"]
  JP --> ML
  ML --> STD["標準の規則<br/>recommended-react"]
  ML --> MY["自作の規則<br/>link-text/no-raw-url"]
  TSX --> OX["oxlint<br/>1-13 の自作ルール"]
  ML --> LH["lefthook<br/>コミットの前に流す"]
  OX --> LH
```

図から分かること:

- 自作の規則は、markuplint が MDX を「要素の木」に組み直したあとで動く。Markdown の `[題](URL)` も木の上では `<a>` という要素になっている
- 1-13 で作った oxlint の自作ルールは、TSX しか読めない。MDX を読めるのは markuplint なので、この回の規則は markuplint に足す
- lefthook はすでにコミットの前に markuplint を流している。設定に規則を足せば、それだけでコミットの前に止まるようになる

### 用語

| 用語                                  | たとえ                                       | 正確な意味                                                                                                                                   | この回での出番 |
| ------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| プラグイン                            | 検査係に渡す、追加の検査項目表               | markuplint に規則を足すファイル。`createPlugin` で作り、名前（`link-text`）が規則の名前の頭に付く                                            | 手順 3         |
| 規則（ルール）                        | 検査項目表の1行                              | `createRule` で作る。`verify` の中で要素の木を歩き、合わない要素を `report` で知らせる                                                       | 手順 3、4      |
| `walkOn`                              | 名簿の上から順に1人ずつ呼んで確かめる        | 要素の木のうち、指定した種類（`"Element"` なら要素）を1つずつ訪ねて関数を呼ぶ                                                                | 手順 3         |
| 自動リンク（GFM の autolink literal） | 電話番号を書くと勝手にリンクになるメモ帳     | GitHub Flavored Markdown の拡張。`https://` や `www.` で始まる文字列を、そのままリンクにする。このリポジトリは `remark-gfm` で有効にしている | 手順 1、3、6   |
| リンクの目的（WCAG 2.4.4）            | 道案内の看板に、行き先の地名が書いてあること | リンクの文字と、その周りの文から、リンクの行き先が分かること                                                                                 | a11y の解説    |

### 設計の考え方

#### 書き方の決まりを、人の注意ではなく道具で守る

「URL をそのままリンクの文字にしない」は、記事を書くたびに思い出す必要がある決まりである。思い出せなかった日に、読み上げで聞きにくいリンクと、スマートフォンでの横スクロールが公開される。今回の `/posts/understanding-quality` がまさにそうだった。1-13 で `canonical` の書き忘れを oxlint で止めたのと同じ考え方で、忘れてもコミットの前に道具が止める形にする。

#### パーサーの癖に合わせて、判定を決める

markuplint の規則は MDX をそのまま読むのではなく、mdx-parser が組み直した要素の木を見る。そのため、パーサーの癖がそのまま規則に響く。一時ディレクトリで試して、次の3つを確かめた（2026-12-01 実測、markuplint 5.5.0）。

| 書き方                                                   | 木の上の `<a>`                                            | 規則への影響           |
| -------------------------------------------------------- | --------------------------------------------------------- | ---------------------- |
| `[Example のページ](https://example.com/titled)`         | 文字は「Example のページ」                                | 正しく読める           |
| `[https://example.com/same](https://example.com/same)`   | 文字は `https://example.com/same`                         | 正しく読める           |
| `そのまま https://example.com/a-very-long-path を書く。` | 文字は「`https://example.com/a-very-long-path を書く。`」 | 文字に後ろの文まで入る |

3つ目があるので、「リンクの文字が `href` と同じか」では判定できない。後ろの文が混ざって、同じにならないからだ。「リンクの文字が `http://`・`https://`・`www.` のどれかで始まるか」で判定する（比較を参照）。

`www.` を入れたのは、すべての `<a>` を報告する試作の規則で、下書き `content/draft/umami.mdx` の「www.65banseki.devを追加。」がリンクになっていると分かったからだ（実測）。GFM の自動リンクは `www.` で始まる文字もリンクにする。書いた本人はリンクのつもりがなくても、公開すればリンクとして表示される。

ほかにも、癖が2つある。1つは、ファイルの最後がリストだと「閉じていない」と誤って報告すること。これは `aa9001c` で、MDX に限って規則を外して避けた。もう1つは、MDX の中に JSX で `<a href="…">https://…</a>` と書くと、同じリンクが2回報告され、「`a` の中に `a` がある」という誤ったエラーも出ること（実測）。原稿は Markdown の書き方でリンクを書いているので、この回では扱わない。

#### MDX では山かっこの自動リンクが使えない

Markdown には `<https://example.com>` という書き方もある。MDX では `<` が JSX の始まりと読まれるので、この書き方は構文エラーになる（実測: ``Unexpected character `/` (U+002F) before local name``）。そのため、規則で気にする必要はない。

#### 下書きには規則をかけない

`content/draft/` は、書きかけの原稿とメモの置き場所で、サイトには公開されない。メモには URL をそのまま貼ることも多く、そのたびにコミットが止まるのは不便である。下書きから `content/` へ移した時点で規則がかかるので、公開する前には必ず気づける。上の `umami.mdx` も公開し直すときに直せばよい。

### ベストプラクティス

W3C はリンクの目的を伝える方法として、行き先を説明する文字をリンクにすることを挙げている（出典: [G91: Providing link text that describes the purpose of a link](https://www.w3.org/WAI/WCAG22/Techniques/general/G91)）。大学のアクセシビリティの手引きでも、URL をリンクの文字にすると、読み上げソフトが「h、t、t、p、コロン…」と1文字ずつ読むことがあると説明している（出典: [Auburn University: Links](https://auburn.edu/administration/oacp/digital-accessibility/links.php)）。参考文献でも、URL より記事の題を使うよう勧めている（出典: [University of Washington: Links](https://www.washington.edu/accessibility/documents/links/)）。

一方で、`irs.gov` のように短く、見て分かる URL なら、そのまま書いてもよいとする手引きもある（出典: [Binghamton University](https://binghamton.teamdynamix.com/TDClient/45/Portal/KB/ArticleDet?ID=13387)）。このリポジトリでは規則を単純に保つため、例外を作らない。URL そのものを見せたい記事では `` `https://example.com` `` のようにコードとして書けばリンクにならず、規則にもかからない。

### 比較（どこで守るか）

**決めること:** 原稿の中の「URL をそのまま書いたリンク」を、どの道具で見つけて止めるか。原稿は MDX で、今は markuplint と、原稿を読み込む `lib/createPostReader.ts` の2つが MDX を読んでいる。

#### markuplint の自作の規則（この回で採る）

- **何をするものか:** markuplint にプラグインを足し、要素の木の `<a>` の文字を調べる規則を作る
- **なぜ候補になるのか:** markuplint は `createPlugin` と `createRule` で規則を足せるように作られている（`@markuplint/ml-core` の型定義で確認）。このリポジトリでは、すでに MDX と TSX を検査していて、lefthook にも入っている
- **使う場面:** HTML としての形（要素の入れ子、属性、文字）を見れば判定できる決まり
- **避ける場面:** Markdown の書き方そのもの（見出しの記号の数、リストの記号の種類など）を見たいとき。markuplint は要素の木しか見ないので、`*` と `-` のどちらでリストを書いたかは分からない
- **今回の判断:** 採る。判定に要るのは `<a>` の文字だけで、道具も増えない
- **判断が変わる条件:** mdx-parser の癖で、判定できない書き方が見つかったとき

#### remark-lint の `remark-lint-no-literal-urls`（採らない）

- **何をするものか:** Markdown を読む道具 remark に、そのまま書いた URL を見つける規則を足す
- **なぜ候補になるのか:** remark の公式の規則集にある規則で（4.0.1）、まさに「山かっこなしの URL」を見つけるために作られている。原稿を読み込む仕組みと同じ remark の仲間なので、MDX の読み方に癖がない
- **使う場面:** Markdown の書き方の決まりを、ほかにもいくつか守りたいとき。規則集にある規則を組み合わせて使える
- **避ける場面:** 道具を増やしたくないとき。remark-cli、remark-lint、remark-mdx、remark-gfm、規則の4〜5個の依存と、lefthook の仕事が1つ増える
- **今回の判断:** 採らない。`[https://…](https://…)` の形は見逃すので、結局は自作の規則が要る
- **判断が変わる条件:** Markdown の書き方の決まりを、ほかにも3つ以上守りたくなったとき

#### `createPostReader` で検査して、ビルドを止める（採らない）

- **何をするものか:** 原稿を HTML にする途中でリンクを調べ、URL のリンクがあればエラーを投げる
- **なぜ候補になるのか:** frontmatter の誤りもここで valibot を使って止めている。依存は増えず、MDX の読み方も正確
- **使う場面:** 公開する原稿の中身がサイトとして成り立つかを確かめるとき（必須の項目、日付の形など）
- **避ける場面:** 書き方の好みを伝えたいとき。止まるのはビルドのときで、コミットは通ってしまう。lefthook では push の前の `bun run ay` まで気づかない
- **今回の判断:** 採らない。気づくのが遅い
- **判断が変わる条件:** markuplint を外すことになったとき

**見分け方:**

| 状況                                                 | 選ぶ案                      |
| ---------------------------------------------------- | --------------------------- |
| HTML の要素や文字を見れば判定できる                  | markuplint の自作の規則     |
| Markdown の記号の書き方を見たい                      | remark-lint                 |
| サイトが成り立たなくなる誤り（必須の項目がないなど） | `createPostReader` で止める |

### 比較（どう判定するか）

**決めること:** 要素の木の `<a>` のうち、どれを「URL をそのままリンクの文字にしたもの」とみなすか。

#### リンクの文字が `http://`・`https://`・`www.` で始まる（この回で採る）

- **何をするものか:** `<a>` の文字の前後の空白を除き、頭が `http://`・`https://`・`www.` のどれかなら報告する
- **なぜ候補になるのか:** mdx-parser がそのまま書いた URL のリンクに後ろの文まで含めても、頭は URL のままなので見つけられる（実測）
- **使う場面:** パーサーが要素の終わりを正しく読まないかもしれないとき
- **避ける場面:** メールアドレスの自動リンク（`name@example.com`）まで止めたいとき。この判定では見逃す
- **今回の判断:** 採る。原稿の2か所、`[URL](URL)` の形、下書きの `www.` のリンクのどれも止められる（実測）
- **判断が変わる条件:** メールアドレスをそのまま書く記事が出てきたとき

#### リンクの文字が `href` と同じ（採らない）

- **何をするものか:** `<a>` の文字と `href` の値を比べ、同じなら報告する
- **なぜ候補になるのか:** 「URL をそのまま文字にした」という状態を、いちばんそのまま言い表した判定である
- **使う場面:** パーサーが要素の終わりを正しく読むとき
- **避ける場面:** 今の mdx-parser。そのまま書いた URL のリンクは、文字に後ろの文が入るので同じにならない
- **今回の判断:** 採らない。いちばん止めたい「そのまま書いた URL」を見逃す。`www.` の自動リンクも、`href` には `http://` が付くので文字と同じにならない
- **判断が変わる条件:** mdx-parser の癖が直り、そのまま書いた URL の文字が URL だけになったとき

**見分け方:**

| 状況                                           | 選ぶ案             |
| ---------------------------------------------- | ------------------ |
| パーサーが要素の文字を正しく区切るか分からない | 文字の頭で判定する |
| パーサーが要素の文字を正しく区切る             | `href` と比べる    |

### a11y の解説

| 実装                             | 入れたとき、どう伝わるか                                                                                | 入れないと、どうなるか                                                            | 誰が困るか                                     | 根拠                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------- |
| 参考文献の題をリンクの文字にする | 読み上げソフトが「Quality: Not Merely The Absence Of Bugs、リンク」と題を読む（読み上げの文言は未確認） | URL を1文字ずつ、または区切りごとに読み、最後まで聞いても行き先の名前が分からない | 読み上げソフトでリンクの一覧から移動する人     | WCAG 2.4.4 リンクの目的、W3C G91 |
| 長い URL をリンクの文字にしない  | 幅 320px でも、文が折り返されて画面に収まる                                                             | URL は途中で折り返せないので、画面の外にはみ出し、横にスクロールしないと読めない  | スマートフォンで読む人、文字を大きくして読む人 | WCAG 1.4.10 リフロー             |

読み上げソフトには、ページの中のリンクだけを一覧にする機能がある。VoiceOver ならローター（VO + U）で開ける。一覧では、リンクの前後の文は聞こえず、リンクの文字だけが並ぶ。参考文献に URL のリンクが3つ並ぶと、一覧には `https://developsense.com/blog/2009/02/…` のような文字列が3つ並び、どれがどの記事か区別がつかない。題がリンクの文字になっていれば、一覧を聞くだけで行き先を選べる。

### 現時点のバージョン（2026-12-01 確認）

| パッケージ             | バージョン | この回での扱い                                               |
| ---------------------- | ---------- | ------------------------------------------------------------ |
| markuplint             | 5.5.0      | そのまま                                                     |
| @markuplint/mdx-parser | 5.5.0      | そのまま                                                     |
| @markuplint/ml-core    | 5.5.0      | 開発用の依存に足す（今も markuplint の部品として入っている） |
| Node.js                | 24.22.3    | そのまま（`.mts` の型を外して読む機能を使う）                |
| bun                    | 1.4.5      | そのまま                                                     |

markuplint の最新は 5.7.0（2026-11-30 公開）だが、`minimumReleaseAge` で 2026-12-03 まで入らない。

## 作業手順（全体の地図）

1. 記事の参考文献の URL 2つを、題をリンクの文字にした形に書き換える
2. `@markuplint/ml-core` を開発用の依存に足す
3. すべての `<a>` を報告する規則で、markuplint から原稿のリンクがどう見えるかを見る（この回の本題）
4. URL で始まるリンクだけを報告する規則にする
5. 下書きを規則から外す
6. わざと壊して、URL をそのまま書くと止まることを見る
7. わざと壊して、`[URL](URL)` と書いても止まることを見る
8. 参考文献のリンクを、VoiceOver で聞く
9. axe の検査で、横スクロールが消えたことを見る

## 確認事項

- [x] **1. どこで守るか。** 推奨「markuplint の自作の規則」で作成（比較を参照）。欠点はmdx-parser の癖に判定が左右されること
- [x] **2. 置き場所とファイルの形式。** 推奨「`markuplint-plugins/link-text.mts` に TypeScript で書き、`@markuplint/ml-core` 5.5.0 を `devDependencies` に足す」で作成。理由は 1-13 の `oxlint-plugins/` と並べて置けて、`tsconfig.json` の `**/*.mts` で tsrs が型を検査するから。欠点はmarkuplint を上げるときに `@markuplint/ml-core` も同じ版に上げる必要があること
- [x] **3. 名前。** 推奨「`link-text/no-raw-url`」で作成。理由はプラグインが「リンクの文字」を見る規則の入れ物で、禁止する規則に `no-` を付ける ESLint の慣習に合わせたから。欠点は`raw` が「手を加えていない URL」という意味だと伝わりにくいこと
- [x] **4. どう判定するか。** 推奨「リンクの文字が `http://`・`https://`・`www.` のどれかで始まる」で作成（比較を参照）。欠点はメールアドレスの自動リンクは見逃すこと
- [x] **5. 規則をかける範囲。** 推奨「原稿（MDX）と画面（TSX）の両方。ただし下書きの `content/draft/` は外す」で作成。理由はTSX には今あてはまるリンクがなく（実測）、下書きはメモを貼る場所だから。欠点は下書きのうちは気づけず、公開へ移したときにまとめて直すことになること（今は `umami.mdx` に1件ある）
- [x] **6. 重さ。** 推奨「エラー（`createRule` の既定）」で作成。理由は lefthook がエラーでコミットを止めるから。欠点は急いで公開したいときも、題を書くまでコミットできないこと
- [x] **7. 例外を作らない。** 推奨「短い URL も止める」で作成。理由は規則を単純に保てて、URL そのものを見せたいときはコード（`` `https://…` ``）で書けばよいから。欠点は短く見て分かる URL でも題を書く手間がかかること
- [x] **8. 記事の書き換え方。** 推奨「`Michael Bolton「[題](URL)」（参照日）` のように、カギかっこの中の題だけをリンクにする」で作成。理由は元の参考文献の並びを崩さずに済むから。欠点は押せる範囲が題の長さに限られること
- [x] **9. 番号。** 推奨「4-3d として、4-3c より先に進める」で作成。理由は直さないと push の前の検査で止まり、4-3b の push もできないから。4-3c の番号は、同じ日に作った見出しのリンクのチケットが先に使っている。欠点は ADR `20261123-1531` の計画がさらに1回増えること
- [x] **10. 【標準ルールからの逸脱】テスト。** 全体のルールは TDD だが、学習チケットでは求めない方針なので、規則の自動テストは書かない。わざと壊して `bun run lm` の出力を見ることで確かめる（手順 6、7）。欠点はあとで規則を直したときに壊れても、自動では気づけないこと

## ハンズオン

コードと出力は、`dev` の `849a48f` を複製して確かめた（2026-12-01、Node 24.22.3 / bun 1.4.5 / markuplint 5.5.0）。出力に出るファイルの場所は、リポジトリからの相対パスに縮めてある。VoiceOver の読み上げは未確認。

このチケットを作ったあと、markuplint の設定ファイルは `.markuplintrc.json` から `markuplint.config.ts` に変わった（ADR `20261201-1216`）。手順 3 と手順 5 の JSON の書き方は、TypeScript のオブジェクトの書き方に読み替える。

---

### 準備：この回で何をするのか

最初に記事のリンクを直して、今の問題を片付ける。そのあとで、同じ問題を道具で止める規則を、小さい形から組み上げる。規則はいきなり完成形を書かず、まず「すべてのリンクを報告するだけ」の形で、markuplint から原稿がどう見えるかを確かめる。

道具どうしの関係は周辺知識の全体の地図にある。この回で手を入れるのは「自作の規則」の箱である。

---

### 手順 1：記事の参考文献の URL 2つを、題をリンクの文字にした形に書き換える

`content/understanding-quality.mdx` の参考文献の、Michael Bolton と James Bach の2行を、次の形に書き換える。

```mdx
- Michael Bolton「[Quality: Not Merely The Absence Of Bugs](https://developsense.com/blog/2009/02/quality-not-merely-absence-of-bugs)」（2026-11-17参照）
- James Bach「[Rapid Software Testing Methodology](https://www.satisfice.com/rapid-testing-methodology)」（2026-11-17参照）
```

markuplint を流す。

```bash
bun run lm
```

期待される出力（最後の2行）:

```
✖ 2 problems (0 errors, 2 warnings) in 48 files
48 files checked: 47 passed, 1 failed
```

警告の2件はトップページ（`app/page.tsx`）の既存のもので、この回とは関係ない。

**なぜ** — `[題](URL)` と書くと、画面に出るのは題だけになり、URL はリンクの行き先として隠れる。題には空白があるので、幅 320px でも単語の切れ目で折り返せる。URL の後ろにあった空白は消し、閉じかっこ「」」と「（」をつなげた。空白を残すと、題のあとに余計な隙間が出る。

---

### 手順 2：`@markuplint/ml-core` を開発用の依存に足す

```bash
bun add -d @markuplint/ml-core@5.5.0
grep -n "@markuplint/ml-core" package.json
```

期待される出力:

```
38:    "@markuplint/ml-core": "5.5.0",
```

`bunfig.toml` の `exact = true` で、`^` の付かない固定の版になる。

**なぜ** — 規則を作る関数 `createPlugin` と `createRule` は `@markuplint/ml-core` にある。このパッケージは markuplint の部品として、すでに `node_modules` に入っているので、足さなくても import は動いてしまう。ただ、`package.json` に書いていないパッケージを使うと、markuplint の中の作りが変わってその部品が外れたときに、規則が突然動かなくなる。使うものは自分の依存として書き、版も markuplint とそろえて 5.5.0 に固定する。

---

### 手順 3：この回の本題。すべての `<a>` を報告する規則で、markuplint から原稿のリンクがどう見えるかを見る

規則を書く前に、markuplint が原稿のリンクをどう受け取っているかを確かめる。周辺知識の地図にあるとおり、規則が見るのは MDX そのものではなく、mdx-parser が組み直した要素の木だからだ。

`markuplint-plugins/link-text.mts` を新しく作る。

```ts
import { createPlugin, createRule } from "@markuplint/ml-core";

const noRawUrl = createRule({
  async verify({ document, report }) {
    await document.walkOn("Element", (el) => {
      if (el.localName !== "a") return;
      report({ scope: el, message: `リンクの文字: ${el.textContent.trim()}` });
    });
  },
});

export default createPlugin({
  name: "link-text",
  create() {
    return { rules: { "no-raw-url": noRawUrl } };
  },
});
```

`.markuplintrc.json` の `"extends"` の次の行に、プラグインの場所を足す。

```json
"extends": ["markuplint:recommended-react"],
"plugins": ["./markuplint-plugins/link-text.mts"],
```

同じファイルの `"rules"` の中に、規則を足す。直前の行の末尾にカンマが要る。

```json
"security/no-event-handler-attr": false,
"link-text/no-raw-url": true
```

markuplint を流す。すべての `<a>` を報告するので、止まるのが正しい。

```bash
bun run lm
```

期待される出力（報告の行の抜き出し）:

```
<markuplint> error: リンクの文字: 本文へスキップ (link-text/no-raw-url) app/layout.tsx:60:9
<markuplint> error: リンクの文字: Cloudflare Web Analytics の紹介ページ (link-text/no-raw-url) app/privacy/page.tsx:56:13
<markuplint> error: リンクの文字: Umami のプライバシーポリシー (link-text/no-raw-url) app/privacy/page.tsx:73:20
<markuplint> error: リンクの文字: X (link-text/no-raw-url) app/_components/site-footer.tsx:30:13
<markuplint> error: リンクの文字: GitHub (link-text/no-raw-url) app/_components/site-footer.tsx:35:13
<markuplint> error: リンクの文字: RSS フィード (link-text/no-raw-url) app/_components/site-footer.tsx:46:13
<markuplint> error: リンクの文字:  (link-text/no-raw-url) app/posts/[slug]/page.tsx:153:21
<markuplint> error: リンクの文字: Quality: Not Merely The Absence Of Bugs (link-text/no-raw-url) content/understanding-quality.mdx:278:18
<markuplint> error: リンクの文字: Rapid Software Testing Methodology (link-text/no-raw-url) content/understanding-quality.mdx:279:14
<markuplint> error: リンクの文字: umami (link-text/no-raw-url) content/draft/umami.mdx:11:1
<markuplint> error: リンクの文字: www.65banseki.devを追加。 (link-text/no-raw-url) content/draft/umami.mdx:18:1
✖ 13 problems (11 errors, 2 warnings) in 48 files
```

ここから、2つのことが分かる。

1つ目。下書き `content/draft/umami.mdx` の「www.65banseki.devを追加。」がリンクになっている。書いた本人はリンクのつもりがなかったはずだ。GFM の自動リンクは `https://` だけでなく `www.` で始まる文字もリンクにする。だから、判定には `www.` も入れる必要がある。

2つ目。そのリンクの文字に、後ろの「を追加。」まで入っている。mdx-parser はそのまま書いた URL のリンクの終わりを正しく区切らない。だから「リンクの文字が `href` と同じか」では判定できない（周辺知識の「どう判定するか」の比較）。

もう1つ、記事ページ（`app/posts/[slug]/page.tsx` の153行目）のリンクは、文字が空になっている。これは目次のリンクで、文字は `{text}` という変数である。markuplint はビルドする前のコードを読むので、変数の中身が分からない。TSX で変数を表示するリンクは、この規則では確かめられない。同じ理由で、`AppLink` のような部品で書いたリンクも、`<a>` としては見えないので一覧に出ていない。

**なぜ** — 規則の判定を頭の中だけで決めると、道具が実際に見ているものとずれる。最初に全部を報告させると、規則が見る世界をそのまま確かめられる。この進め方は oxlint や ESLint の規則を書くときにも使える。AST（構文の木）を表示する道具で木の形を見てから、判定を書くのと同じ考え方である。

---

### 手順 4：URL で始まるリンクだけを報告する規則にする

`markuplint-plugins/link-text.mts` を次の内容に置き換える。

```ts
import { createPlugin, createRule } from "@markuplint/ml-core";

const noRawUrl = createRule({
  async verify({ document, report }) {
    await document.walkOn("Element", (el) => {
      if (el.localName !== "a") return;
      // MDX パーサーは、そのまま書いた URL のリンクに後ろの文まで含めるので、文字と href の一致では判定しない
      // GFM は www. で始まる文字も自動でリンクにするので、http だけでは足りない
      if (!/^(https?:\/\/|www\.)/.test(el.textContent.trim())) return;
      report({
        scope: el,
        message:
          "リンクの文字が URL です。読み上げで1文字ずつ読まれ、行き先も伝わらないので、[記事の題](URL) の形にしてください",
      });
    });
  },
});

export default createPlugin({
  name: "link-text",
  create() {
    return { rules: { "no-raw-url": noRawUrl } };
  },
});
```

型検査と markuplint を流す。下書きの `www.` のリンクが報告されて、止まる。

```bash
bun run tc && bun run lm
```

期待される出力（抜き出し）:

```
<markuplint> error: リンクの文字が URL です。読み上げで1文字ずつ読まれ、行き先も伝わらないので、[記事の題](URL) の形にしてください (link-text/no-raw-url) content/draft/umami.mdx:18:1
✖ 3 problems (1 error, 2 warnings) in 48 files
```

**なぜ** — `trim()` で前後の空白を除いてから、正規表現 `^(https?:\/\/|www\.)` で頭だけを見る。手順 3 で分かった2つの癖（`www.` の自動リンクと、後ろの文が混ざること）の両方に耐える判定である。メッセージには、何が悪いかだけでなく、なぜ悪いかと、どう直すか（`[記事の題](URL)`）まで書いた。エラーを読んだ人がこのチケットを開かなくても直せるようにするためだ。

---

### 手順 5：下書きを規則から外す

`.markuplintrc.json` の `"overrides"` に、下書きの場所を足す。

```json
  "**/*.mdx": {
    "rules": { "html-standard/no-unclosed-element-at-eof": false }
  },
  "./content/draft/**/*": {
    "rules": { "link-text/no-raw-url": false }
  }
}
```

markuplint を流す。

```bash
bun run lm
```

期待される出力（最後の2行）:

```
✖ 2 problems (0 errors, 2 warnings) in 48 files
48 files checked: 47 passed, 1 failed
```

**なぜ** — `content/draft/` は公開されない、書きかけとメモの置き場所である。メモに URL を貼るたびにコミットが止まると、下書きを書く手が止まる。`content/` へ移した時点で規則がかかるので、公開する前には必ず気づける。`overrides` が設定全体を置き換えずに足し算で効くのは、`aa9001c` で `"overrideMode": "merge"` を入れてあるからだ。これがないと、MDX の検査そのものが外れる（ADR `20261201-0039`）。

---

### 手順 6：わざと壊して、URL をそのまま書くと止まることを見る

`content/understanding-quality.mdx` の James Bach の行を、元の書き方に戻す。

```mdx
- James Bach「Rapid Software Testing Methodology」 https://www.satisfice.com/rapid-testing-methodology （2026-11-17参照）
```

```bash
bun run lm
```

止まる。

```
<markuplint> error: リンクの文字が URL です。読み上げで1文字ずつ読まれ、行き先も伝わらないので、[記事の題](URL) の形にしてください (link-text/no-raw-url) content/understanding-quality.mdx:279:50
✖ 3 problems (1 error, 2 warnings) in 48 files
```

`279:50` は、279行目の50文字目、つまり URL の頭を指している。lefthook はコミットの前にこの `bun run lm` を流すので、この状態ではコミットできない。

---

### 手順 7：わざと壊して、`[URL](URL)` と書いても止まることを見る

同じ行を、URL をリンクの文字にした形に変える。

```mdx
- James Bach「[https://www.satisfice.com/rapid-testing-methodology](https://www.satisfice.com/rapid-testing-methodology)」（2026-11-17参照）
```

```bash
bun run lm
```

止まる。

```
<markuplint> error: リンクの文字が URL です。読み上げで1文字ずつ読まれ、行き先も伝わらないので、[記事の題](URL) の形にしてください (link-text/no-raw-url) content/understanding-quality.mdx:279:14
✖ 3 problems (1 error, 2 warnings) in 48 files
```

remark-lint の `remark-lint-no-literal-urls` を使っていたら、この形は見逃していた（周辺知識の「どこで守るか」の比較）。

確かめたら、題をリンクの文字にした形に戻す。

```mdx
- James Bach「[Rapid Software Testing Methodology](https://www.satisfice.com/rapid-testing-methodology)」（2026-11-17参照）
```

---

### 手順 8：参考文献のリンクを、VoiceOver で聞く

1. `bun run d` で開発サーバーを起動し、`http://localhost:3000/posts/understanding-quality` を開く
2. VoiceOver を起動する（⌘ + F5）
3. VO + U でローターを開き、左右の矢印で「リンク」の一覧に切り替える
4. 一覧に「Quality: Not Merely The Absence Of Bugs」「Rapid Software Testing Methodology」が並ぶことを聞く（読み上げの文言は未確認）
5. ⌘ + F5 で VoiceOver を終える

**なぜ** — ローターのリンクの一覧では、リンクの前後の文は聞こえない。リンクの文字だけで行き先を選ぶことになる。手順 1 の前なら、ここに URL が2つ並んでいた（周辺知識の「a11y の解説」）。

---

### 手順 9：axe の検査で、横スクロールが消えたことを見る

```bash
bun run ay
```

期待される出力（抜き出し）:

```
✓ Types generated successfully
✓ Running next.config.ts took 32ms
  ✓ turbopackRustReactCompiler
  ✓ useOffline
✓ Compiled successfully in 344ms
✓ Generating static pages using 9 workers (19/19) in 4.9s
  ✓  2 [dark] › e2e/a11y.spec.ts:58:1 › ふせんのダイアログを開いた状態に WCAG 2.2 AA の違反がない (2.4s)
  ✓  1 [light] › e2e/a11y.spec.ts:58:1 › ふせんのダイアログを開いた状態に WCAG 2.2 AA の違反がない (2.4s)
  ✓  7 [mobile-light] › e2e/a11y.spec.ts:58:1 › ふせんのダイアログを開いた状態に WCAG 2.2 AA の違反がない (1.9s)
  ✓  8 [mobile-dark] › e2e/a11y.spec.ts:58:1 › ふせんのダイアログを開いた状態に WCAG 2.2 AA の違反がない (1.8s)
  ✓  4 [light] › e2e/a11y.spec.ts:44:1 › サイト内のページに WCAG 2.2 AA の違反がない (10.1s)
  ✓  3 [dark] › e2e/a11y.spec.ts:44:1 › サイト内のページに WCAG 2.2 AA の違反がない (10.1s)
  ✓  5 [mobile-light] › e2e/a11y.spec.ts:44:1 › サイト内のページに WCAG 2.2 AA の違反がない (10.2s)
  ✓  6 [mobile-dark] › e2e/a11y.spec.ts:44:1 › サイト内のページに WCAG 2.2 AA の違反がない (7.6s)
  8 passed (13.0s)
```

手順 1 の前は、幅 320px の2件（`mobile-light` と `mobile-dark`）が「`/posts/understanding-quality` に横スクロールがある」で落ちていた。これが通ったので、push の前の検査で止まることもなくなった。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                        | 原因と対処                                                                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 手順 4 で `content/draft/umami.mdx:18:1` が報告される       | 正しい動き。手順 5 で下書きを外すと消える                                                                                  |
| 手順 5 のあとも `content/draft/` が報告される               | `overrides` の場所の書き方が違う。`"./content/draft/**/*"` になっているかを見る                                            |
| 自作の規則が何も報告しない                                  | `markuplint.config.ts` の `plugins` のパスか、`rules` の `"link-text/no-raw-url": true` が抜けている。手順 3 の2か所を見る |
| `bun run tc` が `markuplint-plugins/link-text.mts` で止まる | 手順 4 の全文と見比べる。`el.textContent` の綴りと、`report` に渡すオブジェクトの形を見る                                  |
| 手順 9 で、まだ横スクロールがあると言われる                 | 手順 1 の書き換えが2行とも入っているかを見る                                                                               |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [x] `content/understanding-quality.mdx` の参考文献の2つのリンクが題をリンクの文字にした形になっている
- [x] `package.json` の `devDependencies` に `"@markuplint/ml-core": "5.5.0"` がある（`^` が付いていない）
- [x] `markuplint-plugins/link-text.mts` があり、`markuplint.config.ts` の `plugins` と `rules` に入っている
- [x] URL をそのまま書くと、`bun run lm` が `link-text/no-raw-url` のエラーで止まる（手順 6）
- [x] `[URL](URL)` と書いても止まる（手順 7）
- [x] `content/draft/umami.mdx` の `www.` のリンクでは止まらない
- [x] `bun run ay` が 8 件すべて通り、`/posts/understanding-quality` の横スクロールが報告されない
- [ ] VoiceOver のローターのリンク一覧で、参考文献のリンクが題で並ぶ（未確認のまま完了）
- [ ] 静的検証とテストが通り、push している（コミットの時点では push していない）

## この回で理解したこと

着手後に埋める。2026-12-01、未記入のまま完了にした（本人了承）。

- [ ] 規則を書く前に、すべての `<a>` を報告して確かめた理由を説明できる
- [ ] 判定を「`href` と同じ」ではなく「URL で始まる」にした理由を、パーサーの癖から説明できる
- [ ] 1-13 の oxlint の自作ルールと、この回の markuplint の自作の規則について、読めるファイルの違いを言える
- [ ] URL そのものを記事で見せたいとき、規則にかからない書き方を言える

## 参考

- W3C, G91: Providing link text that describes the purpose of a link: https://www.w3.org/WAI/WCAG22/Techniques/general/G91
- W3C, Understanding SC 2.4.4 Link Purpose (In Context): https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html
- W3C, Understanding SC 1.4.10 Reflow: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
- GitHub Flavored Markdown Spec, Autolinks (extension): https://github.github.com/gfm/#autolinks-extension-
- markuplint: https://github.com/markuplint/markuplint
- remark-lint-no-literal-urls: https://github.com/remarkjs/remark-lint/tree/main/packages/remark-lint-no-literal-urls
- Auburn University, Links: https://auburn.edu/administration/oacp/digital-accessibility/links.php
- University of Washington, Links: https://www.washington.edu/accessibility/documents/links/
