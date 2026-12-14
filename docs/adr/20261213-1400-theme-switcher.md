# 配色は「端末に合わせる・ライト・ダーク」をフッターのラジオボタンで選び、localStorage に保存して head のスクリプトで最初の描画から反映する

- 日付: 2026-12-13
- 状態: 提案（チケット `tickets/4-8-theme-switcher.md` の確認事項が了承されたら採用）
- 関連: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）、ADR `20261103-1640-markuplint-with-typescript6.md`（markuplint の導入）

## 背景

サイトの配色は端末の設定（`prefers-color-scheme`）にだけ従っていた。色のトークンは `theme/semantic.ts` で `base` と `_dark` に書き分けてあり、暗い表示はすでにある。本人から、ダークモードとライトモードを切り替えられるようにし、a11y も考えてほしいと頼まれた（2026-12-13）。

全ページはビルドの時点で HTML を作っており、サーバーは読者が選んだ配色を知らない。何もしなければ、端末の設定の色で描いたあとに選んだ色へ変わる。

## 決めたこと

1. `panda.config.ts` の `dark` の条件を、`[data-theme="dark"] &` と、`@media (prefers-color-scheme: dark)` の中の `:root:not([data-theme="light"]) &` の組にする。`theme/semantic.ts` は変えない
2. `globalCss` で `:root[data-theme="light"]` と `:root[data-theme="dark"]` の `color-scheme` を切り替え、`light-dark()` を使う Shiki のコードの色にも選んだ配色を伝える
3. 選んだ配色は `localStorage` の `theme` に `"light"` か `"dark"` で保存する。「端末に合わせる」を選んだら値を消し、`<html>` の `data-theme` も外す
4. `lib/theme.ts` に保存の名前、配色の型、`<head>` に埋め込むスクリプトの文字列を置く。`app/layout.tsx` の `<head>` にそのスクリプトを置き、`<html>` に `suppressHydrationWarning` を付ける
5. `app/_components/theme-switcher.tsx` を作り、`fieldset`・`legend`「配色」とラジオボタン3つ（端末に合わせる・ライト・ダーク）で選ばせる。`localStorage` は `useSyncExternalStore` で読み、サーバーで描くときは「端末に合わせる」にする。`label` の高さは 24px 以上にする（WCAG 2.5.8）
6. 部品はフッターの著作権の表示の上に置く
7. markuplint の `./app/layout.tsx` の `nodeRules` に `head` を足し、`html-standard/permitted-contents`、`html-standard/head-charset-utf8`、`performance/head-charset-utf8` の3つだけを外す。`<title>` と `<meta charset>` は Next.js が `metadata` から足すので、JSX の上にないだけだからだ
8. Next.js のガイドが注意している「開発中に Strict Mode が `<html>` の属性を消す」への手当て（`useLayoutEffect` で付け直す）は入れない。このリポジトリでは症状が出なかった

## 採らなかった案

各案の詳しい説明はチケットの比較にある。

- **cookie に保存してサーバーで読む。** ルートのレイアウトで cookie を読むと、全ページが動的になる
- **`useEffect` で反映する。** React が動くまで端末の設定の色で描かれ、ちらつく
- **すべての色を `light-dark()` で書き直す。** `theme/semantic.ts` の7つの色を書き直す手間に見合う得がない
- **JavaScript が必ず `data-theme` を付ける。** スクリプトが動かないと、端末がダークでも明るい表示になる
- **`aria-pressed` のボタン1つ。** 押されている・いないの2つでは「端末に合わせる」を表せない
- **`select`。** 開くまで選択肢が見えない
- **ヘッダーに置く。** 3つの選択肢を並べるとスマートフォンで2段になる

## 検証結果

`dev` の `df4b39b` を複製して確かめた（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / React 19.3.1 / Panda CSS 2.6.0 / markuplint 5.5.0）。

- 型検査、oxlint、markuplint、oxfmt の確認が通る
- `panda cssgen` の出力に、`:root[data-theme="dark"]` の `color-scheme: dark`、`@media (prefers-color-scheme: dark)` の中の `:root:not([data-theme="light"])`、`[data-theme="dark"]` の色の変数が出る
- markuplint の除外がないと、`<head>` に `Require an element. (Need "title")` と `Require the "meta[charset="UTF-8" i]" element` が2つ、合わせて3つのエラーが出る
- 本番ビルドを Playwright の Chromium で操作し、次を確かめた。端末がライトなら背景は `rgb(247, 247, 247)`、ダークを選ぶと `rgb(0, 0, 0)` になり、`localStorage` に `dark` が入る。読み込み直しても暗く、`DOMContentLoaded` の時点で `data-theme="dark"` が付いており、ラジオボタンも「ダーク」に戻る。コードの色が `rgb(189, 196, 204)` から `rgb(102, 112, 123)` に変わる。「端末に合わせる」で属性も保存した値も消える。端末をダークにすると暗く、端末がダークでもライトを選べる。スクリプトは `<head>` の中にある
- 開発サーバーで、`suppressHydrationWarning` を外すと `A tree hydrated but some attributes of the server rendered HTML didn't match the client properties. This won't be patched up.` が出て、差分に `data-theme="dark"` が並ぶ。付けると出ない。`useLayoutEffect` がなくても、読み込み・画面移動・読み込み直しのどれでも `data-theme` は残った
- 4-2b・4-3e・4-5 の最終形と同じ複製に重ねても、`bun run ay`（axe の検査）が4通りすべてで通る

## 未確認のこと

- Safari（WebKit）での動き
- VoiceOver で「配色」のまとまりと選択肢がどう読まれるか
- 「端末はライトで、ダークを選んだ」組み合わせを axe で調べること（`bun run ay` は端末の設定だけを切り替える）
- 別のタブで配色を選び直したとき、開いている他のタブに伝わらないこと（`storage` イベントは扱っていない）
