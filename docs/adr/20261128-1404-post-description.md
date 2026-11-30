# 記事の frontmatter に必須の description を足し、カードと検索結果の説明に使う

- 日付: 2026-11-28
- 状態: 採用（2026-11-30。VoiceOver での確認は未確認のまま本人が了承。チケット `tickets/4-2-post-description.md`）
- 関連: ADR `20261123-1531-post-first-publish-improvements.md`（改善12件の進め方）、ADR `20261111-0016-tag-and-card.md`（カードの部品）

## 背景

トップ画面の「最新の記事」のカードには題しかなく、題だけでは中身が分からない記事がある。記事ページの `generateMetadata` は `description` を返しておらず、全記事の検索結果の説明がサイト共通の文になっている。

記事とふせんは同じ `createPostReader` と同じスキーマで読んでいるので、説明を必須にすると `content/notes/` の6本が読めなくなる。

## 決めたこと

1. 記事の frontmatter に `description` を足し、本人が手で書く
2. スキーマを、ふせん用の `NoteFrontmatterSchema` と、それに `description` を足した記事用の `PostFrontmatterSchema` に分ける
3. 読み込み処理は `createReader<T extends BaseFrontmatter>` で共通にし、`createPostReader` と `createNoteReader` から呼ぶ
4. `description` は空でなく、120 字以内とする
5. `PostCard` に必須の `description` と `tags` を足し、見出しの下に説明、その下にタグを並べる
6. 記事ページの `description` と `openGraph.description` に同じ説明を渡す
7. 7本の説明は Claude が下書きし、本人が直してよい
8. RSS の各項目の説明は扱わない
9. 学習チケットの方針に合わせ、自動テストは足さない

## 採らなかった案

各案の詳しい説明はチケットの比較にある。

- **本文の冒頭から自動で抜き出す。** 書く手間はないが、`dns` の冒頭は中身を表さず、`blog` と `canonical` は冒頭がほぼ同じになる
- **説明を出さず、タグだけ足す。** 原稿を変えずに済むが、題だけで中身が分からない記事が残る
- **説明を任意にする。** 変更は1行で済むが、書き忘れに誰も気づかない
- **ふせんにも説明を必須にする。** コードの変更は最小だが、ふせんの本文と同じことを二度書く
- **CSS の `line-clamp` で長さをそろえる。** カードの高さはそろうが、見ている人と読み上げを聞いている人で受け取る量が変わる

## 検証結果

`dev` の `160fd13` を複製して確かめた（2026-11-28、Node 24.22.1 / bun 1.4.4 / Next.js 16.4.6 / valibot 1.5.0）。

- スキーマを分けて説明を書く前にビルドすると、`blog.mdx の frontmatter が正しくありません` と `Invalid key: Expected "description" but received undefined` で止まった
- 7本に説明を書くと、ビルドが通った
- `PostCard` の props を必須にすると、型検査が渡していない5か所を挙げた。渡すと通った
- `createReader<T extends BaseFrontmatter>` と `v.GenericSchema<unknown, T>` の組み合わせで、tsrs の型検査が通った
- `/posts/blog` の HTML に、記事の説明を値に持つ `meta name="description"` と `og:description` が出た
- lint、整形、`bun run ay`（4つの画面設定で8件）が通った

## 未確認のこと

- 説明が 120 字を超えたときのエラーの文言
- カードの見た目、VoiceOver の読み上げ、幅 320px での表示
- 検索結果に実際にこの説明が使われるか。Google は本文から抜き出すこともある
