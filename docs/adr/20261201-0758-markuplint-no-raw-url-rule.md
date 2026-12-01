# URL をそのままリンクの文字にした原稿を、自作の markuplint ルールで止める

- 日付: 2026-12-01
- 状態: 採用（2026-12-01。4-3d の完了時に本人が了承）
- 関連: ADR `20261106-1800-require-canonical-lint-rule.md`（自作の oxlint ルール）、ADR `20261201-0039-markuplint-mdx-list-at-eof.md`（MDX の `overrides` と `overrideMode`）、チケット `tickets/4-3d-no-raw-url-lint.md`

## 背景

`/posts/understanding-quality` の参考文献に、URL をそのまま書いたリンクが2つあった。幅 320px では長い URL が折り返されずに画面の外へはみ出し、push の前の axe の検査が「横スクロールがある」で止まった（2026-12-01 実測）。読み上げソフトでは URL を1文字ずつ読むことがあり、行き先の名前が伝わらない。

記事は `[題](URL)` の形に直す。同じ書き方を繰り返さないよう、道具で止めたい。

## 決定

- markuplint に自作のプラグイン `markuplint-plugins/link-text.mts` を足し、規則 `link-text/no-raw-url` を作る
- 判定は「`<a>` の文字の前後の空白を除いた頭が、`http://`・`https://`・`www.` のどれか」とする
- 重さはエラーにし、lefthook のコミット前の markuplint で止める
- `content/draft/` には規則をかけない
- `@markuplint/ml-core` 5.5.0 を `devDependencies` に足す
- 例外は作らない。URL そのものを見せたいときは、コードとして書く

各案の詳しい比較はチケット `tickets/4-3d-no-raw-url-lint.md` の周辺知識にある。

## 採らなかった案

- **remark-lint の `remark-lint-no-literal-urls`。** 依存が4〜5個増え、`[URL](URL)` の形は見逃す
- **`createPostReader` で検査してビルドを止める。** 気づくのが push の前のビルドまで遅れる
- **判定を「文字が `href` と同じ」にする。** mdx-parser がそのまま書いた URL のリンクの文字に後ろの文まで含めるので、いちばん止めたい書き方を見逃す
- **下書きにも規則をかける。** URL を貼ったメモのたびにコミットが止まる

## 検証したこと

`dev` の `849a48f` を複製して確かめた（2026-12-01、Node 24.22.3 / bun 1.4.5 / markuplint 5.5.0）。

- すべての `<a>` を報告する試作の規則で、`content/draft/umami.mdx` の「www.65banseki.devを追加。」がリンクになっていると分かった。リンクの文字には後ろの「を追加。」まで入っていた
- 規則を入れると、URL をそのまま書いた行と、`[URL](URL)` の形の行の両方で、`bun run lm` がエラーで止まる
- `overrides` の `"./content/draft/**/*"` で、下書きの `www.` のリンクは報告されなくなる
- 記事を直すと、`bun run ay` が 8 件すべて通る
- `.mts` のプラグインは、markuplint がそのまま読み込み、tsrs も型を検査する
- TSX で文字を変数で渡すリンク（記事ページの目次の `{text}`）は、文字が空として見える。この規則では確かめられない

## 未確認のこと

- VoiceOver で、参考文献のリンクが題で読まれること
- markuplint 5.7.0 で、mdx-parser の癖（リンクの文字に後ろの文が入る）が直っているか。直っていれば、判定を `href` との比較に変えられる
