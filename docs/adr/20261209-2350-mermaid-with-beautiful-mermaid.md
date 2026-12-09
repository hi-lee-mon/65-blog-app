# 記事の Mermaid はビルド時に beautiful-mermaid で SVG にする

- 日付: 2026-12-09
- 状態: 採用
- 関連: ADR `20260925-1923-syntax-highlighter-shiki.md`（ビルド時に色を付け、JavaScript を配らない）、ADR `20260925-1714-cross-post-articles.md`（Zenn・Qiita への転載）

## 背景

記事の中で図を描きたい。Zenn と Qiita も ` ```mermaid ` のコードブロックで Mermaid の図を描けるので、原稿の書き方はこれにそろえる。決めるのは、自サイトでどこで図にするか。

## 決めたこと

1. ` ```mermaid ` のコードブロックを、ビルド時に beautiful-mermaid で SVG にする（`lib/rehypeMermaid.ts`）。Shiki より前に通す
2. 図には `accTitle` を必ず書く。ないとビルドが失敗する。`accDescr` は任意。SVG に `role="img"` を付け、`<title>`・`<desc>` を `aria-labelledby`・`aria-describedby` で結ぶ
3. 色は `prose.ts` から、beautiful-mermaid が公開している CSS 変数（`--bg`・`--fg`・`--line` など）にサイトのトークンで渡す。明暗の切り替えはトークンに任せる
4. 出力の `<style>` にある Google Fonts の `@import` を消し、書体はサイトのものを当てる
5. 矢印の部品の id に、原稿の名前と図の番号を接頭辞として付ける
6. 横に広い図は、横スクロールではなく本文の幅に縮めて収める

## 理由

- Shiki と同じく、JavaScript を配らずに済み、ブラウザの対応状況にも左右されない
- 純粋な TypeScript で動き、ブラウザを起動しない。Vercel のビルド設定を変えずに済む
- 色を CSS 変数で受け取れるので、暗い表示にも同じ SVG で対応できる

## 採らなかった案

- **rehype-mermaid（公式の Mermaid を Playwright で動かす）。** すべての種類の図を描けるが、ビルド中に Chromium を起動する。Vercel のビルド環境には Chromium がなく、ビルドの手順にダウンロードを足すことになる。SVG を埋め込む方式は暗い表示に対応していない
- **ブラウザで公式の Mermaid を動かす。** すべての種類の図と暗い表示に対応できるが、数百 KB の JavaScript を配り、図が出るまでに画面がずれる。JavaScript が動かない環境では図が出ない

## 欠点と残る課題

- 描ける図はフローチャート・状態遷移図・シーケンス図・クラス図・ER 図・XY チャートの6種類。gantt や pie はビルドが失敗する。描画も公式の Mermaid と少し違う
- 文法の誤りがあっても、エラーにならず一部だけが描かれることがある
- 横に長い図は縮んで文字が読めなくなる。長い流れは `TD`（上から下）で書く
- `--_text-faint` はライブラリの内部の変数で、既定の色では文字のコントラストが 4.5:1 を割るので上書きしている。版を上げるときは、名前が変わっていないかを確かめる
- Panda の CSS はカスケードレイヤーの中にあり、SVG の中の `<style>` に負けるので、書体と `--_text-faint` には `!important` を付けている
- 2026 年に出た新しいライブラリで、作者は Craft Docs。依存は elkjs と entities の2つ

## 確かめた結果

2026-12-09 に、一時的な記事（フローチャート・シーケンス図・クラス図・横に長いフローチャート・ふつうのコードブロック）を開発サーバーで表示して確かめた（beautiful-mermaid 1.1.3、next 16.4.6）。

- 4つの図が `role="img"` の SVG になり、`aria-labelledby` が `accTitle` の `<title>` を、`aria-describedby` が `accDescr` の `<desc>` を指した
- ページの中で id の重複はなかった
- HTML に `fonts.googleapis` が含まれなかった
- 明るい表示と暗い表示で、図の色がトークンの色に切り替わった
- ふつうのコードブロックは、これまでどおり Shiki で色が付いた
- `bun run tc`、`bun run l` が通った

未確認: WebKit での表示、VoiceOver の読み上げ、スマートフォンの幅での表示、`bun run ay`（公開している記事に図がないため）。

## 参考

- [lukilabs/beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid)
- [remcohaszing/rehype-mermaid](https://github.com/remcohaszing/rehype-mermaid)
- [Accessibility Options（Mermaid）](https://mermaid.js.org/config/accessibility.html)
