# よく読まれている記事を、Cloudflare の GraphQL API から取ってトップページに出す

- 日付: 2026-12-13
- 状態: 提案（チケット `tickets/4-7-popular-posts.md` の確認事項が了承されたら採用）
- 関連: ADR `20260925-1906-access-analytics.md`（Cloudflare Web Analytics を入れた。パスごとの数は GraphQL API で取れると書いた）、チケット `tickets/1-12-umami-cloud.md`（Umami Cloud を Hobby プランで入れた）

## 背景

トップページには「最新の記事」しかなく、初めて来た読者は日付でしか読む記事を選べない。よく読まれている記事を出したい。

記事ごとの表示回数は、Cloudflare Web Analytics と Umami Cloud の両方にたまっている。Umami Cloud の Hobby プランでは API を使えない（料金ページの表で「API access」が No。2026-12-12 確認）。

## 決定

- Cloudflare の GraphQL API（`rumPageloadEventsAdaptiveGroups`）から、`www.65banseki.dev` の `/posts/%` のパスを、直近30日の件数の多い順に10件取る
- 取ったパスを `content/` の公開中の記事と突き合わせ、上位3本をトップページの「最新の記事」と「最新のふせん」の間に出す
- 回数は出さず、順位だけを出す。並びは `<ol>` にする
- 問い合わせと検品は `lib/fetchPopularPaths.ts` に、Next.js に頼らずに書く。応答は valibot で検品する。GraphQL の値は変数で渡す
- トップページに `cacheLife("hours")` を書き、1時間ごとに作り直す
- トークンか Account ID がないとき、取れなかったときは、節ごと出さない。取れなかった原因は `console.error` でログに残す
- 環境変数 `CF_API_TOKEN` と `CF_ACCOUNT_ID` を、Vercel の Production と Preview に入れる。トークンの権限は「Account Analytics: Read」だけにする
- 「最新の記事」と同じ記事が入っても、両方に出す

各案の詳しい比較は、チケット `tickets/4-7-popular-posts.md` の周辺知識にある。

## 採らなかった案

- **Umami の API。** Hobby プランでは使えない
- **自分で数えてデータベースに保存する。** このサイトはデータベースを持たず、数はすでに Cloudflare にたまっている
- **`cacheLife("days")`。** 1日24回の呼び出しは、すでに上限（5分間に300回）よりはるかに少なく、減らす理由がない
- **キャッシュせず `<Suspense>` でアクセスのたびに取る。** 順位は全員に同じで、毎回 Cloudflare の応答を待つ理由がない
- **取れなかったらビルドを止める。** 人気の順位のために、記事の公開まで止めたくない
- **回数を表示する。** 7日より古いデータは約10%に間引かれていて、回数は推定値になる
- **Vercel の Production だけに入れる。** プレビューで節を確かめられない。1-12 の Umami を Production だけにしたのは、数える側でプレビューの表示が本番の数に混ざるためで、読むだけの今回は当てはまらない

## 検証したこと

- 2026-12-13、本人の環境で curl から問い合わせた。無料プランのまま、30日分の記事ごとの件数が返った。件数はすべて10の倍数だった
- 同じ日に、変数（`$accountTag: string!`、`$filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!`、`$limit: uint64!`）と `requestPath_like: "/posts/%"` を使う問い合わせが通った。値を文に直接書く形と同じ結果だった
- 3位に、今は `content/draft/` にある `/posts/blog` が入っていた
- `dev` の `8726da7` を複製し、Cloudflare の代わりに同じ数字を返す偽物の応答で確かめた（2026-12-13、Bun 1.4.5 / Next.js 16.4.6 / valibot 1.5.0）
  - トップページに「品質を理解する」「ナビゲーションはどうやってテストするのか」「AIに書かせたそのテスト意味ありそ？」の順で出た。`/posts/blog` は出なかった
  - `bun run b` の Route の表で、`/` の Revalidate が `1h`、Expire が `1d` になった
  - `"use cache"` と `cacheLife` を外すと、`Error: Route "/": Next.js encountered uncached or runtime data during prerendering.` でビルドが止まった
  - 応答が `errors` を返すと、ビルドは通り、トップページから節が消えた
  - `use cache` の中の `fetch` の応答は `.next/cache/fetch-cache` に900秒残り、15分以内の次のビルドでは問い合わせずに使い回された。HTTP 200 で `errors` を返した応答も同じように使い回された。キャッシュのキーには要求のヘッダーが入るので、トークンを変えると使い回されない（Next.js のソースで確認）

## 未確認のこと

- トークンや Account ID が誤っているとき、Cloudflare が HTTP のエラーで返すか、200 の `errors` で返すか
- Safari と VoiceOver で、番号を消した `<ol>` がリストとして読まれるか
- Vercel の本番で、1時間ごとの作り直しのときに Cloudflare へ問い合わせる回数（作り直しの結果を Vercel がどこまで保存するか）
