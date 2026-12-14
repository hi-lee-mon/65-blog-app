# 記事の末尾に X の Web Intent への共有リンクを置き、関連記事は front matter の related に並べた slug から出す

- 日付: 2026-12-13
- 状態: 提案（チケット `tickets/4-5-share-and-related-posts.md` の確認事項が了承されたら採用）
- 関連: ADR `20261123-1531-post-first-publish-improvements.md`（4-5 を「修正の提案と関連記事」として計画した）、ADR `20261128-1404-post-description.md`（関連記事のカードで使う説明の欄）、ADR `20261201-1208-top-page-heading-ids.md`（見出しの id の警告）

## 背景

記事を X で紹介する入口がなく、読者は URL をコピーして題を打ち直していた。関連記事は12本の記事の本文の最後に `## 次に読む` として手で書いており、相手の題を変えても気づけず、slug を書き間違えてもビルドは通っていた。まだ書いていない記事は `[wip:仮の題]` の仮のリンクとして残っていた。本人から、共有のボタンを記事の最後に置くことと、関連記事を本文ではなく front matter で管理することを頼まれた（2026-12-13）。

計画の 4-5 は「修正の提案と関連記事」だったが、この回では「X の共有と関連記事」に組み替え、修正の提案はあとの回に回す。

## 決めたこと

1. `app/_components/share-on-x.tsx` を作り、`https://x.com/intent/tweet` に `text`（記事の題）と `url`（`SITE_URL` から組み立てた本番の URL）を `URLSearchParams` で渡すリンクにする。`via` とハッシュタグは付けない
2. 共有のリンクは `article` の中の `footer` に置き、記事の最後の要素にする。同じタブで開く。X のロゴの SVG（simple-icons 16.40.0、CC0）を `aria-hidden="true"` で添え、名前は文字の「X でシェアする」にする
3. `PostFrontmatterSchema` に `related` を足す。slug の形（`SLUG_PATTERN`）の文字列の配列で、5本まで、書かなければ空の配列
4. `createReader` に `getRelatedPosts(slug, relatedSlugs)` を足す。相手の記事が見つからなければ、記事の名前と slug を含むエラーを投げ、ビルドを止める
5. `app/_components/related-posts.tsx` を作り、`useId` で見出しの `id` を作って、`aria-labelledby` の `section` に `PostCard`（`headingLevel="h3"`）を並べる。`article` の後ろに置く
6. 12本の記事の `## 次に読む` を消し、公開済みの記事へのリンクを `related` に移す。仮のリンクのうち、題から同じ記事と判断した2件（`why-do-we-test` と `tests-type-checking-can-replace`）は公開済みの記事に置き換え、残りは消す
7. 本人がこの回を完了したら、Claude が `.claude/skills/finalize-article/SKILL.md` の「次に読む」の扱いを、front matter の `related` を埋める手順に書き換える

## 採らなかった案

各案の詳しい説明はチケットの比較にある。

- **Web Share API で端末の共有メニューを開く。** 送り先を選べるが、ブラウザによって対応が違い、部品がクライアントコンポーネントになる
- **X 公式の共有ボタンの部品（`widgets.js`）。** ページを開いただけで読者のブラウザが X に接続する
- **本文の「次に読む」を続ける。** 記事ごとの一言の説明を書けるが、題の変更と slug の書き間違いに気づけない
- **タグから自動で選ぶ。** 13本のうち12本が `test` を持ち、ほぼ全記事が並ぶ

## 検証結果

`dev` の `df4b39b` を複製して確かめた（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / valibot 1.5.0）。

- 型検査、oxlint、markuplint、oxfmt の確認が通る
- 題「なぜテストをするの？」の共有リンクの `href` は `https://x.com/intent/tweet?text=%E3%81%AA%E3%81%9C…&url=https%3A%2F%2Fwww.65banseki.dev%2Fposts%2Fwhy-do-we-test` になる
- `related` に `understanding-qualty` と書くと、`error: why-do-we-test.mdx の related にある「understanding-qualty」の記事がありません` で止まる
- 12本を移したあと、`## 次に読む` は残らず、13本すべてで `getRelatedPosts` が通る
- 関連記事の見出しの `id` を直接書くと、markuplint が `react/no-hard-code-id` の警告を出す。`useId` にすると出ない
- `related` を1行の配列で書くと、4本の記事で oxfmt の確認が整形のずれを出す。YAML の `- slug` の形にすると出ない
- 本番ビルドを Playwright の Chromium で開き、`/posts/why-do-we-test` で共有のリンクが `article` の最後の `footer` にあること、名前「関連記事」の区画（region）に `h3` のカードが3本並ぶことを確かめた
- 4-2b・4-3e・4-8 の最終形と同じ複製に重ねても、`bun run ay`（axe の検査）が4通りすべてで通る

## 未確認のこと

- 共有のリンクから、X の投稿の画面に題と URL が入った状態で開くか（X へのログインが要る）
- VoiceOver で関連記事の区画がランドマークの一覧に出るか
- 仮のリンク `[wip:静的テスト（型検査、lint、formatter）に何を任せるか]` が、公開済みの `split-static-and-dynamic-testing` を指していたか
- Zenn と Qiita に原稿を配るとき、`related` をどう扱うか（配る仕組みはまだない）
