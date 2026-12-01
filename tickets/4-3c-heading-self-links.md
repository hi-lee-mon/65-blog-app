# 4-3c: 記事の見出し全体を、その節へのリンクにする

- 起票日: 2026-12-01
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善、全7回）に、1回を差し込む
- ADR: `docs/adr/20261201-1200-heading-self-links.md`（この回で決めたこと。状態は「提案」）
- 前提: 4-3（見出しの `##` の印）が入っていること
- ステータス: 未着手

## 全体のどこか

4-0 のあとの改善7回の途中に、もう1回を差し込む。4-3 で付けた見出しの印を引き継ぐ回なので、4-3b の次の 4-3c にした。

| Step | 内容                                                   | 進捗           |
| ---- | ------------------------------------------------------ | -------------- |
| 4-1  | ヘッダーを短くし、固定して、スクロールで出し入れする   | ■■■ 完了       |
| 4-2  | 記事カードに説明とタグを足す                           | ■■■ 完了       |
| 4-3  | 記事の見出しを整え、目次を PC は右、スマホは冒頭に置く | ■■■ 完了       |
| 4-3b | アクセス解析で送っている情報を `/privacy` に書く       | ■■■ 完了       |
| 4-3c | 記事の見出し全体を、その節へのリンクにする             | □□□ ← いまここ |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く         | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                 | □□□            |
| 4-6  | Mermaid の図を描く                                     | □□□            |
| 3-5b | 共有画像にアイコンとデザインを当てる                   | □□□            |

この回で扱わないもの: リンクをクリップボードへコピーするボタン、ふせん（`/notes`）の見出しの見た目。

## なぜこれをやるか

記事の一部だけを人に紹介したいとき、いまは目次まで戻って節のリンクを探すしかない。見出しそのものを押せばアドレスバーの URL が `…/posts/slug#節の-id` に変わるようにすれば、読者は読んでいる節の URL をその場で手に入れられる。

4-3 で付けた `##` の印は Markdown の見出しの書き方をなぞった飾りだった。この回で印もリンクの一部にし、「押すとその節を指せる場所」という役目を持たせる。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  MDX["原稿<br/>content/*.mdx"] --> MD["remark<br/>Markdown の木"]
  MD --> HAST["rehype<br/>HTML の木"]
  subgraph plugins["rehypePlugins（上から順に通る）"]
    SLUG["rehype-slug<br/>見出しに id を付ける"]
    AUTO["rehype-autolink-headings<br/>見出しの中身を a で包む"]
    COL["rehypeCollectHeadings<br/>目次用に h2 を集める"]
  end
  HAST --> SLUG --> AUTO --> COL
  COL --> REACT["React の部品<br/>Content"]
  REACT --> CSS["prose.ts<br/>見た目を決める"]
```

図から分かること:

- 見出しをリンクにする処理は、ビルド時に HTML の木を書き換える段階で行う。原稿の MDX は1文字も変えない
- `rehype-autolink-headings` は `rehype-slug` が付けた `id` を使う。だから順番が逆だと何も起きない（手順 4 で確かめる）
- 目次を作る `rehypeCollectHeadings` は見出しの文字だけを取り出すので、中に `<a>` が増えても目次はそのまま動く（実測）

### 用語

| 用語                       | たとえ                                                                     | 正確な意味                                                                                                            | この回での出番 |
| -------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------- |
| rehype のプラグイン        | ベルトコンベアの途中に立つ作業員。流れてきた HTML の木に手を加えて次へ渡す | unified の処理の中で、HTML の木（hast）を受け取って書き換える関数                                                     | 手順 2         |
| `id` と `#` 付きの URL     | 本のページ番号。番号が分かれば、その場所を直接開ける                       | 要素に付けた `id` を URL の末尾に `#id` と書くと、ブラウザがその要素まで画面を送る。この `#` 以降をフラグメントと呼ぶ | 手順 3         |
| 自己リンク（パーマリンク） | 節の入口に貼った「この場所の住所」の札                                     | その見出し自身の `id` を指すリンク。押すとアドレスバーの URL がその節を指す形に変わる                                 | 手順 3         |
| `behavior`                 | 札をどこに貼るかの指定。見出しの前、後ろ、見出しごと包む、など             | `rehype-autolink-headings` の設定で、リンクを見出しのどこに入れるかを決める                                           | 手順 2、比較   |
| 詳細度（specificity）      | 張り紙の強さ。同じ場所に2枚あると、強いほうが勝つ                          | 同じ要素に複数の CSS が当たったとき、どれを使うかを決める点数。セレクターのクラスや要素の数で決まる                   | 手順 5         |

### 設計の考え方

`rehype-autolink-headings` は「見出しに id があれば、そこへのリンクを入れる」ことだけをする。id を付ける仕事は `rehype-slug` に任せている。unified のプラグインは1つの道具に1つの仕事だけをさせ、組み合わせて使う作りになっている。おかげで id の付け方（日本語をどう残すかなど）を変えても、リンクの側は何も変えなくてよい。

既定の `behavior` は `prepend`（見出しの文字の前に、中身が空のリンクを足す）で、そのリンクに `aria-hidden="true"` と `tabindex="-1"` を付ける（出典: rehype-autolink-headings 7.1.0 の README）。読み上げソフトにもキーボードにも隠したリンクを足し、アイコンは CSS で描く、という前提の既定値である。このリポジトリは a11y を最優先にしているので、マウスでしか押せないリンクになるこの既定値は使わない。

### ベストプラクティス

見出しの自己リンクの置き方には、実務の資料でも意見が分かれている。

- **見出しの文字全体をリンクで包む（wrap）**: MDN Web Docs と The Web Almanac がこの形を採っている。一方で、見出しの文字を選択してコピーしにくくなる欠点がある（出典: [Amber Wilson「Are your anchor links accessible?」](https://dev.to/ambrwlsn/are-your-anchor-links-accessible-37ak)）
- **見出しの外に、別のリンクを並べる**: 見出しの中にリンクを入れないので、読み上げソフトは見出しをただの見出しとして読む。リンクには「〇〇の節へのリンク」のような、見出しとは別の名前を付ける。Zach Leatherman の `@zachleat/heading-anchors` はこの形を採っている（出典: [npm の README](https://npmjs.com/package/@zachleat/heading-anchors)）
- **見出しの中に別の名前のリンクを入れない**: リンクに `aria-label` を付けて見出しの中に置くと、見出しの名前がリンクの名前に置き換わる読み上げソフトがある（出典: [WebAIM のメーリングリスト](https://webaim.org/discussion/mail_message?id=48419)）。リンクの名前と見出しの文字を同じにしておくのが安全である（出典: [GitLab の issue 463385](https://gitlab.com/gitlab-org/gitlab/-/issues/463385)）

このリポジトリは wrap を採る。リンクの名前が見出しの文字とまったく同じになり、上の3点目の問題が起きない。文字の選択のしにくさは比較の「wrap」の項で扱う。

### 比較（見出しのどこにリンクを入れるか）

**決めること:** 記事の `h2` と `h3` を、その見出し自身の `id` へのリンクにする。`rehype-autolink-headings` の `behavior` に何を指定するかを決める。`/posts/understanding-quality` には `h2` が並んでおり、どれも目次から飛べる（実測）。

#### wrap: 見出しの文字全体をリンクで包む（この回で採る）

- **何をするものか:** `<h2 id="x"><a href="#x">見出しの文字</a></h2>` の形にする。見出しのどこを押しても、その節の URL になる
- **なぜ候補になるのか:** 押せる範囲がいちばん広く、リンクの名前が見出しの文字と同じになるので、名前を別に考えなくてよい。MDN Web Docs が採っている（出典: Amber Wilson の記事）
- **使う場面:** 記事やドキュメントのように、見出しの文字が短く、そのまま節の名前として通じるとき。スマートフォンで指で押すことが多いとき
- **避ける場面:** 読者が見出しの文字をよくコピーするページ（用語集など）。ドラッグで選ぼうとするとリンクを掴んでしまい、選びにくい。また、見出しの中に別のリンクを含めたいとき（リンクの中にリンクは置けない）
- **今回の判断:** 採る。スマートフォンで読む人が多い前提なので、押せる範囲が広いほうがよい。4-3 で付けた `##` の印もリンクの中に入れられ、「印を押すと節の URL になる」という最初の要望を満たす
- **判断が変わる条件:** 読者から「見出しの文字をコピーしにくい」と言われたら、別のリンクを並べる形に移る

#### 見出しの外に、別のリンクを並べる（採らない）

- **何をするものか:** `<h2 id="x">見出しの文字</h2>` のすぐ後ろに `<a href="#x">` を置く。リンクには「見出しの文字 の節へのリンク」のような、見出しとは別の名前を付ける
- **なぜ候補になるのか:** 見出しの意味と、リンクの意味を分けられる。読み上げソフトで見出しを順にたどっても、見出しはただの見出しとして読まれる。`@zachleat/heading-anchors` が採っている
- **使う場面:** 見出しの文字をよくコピーするページ。見出しの中に別のリンクや、ほかの部品を入れたいとき
- **避ける場面:** 押せる範囲を広くしたいとき。印だけがリンクになるので、指で押すには小さい（WCAG 2.5.8 は押せる範囲を 24 × 24 CSS px 以上にするよう求めている）
- **今回の判断:** 採らない。リンクの名前と、画面には出ない説明の文字を自分で組み立てる手間が増える。`rehype-autolink-headings` だけでは作れず、`content` に関数を渡すか、自作のプラグインが要る
- **判断が変わる条件:** 見出しの中にほかの部品（バッジなど）を入れることになったら、この形に移る

#### prepend: 文字の前に、隠したリンクを足す（採らない）

- **何をするものか:** 既定値。見出しの文字の前に、中身が空のリンクを `aria-hidden="true"` と `tabindex="-1"` 付きで足す。印は CSS で描く
- **なぜ候補になるのか:** 設定なしで動く既定値で、GitHub の README のように「ポインターを載せると左に印が出る」見た目を作りやすい
- **使う場面:** マウスで読む人が多く、節の URL を取る機能はおまけで、読み上げソフトやキーボードには関係ないと割り切れるとき
- **避ける場面:** キーボードや読み上げソフトでも同じことをできるようにしたいとき。`tabindex="-1"` のリンクには Tab で止まれず、`aria-hidden` で読み上げにも出ない
- **今回の判断:** 採らない。このリポジトリは a11y を最優先にしており、マウスでしか使えない機能は足さない
- **判断が変わる条件:** なし。`aria-hidden` を外して名前を付けるなら、それは「別のリンクを並べる」案と同じものになる

**見分け方:**

| 状況                                                               | 選ぶ案                                |
| ------------------------------------------------------------------ | ------------------------------------- |
| 見出しが短い文で、スマートフォンでも押しやすくしたい               | wrap                                  |
| 見出しの文字をよくコピーする、または見出しの中にほかの部品を入れる | 別のリンクを並べる                    |
| どの入力方法でも使えることを求めない                               | prepend（このリポジトリでは選ばない） |

### a11y の解説

| 実装                                                       | 入れたとき、どう伝わるか                                                                              | 入れないと、どうなるか                                    | 誰が困るか                         | 根拠                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| 見出しの中を `<a href="#id">` で包む                       | 読み上げソフトは見出しとリンクの両方として伝える。VoiceOver での読み上げは未確認（手順 6 で確かめる） | 節の URL を取るには、目次まで戻って右クリックするしかない | 読んでいる節を人に紹介したい人全員 | —                                                                       |
| `##` を `a::before` に置き、代替テキストを `""` にする     | リンクの名前は見出しの文字だけになり、「シャープシャープ」とは読まれない                              | 印をリンクの外に置くと、印を押しても何も起きない          | 印を押せば飛べると考えて押した人   | CSS Generated Content Level 3 の代替テキスト                            |
| ポインターを載せたとき、フォーカスしたときに印の色を変える | 見出しがリンクであることに、押す前に気づける                                                          | 見出しの見た目のままなので、押せることに気づかない        | マウスの人、キーボードの人         | WCAG 2.4.7（フォーカスの見た目は既存の `*:focus-visible` の枠で満たす） |

いちばん気にかけたいのは、読み上げソフトで見出しを順にたどって読む人である。WebAIM の調査では、長いページで目的の情報を探すとき、読み上げソフトの利用者の多くは見出しをたどる（出典: [WebAIM Screen Reader User Survey #10](https://webaim.org/projects/screenreadersurvey10/)）。見出しの中のリンクの名前が見出しの文字と違うと、見出しの一覧に出る名前まで変わってしまう読み上げソフトがある。wrap で、リンクの文字を見出しの文字と同じにしておけば、見出しの一覧の名前は今と変わらない。

### 現時点のバージョン（2026-12-01 確認）

| パッケージ               | バージョン               | この回での扱い                   |
| ------------------------ | ------------------------ | -------------------------------- |
| rehype-autolink-headings | 7.1.0（2023-11-08 公開） | 新しく入れる                     |
| rehype-slug              | 6.0.0                    | そのまま                         |
| hast-util-to-string      | 3.0.1                    | そのまま（目次の文字を取り出す） |

`rehype-autolink-headings` はインストール時のスクリプトを持たないので、`trustedDependencies` に足さなくてよい（実測）。

## 作業手順（全体の地図）

1. `rehype-autolink-headings` を入れる
2. 記事の読み込み処理に、見出しをリンクで包むプラグインを足す
3. 見出しが `<a>` で包まれたことを、ターミナルとブラウザで確かめる
4. プラグインの順番をわざと逆にして、何も起きなくなるのを見る
5. 見出しのリンクに、本文のリンクの色と下線が付かないようにし、`##` をリンクの中に移す
6. キーボードと VoiceOver で、見出しのリンクを使ってみる

## 確認事項

- [ ] **見出しのどこにリンクを入れるか** 推奨案「wrap（見出しの文字全体をリンクで包む）」で作成。理由は、押せる範囲が広く、リンクの名前が見出しの文字と同じになるから（比較を参照）。ただし、見出しの文字をドラッグで選んでコピーしにくくなる
- [ ] **`##` の印をリンクの中に入れるか** 推奨案「入れる（`h2::before` を `h2 > a::before` に変える）」で作成。理由は印を押しても節の URL になるようにするため。ただし、印の CSS が「見出しの中にリンクがある」ことを前提にするので、プラグインを外すと印も消える
- [ ] **見出しのリンクの見た目** 推奨案「見出しの色のまま下線も付けず、ポインターを載せたときとフォーカスしたときだけ `##` をリンクの色にする」で作成。理由は、見出しが全部リンクの青になると、本文のリンクと見分けにくくなるから。ただし、ポインターを載せるまで見出しが押せることに気づきにくい。スマートフォンでは載せる操作がないので、押してみるまで分からない
- [ ] **どの深さの見出しをリンクにするか** 推奨案「プラグインの既定のまま `h1`〜`h6` すべて」で作成。理由は、`test` で絞る設定が要らず、記事に `h4` が出てきても同じように節の URL を取れるから。ただし、印（`##`）が付くのは `h2` と `h3` だけで、`h4` 以下は印なしのリンクになる
- [ ] **ふせんの見出しも対象にするか** 推奨案「対象にする」で作成。理由は、記事とふせんは同じ `createReader` を通るので、分けるには設定を2つ持つ必要があるから。ただし、ふせんの見出しの見た目はこの回では確かめない

## ハンズオン

出力は検証用に複製したリポジトリで実際に動かして写した（2026-12-01、bun 1.4.5 / rehype-autolink-headings 7.1.0）。

---

### 準備：この回で何をするのか

記事の見出しを、その見出し自身へのリンクにする。押すとアドレスバーの URL の末尾が `#見出しの-id` に変わり、その URL を人に送れば、相手は同じ節から読み始められる。HTML の書き換えはビルド時にプラグインが行い、見た目は `prose.ts` で整える。

#### 見出しの id とリンクの関係

4-3 で目次を作ったとき、`rehype-slug` が見出しに `id` を付けていた。目次のリンクはその `id` を指している。この回は同じ `id` を指すリンクを見出しの中にも置く。

```mermaid
flowchart LR
  TOC["目次のリンク<br/>a href=#x"] -->|"押すと飛ぶ"| H["見出し<br/>h2 id=x"]
  SELF["見出しの中のリンク<br/>a href=#x（この回で足す）"] -->|"押すと URL が変わる"| H
```

図から分かること:

- 目次のリンクも見出しのリンクも同じ `id` を指している。新しく番号を振る必要はない
- 見出しのリンクを押すと、自分自身へ飛ぶので画面はほぼ動かない。変わるのはアドレスバーの URL である

#### 用意するもの

- 開発サーバーが動くこと（`bun run d`）
- 見出しのある記事（`content/understanding-quality.mdx`）

---

### 手順 1：`rehype-autolink-headings` を入れる

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun add rehype-autolink-headings
```

期待される出力（抜粋）:

```
installed rehype-autolink-headings@7.1.0
```

`package.json` に版が固定で書かれたことを確かめる。

```bash
grep rehype-autolink-headings package.json
```

期待される出力:

```
    "rehype-autolink-headings": "7.1.0",
```

**なぜ** — 見出しをリンクで包む処理を自分で書くこともできるが、`id` の有無の判定や、すでにリンクを含む見出しの扱いまで書くと長くなる。unified の公式の組織（rehypejs）が保守しているプラグインを使う。`bunfig.toml` の `exact = true` で `^` が付かずに固定される。

---

### 手順 2：この回の本題。見出しをリンクで包むプラグインを足す

`lib/createPostReader.ts` を開く。`import rehypeSlug from "rehype-slug";` の次の行に、1行足す。

```ts
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
```

同じファイルの `rehypePlugins` の配列で、`rehypeSlug,` の次の行に2行足す。

```ts
rehypeSlug,
// 見出し全体を、その見出しの id へのリンクで包む。id が要るので rehypeSlug の後に置く
[rehypeAutolinkHeadings, { behavior: "wrap" }],
remarkGfm,
```

足したあとの `rehypePlugins` は次の形になる。

```ts
        rehypePlugins: [
          rehypeSlug,
          // 見出し全体を、その見出しの id へのリンクで包む。id が要るので rehypeSlug の後に置く
          [rehypeAutolinkHeadings, { behavior: "wrap" }],
          remarkGfm,
          rehypeCollectHeadings,
```

**なぜ** — `[プラグイン, 設定]` の配列で渡すと、プラグインに設定を渡せる。`behavior: "wrap"` で、見出しの文字全体を `<a>` で包む（周辺知識の比較を参照）。`rehypeSlug` の後に置くのは、このプラグインが「すでに `id` を持つ見出しだけ」を相手にするからである。周辺知識の全体の地図で、`rehype-slug` から `rehype-autolink-headings` へ矢印が伸びているのがこの順番になる。

この1行で、記事の HTML の構造が変わる。次の手順で、何が変わったかを目で見る。

---

### 手順 3：見出しが `<a>` で包まれたことを確かめる

#### 3-a：ターミナルで HTML を見る

記事を1本読み込んで、最初の `h2` の HTML と、目次用に集めた見出しを表示する。

```bash
bun -e 'import { createPostReader } from "./lib/createPostReader"; import { renderToStaticMarkup } from "react-dom/server"; import { createElement } from "react"; const post = await createPostReader("content").getPost("understanding-quality"); console.log(renderToStaticMarkup(createElement(post.Content)).match(/<h2[^>]*>.*?<\/h2>/)[0]); console.log(post.headings[0]);'
```

このコマンドは記事の読み込み処理（`createPostReader`）で記事を読み、React の部品を HTML の文字列に変えて、最初の `<h2>` だけを取り出す。ファイルは作らない。

期待される出力:

```
<h2 id="バグがなければ品質が高いといえるのだろうか"><a href="#バグがなければ品質が高いといえるのだろうか">バグがなければ「品質が高い」といえるのだろうか？</a></h2>
{
  id: "バグがなければ品質が高いといえるのだろうか",
  text: "バグがなければ「品質が高い」といえるのだろうか？",
}
```

**なぜ** — ブラウザで見る前に、ビルドの段階で HTML が変わっていることを確かめる。`<h2 id="…">` の中に、同じ `id` を指す `<a href="#…">` が入っている。2つ目の出力は目次に渡る値で、`text` に `<a>` が混ざらず文字だけになっている。目次は何も直さなくてよい。

#### 3-b：ブラウザで押してみる

```bash
bun run d
```

`http://localhost:3000/posts/understanding-quality` を開き、最初の見出しを押す。

確かめること:

- アドレスバーの URL の末尾に `#バグがなければ品質が高いといえるのだろうか` が付く（画面のアドレスバーでは日本語のまま見える）
- 見出しが青い文字に下線付きになっている。本文のリンクの見た目がそのまま当たっているためで、手順 5 で直す

**なぜ** — 見出しを押しても画面はほとんど動かない。自分自身へ飛ぶからである。変わったのは URL で、この URL をコピーして別のタブで開くと、その見出しから表示される。固定したヘッダーの下に見出しが隠れないのは、`panda.config.ts` の `scrollPaddingBlockStart` が効いているからで、この回で足すものはない。

---

### 手順 4：わざと順番を逆にして、何も起きなくなるのを見る

`lib/createPostReader.ts` の `rehypePlugins` で、`rehypeSlug,` の行を、`rehypeAutolinkHeadings` の行の下へ移す。

```ts
// 見出し全体を、その見出しの id へのリンクで包む。id が要るので rehypeSlug の後に置く
[rehypeAutolinkHeadings, { behavior: "wrap" }],
rehypeSlug,
```

手順 3-a と同じコマンドを実行する。

```bash
bun -e 'import { createPostReader } from "./lib/createPostReader"; import { renderToStaticMarkup } from "react-dom/server"; import { createElement } from "react"; const post = await createPostReader("content").getPost("understanding-quality"); console.log(renderToStaticMarkup(createElement(post.Content)).match(/<h2[^>]*>.*?<\/h2>/)[0]); console.log(post.headings[0]);'
```

期待される出力:

```
<h2 id="バグがなければ品質が高いといえるのだろうか">バグがなければ「品質が高い」といえるのだろうか？</h2>
{
  id: "バグがなければ品質が高いといえるのだろうか",
  text: "バグがなければ「品質が高い」といえるのだろうか？",
}
```

エラーは出ないのに、`<h2>` の中から `<a>` が消えている。

**なぜ** — `rehype-autolink-headings` が動いた時点では、まだ見出しに `id` がない。README の「This plugin only applies to headings with `id`s.」のとおり、黙って何もしない。エラーにならないので、プラグインの順番の間違いは見た目でしか気づけない。プラグインを足すときは、前のプラグインが何を作り、次のプラグインが何を使うかを確かめる。

確かめたら、`rehypeSlug,` の行を元の位置（`rehypeAutolinkHeadings` の上）に戻す。

```ts
rehypeSlug,
// 見出し全体を、その見出しの id へのリンクで包む。id が要るので rehypeSlug の後に置く
[rehypeAutolinkHeadings, { behavior: "wrap" }],
```

もう一度コマンドを実行して、手順 3-a と同じ出力に戻ったことを確かめる。

---

### 手順 5：見出しのリンクの見た目を整え、`##` をリンクの中へ移す

`app/_components/style/prose.ts` を開く。変えるのは3か所。

#### 5-a：`##` と `###` をリンクの中へ移す

`"& h2::before": {` の行を、次の2行に置き換える。

```ts
// 見出しはリンクで包まれているので、記号もリンクの中に置き、記号を押しても飛べるようにする
"& h2 > a::before": {
```

`"& h3::before": {` の行を、次の1行に置き換える。

```ts
"& h3 > a::before": {
```

ブラウザを再読み込みして、見出しの `##` を押す。アドレスバーの URL が変わる。

**なぜ** — `h2::before` は `<h2>` の中身の先頭、つまり `<a>` の外に印を差し込む。印を押しても `<a>` を押したことにならない。`h2 > a::before` にすると、印は `<a>` の中身の先頭に入り、リンクの一部になる。代替テキストの `/ ""` はそのまま残すので、リンクの名前に「シャープシャープ」は入らない。

#### 5-b：見出しのリンクから、本文のリンクの色と下線を外す

`"& a": linkStyleRaw,` の次の行に、次の内容を足す。

```ts
"& a": linkStyleRaw,
// 見出しのリンクにも本文のリンクの色と下線が付くと、見出しが全部青くなり、本文のリンクと見分けにくい。
// 見出しの見た目は保ち、ポインターを載せたときとフォーカスしたときだけ、記号の色でリンクだと知らせる
"& :is(h2, h3, h4, h5, h6) > a": {
  color: "inherit",
  textDecoration: "none",
},
"& :is(h2, h3) > a:is(:hover, :focus-visible)::before": { color: "fg.link" },
```

ブラウザを再読み込みする。見出しは元の黒い文字に戻り、下線も消える。見出しにポインターを載せると、`##` だけがリンクの色に変わる。

**なぜ** — `"& a": linkStyleRaw` は本文の中のすべての `<a>` に当たるので、見出しの中の `<a>` にも青と下線が付いていた。`:is(h2, h3, h4, h5, h6) > a` は `& a` より詳細度が高い（要素が1つ多い）ので、後から当てた色と下線の指定が勝つ。`color: "inherit"` は「親の見出しと同じ色にする」という意味で、色の値を書き写さずに済む。ポインターを載せたときに `##` の色を変えるのは、見出しを青くせずに「押せる」ことを知らせるためである。

完成した `prose.ts` は次のとおり。

```ts
import { css } from "../../../styled-system/css";
import { linkStyleRaw } from "../../_components/style/link";

// 見出しの折り返しを文節の切れ目にそろえ、行の長さも均す。
// auto-phrase は Chromium だけが対応しており、ほかのブラウザでは今までどおりの折り返しになる
const headingWrap = { textWrap: "balance", wordBreak: "auto-phrase" } as const;

export const prose = css({
  textStyle: "body",
  "& h2": {
    ...headingWrap,
    textStyle: "heading.2",
    marginBlockStart: "48",
    marginBlockEnd: "16",
    // 節の切れ目を目で追えるよう、下線を引く
    paddingBlockEnd: "8",
    borderBlockEndWidth: "1",
    borderColor: "border.subtle",
  },
  "& h3": {
    ...headingWrap,
    fontSize: "18",
    fontWeight: "bold",
    lineHeight: "150",
    marginBlockStart: "32",
    marginBlockEnd: "8",
  },
  // 記号は見た目の飾りなので、「/ ""」で読み上げる名前から外す。
  // 見出しの文字と同じ太さだと記号が先に目に入るので、細い等幅の書体にして一歩引かせる。
  // 空白を content に入れないのは、等幅の書体の空白は幅が広く、記号と見出しが離れすぎるから
  // 見出しはリンクで包まれているので、記号もリンクの中に置き、記号を押しても飛べるようにする
  "& h2 > a::before": {
    content: '"##" / ""',
    color: "fg.muted",
    fontFamily: "mono",
    fontWeight: "normal",
    marginInlineEnd: "8",
  },
  "& h3 > a::before": {
    content: '"###" / ""',
    color: "fg.muted",
    fontFamily: "mono",
    fontWeight: "normal",
    marginInlineEnd: "8",
  },
  // 行の間（約 11px）と段落の間を倍ほど離し、段落の切れ目を見分けやすくする。
  // pretty は、段落の最後の行に1〜2文字だけが残るのを避ける
  "& p": { marginBlockEnd: "24", textWrap: "pretty" },
  "& a": linkStyleRaw,
  // 見出しのリンクにも本文のリンクの色と下線が付くと、見出しが全部青くなり、本文のリンクと見分けにくい。
  // 見出しの見た目は保ち、ポインターを載せたときとフォーカスしたときだけ、記号の色でリンクだと知らせる
  "& :is(h2, h3, h4, h5, h6) > a": {
    color: "inherit",
    textDecoration: "none",
  },
  "& :is(h2, h3) > a:is(:hover, :focus-visible)::before": { color: "fg.link" },
  // preflight がリストの記号と字下げを消すので、本文の中だけ戻す
  "& ul, & ol": { paddingInlineStart: "24", marginBlockEnd: "24" },
  "& ul": { listStyleType: "disc" },
  "& ol": { listStyleType: "decimal" },
  "& li + li": { marginBlockStart: "4" },
  "& li::marker": { color: "fg.muted" },
  "& li > ul, & li > ol": { marginBlockStart: "4", marginBlockEnd: "0" },
  // preflight が引用の字下げを消すので、左に線を引いて地の文と分ける
  "& blockquote": {
    // 太い線はここでしか使わないので、トークンを増やさず直接書く
    borderInlineStartWidth: "[4px]",
    borderColor: "border.default",
    paddingInlineStart: "16",
    color: "fg.muted",
    marginBlockEnd: "24",
  },
  // 引用の中の段落の余白が、引用自身の余白と重ならないようにする
  "& blockquote > p:last-child": { marginBlockEnd: "0" },
  "& pre": {
    // Shiki がテーマの背景色を style 属性で直接書き込むので、!important で面の色に置き換える
    background: "bg.surface !important",
    padding: "16",
    // overflow-inline にしないのは、Chromium と Safari がまだ対応していないから
    overflowX: "auto",
    marginBlockEnd: "24",
    borderWidth: "1",
    borderColor: "border.subtle",
    borderRadius: "8",
    fontSize: "14",
    lineHeight: "170",
  },
  "& code": { letterSpacing: "0" },
  // 地の文に混ざったコードは、書体が違うだけでは見分けにくいので、小さな面に載せる
  "& :not(pre) > code": {
    background: "bg.surface",
    borderWidth: "1",
    borderColor: "border.subtle",
    borderRadius: "8",
    paddingInline: "4",
    fontSize: "[0.875em]",
    // 長い URL やパスが、狭い画面で横にはみ出さないようにする
    overflowWrap: "anywhere",
    // 行をまたいだときに、枠が行末で開いたままにならず、行ごとに閉じた面になるようにする
    boxDecorationBreak: "clone",
  },
  "& table": {
    inlineSize: "full",
    borderCollapse: "collapse",
    marginBlockEnd: "24",
  },
  "& th, & td": {
    borderWidth: "1",
    borderColor: "border.default",
    padding: "8",
    textAlign: "start",
  },
});
```

型検査と lint を通す。

```bash
bun run tc && bun run l
```

期待される出力（抜粋）:

```
✓ Types generated successfully
✖ 2 problems (0 errors, 2 warnings) in 48 files
48 files checked: 47 passed, 1 failed
```

警告2件は `app/page.tsx` の `id` の書き方に対するもので、この回の変更より前からある。

---

### 手順 6：キーボードと VoiceOver で、見出しのリンクを使ってみる

#### 6-a：キーボードだけで操作する

記事のページで Tab を何回か押し、見出しにフォーカスを移す。

確かめること:

- 見出しを囲む枠（`*:focus-visible` の枠）が出る
- 枠が出ているあいだ、`##` がリンクの色になる
- Enter を押すと、アドレスバーの URL が変わる

**なぜ** — 見出しがリンクになったので、Tab で止まる場所が見出しの数だけ増えた。マウスを使わない人も Enter で節の URL を取れる。

#### 6-b：VoiceOver で読み上げを聞く

⌘ + F5 で VoiceOver を起動する（もう一度押すと終了）。記事のページで VO キー（Control + Option）+ U を押すとローターが開く。左右の矢印で「見出し」の一覧を出し、最初の見出しの名前を聞く。次に「リンク」の一覧に切り替え、同じ見出しの文字がリンクとして並んでいることを確かめる。

確かめること:

- 見出しの一覧に出る名前が、見出しの文字だけで、「シャープシャープ」が付かない
- 見出しの文字を読んだときに「リンク」とも伝えられる（どう読まれるかは未確認。聞いた読み上げを、受け入れ条件の横にメモしておく）

**なぜ** — 見出しの中にリンクを入れると、見出しの名前が変わってしまう組み合わせがある（周辺知識のベストプラクティスを参照）。wrap ではリンクの文字が見出しの文字と同じなので変わらないはずだが、実際に聞いて確かめる。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                           | 原因と対処                                                                                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<h2>` の中に `<a>` が入らない。エラーも出ない | `rehypeAutolinkHeadings` が `rehypeSlug` より前にある。手順 4 のとおり順番を戻す                                                                                          |
| 見出しが青く、下線が付いたまま                 | 手順 5-b の指定が足りない。`"& a": linkStyleRaw,` の下に `"& :is(h2, h3, h4, h5, h6) > a"` があるか見る。開発サーバーを止めて `bun run pg` で `styled-system/` を作り直す |
| `##` が見出しから消えた                        | 5-a でセレクターを変えたが、手順 2 のプラグインを入れていない。`<a>` がないと `h2 > a::before` は何にも当たらない                                                         |
| `##` を押しても URL が変わらない               | 5-a のセレクターが `h2::before` のまま。印が `<a>` の外にある                                                                                                             |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] `package.json` に `"rehype-autolink-headings": "7.1.0"` があり、`^` が付いていない
- [ ] 手順 3-a のコマンドで、`<h2 id="…"><a href="#…">` の形が表示される
- [ ] `/posts/understanding-quality` で見出しの文字を押すと、アドレスバーの URL の末尾が `#` とその見出しの id になる
- [ ] 見出しの `##` を押しても、同じように URL が変わる
- [ ] 見出しが本文のリンクの青と下線にならず、ポインターを載せたときだけ `##` がリンクの色になる。明るい表示と暗い表示の両方で確かめる
- [ ] 目次の文字に `##` や余計な文字が混ざっていない
- [ ] Tab で見出しにフォーカスが移り、枠が見え、Enter で URL が変わる
- [ ] VoiceOver の見出しの一覧で、見出しの名前に「シャープシャープ」が付かない
- [ ] 静的検証とテストが通り、push している

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] rehype のプラグインの順番を逆にすると、なぜエラーも出ずに何も起きないのかを説明できる
- [ ] `behavior` の wrap と prepend で、キーボードと読み上げソフトの使い勝手がどう違うかを説明できる
- [ ] `h2::before` と `h2 > a::before` で、印がリンクの内側に入るかどうかが変わる理由を説明できる
- [ ] 見出しのリンクにだけ本文のリンクの見た目が当たらなくなる理由を、詳細度で説明できる

## 参考

- [rehype-autolink-headings（GitHub）](https://github.com/rehypejs/rehype-autolink-headings)
- [rehype-slug（GitHub）](https://github.com/rehypejs/rehype-slug)
- [Amber Wilson「Are your anchor links accessible?」](https://dev.to/ambrwlsn/are-your-anchor-links-accessible-37ak)
- [@zachleat/heading-anchors（npm）](https://npmjs.com/package/@zachleat/heading-anchors)
- [GitLab issue 463385: Heading anchor links aren't announced correctly by screen reader](https://gitlab.com/gitlab-org/gitlab/-/issues/463385)
- [WebAIM のメーリングリスト: 見出しの中のリンクの aria-label](https://webaim.org/discussion/mail_message?id=48419)
- [WCAG 2.2 達成基準 2.4.7 フォーカスの可視化](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)
