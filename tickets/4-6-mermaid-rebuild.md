# 4-6: 実装済みの Mermaid の変換を空から組み立て直し、各行が防いでいる問題を出力で確かめる

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善の6回目）。実装はチケットなしで先に済んでいる（コミット `174e088`、ADR `20261209-2350-mermaid-with-beautiful-mermaid.md`）。本人の依頼（2026-12-13）で、あとからチケットにする
- ADR: `docs/adr/20261213-1319-mermaid-ticket-after-implementation.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

4-0 のあとの改善7回のうちの6回目。実装は先に済んでいて、仕組みの確かめだけが残っている。

| Step | 内容                                                  | 進捗                                          |
| ---- | ----------------------------------------------------- | --------------------------------------------- |
| 4-3d | URL をそのままリンクの文字にした原稿を、lint で止める | ■■■ 完了                                      |
| 4-3c | 記事の見出し全体を、その節へのリンクにする            | □□□                                           |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く        | □□□                                           |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                | □□□                                           |
| 4-6  | Mermaid の図を描く                                    | ■■□ 実装済み。仕組みの確かめが残る ← いまここ |
| 3-5b | 共有画像にアイコンとデザインを当てる                  | □□□                                           |
| 4-7  | よく読まれている記事の上位3本をトップページに出す     | □□□                                           |

ふつうの回と違い、コードはもう動いている。この回では `lib/rehypeMermaid.ts` をいったん空にして組み立て直し、最後に元のファイルと1文字も違わないことを `git diff` で確かめる。コミットに残る変更は、計画で 4-6 に割り当てていた `remarkGfm` の置き場所の修正だけになる。

この回で扱わないもの: beautiful-mermaid の版上げ、対応していない図（gantt・pie）を描く方法、Zenn・Qiita での図の見え方。

## なぜこれをやるか

記事に図を描けるようにはなったが、`lib/rehypeMermaid.ts` の154行がそれぞれ何のためにあるのかは、まだ本人の手元にない。このままでは、図が崩れたときや beautiful-mermaid の版を上げたときに、どの行が効いているのか見当を付けられない。

このファイルには、読んだだけでは理由が分からない行がいくつもある。`accTitle` の行を図に渡す前に消している。ライブラリが付けた `id` を書き換えている。`<style>` から `@import` を消し、`style` 属性を丸ごと消している。どれも、書かないと何かが壊れるから書いてある。この回では何もしない状態から1段ずつ足していき、足す前に何が壊れていたかを出力で見る。

もう1つ、計画 ADR は「4-6 で `remarkGfm` を `rehypePlugins` から `remarkPlugins` へ移す」と決めていたが、先に済んだ実装では移していなかった。プラグインの並びを学ぶこの回で、remark と rehype の違いを確かめながら直す。

## 周辺知識

### 全体の地図

記事の原稿はビルドのときに `lib/createPostReader.ts` の中で次のように形を変える。見出しの id を付ける `rehypeSlug` と、目次を集める `rehypeCollectHeadings` は図から省いた。

```mermaid
flowchart LR
  MDX["content/*.mdx<br/>原稿"]
  subgraph build["ビルドのとき（Node.js の中。lib/createPostReader.ts）"]
    MD["Markdown の木<br/>mdast"]
    HT["HTML の木<br/>hast"]
    RM["rehypeMermaid<br/>lib/rehypeMermaid.ts"]
    BM["beautiful-mermaid"]
    SH["rehypeShiki<br/>コードに色を付ける"]
  end
  MDX -->|"remark-parse が読む<br/>remarkGfm が表の読み方を足す"| MD
  MD -->|"remark-rehype が変える"| HT
  HT --> RM
  RM -->|"図の文字を渡す"| BM
  BM -->|"SVG の文字列を返す"| RM
  RM -->|"図以外のコードブロック"| SH
  SH --> PAGE["記事ページの HTML"]
  PAGE --> BR["読者のブラウザ<br/>prose.ts の CSS が色を渡す"]
```

図から分かること:

- 図は読者のブラウザではなくビルドのときに作られる。ブラウザに届くのは出来上がった SVG だけで、Mermaid を動かす JavaScript は届かない
- `rehypeMermaid` と Shiki は同じ「HTML の木」の段にいて、並んだ順に動く。前にいるほうが先にコードブロックを受け取る（手順 9 で入れ替えて確かめる）
- `remarkGfm` は「Markdown の木」の段の道具なのに、今は HTML の木の段の並び（`rehypePlugins`）に置かれている（手順 10 で直す）

`rehypeMermaid` の中では、次の順で処理が進む。括弧の手順番号はこのチケットでその処理を足す順番で、コードの上から下の順とは違う。

```mermaid
flowchart TD
  FIND["pre > code.language-mermaid を探す<br/>（手順 4）"]
  ACC["accTitle・accDescr を抜き出す<br/>なければビルドを止める（手順 5・6）"]
  DRAW["beautiful-mermaid で SVG の文字列にし<br/>HTML の木に読み直す（手順 4）"]
  FIX["ページに埋め込む前の手直し<br/>id・@import・style 属性（手順 7）"]
  NAME["title・desc・role・aria を付ける<br/>（手順 5）"]
  SWAP["pre を svg に差し替える<br/>（手順 4）"]
  STOP["ビルドを止める<br/>（手順 8）"]
  FIND --> ACC --> DRAW --> FIX --> NAME --> SWAP
  DRAW -.->|"描けない図"| STOP
```

図から分かること:

- ビルドが止まる場所は2つある。accTitle がないときと、beautiful-mermaid が図を描けないとき
- beautiful-mermaid が返した SVG を、そのまま使ってはいない。ページに埋め込む前に手直しを1段挟んでいる

### 用語

| 用語                | たとえ                                                                           | 正確な意味                                                                                                                              | この回での出番 |
| ------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 木（構文木）        | 本の目次。章の下に節が、節の下に段落がぶら下がる                                 | 文書を、親と子の入れ子で表したデータ。プラグインは文字列ではなく、この木を読み書きする                                                  | すべての手順   |
| mdast               | Markdown で書いた目次                                                            | Markdown を木にした形。「見出し」「段落」「コードブロック」のような Markdown の言葉でできている                                         | 手順 10        |
| hast                | HTML で書いた目次                                                                | HTML を木にした形。`<pre>` や `<svg>` のような要素でできている。`rehypeMermaid` が読み書きするのはこちら                                | 手順 4〜9      |
| unified             | 工場のベルトコンベア。作業員（プラグイン）を並べると、原稿が順に流れて加工される | 文書を「読む → 木を加工する → 書き出す」の流れで処理する仕組み。`@mdx-js/mdx` はこれで組まれている                                      | 手順 9・10     |
| remark / rehype     | コンベアの前半の作業員と後半の作業員                                             | remark は mdast を扱うプラグインの総称、rehype は hast を扱うプラグインの総称                                                           | 手順 9・10     |
| SVG                 | 線と箱と文字を、座標で指示した設計図。拡大してもぼやけない                       | 図形を XML で書いた画像。HTML の中に直接書けて、CSS で色を変えられる                                                                    | 手順 4         |
| accTitle / accDescr | 図に付ける名札と説明書き                                                         | Mermaid の書式で、図の名前と説明を書く行。Zenn・Qiita の Mermaid も同じ書式を読む                                                       | 手順 5・6      |
| VFile               | 原稿1本ぶんの封筒。中身と宛名（ファイル名）とメモが入る                          | unified が原稿を運ぶ入れ物。`file.stem` はファイル名から拡張子を除いたもの、`file.fail()` はエラーを投げて処理を止める                  | 手順 5・6・8   |
| カスケードレイヤー  | 重ねた透明シート。どのシートに書いたかで、どちらの指示が勝つかが決まる           | `@layer` で CSS をまとめる仕組み。ふつうの宣言ではレイヤーの外に書いたものが勝ち、`!important` を付けた宣言ではレイヤーの中のものが勝つ | 手順 11        |

### 設計の考え方

**文字列ではなく木を書き換える。** beautiful-mermaid は SVG を1本の文字列で返す。`rehypeMermaid` はそれを `fromHtml` で hast に読み直してから手を入れる。文字列のまま正規表現で `id` を書き換えると、文字の中にたまたま同じ並びがあったときに壊れる。木なら「`id` という属性」「`url(#...)` を含む属性」のように、場所を特定して書き換えられる。

**読者に届く前に、ビルドで止める。** accTitle がない図と、beautiful-mermaid が描けない図は、ビルドを失敗させる。黙って描かずにおくと、名前のない図や崩れた図が公開されてから気づくことになる。記事「シフトレフト！テストを早めに考えて仕様の抜け漏れを見つけよう」で書いた「見つける時期を前へずらす」を、道具の側で行っている。ただし文法の誤りまでは止まらない。`flowchart LR` の次に `A -->` とだけ書いても、beautiful-mermaid はエラーを出さずに一部だけを描いた（2026-12-13、実測）。

**色は焼き込まず、変数で受け取る。** beautiful-mermaid は `<svg>` に `style="--bg:#FFFFFF;--fg:#27272A"` と色を書き、SVG の中の `<style>` がそこから `--_text` や `--_line` を計算する。`rehypeMermaid` がこの `style` 属性を消し、`prose.ts` がサイトのトークンで `--bg` と `--fg` を渡す。トークンは明るい表示と暗い表示で値が変わるので、同じ SVG のまま暗い表示に切り替わる。

**SVG の中の `<style>` はページ全体に効く。** HTML に直接書いた SVG の `<style>` はその SVG の中に閉じない。ページのほかの CSS と同じ扱いになる。だから `@import` はページを開いた時点で読み込まれ、`text { font-family: 'Inter' }` はページのすべての SVG の文字に効く。しかもこの `<style>` はカスケードレイヤーの外にあるので、レイヤーの中にある Panda の CSS より強い。`prose.ts` が書体と `--_text-faint` に `!important` を付けているのはこのためである。

### ベストプラクティス

**remark のプラグインは `remarkPlugins` に、rehype のプラグインは `rehypePlugins` に置く。** MDX の GFM の案内は `remarkPlugins: [remarkGfm]` の形で示している（出典: [MDX: GitHub flavored markdown](https://mdxjs.com/guides/gfm/)）。このリポジトリでは `rehypePlugins` に置いているが、表は正しく出ている（手順 10 で実測）。remark-gfm は木を書き換えず、処理器に「表の読み方」を登録するだけで、登録はどちらの並びに置いても原稿を読む前に済むからだ（`node_modules/remark-gfm/lib/index.js` で確認）。木を書き換える remark のプラグインを同じように置くと、mdast ではなく hast を受け取って動かない。偶然動いている形はプラグインを足したときの事故のもとなので、手順 10 で直す。

**SVG を画像として見せるなら、`role="img"` を付け、`<title>` を `aria-labelledby` で指す。** MDN は `<svg>` に `role="img"` を付けて名前を与える例を示している（出典: [MDN: ARIA img role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/img_role)）。Mermaid の開発中の文書も、新しい図の種類を作るときは `role="img"`、`<title>`、`<desc>`、`aria-labelledby`、`aria-describedby` を書くと説明している（出典: [Mermaid: new-diagram.md](https://github.com/mermaid-js/mermaid/blob/develop/packages/docs/community/new-diagram.md)、context7 で 2026-12-13 に確認）。このリポジトリもこの形を採る。

**1ページの中で `id` を重複させない。** HTML の仕様は、`id` は文書の中で一意でなければならないと定めている（出典: [HTML Living Standard: The id attribute](https://html.spec.whatwg.org/multipage/dom.html#the-id-attribute)）。重複すると、`aria-labelledby` や `url(#...)` がどちらの要素を指すかが保証されない。図の名前の `id` が重なれば、2枚目の図に1枚目の名前が付くこともありうる。

**読者のブラウザを、プライバシーポリシーに書いていない送り先へ接続させない。** これはこのサイトの決まりである。`/privacy` に書いてある送り先は Cloudflare Web Analytics と Umami Cloud の2つで、Google Fonts は含まれていない。`@import` を残すと、記事を開いただけで読者の IP アドレスが Google に届く。

### a11y の解説

| 実装                                                               | 入れたとき、どう伝わるか                                 | 入れないと、どうなるか                                                                                                                                                                       | 誰が困るか                                                       | 根拠                                                                                  |
| ------------------------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `role="img"`                                                       | 図全体が1枚の画像として扱われ、名前がまとめて読まれる    | SVG の中の文字（「原稿」「ビルド」「読者」）が、つながりの分からない単語としてばらばらに読まれるか、図ごと飛ばされる。どちらになるかはブラウザと読み上げソフトの組み合わせで変わる（未確認） | 画面を見ずに、読み上げで記事を読む人                             | [WAI-ARIA 1.2 img](https://www.w3.org/TR/wai-aria-1.2/#img)、WCAG 1.1.1               |
| accTitle → `<title>` と `aria-labelledby`                          | 「原稿が記事のページになるまで」が画像の名前として伝わる | 名前のない画像として伝わり、何の図かが分からない                                                                                                                                             | 同上                                                             | WCAG 1.1.1                                                                            |
| accDescr → `<desc>` と `aria-describedby`                          | 名前に続けて、図が伝えたいことが説明として伝わる         | 名前だけが伝わる。図の中身は本文の説明が頼りになる                                                                                                                                           | 同上                                                             | [WAI-ARIA 1.2 aria-describedby](https://www.w3.org/TR/wai-aria-1.2/#aria-describedby) |
| accTitle がなければビルドを止める                                  | 名前のない図が公開されない                               | 書き忘れた図が、名前のない画像のまま公開される                                                                                                                                               | 同上                                                             | —                                                                                     |
| 線と枠を背景と 3:1 以上、文字を 4.5:1 以上の差にする（`prose.ts`） | 矢印の向きや箱の境目、薄い文字が見分けられる             | 線が背景に溶けて、どこからどこへの矢印かを追えない                                                                                                                                           | 弱視の人、色の見え方が違う人、日差しの下でスマートフォンを見る人 | WCAG 1.4.11、1.4.3                                                                    |

読み上げで記事を聞いている人が図にたどり着いた場面を考える。W3C の WAI は、目の見えない人が読み上げソフトを使い、画像に付いた代替テキストを頼りに内容をつかむ場面を挙げている（出典: [How People with Disabilities Use the Web](https://www.w3.org/WAI/people-use-web/)）。`role="img"` と名前があれば、その人は「ここに『原稿が記事のページになるまで』という図がある」と知ったうえで、本文の説明を聞き進められる。名前がなければ「画像」とだけ聞こえるか、「原稿」「ビルド」「読者」という単語が脈絡なく聞こえる。

`role="img"` には引き換えもある。中の文字は1つずつ読まれなくなるので、図の中身を音で伝えられるのは accTitle と accDescr だけになる。このサイトの記事は図の前後の本文で図の中身を説明しているので、accDescr は任意にしている（ADR `20261209-2350`）。図にしか書いていない情報がある場合は、accDescr を書く。

### 比較（図をどこで SVG にするか）

**決めること:** 原稿の ` ```mermaid ` のコードブロックを、どの段階で図にするか。このサイトは Vercel でビルドし、コードの色付けは Shiki でビルドのときに済ませている（ADR `20260925-1923-syntax-highlighter-shiki.md`）。公開中の記事のうち2本に、合わせて3枚の図がある。決定は ADR `20261209-2350` で済んでいる。ここでは、別の場面で選び直せるように各案の使いどころを書く。

#### ビルドのときに beautiful-mermaid で描く（このサイトの案）

- **何をするものか:** Mermaid の文字を、ブラウザを使わずに TypeScript だけで SVG の文字列にする
- **なぜ候補になるのか:** 公式の Mermaid は文字の幅を測るのにブラウザの DOM を使う。beautiful-mermaid は Craft Docs が作ったライブラリで、README は DOM に頼らず TypeScript だけで描けることを特長に挙げている（出典: [beautiful-mermaid の README](https://github.com/lukilabs/beautiful-mermaid)）
- **使う場面:** 静的なブログや文書サイトで、フローチャート・シーケンス図・状態遷移図のような、よく使う種類の図だけを描くとき
- **避ける場面:** gantt や pie を描きたいとき。対応していない種類はエラーになる（手順 8 で実測）。公式と同じ見た目が要るときも合わない
- **今回の判断:** 採る。公開中の3枚はどれもフローチャートで、JavaScript を配らない Shiki と同じ方針にそろえられる
- **判断が変わる条件:** 対応していない種類の図を記事で使いたくなったとき

#### ビルドのときに rehype-mermaid で描く（採らない）

- **何をするものか:** ビルド中に Playwright でブラウザ（Chromium）を起動し、その中で公式の Mermaid を動かして SVG を取り出す
- **なぜ候補になるのか:** 公式の Mermaid をそのまま使うので、すべての種類の図を公式と同じ見た目で描ける。Remco Haszing が作った rehype のプラグインである
- **使う場面:** 図の種類が多い技術文書で、ビルド環境にブラウザを入れられるとき
- **避ける場面:** ビルド環境にブラウザがないとき。Vercel のビルド環境には Chromium がなく、ビルドの手順にダウンロードを足すことになる（ADR `20261209-2350`）
- **今回の判断:** 採らない。描きたい図の種類のために、ビルドの手順を増やすほどの理由がない
- **判断が変わる条件:** gantt などを使う記事が増え、ビルドの時間と手順が増えても描きたくなったとき

#### ブラウザで公式の Mermaid を動かす（採らない）

- **何をするものか:** ページに Mermaid の JavaScript を読み込み、読者のブラウザの中でコードブロックを図に描き替える
- **なぜ候補になるのか:** 公式の導入方法で、設定がいちばん少ない。すべての種類の図と暗い表示に対応できる
- **使う場面:** Markdown のプレビュー画面や社内 wiki のように、書いた直後に図を見たい場所
- **避ける場面:** 読む人の端末の負担を小さくしたい公開サイト。数百 KB の JavaScript を配ることになり、図が出るまでに画面がずれる。JavaScript が動かない環境では図が出ない（ADR `20261209-2350`）
- **今回の判断:** 採らない。このサイトはコードの色付けでも JavaScript を配っていない
- **判断が変わる条件:** 読者が図を拡大したり動かしたりできる、操作できる図が要るとき

**見分け方:**

| 状況                                                                       | 選ぶ案                   |
| -------------------------------------------------------------------------- | ------------------------ |
| フローチャートなどのよく使う図だけで、ビルド環境にブラウザがない           | beautiful-mermaid        |
| どの種類の図も公式と同じ見た目で描きたく、ビルド環境にブラウザを入れられる | rehype-mermaid           |
| 書いた直後のプレビューや、操作できる図が要る                               | ブラウザで公式の Mermaid |

### 比較（図の SVG に付ける役割）

**決めること:** 支援技術に、図の SVG を何として伝えるか。図の中には箱と矢印と短い文字があり、文字だけでは図の意味が伝わらない。

#### `role="img"` と名前（このサイトの案）

- **何をするものか:** 図全体を1枚の画像として伝え、accTitle を名前、accDescr を説明として読ませる。中の文字は読まれない
- **なぜ候補になるのか:** MDN が SVG の名前の付け方として示している形で、Mermaid の開発中の文書も新しい図ではこの形を書くと説明している（ベストプラクティスの出典を参照）
- **使う場面:** 記事の挿絵のように、図の意味を一言の名前と本文の説明で伝えられるもの
- **避ける場面:** 棒グラフの1本ずつの値のように、図の中の部品を1つずつ読ませたいもの。中の文字は読まれなくなる
- **今回の判断:** 採る。このサイトの図は前後の本文で説明している挿絵である
- **判断が変わる条件:** 数値の細かい読み取りが要るグラフを載せるとき

#### `role="graphics-document"`（採らない）

- **何をするものか:** WAI-ARIA の図版向けの役割で、図を「中を探索できる文書」として伝える。中の部品にもそれぞれ役割と名前を付けて、たどれるようにする
- **なぜ候補になるのか:** 図版のための役割として W3C が定めている（出典: [WAI-ARIA Graphics Module](https://www.w3.org/TR/graphics-aria-1.0/)）
- **使う場面:** 地図や回路図のように、中の部品を1つずつ調べられることに意味がある図
- **避ける場面:** 中の部品に名前や役割を付けていない図。beautiful-mermaid の SVG の中身は、ただの `<g>` と `<text>` の集まりで、たどれても意味のある単位にならない
- **今回の判断:** 採らない。中の部品に名前を付ける手間に見合う図がない。読み上げソフトがこの役割をどう読むかも未確認
- **判断が変わる条件:** 部品ごとに説明を付けたい、構造そのものが本題の図を載せるとき

#### 役割を付けない（beautiful-mermaid の出力のまま）

- **何をするものか:** 何も足さない。SVG をどう伝えるかはブラウザと読み上げソフトに任せる
- **なぜ候補になるのか:** 手間がゼロで、beautiful-mermaid の既定の出力がこの形である（手順 4 で実測）
- **使う場面:** 飾りの図で、読み上げで飛ばされても困らないとき。そのときは `aria-hidden="true"` で明示的に隠す
- **避ける場面:** 内容を伝える図。名前のない画像になるか、中の文字がばらばらに読まれる
- **今回の判断:** 採らない。このサイトの図は内容を伝えるためにある
- **判断が変わる条件:** なし。飾りの図なら、役割を付けないのではなく `aria-hidden="true"` で隠す

**見分け方:**

| 状況                                                              | 選ぶ案                      |
| ----------------------------------------------------------------- | --------------------------- |
| 図の意味を一言の名前と本文で伝えられる                            | `role="img"` と名前         |
| 中の部品を1つずつたどれることに意味があり、部品に名前を付けられる | `role="graphics-document"`  |
| 飾りで、内容を伝えない                                            | `aria-hidden="true"` で隠す |

### 比較（変換の出力の見方）

**決めること:** `rehypeMermaid` を1段ずつ足すたびに、出来上がる HTML を見る方法を決める。足す段階は4つあり、そのほかにわざと壊す実験が4つある。合わせて10回以上、出力を見ることになる。

#### `sandbox/` に原稿と出力用のスクリプトを置き、端末に HTML を出す（この回で採る）

- **何をするものか:** 記事ページと同じ `createPostReader` で試し書きの原稿を HTML にし、ファイルに書き出す。見たい部分は `grep` で取り出す
- **なぜ候補になるのか:** 変換の処理は Next.js に依存させない作りなので（CLAUDE.md の制約）、Next.js を起動しなくても同じ処理を呼べる
- **使う場面:** プラグインの出力を、属性の1つまで比べたいとき。同じ確認を何度も繰り返すとき
- **避ける場面:** 色や大きさのように、サイトの CSS が当たった見た目を確かめたいとき
- **今回の判断:** 採る。1回の出力は数秒で、公開中の `content/` に手を入れずに済む。見た目は手順 11 で開発サーバーを使って確かめる
- **判断が変わる条件:** 確かめたいのが出力の属性ではなく見た目になったとき

#### 開発サーバーを起動し、ブラウザの DevTools で見る（採らない）

- **何をするものか:** `bun run d` で記事ページを開き、Elements パネルで SVG を見る
- **なぜ候補になるのか:** ふだんの開発のやり方で、サイトの CSS が当たった実際の見た目まで一度に見られる
- **使う場面:** 色、大きさ、暗い表示、読み上げの確かめ
- **避ける場面:** 属性の細かい比較を何度も繰り返すとき。DevTools で要素を開いて探す手間が毎回かかる。試し書きの原稿を `content/` に置くことになり、片付け忘れると公開される
- **今回の判断:** 見た目の確かめ（手順 11）にだけ使う
- **判断が変わる条件:** なし。見た目を見るときはこちらを使う

#### 本番ビルドの出力を見る（採らない）

- **何をするものか:** `bun run b` でビルドし、出来上がった HTML を見る
- **なぜ候補になるのか:** 公開されるものとまったく同じ出力を見られる
- **使う場面:** 公開の直前に、最終的な HTML を確かめたいとき
- **避ける場面:** 段階ごとに何度も見るとき。毎回、型検査とビルドを待つことになる
- **今回の判断:** 採らない。push の直前に lefthook が `bun run ay` でビルドと axe の検査を走らせるので、最後の確かめはそこで済む
- **判断が変わる条件:** ビルドのときだけ起きる問題を調べるとき

**見分け方:**

| 状況                                           | 選ぶ案                 |
| ---------------------------------------------- | ---------------------- |
| プラグインの出力を属性まで、何度も比べたい     | 端末に HTML を出す     |
| 色・大きさ・読み上げを確かめたい               | 開発サーバーとブラウザ |
| 公開されるものと同じ HTML を一度だけ確かめたい | 本番ビルド             |

### 現時点のバージョン（2026-12-13 確認）

| パッケージ          | バージョン                                                                      | この回での扱い                       |
| ------------------- | ------------------------------------------------------------------------------- | ------------------------------------ |
| beautiful-mermaid   | 1.1.3（最新。2026-02-26 公開）                                                  | そのまま                             |
| hast-util-from-html | 2.1.0（最新）                                                                   | そのまま                             |
| hast-util-to-string | 3.0.1（最新）                                                                   | そのまま                             |
| @shikijs/rehype     | 4.6.0（最新は 4.6.1。2026-12-07 公開で、`minimumReleaseAge` の3日は過ぎている） | そのまま。版上げはこの回では扱わない |
| remark-gfm          | 4.0.1（最新）                                                                   | 置き場所だけ変える                   |
| @mdx-js/mdx         | 3.1.1                                                                           | そのまま                             |
| mermaid（公式）     | 12.4.1（最新）                                                                  | 使っていない。比較のために記す       |
| rehype-mermaid      | 3.0.0（最新）                                                                   | 使っていない。比較のために記す       |

実行環境は bun 1.4.5、Node.js v24.22.3、next 16.4.6。

## 作業手順（全体の地図）

1. 試し書きの原稿を `sandbox/` に置く
2. 原稿を HTML にして端末に出すスクリプトを置き、完成形の出力を見る
3. `lib/rehypeMermaid.ts` を何もしない形にして、実装前の状態を見る
4. 探して描いて差し替えるだけの最小の形を作り、残る問題を出力で見つける
5. accTitle と accDescr を抜き出し、図に名前を付ける（この回の本題）
6. accTitle を消して、ビルドが止まるのを見る
7. ページに埋め込む前の手直し（`id`・`@import`・`style` 属性）を足す
8. 描けない図で止める処理を足し、元のファイルと同じになったことを `git diff` で確かめる
9. プラグインの順番を入れ替えて、Shiki が先にコードブロックを取る様子を見る
10. `remarkGfm` を `remarkPlugins` へ移す
11. 開発サーバーで、色・暗い表示・読み上げ・スマートフォンの幅を確かめる
12. `sandbox/` を片付ける

## 確認事項

- [ ] **この回の進め方** 推奨案「`lib/rehypeMermaid.ts` を空にして4段階で組み立て直し、最後に `git diff` で元と同じになったことを確かめる」で作成。理由は段階ごとに、足す前に何が壊れていたかを出力で見られるため。ただし、動いているコードを一時的に壊すので、途中でやめると記事の図が出ない状態が残る（`git restore lib/rehypeMermaid.ts` で戻せる）。コードを読むだけの進め方より時間もかかる
- [ ] **出力をどう見るか** 推奨案「`sandbox/` に原稿と `render.ts` を置き、端末に HTML を出す」で作成。理由は公開中の `content/` に手を入れず、開発サーバーなしで数秒ごとに出力を見られるため。ただしサイトの CSS が当たらないので、色と大きさは手順 11 で別に確かめる（比較「変換の出力の見方」）
- [ ] **`sandbox/` をコミットするか** 推奨案「コミットせず、手順 12 で片付ける」で作成。理由はこの回の観察のための使い捨ての道具で、記事にもサイトにも出ないため。ただし、次に同じ観察をしたくなったら作り直しになる。片付け忘れると、型検査と lint の対象に残る
- [ ] **`remarkGfm` の置き場所を直すか** 推奨案「この回で `remarkPlugins` へ移す」で作成。理由は計画 ADR が 4-6 に割り当てていた持ち越しで、今の置き方は remark-gfm の作りのおかげで偶然動いているだけだから。ただし画面は何も変わらない整理で、Mermaid とは別の話題になる。`lib/` を変えるので、push の直前に `bun run ay` が走り、待ち時間が増える
- [ ] **実装の ADR に残る「未確認」を埋めるか** 推奨案「手順 11 で WebKit・VoiceOver・スマートフォンの幅を本人が確かめ、完了のときに結果を ADR `20261209-2350` に追記する」で作成。理由は実装の ADR に未確認が4件残っているため。残る1件の `bun run ay` はこの回の push で、図のある記事を含めて走る。ただし VoiceOver の操作に慣れていないと、手順 11 に時間がかかる
- [ ] **ADR をどう分けるか** 推奨案「この回で決めたこと（進め方・観察の方法・`remarkGfm`）を新しい ADR に書き、Mermaid の描き方の決定は既存の ADR `20261209-2350` に任せる」で作成。理由は、描き方の決定は実装のときに済んでいて、この回で変わらないため。ただし Mermaid の経緯を追うには、ADR を2本読むことになる
- [ ] **【標準ルールからの逸脱】テストを書かない** 学習チケットでは TDD を適用しない（本人の判断、2026-11-03）

## ハンズオン

出力は 2026-12-13 に、このリポジトリの複製で実際に動かして写した（bun 1.4.5、beautiful-mermaid 1.1.3、next 16.4.6）。

---

### 準備：この回で何をするのか

`lib/rehypeMermaid.ts` は、原稿の ` ```mermaid ` のコードブロックを、ビルドのときに SVG の図に差し替えるプラグインである。この回ではこのファイルをいったん空にし、「探して描いて差し替える」だけの最小の形から始めて、4段階で元の形まで組み立て直す。段階ごとに試し書きの原稿を HTML にし、足す前にどんな問題があったかを `grep` で取り出して見る。最後に `git diff` で元のファイルとの差がないことを確かめれば、154行の全部について「なぜあるか」を一度は目で見たことになる。

#### rehypeMermaid が受け取るもの

` ```mermaid ` のコードブロックは `rehypeMermaid` に届く時点で、すでに Markdown ではなく HTML の木になっている。周辺知識の「全体の地図」で、`remark-rehype` を通ったあとの段である。形は次のとおり。

```html
<pre><code class="language-mermaid">flowchart LR
  accTitle: 原稿が記事のページになるまで
  A["原稿"] --> B["ビルド"]
</code></pre>
```

`rehypeMermaid` の仕事はこの `<pre>` を見つけて、中の文字を beautiful-mermaid に渡し、返ってきた `<svg>` と差し替えることだ。プラグインは木の上で動くので、文字列の置換ではなく「この要素をあの要素に取り替える」という操作になる。

#### 用意するもの

- このリポジトリの `dev` ブランチで、`bun install` が済んでいること
- macOS の Safari と VoiceOver（手順 5・11）
- 作業はすべてリポジトリのルートで行う

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
```

---

### 手順 1：試し書きの原稿を `sandbox/` に置く

リポジトリのルートに `sandbox/` フォルダを作り、`sandbox/sample.mdx` を次の内容で作る。

````mdx
---
title: Mermaid の試し書き
date: 2026-12-13
tags: [sandbox]
description: Mermaid の図がどんな HTML になるかを確かめるための、一時的な原稿です。
---

## 図1: 流れの図

```mermaid
flowchart LR
  accTitle: 原稿が記事のページになるまで
  accDescr: 原稿の MDX をビルドで HTML にし、読者のブラウザに届ける
  A["原稿"] --> B["ビルド"] --> C["読者"]
```

## 図2: 分かれ道の図

```mermaid
flowchart TD
  accTitle: 図にするかビルドを止めるかの分かれ道
  Q{"accTitle がある?"} -->|ある| OK["SVG にする"]
  Q -->|ない| NG["ビルドを止める"]
```

## ふつうのコード

```ts
const answer = 42;
```

## 表

| 道具   | 受け持つ木    |
| ------ | ------------- |
| remark | Markdown の木 |
| rehype | HTML の木     |
````

**なぜ** — `content/` に置いた原稿はサイトに公開され、Zenn・Qiita にも配られる。試し書きは別のフォルダに分けておけば、片付け忘れても公開されない。図を2枚にしたのは、手順 7 で `id` の重なりを見るためで、同じ種類（フローチャート）にそろえてある。accDescr は図1にだけ書き、図2と出力を比べられるようにした。最後の表は手順 10 で使う。

---

### 手順 2：原稿を HTML にして端末に出し、完成形の出力を見る

`sandbox/render.ts` を次の内容で作る。

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createPostReader } from "../lib/createPostReader";

// 記事ページと同じ読み込みの処理で、sandbox/ にある原稿を HTML にする
const { getPost } = createPostReader(import.meta.dirname);
const post = await getPost("sample");
if (!post) throw new Error("sandbox/sample.mdx が見つかりません");

const body = renderToStaticMarkup(createElement(post.Content));
// Safari でファイルを直接開いても文字化けしないよう、文字コードと言語を書いた枠に入れる
console.log(
  `<!doctype html><html lang="ja"><meta charset="utf-8"><title>${post.frontmatter.title}</title><body>${body}</body></html>`,
);
```

**なぜ** — `createPostReader` は原稿のフォルダを引数で受け取るので、`sandbox/` を渡せば、記事ページとまったく同じ処理（`rehypeMermaid` も Shiki も含む）で試し書きを HTML にできる。Next.js を起動しなくて済むのは、読み込みの処理を Next.js に依存させない作りにしてあるからだ。HTML の枠で包んでいるのは、手順 5 でこのファイルを Safari で開くためである。

動かして、出来た HTML から `<svg>` の開始タグだけを取り出す。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<svg[^>]*>' sandbox/out.html
```

期待される出力:

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 405.59000000000003 116.9" width="405.59000000000003" height="116.9" class="mermaid" role="img" aria-labelledby="mermaid-sample-1-title" aria-describedby="mermaid-sample-1-desc">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368.99899999999997 400.66700000000003" width="368.99899999999997" height="400.66700000000003" class="mermaid" role="img" aria-labelledby="mermaid-sample-2-title">
```

`grep -o` は、一致した部分だけを1行ずつ出す。HTML は長い1行につながっているので、`-o` がないと全体が出てしまう。`'<svg[^>]*>'` は「`<svg` から、`>` 以外の文字が続いて、最初の `>` まで」、つまり開始タグ1つぶんを表す。

これがこの回のゴールの出力だ。2つの図が `class="mermaid"` と `role="img"` を持ち、`aria-labelledby` で名前を指している。`aria-describedby` は accDescr を書いた図1にだけある。ここから先、この形に向かって組み立て直す。

---

### 手順 3：`lib/rehypeMermaid.ts` を何もしない形にして、実装前の状態を見る

`lib/rehypeMermaid.ts` の中身を、次の内容に置き換える。

```ts
// 何もしないプラグイン。Mermaid のコードブロックは、ふつうのコードとして Shiki に渡る
export function rehypeMermaid() {
  return () => {};
}
```

動かして、今度は `<pre>` の開始タグを取り出す。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<pre[^>]*>' sandbox/out.html
```

期待される出力:

```
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="mermaid のコード例">
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="mermaid のコード例">
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="ts のコード例">
```

`<svg>` は1つも出ない。2枚の図は `aria-label="mermaid のコード例"` の、ふつうのコードブロックになった。Shiki は `mermaid` もコードの言語の1つとして扱い、ふつうのコードブロックにする。プラグインがなければ、Zenn や Qiita と同じ書き方をしても、このサイトでは図にならない。

**なぜ** — 何もしない状態を一度見ておくと、このあと足す1行1行が「何もしない状態から何を変えたか」として見える。途中でやめたくなったら、`git restore lib/rehypeMermaid.ts` で元に戻せる。

---

### 手順 4：探して描いて差し替えるだけの、最小の形を作る

`lib/rehypeMermaid.ts` を次の内容に置き換える。

```ts
import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";

function isMermaidBlock(node: RootContent | ElementContent): node is Element {
  if (node.type !== "element" || node.tagName !== "pre") return false;
  const [code] = node.children;
  if (code?.type !== "element" || code.tagName !== "code") return false;
  const className = code.properties.className;
  return Array.isArray(className) && className.includes("language-mermaid");
}

function renderSvg(source: string): Element {
  const fragment = fromHtml(renderMermaidSVG(source, { transparent: true }), { fragment: true });
  const svg = fragment.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "svg",
  );
  if (!svg) throw new Error("beautiful-mermaid の出力に <svg> がありません");

  svg.properties.className = ["mermaid"];

  return svg;
}

export function rehypeMermaid() {
  return (tree: Root) => {
    function replace(parent: { children: (RootContent | ElementContent)[] }) {
      parent.children = parent.children.map((child) => {
        if (!isMermaidBlock(child)) {
          if ("children" in child) replace(child);
          return child;
        }

        return renderSvg(toString(child));
      });
    }

    replace(tree);
  };
}
```

上から順に、役割は次のとおり。

- `isMermaidBlock` は、準備で見た `<pre><code class="language-mermaid">` の形かどうかを確かめる。`node is Element` は、`true` を返したら引数を `Element` として扱ってよい、と TypeScript に伝える書き方である
- `renderSvg` は、図の文字を beautiful-mermaid に渡して SVG の文字列を受け取り、`fromHtml` で HTML の木に読み直す。`fromHtml` が返すのは `<svg>` を子に持つ木の根なので、`find` で `<svg>` を取り出す。`transparent: true` は、背景色を塗らない指定である
- `rehypeMermaid` の中の `replace` は木を上から順にたどる。図のコードブロックなら `renderSvg` の結果に差し替え、そうでなければ、その子どもに対して `replace` を呼び直す

**なぜ文字列のまま差し込まないのか** — beautiful-mermaid の出力は文字列だが、MDX は木を受け取って React の部品に変える。差し込むものも木の形にそろえておけば、このあとの手順で属性を1つずつ書き換えられる（周辺知識の「設計の考え方」）。

動かして、`<svg>` の開始タグを見る。あとで読み上げを聞き比べるので、出力を `before.html` として取っておく。

```bash
bun sandbox/render.ts > sandbox/out.html
cp sandbox/out.html sandbox/before.html
grep -o '<svg[^>]*>' sandbox/out.html
```

期待される出力:

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 405.59000000000003 246.70000000000002" width="405.59000000000003" height="246.70000000000002" style="--bg:#FFFFFF;--fg:#27272A" class="mermaid">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 433.20225 400.66700000000003" width="433.20225" height="400.66700000000003" style="--bg:#FFFFFF;--fg:#27272A" class="mermaid">
```

図にはなった。ただし手順 2 の完成形と比べると、問題が4つ残っている。1つずつ出力で見る。

**問題 1：accTitle と accDescr が、箱として描かれている。** 図の中の箱に書かれた文字（`data-label`）を取り出す。

```bash
grep -o 'data-label="[^"]*"' sandbox/out.html
```

期待される出力:

```
data-label="accTitle"
data-label="accDescr"
data-label="原稿"
data-label="ビルド"
data-label="読者"
data-label="ある"
data-label="ない"
data-label="ある"
data-label="ない"
data-label="accTitle"
data-label="accTitle がある?"
data-label="SVG にする"
data-label="ビルドを止める"
```

`accTitle` と `accDescr` が箱の名前として描かれている。beautiful-mermaid はこの2つの書式を知らず、ただの箱として扱う。そのぶん図1の高さは手順 2 の `116.9` から `246.7` に伸びた（`height` を比べてみてほしい）。「ある」「ない」が2回ずつ出るのは矢印の文字の持ち方によるもので、この回では気にしなくてよい。

**問題 2：矢印の部品の `id` が重なっている。**

```bash
grep -o ' id="[^"]*arrow[^"]*"' sandbox/out.html
```

期待される出力:

```
 id="arrowhead"
 id="arrowhead-start"
 id="arrowhead"
 id="arrowhead-start"
```

beautiful-mermaid は、矢印の先の形を `id="arrowhead"` という名前で定義し、線から `url(#arrowhead)` で指す。この名前はライブラリの中で決め打ちなので、1ページに図が2枚あると同じ `id` が2つずつできる。

**問題 3：Google Fonts を読み込んでいる。**

```bash
grep -o '@import[^;]*;' sandbox/out.html
```

期待される出力:

```
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;
```

URL の途中の `;` で切れているが、Google Fonts から Inter という書体を読み込む行だと分かる。記事を開いただけで、読者のブラウザが Google に接続することになる。

**問題 4：色が `style` 属性に焼き込まれている。** 上の `<svg>` の開始タグにある `style="--bg:#FFFFFF;--fg:#27272A"` がそれだ。背景が白、文字が濃い灰色の、明るい表示の色に決め打ちされている。

もう1つ、開始タグに `role` も `aria-labelledby` もない。支援技術には名前のない SVG として渡る。

---

### 手順 5：この回の本題。accTitle と accDescr を抜き出し、図に名前を付ける

問題 1 と、名前がないことを、まとめて解く。`lib/rehypeMermaid.ts` を次の内容に置き換える。

```ts
import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";
import type { VFile } from "vfile";

// Mermaid の書式に合わせる。Zenn・Qiita の Mermaid も同じ書式で読み上げ用の説明を付ける
const ACC_TITLE = /^[ \t]*accTitle[ \t]*:(.*)$/m;
const ACC_DESCR_LINE = /^[ \t]*accDescr[ \t]*:(.*)$/m;
const ACC_DESCR_BLOCK = /^[ \t]*accDescr[ \t]*\{([^}]*)\}/m;

type Diagram = { source: string; title: string; descr: string | undefined };

function isMermaidBlock(node: RootContent | ElementContent): node is Element {
  if (node.type !== "element" || node.tagName !== "pre") return false;
  const [code] = node.children;
  if (code?.type !== "element" || code.tagName !== "code") return false;
  const className = code.properties.className;
  return Array.isArray(className) && className.includes("language-mermaid");
}

// beautiful-mermaid は accTitle・accDescr を知らず、ノードとして描いてしまうので、渡す前に抜き出す
function extractAccessible(text: string) {
  const title = ACC_TITLE.exec(text)?.[1]?.trim() || undefined;
  const descrMatch = ACC_DESCR_BLOCK.exec(text) ?? ACC_DESCR_LINE.exec(text);
  const descr = descrMatch?.[1]?.replace(/\s+/g, " ").trim() || undefined;
  const source = text
    .replace(ACC_TITLE, "")
    .replace(ACC_DESCR_BLOCK, "")
    .replace(ACC_DESCR_LINE, "");
  return { source, title, descr };
}

function renderSvg({ source, title, descr }: Diagram, prefix: string): Element {
  const fragment = fromHtml(renderMermaidSVG(source, { transparent: true }), { fragment: true });
  const svg = fragment.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "svg",
  );
  if (!svg) throw new Error("beautiful-mermaid の出力に <svg> がありません");

  // role="img" にすると中の文字は読み上げられないので、図の内容は accTitle と accDescr で伝える
  const titleId = `${prefix}title`;
  const descrId = `${prefix}desc`;
  const labels: Element[] = [
    {
      type: "element",
      tagName: "title",
      properties: { id: titleId },
      children: [{ type: "text", value: title }],
    },
  ];
  if (descr) {
    labels.push({
      type: "element",
      tagName: "desc",
      properties: { id: descrId },
      children: [{ type: "text", value: descr }],
    });
  }
  svg.children.unshift(...labels);
  svg.properties.className = ["mermaid"];
  svg.properties.role = "img";
  svg.properties.ariaLabelledBy = [titleId];
  if (descr) svg.properties.ariaDescribedBy = [descrId];

  return svg;
}

export function rehypeMermaid() {
  return (tree: Root, file: VFile) => {
    let count = 0;

    function toDiagram(pre: Element): Diagram {
      const { source, title, descr } = extractAccessible(toString(pre));
      if (!title) {
        file.fail(
          "Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、図の種類を書いた行の次に「accTitle: 図の名前」を書いてください",
          pre,
        );
      }
      return { source, title, descr };
    }

    function replace(parent: { children: (RootContent | ElementContent)[] }) {
      parent.children = parent.children.map((child) => {
        if (!isMermaidBlock(child)) {
          if ("children" in child) replace(child);
          return child;
        }

        const diagram = toDiagram(child);
        count += 1;
        // ふせんの一覧のように1ページに複数の原稿が並んでも重ならないよう、原稿の名前も入れる
        const prefix = `mermaid-${file.stem ?? "content"}-${count}-`;
        return renderSvg(diagram, prefix);
      });
    }

    replace(tree);
  };
}
```

手順 4 から増えたのは次の部分だ。

- `ACC_TITLE` などの3つの正規表現は Mermaid の書式どおりに accTitle の1行、accDescr の1行、`accDescr { ... }` の複数行の書き方を探す。`m` を付けているので、`^` と `$` は原稿全体ではなく行の頭と終わりに一致する
- `extractAccessible` は、名前と説明を取り出したうえで、その行を消した図の文字（`source`）を返す。beautiful-mermaid に渡すのは、消したあとの文字だけになる
- `toDiagram` は、名前がなければ `file.fail()` でビルドを止める。第2引数に `<pre>` を渡しているので、エラーに原稿の行番号が付く（手順 6 で見る）
- `renderSvg` は、`<svg>` の先頭に `<title>` と `<desc>` を差し込み、`role="img"` と `aria-labelledby`・`aria-describedby` でそれらを指す。`ariaLabelledBy` を配列で書くのは、hast ではこの属性を「空白区切りの id の並び」として持つからだ
- `prefix` は、図ごとに違う `id` を作るための接頭辞である。原稿の名前（`file.stem`）と、その原稿の中で何枚目かの番号を組み合わせる。`<title>` の `id` が重なると、2枚目の図に1枚目の名前が付きかねない

動かして、手順 4 と同じところを見る。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<svg[^>]*>' sandbox/out.html
grep -o 'data-label="[^"]*"' sandbox/out.html
grep -o '<title id[^>]*>[^<]*</title>' sandbox/out.html
grep -o '<desc[^>]*>[^<]*</desc>' sandbox/out.html
```

期待される出力:

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 405.59000000000003 116.9" width="405.59000000000003" height="116.9" style="--bg:#FFFFFF;--fg:#27272A" class="mermaid" role="img" aria-labelledby="mermaid-sample-1-title" aria-describedby="mermaid-sample-1-desc">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368.99899999999997 400.66700000000003" width="368.99899999999997" height="400.66700000000003" style="--bg:#FFFFFF;--fg:#27272A" class="mermaid" role="img" aria-labelledby="mermaid-sample-2-title">
data-label="原稿"
data-label="ビルド"
data-label="読者"
data-label="ある"
data-label="ない"
data-label="ある"
data-label="ない"
data-label="accTitle がある?"
data-label="SVG にする"
data-label="ビルドを止める"
<title id="mermaid-sample-1-title">原稿が記事のページになるまで</title>
<title id="mermaid-sample-2-title">図にするかビルドを止めるかの分かれ道</title>
<desc id="mermaid-sample-1-desc">原稿の MDX をビルドで HTML にし、読者のブラウザに届ける</desc>
```

`accTitle` と `accDescr` の箱が消え、図1の高さは `116.9` に戻った。`<svg>` の開始タグには `role="img"` と `aria-labelledby` が付き、その先の `<title>` に accTitle の文が入っている。

ここで、名前があるときとないときの違いを耳で確かめる。今の出力を `after.html` として取っておき、手順 4 の `before.html` と一緒に Safari で開く。

```bash
cp sandbox/out.html sandbox/after.html
open -a Safari sandbox/before.html sandbox/after.html
```

⌘ + F5 で VoiceOver を起動する。VO キーは Control + Option で、VO + 右矢印で次の要素へ進む。それぞれのタブで「図1: 流れの図」の見出しから進め、図がどう読まれるかを聞き比べる。`after.html` では図1が accTitle の文と「画像」として読まれ、`before.html` では箱の文字がばらばらに読まれるか、図が飛ばされるはずだ（どう読まれるかは未確認。聞こえた文言を受け入れ条件にメモする）。もう一度 ⌘ + F5 で VoiceOver を終える。

Chrome でも確かめられる。`after.html` を Chrome で開き、DevTools の Elements パネルで `<svg>` を選んで、Accessibility タブの Name と Role を見る。

**この一点が分かると、この先の話がつながる。** `role="img"` を付けると、中の文字は読まれなくなり、図の中身を音で伝えられるのは名前と説明だけになる。

- だから accTitle を必須にし、ないときはビルドを止める（手順 6）
- だから accDescr という、名前より長い説明を書く欄がある
- だから Zenn・Qiita と同じ書式で書く。同じ原稿を配っても、どこでも名前が付く

---

### 手順 6：わざと壊して、accTitle がないとビルドが止まるのを見る

`sandbox/sample.mdx` の図2から、`accTitle:` の行を消す。

```text
flowchart TD
  Q{"accTitle がある?"} -->|ある| OK["SVG にする"]
```

動かす。

```bash
bun sandbox/render.ts > sandbox/out.html
```

期待される出力（抜粋）:

```
<リポジトリのパス>/sandbox/sample.mdx:13:1-17:4: Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、図の種類を書いた行の次に「accTitle: 図の名前」を書いてください
```

`13:1-17:4` は、エラーの場所が13行目の1文字目から17行目の4文字目まで、つまり図2のコードブロック全体だという意味だ。`file.fail()` の第2引数に `<pre>` を渡しているので、その要素が原稿のどこから来たかが付く。開発サーバーでも本番ビルドでも、同じ文がログに出て止まる。

**なぜ止めるのか** — 名前のない図をそのまま公開すると、読み上げでは「画像」としか伝わらない。書き手は画面で図を見ているので、名前がないことに気づけない。止めておけば、書き手が公開の前に必ず気づく。

確かめたら、消した行を元に戻す。

```text
flowchart TD
  accTitle: 図にするかビルドを止めるかの分かれ道
  Q{"accTitle がある?"} -->|ある| OK["SVG にする"]
```

---

### 手順 7：ページに埋め込む前の手直しを足す

手順 4 の問題 2〜4 を解く。`lib/rehypeMermaid.ts` を次の内容に置き換える。

```ts
import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";
import type { VFile } from "vfile";

// Mermaid の書式に合わせる。Zenn・Qiita の Mermaid も同じ書式で読み上げ用の説明を付ける
const ACC_TITLE = /^[ \t]*accTitle[ \t]*:(.*)$/m;
const ACC_DESCR_LINE = /^[ \t]*accDescr[ \t]*:(.*)$/m;
const ACC_DESCR_BLOCK = /^[ \t]*accDescr[ \t]*\{([^}]*)\}/m;

type Diagram = { source: string; title: string; descr: string | undefined };

function isMermaidBlock(node: RootContent | ElementContent): node is Element {
  if (node.type !== "element" || node.tagName !== "pre") return false;
  const [code] = node.children;
  if (code?.type !== "element" || code.tagName !== "code") return false;
  const className = code.properties.className;
  return Array.isArray(className) && className.includes("language-mermaid");
}

// beautiful-mermaid は accTitle・accDescr を知らず、ノードとして描いてしまうので、渡す前に抜き出す
function extractAccessible(text: string) {
  const title = ACC_TITLE.exec(text)?.[1]?.trim() || undefined;
  const descrMatch = ACC_DESCR_BLOCK.exec(text) ?? ACC_DESCR_LINE.exec(text);
  const descr = descrMatch?.[1]?.replace(/\s+/g, " ").trim() || undefined;
  const source = text
    .replace(ACC_TITLE, "")
    .replace(ACC_DESCR_BLOCK, "")
    .replace(ACC_DESCR_LINE, "");
  return { source, title, descr };
}

function walk(node: Element, visit: (element: Element) => void) {
  visit(node);
  for (const child of node.children) {
    if (child.type === "element") walk(child, visit);
  }
}

// 矢印の部品の id がライブラリの中で固定されており、1ページに図が2つあると重複するので、図ごとの接頭辞を付ける
function prefixIds(svg: Element, prefix: string) {
  const renamed = new Map<string, string>();
  walk(svg, (element) => {
    const id = element.properties.id;
    if (typeof id !== "string") return;
    renamed.set(id, `${prefix}${id}`);
    element.properties.id = `${prefix}${id}`;
  });
  walk(svg, (element) => {
    for (const [key, value] of Object.entries(element.properties)) {
      if (typeof value !== "string" || !value.includes("url(#")) continue;
      element.properties[key] = value.replace(
        /url\(#([^)]+)\)/g,
        (_, id: string) => `url(#${renamed.get(id) ?? id})`,
      );
    }
  });
}

// Google Fonts を @import で読み込んでおり、記事を開くだけで読者のブラウザが Google に接続してしまうので消す。
// 書体は prose.ts でサイトのものを当てる
function removeFontImports(svg: Element) {
  for (const child of svg.children) {
    if (child.type !== "element" || child.tagName !== "style") continue;
    for (const text of child.children) {
      if (text.type === "text") text.value = text.value.replace(/@import\s+url\([^)]*\)\s*;/g, "");
    }
  }
}

function renderSvg({ source, title, descr }: Diagram, prefix: string): Element {
  const fragment = fromHtml(renderMermaidSVG(source, { transparent: true }), { fragment: true });
  const svg = fragment.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "svg",
  );
  if (!svg) throw new Error("beautiful-mermaid の出力に <svg> がありません");

  prefixIds(svg, prefix);
  removeFontImports(svg);

  // 色は prose.ts から CSS 変数で渡し、明るい表示と暗い表示の切り替えを Panda のトークンに任せる。
  // style 属性に色を残すと、そちらが優先されてトークンの色が効かない
  delete svg.properties.style;

  // role="img" にすると中の文字は読み上げられないので、図の内容は accTitle と accDescr で伝える
  const titleId = `${prefix}title`;
  const descrId = `${prefix}desc`;
  const labels: Element[] = [
    {
      type: "element",
      tagName: "title",
      properties: { id: titleId },
      children: [{ type: "text", value: title }],
    },
  ];
  if (descr) {
    labels.push({
      type: "element",
      tagName: "desc",
      properties: { id: descrId },
      children: [{ type: "text", value: descr }],
    });
  }
  svg.children.unshift(...labels);
  svg.properties.className = ["mermaid"];
  svg.properties.role = "img";
  svg.properties.ariaLabelledBy = [titleId];
  if (descr) svg.properties.ariaDescribedBy = [descrId];

  return svg;
}

export function rehypeMermaid() {
  return (tree: Root, file: VFile) => {
    let count = 0;

    function toDiagram(pre: Element): Diagram {
      const { source, title, descr } = extractAccessible(toString(pre));
      if (!title) {
        file.fail(
          "Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、図の種類を書いた行の次に「accTitle: 図の名前」を書いてください",
          pre,
        );
      }
      return { source, title, descr };
    }

    function replace(parent: { children: (RootContent | ElementContent)[] }) {
      parent.children = parent.children.map((child) => {
        if (!isMermaidBlock(child)) {
          if ("children" in child) replace(child);
          return child;
        }

        const diagram = toDiagram(child);
        count += 1;
        // ふせんの一覧のように1ページに複数の原稿が並んでも重ならないよう、原稿の名前も入れる
        const prefix = `mermaid-${file.stem ?? "content"}-${count}-`;
        return renderSvg(diagram, prefix);
      });
    }

    replace(tree);
  };
}
```

増えたのは、`renderSvg` の中の3行と、それが呼ぶ関数である。

- `prefixIds`（問題 2）は木を2回たどる。1回目で、すべての `id` に接頭辞を付け、元の名前と新しい名前の対応を覚える。2回目で、`url(#...)` を含む属性の中の名前を、新しい名前に書き換える。2回に分けるのは、参照する側が参照される `id` より先に出てきても、書き換え漏れが起きないようにするためだ
- `removeFontImports`（問題 3）は `<style>` の中の `@import url(...);` を消す。書体は `prose.ts` でサイトのものを当てる
- `delete svg.properties.style`（問題 4）は色を焼き込んだ `style` 属性を消す。色は `prose.ts` から CSS 変数で渡す（手順 11 で見る）

動かして見る。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<svg[^>]*>' sandbox/out.html
grep -o ' id="[^"]*arrow[^"]*"' sandbox/out.html
grep -o 'url(#[^)]*)' sandbox/out.html
grep -o '@import[^;]*;' sandbox/out.html
```

期待される出力:

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 405.59000000000003 116.9" width="405.59000000000003" height="116.9" class="mermaid" role="img" aria-labelledby="mermaid-sample-1-title" aria-describedby="mermaid-sample-1-desc">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368.99899999999997 400.66700000000003" width="368.99899999999997" height="400.66700000000003" class="mermaid" role="img" aria-labelledby="mermaid-sample-2-title">
 id="mermaid-sample-1-arrowhead"
 id="mermaid-sample-1-arrowhead-start"
 id="mermaid-sample-2-arrowhead"
 id="mermaid-sample-2-arrowhead-start"
url(#mermaid-sample-1-arrowhead)
url(#mermaid-sample-1-arrowhead)
url(#mermaid-sample-2-arrowhead)
url(#mermaid-sample-2-arrowhead)
```

最後の `grep` は何も出さない。`@import` が消えたからだ。

`id` は `mermaid-sample-1-` と `mermaid-sample-2-` で分かれ、線の側の `url(#...)` も新しい名前を指している。`<svg>` の開始タグから `style` 属性が消えた。

`style` 属性を消したので、ここから先の `sandbox/out.html` には色の値がどこからも渡らない。ブラウザで開いても、図は正しい色で出ない。色を渡すのは `prose.ts` で、`sandbox/` の HTML にはサイトの CSS が当たらないからだ。見た目は手順 11 で、開発サーバーの記事ページで確かめる。

---

### 手順 8：描けない図でビルドを止め、元のファイルと同じになったことを確かめる

最後の段階。`lib/rehypeMermaid.ts` を次の内容に置き換える。これが完成形で、コミット `174e088` で入ったファイルと同じものである。

```ts
import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";
import type { VFile } from "vfile";

// Mermaid の書式に合わせる。Zenn・Qiita の Mermaid も同じ書式で読み上げ用の説明を付ける
const ACC_TITLE = /^[ \t]*accTitle[ \t]*:(.*)$/m;
const ACC_DESCR_LINE = /^[ \t]*accDescr[ \t]*:(.*)$/m;
const ACC_DESCR_BLOCK = /^[ \t]*accDescr[ \t]*\{([^}]*)\}/m;

type Diagram = { source: string; title: string; descr: string | undefined };

function isMermaidBlock(node: RootContent | ElementContent): node is Element {
  if (node.type !== "element" || node.tagName !== "pre") return false;
  const [code] = node.children;
  if (code?.type !== "element" || code.tagName !== "code") return false;
  const className = code.properties.className;
  return Array.isArray(className) && className.includes("language-mermaid");
}

// beautiful-mermaid は accTitle・accDescr を知らず、ノードとして描いてしまうので、渡す前に抜き出す
function extractAccessible(text: string) {
  const title = ACC_TITLE.exec(text)?.[1]?.trim() || undefined;
  const descrMatch = ACC_DESCR_BLOCK.exec(text) ?? ACC_DESCR_LINE.exec(text);
  const descr = descrMatch?.[1]?.replace(/\s+/g, " ").trim() || undefined;
  const source = text
    .replace(ACC_TITLE, "")
    .replace(ACC_DESCR_BLOCK, "")
    .replace(ACC_DESCR_LINE, "");
  return { source, title, descr };
}

function walk(node: Element, visit: (element: Element) => void) {
  visit(node);
  for (const child of node.children) {
    if (child.type === "element") walk(child, visit);
  }
}

// 矢印の部品の id がライブラリの中で固定されており、1ページに図が2つあると重複するので、図ごとの接頭辞を付ける
function prefixIds(svg: Element, prefix: string) {
  const renamed = new Map<string, string>();
  walk(svg, (element) => {
    const id = element.properties.id;
    if (typeof id !== "string") return;
    renamed.set(id, `${prefix}${id}`);
    element.properties.id = `${prefix}${id}`;
  });
  walk(svg, (element) => {
    for (const [key, value] of Object.entries(element.properties)) {
      if (typeof value !== "string" || !value.includes("url(#")) continue;
      element.properties[key] = value.replace(
        /url\(#([^)]+)\)/g,
        (_, id: string) => `url(#${renamed.get(id) ?? id})`,
      );
    }
  });
}

// Google Fonts を @import で読み込んでおり、記事を開くだけで読者のブラウザが Google に接続してしまうので消す。
// 書体は prose.ts でサイトのものを当てる
function removeFontImports(svg: Element) {
  for (const child of svg.children) {
    if (child.type !== "element" || child.tagName !== "style") continue;
    for (const text of child.children) {
      if (text.type === "text") text.value = text.value.replace(/@import\s+url\([^)]*\)\s*;/g, "");
    }
  }
}

function renderSvg({ source, title, descr }: Diagram, prefix: string): Element {
  const fragment = fromHtml(renderMermaidSVG(source, { transparent: true }), { fragment: true });
  const svg = fragment.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "svg",
  );
  if (!svg) throw new Error("beautiful-mermaid の出力に <svg> がありません");

  prefixIds(svg, prefix);
  removeFontImports(svg);

  // 色は prose.ts から CSS 変数で渡し、明るい表示と暗い表示の切り替えを Panda のトークンに任せる。
  // style 属性に色を残すと、そちらが優先されてトークンの色が効かない
  delete svg.properties.style;

  // role="img" にすると中の文字は読み上げられないので、図の内容は accTitle と accDescr で伝える
  const titleId = `${prefix}title`;
  const descrId = `${prefix}desc`;
  const labels: Element[] = [
    {
      type: "element",
      tagName: "title",
      properties: { id: titleId },
      children: [{ type: "text", value: title }],
    },
  ];
  if (descr) {
    labels.push({
      type: "element",
      tagName: "desc",
      properties: { id: descrId },
      children: [{ type: "text", value: descr }],
    });
  }
  svg.children.unshift(...labels);
  svg.properties.className = ["mermaid"];
  svg.properties.role = "img";
  svg.properties.ariaLabelledBy = [titleId];
  if (descr) svg.properties.ariaDescribedBy = [descrId];

  return svg;
}

export function rehypeMermaid() {
  return (tree: Root, file: VFile) => {
    let count = 0;

    function toDiagram(pre: Element): Diagram {
      const { source, title, descr } = extractAccessible(toString(pre));
      if (!title) {
        file.fail(
          "Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、図の種類を書いた行の次に「accTitle: 図の名前」を書いてください",
          pre,
        );
      }
      return { source, title, descr };
    }

    function replace(parent: { children: (RootContent | ElementContent)[] }) {
      parent.children = parent.children.map((child) => {
        if (!isMermaidBlock(child)) {
          if ("children" in child) replace(child);
          return child;
        }

        const diagram = toDiagram(child);
        count += 1;
        // ふせんの一覧のように1ページに複数の原稿が並んでも重ならないよう、原稿の名前も入れる
        const prefix = `mermaid-${file.stem ?? "content"}-${count}-`;
        try {
          return renderSvg(diagram, prefix);
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          return file.fail(`Mermaid の図を描けませんでした: ${error.message}`, {
            place: child.position,
            cause: error,
          });
        }
      });
    }

    replace(tree);
  };
}
```

増えたのは、`replace` の中の `try` と `catch` だけだ。beautiful-mermaid が投げたエラーを受け止め、`file.fail()` で原稿の場所を付けて投げ直す。元のエラーは `cause` に入れて残す。

わざと、描けない種類の図を足して確かめる。`sandbox/sample.mdx` の `## ふつうのコード` の上に、円グラフを足す。

````mdx
## 図3: 円グラフ

```mermaid
pie
  accTitle: 記事の図の種類
  "流れの図" : 2
  "やりとりの図" : 1
```

## ふつうのコード
````

動かす。

```bash
bun sandbox/render.ts > sandbox/out.html
```

期待される出力（抜粋）:

```
<リポジトリのパス>/sandbox/sample.mdx:22:1-27:4: Mermaid の図を描けませんでした: Invalid mermaid header: "pie". Expected "graph TD", "flowchart LR", "stateDiagram-v2", etc.
```

その下に、`cause` に入れた beautiful-mermaid の元のエラーも出る。

```
error: Invalid mermaid header: "pie". Expected "graph TD", "flowchart LR", "stateDiagram-v2", etc.
```

`try` と `catch` がなければ、下の元のエラーだけが出る。どの原稿の何行目の図が原因かは書かれていないので、記事が増えたときに探すのが大変になる。

ただし、止まるのは図の種類が分からないときだけである。`flowchart LR` の次に `A -->` とだけ書いた図は、エラーにならずに一部だけが描かれた（2026-12-13、実測）。文法の誤りは画面で図を見て見つけるしかない。

確かめたら、足した円グラフ（`## 図3: 円グラフ` の見出しからコードブロックの終わりまで）を消す。

最後に、組み立て直したファイルが元のファイルと同じかを確かめる。

```bash
git diff --stat lib/rehypeMermaid.ts
```

何も出なければ、元のファイルと1文字も違わない。何か出たら、`git diff lib/rehypeMermaid.ts` で違う行を見る。たいていは貼り付けたときの取りこぼしなので、`git restore lib/rehypeMermaid.ts` で戻してよい。

---

### 手順 9：プラグインの順番を入れ替えて、Shiki が先にコードブロックを取る様子を見る

`lib/createPostReader.ts` の `rehypePlugins` で、`rehypeMermaid,` の行とその上のコメントを消し、Shiki の `[ ... ]` の後ろへ移す。並びの終わりが次の形になる。

```ts
      transformers: [nameCodeBlock],
    },
  ],
  rehypeMermaid,
],
```

動かす。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<svg[^>]*>' sandbox/out.html
grep -o '<pre[^>]*>' sandbox/out.html
```

期待される出力（`<svg>` の `grep` は何も出さない）:

```
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="mermaid のコード例">
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="mermaid のコード例">
<pre class="shiki shiki-themes github-light-high-contrast github-dark-high-contrast" style="background-color:light-dark(#ffffff, #0a0c10);--shiki-light-bg:#ffffff;--shiki-dark-bg:#0a0c10;color:light-dark(#0e1116, #f0f3f6);--shiki-light:#0e1116;--shiki-dark:#f0f3f6" tabindex="0" role="group" aria-label="ts のコード例">
```

手順 3 の、プラグインが何もしなかったときと同じ出力になった。エラーも出ない。

**なぜこうなるのか** — Shiki は `<pre><code class="language-mermaid">` を受け取ると、色を付けた自分の形の `<pre>` に作り替える。そのとき `language-mermaid` というクラスは残らない。あとから `rehypeMermaid` が来ても、`isMermaidBlock` が探す形がもうないので、黙って通り過ぎる。エラーにならないぶん、気づきにくい。`createPostReader.ts` の「Shiki より後に置くと」のコメントは、この事故を防ぐためにある。

確かめたら、`rehypeMermaid,` の行とコメントを、元の場所（`rehypeCollectHeadings,` の次、Shiki の `[` の前）に戻す。戻ったかどうかは図の数で確かめる。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<svg[^>]*>' sandbox/out.html | wc -l
```

期待される出力:

```
       2
```

---

### 手順 10：`remarkGfm` を `remarkPlugins` へ移す

この回でコミットに残る、ただ1つの変更である。

まず、今の置き方でも表が出ていることを確かめる。

```bash
grep -o '<table>' sandbox/out.html
```

期待される出力:

```
<table>
```

`remarkGfm` は「Markdown の木」の段の道具なのに、「HTML の木」の段の並び（`rehypePlugins`）に置かれていて、それでも表が出ている。理由は remark-gfm の中身にある。`node_modules/remark-gfm/lib/index.js` の本体を抜き出すと次のとおり。

```text
const data = self.data()

const micromarkExtensions =
  data.micromarkExtensions || (data.micromarkExtensions = [])
// （略）
micromarkExtensions.push(gfm(settings))
fromMarkdownExtensions.push(gfmFromMarkdown())
toMarkdownExtensions.push(gfmToMarkdown(settings))
```

unified は原稿を読む前に、並べたプラグインの関数を一度ずつ呼んで準備をさせる。remark-gfm はこの準備のときに、処理器が共有するメモ（`data`）へ「表や取り消し線の読み方」を書き足すだけで、木を書き換える仕事は持っていない。remark-parse はこのメモを原稿を読む瞬間に参照する（`node_modules/remark-parse/lib/index.js`）ので、どちらの並びで書き足しても間に合う。

木を書き換える remark のプラグインを同じように `rehypePlugins` に置くと、そうはいかない。Markdown の木を期待しているのに HTML の木を受け取り、何も見つけられずに素通りするか、壊れる。今の置き方は、remark-gfm がたまたまそういう作りでないから動いているだけだ。

`lib/createPostReader.ts` を次の形に直す。`rehypePlugins` から `remarkGfm,` の行を消し、その上に `remarkPlugins` の行を足す。

```ts
...runtime,
remarkPlugins: [remarkGfm],
rehypePlugins: [
  rehypeSlug,
  rehypeCollectHeadings,
```

動かす。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<table>' sandbox/out.html
```

期待される出力:

```
<table>
```

表は同じように出る。見た目は何も変わらない。

`remarkGfm` が何をしているかも外して見ておく。`remarkPlugins: [remarkGfm],` を `remarkPlugins: [],` に変えて動かす。

```bash
bun sandbox/render.ts > sandbox/out.html
grep -o '<table>' sandbox/out.html
grep -o '<p>| 道具[^<]*' sandbox/out.html
```

期待される出力（`<table>` の `grep` は何も出さない）:

```
<p>| 道具   | 受け持つ木    |
```

表が `|` の並んだただの段落になった。表の書き方は Markdown の元の仕様にはなく、GitHub が足した書き方（GFM）なので、remark-gfm がないと読めない。

確かめたら、`remarkPlugins: [remarkGfm],` に戻す。

---

### 手順 11：開発サーバーで、色・暗い表示・読み上げ・スマートフォンの幅を確かめる

ここまでは HTML の形を見てきた。色と大きさは、サイトの CSS が当たった記事ページでしか見られない。色を渡しているのは `app/_components/style/prose.ts` の次の部分で、この回では変えない。

```ts
  // Mermaid の図（lib/rehypeMermaid.ts）。色は beautiful-mermaid が公開している CSS 変数に、トークンで渡す。
  // 横に広い図は、横スクロールではなく縮めて収める。スクロールにすると全体を一度に見渡せないため
  "& .mermaid": {
    display: "block",
    maxInlineSize: "full",
    blockSize: "auto",
    marginInline: "auto",
    marginBlockEnd: "24",
    "--bg": "{colors.bg.default}",
    "--fg": "{colors.fg.default}",
    "--muted": "{colors.fg.muted}",
    "--surface": "{colors.bg.surface}",
    // 線と枠は、図の形を見分けるのに要るので、背景と 3:1 以上の差がある色にする（WCAG 1.4.11）
    "--line": "{colors.border.default}",
    "--border": "{colors.border.default}",
    "--accent": "{colors.fg.default}",
    // 内部の変数なので本来は触らないが、既定では文字色を 25% に薄めた色になり、文字のコントラストが 4.5:1 を割る。
    // クラス図の「+」「:」や、ER 図の「(no attributes)」に使われている。
    // Panda の CSS はカスケードレイヤーの中にあり、レイヤーの外にある SVG の <style> に負けるので !important を付ける
    "--_text-faint": "{colors.fg.muted} !important",
  },
  // SVG の <style> が書体を Inter に決めているので、上と同じ理由で !important を付ける
  "& .mermaid text": { fontFamily: "sans !important" },
  "& .mermaid .mono": { fontFamily: "mono !important" },
```

`--bg` と `--fg` には `!important` がなく、`--_text-faint` と書体にはある。手順 7 で `style` 属性を消したので、`--bg` と `--fg` を決める宣言は SVG の側に残っていない。だから `prose.ts` の宣言がそのまま効く。一方 `--_text-faint` と書体は、SVG の中の `<style>` が宣言している。その `<style>` はカスケードレイヤーの外にあり、レイヤーの中の Panda の CSS より強いので、`!important` で逆転させている（周辺知識の「設計の考え方」）。

開発サーバーを起動する。

```bash
bun run d
```

図が2枚ある記事 http://localhost:3000/posts/find-test-gaps-with-quality-characteristics を Chrome で開き、次を確かめる。見え方はどれも未確認なので、見た結果を受け入れ条件に記録する。

1. **暗い表示に切り替わるか。** DevTools を開き、⌘ + Shift + P で「Rendering」と入力して Rendering パネルを出す。「Emulate CSS media feature prefers-color-scheme」を `dark` にする。このサイトは OS の明暗の設定（`prefers-color-scheme`）に従うので、ページと一緒に、図の文字・線・箱の色も暗い表示の色に変わることを見る
2. **CSS 変数がどこから来ているか。** Elements パネルで `<svg class="mermaid">` を選び、Styles で `--bg` と `--fg` が `prose.ts` のトークンから来ていることを見る。`--_text-faint` は、SVG の `<style>` の宣言に取り消し線が引かれ、`!important` の宣言が効いているはずだ
3. **スマートフォンの幅で収まるか。** DevTools のデバイスツールバー（⌘ + Shift + M）で幅を 375px にし、図が本文の幅に縮んで、ページに横スクロールが出ないことを見る。文字の大きい箱がある図は、文字が小さくなる。読める大きさかどうかも見ておく
4. **Safari（WebKit）でも同じか。** 同じ URL を Safari で開き、1 と 3 を確かめる。Safari の開発メニューのレスポンシブ・デザイン・モード（⌘ + Option + R）で幅を変えられる。明暗は macOS のシステム設定の「外観」で切り替える
5. **読み上げで名前が聞こえるか。** Safari で VoiceOver を起動し（⌘ + F5）、VO + 右矢印で図まで進む。accTitle の文（「品質特性と確かめ方の関係」など）が読まれることを聞く

確かめたら、Control + C で開発サーバーを止める。

**なぜ** — 実装の ADR（`20261209-2350`）には、WebKit・VoiceOver・スマートフォンの幅が未確認として残っている。画面でしか分からないことは、人の目と耳で確かめるしかない。結果は完了のときにその ADR に追記する。

---

### 手順 12：`sandbox/` を片付ける

`sandbox/` を削除用のフォルダへ移す。

```bash
d=~/.claude/delete/$(date +%Y%m%d-%H%M); mkdir -p "$d" && mv sandbox "$d"/
git diff --stat
```

期待される出力:

```
 lib/createPostReader.ts | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```

この回の変更として出るのは `lib/createPostReader.ts` の1行の移動だけになる。手順 8 で元に戻した `lib/rehypeMermaid.ts` は出ない。ほかに作業中のファイルがあれば、それも一緒に出る。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                        | 原因と対処                                                                                                                  |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、…` | 図の中に `accTitle:` の行がない。手順 6 のあとなら、消した行を戻し忘れている                                                |
| `Mermaid の図を描けませんでした: Invalid mermaid header: "pie". …`          | beautiful-mermaid が描けない種類の図がある。手順 8 で足した円グラフを消し忘れている                                         |
| `sandbox/sample.mdx が見つかりません`                                       | `render.ts` が `sample.mdx` を見つけられない。ファイル名が違うか、`sandbox/` の外に置いている                               |
| `sample.mdx の frontmatter が正しくありません`                              | 手順 1 の `---` で囲んだ部分が欠けている。タグは英小文字と数字だけで書く決まりがある                                        |
| 手順 9 で戻したあとも `<svg>` が出ない                                      | `rehypeMermaid,` の行が、まだ Shiki の `[ ... ]` より後ろにある                                                             |
| 手順 8 の `git diff --stat` に何か出る                                      | 貼り付けで取りこぼした行がある。`git diff lib/rehypeMermaid.ts` で違う行を見るか、`git restore lib/rehypeMermaid.ts` で戻す |
| 開発サーバーの記事ページで、図がコードブロックのまま出る                    | `lib/rehypeMermaid.ts` が手順 3 の何もしない形のまま残っている。`git restore lib/rehypeMermaid.ts` で戻す                   |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] 手順 8 のあと、`git diff --stat lib/rehypeMermaid.ts` が何も出さない
- [ ] `lib/createPostReader.ts` で、`remarkGfm` が `remarkPlugins` にあり、`rehypePlugins` にない
- [ ] `sandbox/` が残っておらず、`git diff --stat` にこの回の変更として `lib/createPostReader.ts` だけが出る
- [ ] 手順 5 で、`before.html` と `after.html` の図1が VoiceOver でどう読まれたかをメモした（ここに書く: ）
- [ ] 開発サーバーの記事ページで、暗い表示に切り替えると、図の文字・線・箱の色も切り替わる（Chrome と Safari）
- [ ] 幅 375px で、図がはみ出さず、ページに横スクロールが出ない（Chrome と Safari）
- [ ] Safari と VoiceOver で、図に来たときに accTitle の文が読まれる（読まれた文言: ）
- [ ] 静的検証が通り、push している（push の直前に `bun run ay` が走って通る）

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] remark と rehype の違いと、`rehypeMermaid` が rehype の側にある理由を説明できる
- [ ] `rehypeMermaid` を Shiki より後ろに置くとどうなるか、なぜエラーにならないかを説明できる
- [ ] accTitle を図に渡す前に抜き出す理由と、`role="img"` を付けると何が読まれなくなるかを説明できる
- [ ] ライブラリが出した `id`・`@import`・`style` 属性を、ページに埋め込む前に手直しする理由を、それぞれ説明できる
- [ ] `remarkGfm` が `rehypePlugins` に置かれていても動いていた理由を説明できる

## 参考

- [lukilabs/beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid)
- [Mermaid: Accessibility Options](https://mermaid.js.org/config/accessibility.html)
- [Mermaid: new-diagram.md（アクセシビリティの共通の作り）](https://github.com/mermaid-js/mermaid/blob/develop/packages/docs/community/new-diagram.md)
- [remcohaszing/rehype-mermaid](https://github.com/remcohaszing/rehype-mermaid)
- [MDX: GitHub flavored markdown](https://mdxjs.com/guides/gfm/)
- [remarkjs/remark-gfm](https://github.com/remarkjs/remark-gfm)
- [unifiedjs/unified](https://github.com/unifiedjs/unified)
- [MDN: ARIA img role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/img_role)
- [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/)
- [WAI-ARIA Graphics Module](https://www.w3.org/TR/graphics-aria-1.0/)
- [WCAG 2.2 Understanding 1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html)
- [WCAG 2.2 Understanding 1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [HTML Living Standard: The id attribute](https://html.spec.whatwg.org/multipage/dom.html#the-id-attribute)
- [MDN: @layer](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)
- [W3C WAI: How People with Disabilities Use the Web](https://www.w3.org/WAI/people-use-web/)
