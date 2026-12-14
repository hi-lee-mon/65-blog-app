# 4-8: 配色を「端末に合わせる・ライト・ダーク」から選べるようにし、読み込みの瞬間も選んだ色で描く

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）。計画になかった回で、本人の依頼（2026-12-13）で足す
- ADR: `docs/adr/20261213-1400-theme-switcher.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

2026-12-13 の依頼6件を、4枚の新しいチケットと、作成済みの 4-3c に振り分けた。どの回も別の場所を触るので、どの順に進めてもよい（4枚の最終形を1つの複製に重ねて、ぶつからないことを確かめた）。この回がいちばん大きいので、最後に置いた。

| Step | 内容                                                               | 進捗           |
| ---- | ------------------------------------------------------------------ | -------------- |
| 4-2b | 記事のカードのどこを押しても記事が開くようにする                   | □□□            |
| 4-3c | 記事の見出し全体を、その節へのリンクにする（作成済み）             | □□□            |
| 4-3e | 目次で、いま読んでいる節を示す                                     | □□□            |
| 4-5  | 記事の末尾に X の共有リンクと、front matter で選んだ関連記事を置く | □□□            |
| 4-8  | 配色を「端末に合わせる・ライト・ダーク」から選べるようにする       | □□□ ← いまここ |

この回で扱わないもの: 色そのものの見直し、別のタブで選び直したときに開いている他のタブへ伝えること、選んだ配色を axe の検査（`bun run ay`）で確かめること、ヘッダーに切り替えを置くこと。

## なぜこれをやるか

いまのサイトは端末の設定（OS のライト・ダーク）にだけ従う。2-3 で色のトークンを `_dark` の条件で明るい表示と暗い表示に分けたので、暗い表示はすでにある。足りないのは、読者がこのサイトでだけ配色を選ぶ手段だ。端末はライトのまま夜にこのサイトだけを暗く読みたい人や、ダークの端末でもコードは明るい背景で読みたい人がいる。

この回で学ぶのは、**サーバーが知らない読者の好みを、最初に描く前に反映する方法**だ。このサイトはビルドの時点で HTML を作っているので、サーバーは読者が選んだ配色を知らない。何もしなければ、ページはまず端末の設定の色で描かれ、JavaScript が動いてから選んだ色に変わる。この一瞬の「ちらつき」を、`<head>` に置いた小さなスクリプトで防ぐ。React が動く前に DOM を書き換えることになるので、React との食い違いをどう扱うかも、ここで一緒に学ぶ。

## 周辺知識

### 全体の地図

ページを開いてから選んだ配色で描かれるまでに、4つの役者が順に動く。

```mermaid
sequenceDiagram
  participant S as サーバー（ビルド済みの HTML）
  participant H as head のスクリプト
  participant C as CSS（Panda のトークン）
  participant R as React（ThemeSwitcher）
  S->>H: HTML を上から読む。head に着いた
  H->>H: localStorage の theme を読む
  H->>C: html に data-theme="dark" を付ける
  C->>C: 色の変数を暗い値にする
  Note over C: ここで初めて画面に描く
  R->>R: ハイドレーション。html の属性の食い違いは認める
  R->>R: localStorage を読み直し、ラジオボタンの印を合わせる
```

図から分かること:

- 選んだ配色は、画面に描く前に `<head>` のスクリプトが反映する。React はまだ動いていない
- サーバーの HTML には `data-theme` がなく、ブラウザで足される。React は自分が描いた HTML とブラウザの DOM を突き合わせる（ハイドレーション）ので、`<html>` に限って食い違いを認める印（`suppressHydrationWarning`）が要る
- ラジオボタンの印は、React が動いてから合わせる。フッターにあるので、印が一瞬遅れても目に入らない

色を決める順番は次のとおり。

```mermaid
flowchart TB
  Q1{"html に data-theme があるか"}
  Q1 -->|"dark"| D["暗い表示"]
  Q1 -->|"light"| L["明るい表示"]
  Q1 -->|"ない（端末に合わせる）"| Q2{"端末の設定<br/>prefers-color-scheme"}
  Q2 -->|"dark"| D
  Q2 -->|"light"| L
```

図から分かること:

- 読者が選んだ配色（`data-theme`）が、端末の設定より先に効く
- 「端末に合わせる」は `data-theme` を外した状態で、今までの動きそのものになる。JavaScript を切っているブラウザでも、この経路で端末の設定どおりに描かれる

### 用語

| 用語                       | たとえ                                                 | 正確な意味                                                                                                                           | この回での出番 |
| -------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `prefers-color-scheme`     | 端末の「夜モード」スイッチの状態をのぞく窓             | OS やブラウザで選んだライト・ダークを CSS から調べるメディアクエリ                                                                   | 手順 1         |
| `color-scheme`             | 「この部屋は暗い部屋です」という表札                   | 要素がどの配色で描かれるかをブラウザに伝える CSS のプロパティ。スクロールバーやフォームの部品の色と、`light-dark()` の選び方が変わる | 手順 1         |
| `light-dark()`             | 明るい部屋用と暗い部屋用、2着の服を持たせておく        | `color-scheme` に合わせて2つの色のどちらかを選ぶ CSS の関数。Shiki のコードの色がこれを使っている                                    | 手順 1         |
| `data-theme` 属性          | 部屋のドアに掛ける札                                   | HTML に自由に付けられる `data-*` 属性の1つ。この回では `<html>` に付け、CSS がそれを見て色を変える                                   | 手順 1、2      |
| `localStorage`             | ブラウザの中の小さな引き出し。閉じても中身が残る       | サイトごとに文字列を保存できるブラウザの機能。サーバーには送られない                                                                 | 手順 2、3      |
| ハイドレーション           | 印刷された申込書に、あとからペンで記入できるようにする | サーバーで作った HTML に、ブラウザで React が動きを付ける作業。HTML と React の描く結果が違うと警告やエラーになる                    | 手順 2、5      |
| `suppressHydrationWarning` | 「ここは後から書き換わります」の付箋                   | その要素の属性と文字の食い違いを、React に見逃させる指定。効くのはその要素だけで、子には効かない                                     | 手順 2、5      |
| `useSyncExternalStore`     | React の外にある掲示板を、React から読むための窓口     | React の外の値（`localStorage` など）を読み、変わったら描き直すフック。サーバーで描くときの値も別に渡せる                            | 手順 3         |
| `@slot`                    | 入れ子の箱の、中身を入れる場所の印                     | Panda CSS の条件で、セレクターやメディアクエリを入れ子にしたとき、スタイルを入れる位置を示す                                         | 手順 1         |

### 設計の考え方

#### 読者の好みは、サーバーではなくブラウザが持つ

このサイトはビルドの時点で全ページの HTML を作っておく（Cache Components の静的な部分）。サーバーは読者ごとの違いを知らないまま HTML を返すので、読者が選んだ配色はブラウザの `localStorage` に置き、ブラウザで反映する。

cookie に置けばサーバーも読めるが、ルートのレイアウトで cookie を読むと、全ページがアクセスのたびに作る動的なページになる。Next.js のガイドもこの点を挙げ、cookie を使う場合でも `<head>` のスクリプトで読むよう勧めている（出典: Next.js 16.4 同梱の `node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md`）。

#### スクリプトは `<head>` に置き、React より先に動かす

ブラウザは HTML を上から読みながら、`<script>` に出会うとその場で実行する。`<head>` に置いたスクリプトは本文を描く前に動くので、最初の1回目の描画から選んだ配色になる。

`useEffect` で反映すると、React が動いてから色が変わる。回線が遅いと、端末の設定の色で描かれた画面が数百ミリ秒見え、そのあとで切り替わる。白い画面が一瞬光ってから暗くなるのは、暗い場所で読んでいる人にはまぶしい。

#### 色の切り替えは2か所に伝える

このサイトの色は2つの仕組みで決まっている。1つは Panda CSS の色のトークン（`bg.default` など）で、`_dark` の条件で値が変わる。もう1つは Shiki のコードの色で、`light-dark()` を使い、`color-scheme` で決まる。だから `data-theme` を付けたら、Panda の条件と `color-scheme` の両方がそれを見るようにする。片方だけだと、背景は暗いのにコードだけ明るい、という食い違いが起きる。

### ベストプラクティス

Next.js のガイド「How to prevent flash before hydration」は、`localStorage` に保存した配色を `<head>` のインラインスクリプトで `<html>` の `data-theme` に反映し、`<html>` に `suppressHydrationWarning` を付ける形を示している。このリポジトリはこの形をそのまま採る。

同じガイドは、開発中は React の Strict Mode が `<html>` を作り直し、スクリプトが付けた属性を消すことがあるので、`useLayoutEffect` で付け直すよう書いている。このリポジトリ（Next.js 16.4.6、React 19.3.1）では、開発サーバーで読み込み・画面移動・読み込み直しのどれでも属性は消えなかった（実測）。付け直す処理は入れず、症状が出たときの対処として「うまくいかないとき」に書いておく。

web.dev の「Building a theme switch component」は、まず端末の設定に合わせ、読者が選んだときだけ例外として保存する考え方を示している（出典: [web.dev](https://web.dev/articles/building/a-theme-switch-component)）。ただし、その実装は「端末に合わせる」に戻す手段を持たない。この回では「端末に合わせる」を選ぶと保存した値を消し、端末の設定に戻れるようにする。

切り替えの部品について、Sara Soueidan は2つ以上の選択肢から1つを選ぶならラジオボタン、1つの機能のオンとオフならボタンかチェックボックス、と使い分けを書いている（出典: [On Designing and Building Toggle Switches](https://www.sarasoueidan.com/blog/toggle-switch-design)）。Docusaurus では、ライト・ダークの2択の切り替えボタンに `aria-pressed` を付けていたが、「端末に合わせる」を足して3つの状態にしたとき、`aria-pressed` を外すことになった（出典: Docusaurus の issue の議論。検索で読んだ要約で、原文は未確認）。

### 比較（切り替えの部品）

**決めること:** 読者が「端末に合わせる・ライト・ダーク」の3つから1つを選ぶ部品を、どの HTML で作るかを選ぶ。

#### `fieldset` とラジオボタン3つ（この回で採る）

- **何をするものか:** 「配色」という名前のまとまりの中に、3つの選択肢を並べる。1つ選ぶと、ほかの選択は外れる
- **なぜ候補になるのか:** 「複数から1つを選ぶ」ための HTML の部品そのもの。Soueidan が配色の切り替えに勧めている
- **使う場面:** 選択肢が2〜5個で、全部を一度に見せられるとき
- **避ける場面:** 置き場所が狭いとき。3つの文字が並ぶので、ヘッダーのような狭い場所には収まりにくい
- **今回の判断:** 採る。キーボードの操作（矢印キーで選び直す）と、まとまりの名前・選択肢の数の読み上げが、HTML だけで手に入る（VoiceOver での文言は未確認）。フッターなら幅に余裕がある
- **判断が変わる条件:** ヘッダーに置きたくなったら、下の「ボタンで開くメニュー」にする

#### `aria-pressed` のボタン1つでライトとダークを切り替える（採らない）

- **何をするものか:** 押すたびにライトとダークが入れ替わるボタン。押されているか（`aria-pressed`）で状態を伝える
- **なぜ候補になるのか:** 場所を取らず、多くのサイトがヘッダーに月や太陽のアイコンで置いている
- **使う場面:** 「ダークモード」のオンとオフだけでよいとき
- **避ける場面:** 3つの状態があるとき。押されている・いないの2つでは「端末に合わせる」を表せない
- **今回の判断:** 採らない。「端末に合わせる」に戻れなくなる
- **判断が変わる条件:** 「端末に合わせる」をやめ、ライトとダークの2択にするなら候補になる

#### `select`（プルダウン）で選ぶ（採らない）

- **何をするものか:** 押すと3つの選択肢が出る、HTML の選択の部品
- **なぜ候補になるのか:** HTML の部品で、キーボードと読み上げに対応している。場所を取らない
- **使う場面:** 選択肢が多い（6個以上）か、置き場所が狭いとき
- **避ける場面:** 今どれが選ばれているかと、ほかに何を選べるかを一目で見せたいとき。開くまで選択肢が見えない
- **今回の判断:** 採らない。選択肢が3つなら、全部を並べたほうが一度の操作で選べる
- **判断が変わる条件:** 配色の選択肢が増えたら（ハイコントラストなど）検討する

**見分け方:**

| 状況                                        | 選ぶ案                  |
| ------------------------------------------- | ----------------------- |
| 2〜5個から1つを選び、全部を見せる場所がある | ラジオボタン            |
| オンとオフの2つの状態だけ                   | `aria-pressed` のボタン |
| 選択肢が多い、または場所が狭い              | `select`                |

### 比較（暗い色を当てる条件の書き方）

**決めること:** 今の Panda の `dark` の条件は `@media (prefers-color-scheme: dark)` だけを見ている。これに `data-theme` を足す書き方を選ぶ。色のトークンは `theme/semantic.ts` に `base` と `_dark` で書いてある。

#### `dark` の条件を「属性」と「属性がないときの端末の設定」の組にする（この回で採る）

- **何をするものか:** `[data-theme="dark"]` のとき、または端末がダークで `data-theme="light"` でないときに `_dark` の値を当てる
- **なぜ候補になるのか:** Panda CSS の公式ドキュメントが、組み込みの `dark` の条件を `data-theme` を見るように書き換える例と、条件を入れ子にする `@slot` の書き方を示している
- **使う場面:** すでに `_dark` で色を書き分けていて、読者の選択を足したいとき
- **避ける場面:** CSS をよく読む人がいないチーム。条件の入れ子とセレクターの詳細度を理解しないと、どちらが勝つのか追いにくい
- **今回の判断:** 採る。`theme/semantic.ts` の色の書き方は1行も変えずに済む
- **判断が変わる条件:** 配色が3つ以上（ハイコントラストなど）に増えたら、下の `light-dark()` か、Panda の複数テーマの仕組みに移る

#### すべての色を `light-dark()` で書き直す（採らない）

- **何をするものか:** 色のトークンを `light-dark(明るい色, 暗い色)` で書き、`data-theme` では `color-scheme` だけを切り替える
- **なぜ候補になるのか:** 色の決め方が `color-scheme` 1つにまとまる。Shiki のコードの色はすでにこの方法
- **使う場面:** 一から色を設計するとき。ライトとダークの2つだけで足りるとき
- **避ける場面:** すでに `_dark` で書いたトークンが多いとき。全部を書き直すことになる
- **今回の判断:** 採らない。`theme/semantic.ts` の7つの色を書き直す手間に見合う得がない
- **判断が変わる条件:** 色のトークンを作り直す回があれば、そこで移る

#### JavaScript が必ず `data-theme` を付ける（採らない）

- **何をするものか:** 保存した値がなければ、スクリプトが端末の設定を読んで `data-theme` を付ける。CSS は `data-theme` だけを見る
- **なぜ候補になるのか:** CSS の条件が `[data-theme="dark"]` の1つで済み、いちばん読みやすい
- **使う場面:** JavaScript が必ず動く前提のアプリ
- **避ける場面:** JavaScript を切っている読者や、スクリプトの読み込みに失敗したとき。`data-theme` が付かず、端末がダークでも明るい表示になる
- **今回の判断:** 採らない。今まで JavaScript なしで端末の設定に従えていたものを、失いたくない
- **判断が変わる条件:** なし

**見分け方:**

| 状況                                           | 選ぶ案                  |
| ---------------------------------------------- | ----------------------- |
| すでに条件で色を書き分けていて、選択を足したい | 条件の組                |
| 色を一から作る、2配色だけで足りる              | `light-dark()`          |
| JavaScript が必ず動く前提でよい                | JavaScript が必ず付ける |

### a11y の解説

| 実装                                          | 入れたとき、どう伝わるか                                                                       | 入れないと、どうなるか                                               | 誰が困るか                                                             | 根拠                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 何も選ばなければ端末の設定に従う              | 端末でダークを選んでいる人には、最初から暗い表示が出る                                         | 毎回、サイトごとに配色を選び直すことになる                           | 明るい画面がまぶしく感じる人、片頭痛や目の疲れで暗い表示を選んでいる人 | Media Queries Level 5 `prefers-color-scheme`                                    |
| `fieldset` と `legend`「配色」でまとめる      | 読み上げソフトがまとまりの名前「配色」を読んでから選択肢を読む                                 | 「ライト、ラジオボタン」とだけ読まれ、何のライトなのか分からない     | 読み上げソフトの人                                                     | WCAG 1.3.1（情報と関係性）、WAI のフォームのチュートリアル「Grouping Controls」 |
| ネイティブのラジオボタンを使う                | Tab でまとまりに入り、矢印キーで選び直せる。読み上げソフトは、いくつの選択肢の何番目かも伝える | 自作の部品だと、矢印キーの動きや位置の読み上げを自分で作ることになる | キーボードだけで操作する人、読み上げソフトの人                         | WCAG 2.1.1（キーボード）、4.1.2（名前・役割・値）                               |
| 文字を `label` で包み、高さを 24px 以上にする | 丸い印だけでなく、文字を押しても選べる                                                         | 小さな丸だけを狙う必要がある                                         | 指で操作する人、手の動きに制約がある人                                 | WCAG 2.5.8（ターゲットのサイズ・最低限）                                        |
| `color-scheme` も切り替える                   | スクロールバーやラジオボタン自体の色も、選んだ配色になる                                       | 背景は暗いのにスクロールバーだけ明るい、のような食い違いが残る       | 暗い表示を選んだすべての人                                             | CSS Color Adjustment Module `color-scheme`                                      |
| 最初に描く前に配色を反映する                  | 読み込みの瞬間から選んだ色で描かれる                                                           | 白い画面が一瞬光ってから暗くなる                                     | 暗い場所で読む人、光に敏感な人                                         | WCAG 2.3（発作と身体的反応）の考え方に近い。達成基準の違反には当たらない        |

色のコントラストは、2-3 で明るい表示と暗い表示のそれぞれで確かめてある。この回は色の値を変えないので、どちらを選んでもコントラストは今と同じだ。ただし、`bun run ay` の axe の検査は端末の設定（Playwright の `colorScheme`）を切り替えて調べており、「端末はライトで、ダークを選んだ」組み合わせは調べていない。

読み上げの文言は、VoiceOver では確かめていない（未確認）。

### 現時点のバージョン（2026-12-13 確認）

| パッケージ    | バージョン              | この回での扱い                |
| ------------- | ----------------------- | ----------------------------- |
| next          | 16.4.6（最新は 16.5.1） | そのまま                      |
| react         | 19.3.1                  | そのまま                      |
| @pandacss/dev | 2.6.0（最新は 2.7.0）   | そのまま                      |
| markuplint    | 5.5.0                   | そのまま。設定に除外を1つ足す |

新しく入れるパッケージはない。

## 作業手順（全体の地図）

1. Panda の `dark` の条件に `data-theme` を足し、`color-scheme` も切り替える
2. `<head>` のスクリプトで、保存した配色を最初に描く前に反映する（この回の本題）
3. フッターに、配色を選ぶラジオボタンを置く
4. `suppressHydrationWarning` をわざと外して、React の食い違いのエラーを見る
5. キーボードと読み上げソフトで、配色の選択を確かめる

## 確認事項

- [ ] **選んだ配色の保存場所** 推奨案「`localStorage`」で作成。理由は、サーバーに送られず、ページを動的にしなくて済むから（周辺知識の「設計の考え方」）。ただし、サーバーは配色を知らないので、将来サーバー側で配色に合わせた画像を出し分ける、といったことはできない
- [ ] **ちらつきの防ぎ方** 推奨案「`<head>` にインラインスクリプトを置き、`<html>` に `suppressHydrationWarning` を付ける」で作成。理由は、Next.js のガイドが示す形で、最初の描画から選んだ配色になるから。ただし、`<html>` の属性の食い違いは React が知らせなくなる。ほかの理由で `<html>` の属性が食い違っても気づけない
- [ ] **【lint の除外】`<head>` の検査** 推奨案「`markuplint.config.ts` の `./app/layout.tsx` の `nodeRules` に `head` を足し、`<title>` と `<meta charset>` がないという3つの規則だけを外す」で作成。理由は、どちらも Next.js が HTML を作るときに足すもので、JSX の上でないように見えるだけだから。ただし、`layout.tsx` の `<head>` に本当に必要なものを書き忘れても、markuplint は知らせなくなる。除外は避ける方針（`markuplint.config.ts` の冒頭のコメント）からは外れる
- [ ] **暗い色を当てる条件** 推奨案「Panda の `dark` の条件を、`[data-theme="dark"]` と『`data-theme="light"` でないときの端末の設定』の組にする」で作成。理由は、`theme/semantic.ts` を1行も変えずに済み、JavaScript なしでも端末の設定に従えるから（比較を参照）。ただし、条件の入れ子とセレクターの詳細度を読めないと、どちらが勝つのかが追いにくい
- [ ] **切り替えの部品** 推奨案「`fieldset`・`legend`「配色」と、ラジオボタン3つ（端末に合わせる・ライト・ダーク）」で作成。理由は、3つの状態を全部見せられ、キーボードと読み上げの動きが HTML だけで手に入るから（比較を参照）。ただし、場所を取る
- [ ] **切り替えを置く場所** 推奨案「フッター（著作権の表示の上）」で作成。理由は、ヘッダーは 4-1 で短くしており、3つの選択肢を並べるとスマートフォンで2段になるから。ただし、ページの一番下までスクロールしないと見つからない。ヘッダーに置くなら、ボタンで開くメニューにする必要がある
- [ ] **選択肢の文言** 推奨案「端末に合わせる・ライト・ダーク」で作成。理由は、「システム」や「自動」より、何に合わせるのかが分かるから。ただし、PC の読者には「端末」より「OS」のほうが通じやすいかもしれない
- [ ] **開発中に属性が消える場合の手当て** 推奨案「入れない」で作成。理由は、Next.js のガイドが注意している「開発中に Strict Mode が `<html>` の属性を消す」症状が、このリポジトリでは出なかったから（実測）。ただし、Next.js や React を上げたときに出るかもしれない。出たら「うまくいかないとき」の対処を入れる

## ハンズオン

出力は検証用に複製したリポジトリで実際に動かして写した（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / React 19.3.1 / Panda CSS 2.6.0）。画面の動き（ダークを選ぶと背景が黒になる、読み込み直しても黒のまま、React より前に `data-theme` が付いている、コードの色も切り替わる、端末に合わせるで記録が消える、端末がダークでもライトを選べる）は、4つの回を重ねた本番ビルドを Playwright の Chromium で操作して確かめた。手順 4 のエラーは、同じ複製の開発サーバーで出して写した。Safari では確かめていない（未確認）。

---

### 準備：この回で何をするのか

最初に CSS だけで「`data-theme` を付ければ配色が変わる」状態を作り、DevTools から手で属性を付けて確かめる。次に、その属性を `<head>` のスクリプトが付けるようにし、最後に読者が選ぶ部品を置く。周辺知識の1枚目の図の、右側（CSS）から左側（スクリプト、React）へ順に作る。

#### 用意するもの

開発サーバーを起動し、ブラウザで `http://localhost:3000/posts/tests-type-checking-can-replace` を開いておく。コードブロックのある記事なので、コードの色が切り替わるかも見られる。

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun run d
```

端末（macOS）の外観は「ライト」にしておく。システム設定 → 外観 で切り替えられる。

---

### 手順 1：`data-theme` を付ければ配色が変わるようにする

#### 1-a：条件と `color-scheme` を書き換える

`panda.config.ts` で2か所を変える。

1か所目。`conditions` の `dark` を、次の形に書き換える。

```ts
conditions: {
  extend: {
    // 読者が選んだ配色（<html> の data-theme）を優先し、選んでいなければ端末の設定に従う
    dark: {
      '[data-theme="dark"] &': "@slot",
      "@media (prefers-color-scheme: dark)": {
        ':root:not([data-theme="light"]) &': "@slot",
      },
    },
  },
},
```

2か所目。`globalCss` の `":root"` の前に、2行足す。

```ts
// light-dark() で色を決めるもの（Shiki のコード、スクロールバー、フォームの部品）にも、選んだ配色を伝える
':root[data-theme="light"]': { colorScheme: "light" },
':root[data-theme="dark"]': { colorScheme: "dark" },
":root": {
  colorScheme: "light dark",
```

#### 1-b：できあがる CSS を見る

```bash
bun run pg && bun run panda cssgen --outfile styled-system/check.css && grep -n -B1 -A2 'data-theme' styled-system/check.css
```

期待される出力（`grep` の部分）:

```
147-  }
148:  :root[data-theme="light"] {
149-    color-scheme: light;
150-  }
151:  :root[data-theme="dark"] {
152-    color-scheme: dark;
153-  }
--
252-  @media (prefers-color-scheme: dark) {
253:    :root:not([data-theme="light"]) {
254-      --colors-bg-default: var(--colors-black);
255-      --colors-bg-surface: var(--colors-gray-900);
--
261-  }
262:  [data-theme="dark"] {
263-    --colors-bg-default: var(--colors-black);
264-    --colors-bg-surface: var(--colors-gray-900);
```

**なぜ** — `dark` の条件をオブジェクトで書くと、キーが入れ子のセレクターやメディアクエリになり、`"@slot"` の位置に色の値が入る。できあがった CSS では、次の2つのどちらかに当てはまると暗い色になる。

- `[data-theme="dark"]` が付いている
- 端末がダークで（`@media (prefers-color-scheme: dark)`）、`data-theme="light"` が付いていない（`:root:not([data-theme="light"])`）

`data-theme` がなければ2つ目だけが効くので、今までと同じく端末の設定に従う。周辺知識の2枚目の図の分かれ道が、この2つの条件だ。

`color-scheme` の2行は、Shiki のコードの色（`light-dark()`）と、スクロールバーやラジオボタンの色のためにある。`:root[data-theme="light"]` は `:root` より詳細度が高いので、下にある `colorScheme: "light dark"` より優先される。

`styled-system/check.css` は確かめるために書き出したファイルで、`styled-system/` は `.gitignore` に入っている。消してもかまわない。

#### 1-c：DevTools で属性を付けてみる

1. ブラウザで記事を開き直す
2. DevTools の Console で、次を実行する

   ```js
   document.documentElement.dataset.theme = "dark";
   ```

   端末はライトのまま、ページが暗くなる。コードの色も暗い表示用に変わる

3. 次を実行すると、端末の設定（ライト）に戻る

   ```js
   delete document.documentElement.dataset.theme;
   ```

4. DevTools の「Rendering」タブ（︙ → More tools → Rendering）で「Emulate CSS media feature prefers-color-scheme」を `dark` にする。ページが暗くなる
5. その状態で `document.documentElement.dataset.theme = "light";` を実行する。端末がダークでも明るくなる
6. Rendering の設定を「No emulation」に戻し、ページを読み込み直す

JavaScript で属性を1つ付け外しするだけで、配色が切り替わる。あとは、この属性をいつ、誰が付けるかを決めればよい。

---

### 手順 2：この回の本題。保存した配色を、最初に描く前に反映する

#### 2-a：まず、ちらつきを体験する

まだ `<head>` のスクリプトはない。Console で次を実行して、配色を保存し、`data-theme` を付ける。

```js
localStorage.setItem("theme", "dark");
document.documentElement.dataset.theme = "dark";
```

ページが暗くなる。ここで読み込み直す（⌘ + R）。ページは明るい表示に戻る。保存した値を読む人がまだいないからだ。

もし React の `useEffect` で読んで付けるようにしても、明るい表示で一度描いたあとに暗くなる。周辺知識の「スクリプトは `<head>` に置き、React より先に動かす」の、ちらつきになる。

#### 2-b：スクリプトを用意する

`lib/theme.ts` を作り、次の内容にする。

```ts
// 読者が選んだ配色を localStorage に残すときの名前。<head> のスクリプトと切り替えの部品の両方で使う
export const THEME_STORAGE_KEY = "theme";

export type Theme = "system" | "light" | "dark";

// HTML を読み込んでいる途中、最初に描く前に動かす。React はまだ動いていないので、DOM を直接書き換える。
// localStorage を使えない設定のブラウザでは例外になるので、そのときは端末の設定に任せる
export const themeScript = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
```

**なぜ** — スクリプトの中身は文字列として書き、`<script>` にそのまま埋め込む。React も TypeScript も通らず、ブラウザが HTML を読んでいる途中にそのまま実行するので、`var` と `try` だけの古い書き方にしている。`localStorage` は、ブラウザの設定によっては読むだけで例外になるので `try` で包み、そのときは何もしない（端末の設定に従う）。`"light"` か `"dark"` のときだけ付けるのは、手で書き換えられた変な値を `<html>` に付けないためだ。

保存の名前（`THEME_STORAGE_KEY`）と配色の型（`Theme`）をここに置くのは、手順 3 の部品も同じものを使うからだ。サーバーで動く `layout.tsx` とブラウザで動く部品の両方から読めるよう、どちらにも属さない `lib/` に置く。

#### 2-c：`<head>` に置く

`app/layout.tsx` で2か所を変える。

1か所目。`SiteFooter` の import の次に、`themeScript` の import を足す。

```tsx
import { SiteFooter } from "./_components/site-footer";
import { themeScript } from "../lib/theme";
```

2か所目。`<html>` に `suppressHydrationWarning` を足し、その直後に `<head>` とスクリプトを置く。

```tsx
<html
  lang="ja"
  className={`${geistSans.variable} ${geistMono.variable} ${css({ height: "full", fontSmoothing: "antialiased" })}`}
  // <head> のスクリプトが data-theme を足すので、サーバーの HTML と食い違う。<html> の属性に限って食い違いを認める
  suppressHydrationWarning
>
  <head>
    <script dangerouslySetInnerHTML={{ __html: themeScript }} />
  </head>
```

#### 2-d：markuplint の除外を足す

この状態で `bun run l` を実行すると、markuplint が `<head>` に3つのエラーを出す（実測。ファイルの場所は絶対パスで出るので、前を省いた）。

```
<markuplint> error: Require an element. (Need "title") [normative] (html-standard/permitted-contents) …/app/layout.tsx:54:7
<markuplint> error: Require the "meta[charset="UTF-8" i]" element [normative] (html-standard/head-charset-utf8) …/app/layout.tsx:54:7
<markuplint> error: Require the "meta[charset="UTF-8" i]" element [normative] (performance/head-charset-utf8) …/app/layout.tsx:54:7
```

`<title>` と `<meta charset>` は、Next.js が `metadata` から HTML を作るときに足す。markuplint は JSX だけを見るので、足される前の姿を見て「ない」と言っている。`markuplint.config.ts` の `"./app/layout.tsx"` の `nodeRules` に、`head` を対象にした除外を足す。

```ts
      selector: "main#main",
      rules: { "no-hardcoded-id": false },
    },
    {
      // 配色を描く前に決めるスクリプトを置くために <head> を書いている。<meta charset> と <title> は
      // Next.js が HTML を作るときに足すので、JSX の上ではないように見えるだけ（ADR 20261213-1400-theme-switcher.md）
      selector: "head",
      rules: {
        "html-standard/permitted-contents": false,
        "html-standard/head-charset-utf8": false,
        "performance/head-charset-utf8": false,
      },
    },
  ],
},
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 60 files checked, 0 problems
```

**なぜ** — 除外は避ける方針なので、効く範囲を `layout.tsx` の `head` の1か所に絞り、外す規則も3つだけにする。理由をコメントに書き、この回の ADR を指す（`markuplint.config.ts` の冒頭のコメントの決まり）。

#### 2-e：ちらつかないことを確かめる

ブラウザで記事を読み込み直す。2-a で保存した `"dark"` が `localStorage` に残っているので、最初から暗い表示で描かれる。何度読み込み直しても、明るい表示は一瞬も見えない。

DevTools の Elements タブで `<head>` を開くと、`<script>try{var t=localStorage.getItem("theme")…</script>` が `<head>` の中にある。

確かめたら、Console で保存した値を消し、読み込み直して明るい表示に戻しておく。

```js
localStorage.removeItem("theme");
```

ここで分かったのは、**サーバーが知らないことは、React を待たずにブラウザが HTML を読む途中で直せる**ということだ。日付をその人の地域の書き方で出す、前に開いていたアコーディオンを開いたままにする、といった場面でも同じ形が使える（Next.js のガイドの例）。

---

### 手順 3：フッターに、配色を選ぶラジオボタンを置く

#### 3-a：部品を作る

`app/_components/theme-switcher.tsx` を作り、次の内容にする。

```tsx
"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type Theme } from "../../lib/theme";
import { css } from "../../styled-system/css";

const options: { value: Theme; label: string }[] = [
  { value: "system", label: "端末に合わせる" },
  { value: "light", label: "ライト" },
  { value: "dark", label: "ダーク" },
];

// localStorage は値が変わっても React に知らせないので、知らせる相手を自分で覚えておく
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readTheme(): Theme {
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

function applyTheme(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function saveTheme(theme: Theme) {
  if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
  else localStorage.setItem(THEME_STORAGE_KEY, theme);
  applyTheme(theme);
  for (const listener of listeners) listener();
}

export function ThemeSwitcher() {
  // サーバーでは localStorage を読めないので「端末に合わせる」で描き、ブラウザで読み直して選び直す
  const theme = useSyncExternalStore(subscribe, readTheme, (): Theme => "system");

  return (
    <fieldset>
      <legend className={css({ marginBlockEnd: "4" })}>配色</legend>
      <div className={css({ display: "flex", flexWrap: "wrap", columnGap: "16" })}>
        {options.map(({ value, label }) => (
          <label
            key={value}
            // 文字も押せる範囲に入れ、高さを 24px 以上にする（WCAG 2.5.8）
            className={css({
              display: "inline-flex",
              alignItems: "center",
              gap: "4",
              minHeight: "24",
            })}
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => saveTheme(value)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
```

**なぜ** — 上から順に見ていく。

- `listeners` と `subscribe` は、`localStorage` が変わったことを React に知らせる仕組みだ。`localStorage` は値が変わっても誰にも知らせないので、知らせる相手を `Set` に覚えておき、`saveTheme` の最後で全員に知らせる
- `readTheme` は保存した値を読み、`"light"` か `"dark"` 以外なら「端末に合わせる」とみなす。`<head>` のスクリプトと同じ判定にしている
- `saveTheme` は、保存と `<html>` の属性の付け外しを一緒に行う。「端末に合わせる」を選んだら、保存した値を消し、属性も外す。周辺知識の2枚目の図で、`data-theme` がない経路に戻る
- `useSyncExternalStore` の3つ目の引数は、サーバーで描くときの値だ。サーバーには `localStorage` がないので「端末に合わせる」で描き、ブラウザでハイドレーションが終わったあと `readTheme` で読み直して、印を合わせる

`useState(() => readTheme())` のように書くと、サーバーでは `localStorage` がないのでエラーになり、ブラウザとサーバーで描く結果も食い違う。`useSyncExternalStore` は、サーバーとブラウザで違う値を持つことを前提にした窓口になっている。

#### 3-b：フッターに置く

`app/_components/site-footer.tsx` で2か所を変える。

1か所目。`AppLink` の import の次に、`ThemeSwitcher` の import を足す。

```tsx
import { AppLink } from "./app-link";
import { ThemeSwitcher } from "./theme-switcher";
```

2か所目。著作権の表示（`<p>`）の前に、部品を置く。

```tsx
<ThemeSwitcher />
<p>
  <small>© 2026 65banseki</small>
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

#### 3-c：選んで確かめる

1. ブラウザで記事を開き直し、一番下までスクロールする。「配色」の下に3つの選択肢があり、「端末に合わせる」に印が付いている
2. 「ダーク」を選ぶ。ページとコードが暗くなる
3. 読み込み直す。最初から暗く描かれ、「ダーク」に印が付いている
4. 「ライト」を選び、システム設定で端末の外観を「ダーク」にする。サイトは明るいまま
5. 「端末に合わせる」を選ぶ。サイトが暗くなる（端末がダークだから）
6. 端末の外観を「ライト」に戻すと、サイトも明るくなる

---

### 手順 4：わざと `suppressHydrationWarning` を外して、食い違いのエラーを見る

1. フッターで「ダーク」を選ぶ
2. `app/layout.tsx` の `<html>` から、`suppressHydrationWarning` の行と、その上のコメントの行を消す
3. ブラウザで記事を読み込み直し、DevTools の Console を見る

次のエラーが出る（開発サーバーで実測。差分の部分を抜粋）。

```
A tree hydrated but some attributes of the server rendered HTML didn't match the client properties. This won't be patched up.
...
                          <html
-                           data-theme="dark"
```

**なぜ** — サーバーの HTML の `<html>` には `data-theme` がない。`<head>` のスクリプトが足したので、ブラウザの DOM にはある。React はハイドレーションのときに両者を突き合わせ、`-` の行（ブラウザにだけある属性）を食い違いとして知らせる。「This won't be patched up.」は、React がこの食い違いを直さず、そのまま残すという意味だ。画面は暗いまま正しく見えるが、開発中は毎回このエラーが出る。

`suppressHydrationWarning` は「この要素は後から書き換わる」と React に伝え、この食い違いを見逃させる。効くのは付けた要素の属性と文字だけで、子の要素には効かない。だから付けるのは `<html>` だけにし、本文の食い違いは引き続き知らせてもらう。

確かめたら、消した2行を元に戻し、エラーが消えることを確かめる。フッターで「端末に合わせる」を選び直しておく。

---

### 手順 5：キーボードと読み上げソフトで確かめる

この手順では、コードは変えない。

#### 5-a：キーボードで選ぶ

1. ページの一番下で Tab を押していき、配色の選択肢にフォーカスを移す。今選ばれている選択肢に枠が出る
2. 右矢印と左矢印で選び直す。矢印を押すたびに、その場で配色が変わる
3. Tab をもう一度押すと、3つの選択肢を飛ばして次の場所へ移る

ラジオボタンの1つのまとまりは、Tab では1回で通り過ぎ、中は矢印で動く。この動きは、HTML のラジオボタンが最初から持っている。

#### 5-b：VoiceOver で聞く

1. ⌘ + F5 で VoiceOver を起動する
2. 5-a と同じように配色の選択肢へ移り、「配色」というまとまりの名前と、選択肢の名前、いくつ中の何番目かが読まれるかを聞く
3. Control + Option + 右矢印で次の選択肢へ移り、Control + Option + Space で選ぶ
4. ⌘ + F5 で終了する

読み上げの文言は確かめていない（未確認）。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                                      | 原因と対処                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Require an element. (Need "title")` などのエラーが markuplint から3つ出る                | `markuplint.config.ts` の `head` の除外がない。手順 2-d を見直す（実測）                                                                                                                                                    |
| Console に `A tree hydrated but some attributes of the server rendered HTML didn't match` | `<html>` の `suppressHydrationWarning` がない。手順 4 のとおり（実測）                                                                                                                                                      |
| ダークを選んで読み込み直すと、一瞬明るく光ってから暗くなる                                | `<head>` のスクリプトがない、または `themeScript` の中の保存の名前が `THEME_STORAGE_KEY` と違う。Elements タブで `<head>` の中の `<script>` を見る                                                                          |
| 背景は暗いのにコードだけ明るい                                                            | `panda.config.ts` の `':root[data-theme="dark"]': { colorScheme: "dark" }` がない。Shiki のコードは `color-scheme` で色を選ぶ                                                                                               |
| 開発サーバーで、読み込み直すと選んだ配色が消える（本番では消えない）                      | Next.js のガイドが注意している、Strict Mode が `<html>` の属性を消す症状。このリポジトリでは出なかった。出たら、`ThemeSwitcher` に `useLayoutEffect(() => applyTheme(readTheme()), []);` を足し、描く前に付け直す（未確認） |
| フッターの印が「端末に合わせる」のまま、選んだ配色と合わない                              | `useSyncExternalStore` の2つ目の引数に `readTheme` を渡していない。3つ目（サーバー用）だけだと、ブラウザでも読み直さない                                                                                                    |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] 端末がライトのとき、何も選ばなければ明るい表示、「ダーク」を選ぶと暗い表示になる。コードブロックの色も切り替わる
- [ ] 端末がダークのとき、何も選ばなければ暗い表示、「ライト」を選ぶと明るい表示になる
- [ ] 「ダーク」を選んで読み込み直すと、明るい表示が一瞬も見えずに暗い表示で描かれ、「ダーク」に印が付いている
- [ ] 「端末に合わせる」を選ぶと、DevTools の Application タブの Local Storage から `theme` が消え、`<html>` から `data-theme` が消える
- [ ] 開発サーバーの Console に、ハイドレーションの食い違いのエラーが出ない
- [ ] キーボードだけで配色の選択肢に移り、矢印キーで選び直せる
- [ ] VoiceOver で「配色」というまとまりの名前が読まれる
- [ ] Safari でも、「ダーク」を選んで読み込み直すと最初から暗い表示で描かれる
- [ ] 静的検証とテストが通り、push している

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] `useEffect` で配色を反映すると、なぜちらつくのかを、HTML を読む順番で説明できる
- [ ] `suppressHydrationWarning` を `<html>` にだけ付け、ほかの要素に付けない理由を説明できる
- [ ] `useSyncExternalStore` の3つ目の引数（サーバー用の値）が、なぜ要るのかを説明できる
- [ ] `data-theme` を付けたとき、Panda のトークンと `color-scheme` の両方を切り替える理由を説明できる
- [ ] 「端末に合わせる」が `data-theme` を外した状態である、という設計で、JavaScript が動かないときに何が守られるかを説明できる

## 参考

- Next.js 16.4 同梱のドキュメント `node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md`（Themes、Storing the theme in a cookie、Re-applying attributes in development）
- [Panda CSS「Conditions」](https://panda-css.com/docs/theming/conditions)
- [web.dev「Building a theme switch component」](https://web.dev/articles/building/a-theme-switch-component)
- [Sara Soueidan「On Designing and Building Toggle Switches」](https://www.sarasoueidan.com/blog/toggle-switch-design)
- [React「useSyncExternalStore」](https://ja.react.dev/reference/react/useSyncExternalStore)
- [React「suppressHydrationWarning」](https://ja.react.dev/reference/react-dom/components/common#common-props)
- [MDN「color-scheme」](https://developer.mozilla.org/ja/docs/Web/CSS/color-scheme)
- [MDN「light-dark()」](https://developer.mozilla.org/ja/docs/Web/CSS/color_value/light-dark)
- [W3C WAI「Grouping Controls」](https://www.w3.org/WAI/tutorials/forms/grouping/)
