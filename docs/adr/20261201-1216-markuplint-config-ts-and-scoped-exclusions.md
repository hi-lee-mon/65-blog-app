# markuplint の設定を markuplint.config.ts にし、規則の除外はファイル単位に絞って理由を書く

- 日付: 2026-12-01
- 状態: 採用
- 関連: ADR `20261201-0039-markuplint-mdx-list-at-eof.md`（`overrideMode: "merge"`）、ADR `20261201-1208-top-page-heading-ids.md`、ADR `20261121-1804-notes-dialog-view-transition.md`（`security/no-event-handler-attr` を全体で切った）

## 背景

規則の除外は、できるだけ避けたい。それでも除外するときは、なぜ外したかが設定を読めば分かるようにしたい。ところが `.markuplintrc.json` は JSON なので、コメントが書けない。除外の理由は ADR を探さないと分からず、除外の範囲もプロジェクト全体に広がっていた。

markuplint はコメントでの除外（`markuplint-disable-next-line` のような書き方）に対応していない。TSX に `{/* markuplint-disable-next-line react/no-hard-code-id */}` と書いても、警告は消えなかった（実測）。除外は設定に書くしかない。

## 決定

- markuplint の設定ファイルを `.markuplintrc.json` から `markuplint.config.ts` に変える
- 除外は `overrides` で、効く範囲をファイルかファイルの種類に絞る
- 除外のそれぞれに、理由と、詳しい経緯を書いた ADR をコメントで書く
- `security/no-event-handler-attr` の除外を、全体から `**/*.tsx` に絞る
- `code[class^='language-']` の除外を、全体から `**/*.mdx` に絞る
- `main#main` の除外を `./app/layout.tsx` に、`h2#latest-posts, h2#latest-notes` の除外を `./app/page.tsx` に絞る

## 理由

- TypeScript のファイルなら、コメントを言語の機能として書ける。`next.config.ts`・`panda.config.ts`・`playwright.config.ts` と名前もそろう
- 範囲を絞ると、例外にした場所の外で同じ書き方をしたときに、今までどおり警告が出る
- 3-3b で `security/no-event-handler-attr` を全体で切ったのは、`.tsx` だけに絞ると `.tsx` が1件も検査されなくなったからだった。この原因は `overrides` が設定を丸ごと置き換えることで、`aa9001c` で `overrideMode: "merge"` を入れたので、今は絞れる

## 採らなかった案

- **`.markuplintrc.jsonc` にする。** markuplint は読めるが、コメントと末尾のカンマが並ぶと、コメントの文字を次の項目名にくっつけて読む。整形の道具（oxfmt）が `.jsonc` に末尾のカンマを足すので、`"overrideMode"` が別の名前の項目になり、リポジトリの中のファイルが黙って検査されなくなった（実測）。読み込みの関数を直接呼ぶと、`"// 規則の除外は…\"overrideMode\""` という名前の項目ができていた
- **`.markuplintrc.yaml` にする。** コメントは書けるが、ほかの設定ファイルと形がそろわない
- **`nodeRules` を設定の全体に書いたままにする。** ほかのファイルで同じ `id` を書いても、警告が出なくなる

## 検証したこと（2026-12-01 実測、markuplint 5.5.0）

- `markuplint.config.ts` にしたあと、`bun run lm` が `48 files checked, 0 problems` で通る。`bun run tc` も通る
- 除外していない TSX のファイルに `id` を直接書くと、`react/no-hard-code-id` の警告が出る
- MDX に `<button onclick="alert(1)">` を書くと、`security/no-event-handler-attr` の警告が出る。全体で切っていたときは出なかった
- コメントと末尾のカンマの両方がある `.jsonc` だけが壊れる。どちらか一方だけなら読める

## 未確認のこと

- markuplint の新しい版で、`.jsonc` の読み込みの不具合が直っているか
- 設定に型を付けるか（`@markuplint/ml-config` の `Config`）。型を付ければ、項目名の書き間違いを型検査で見つけられるが、依存が1つ増える
