# アクセス解析で送っている情報を `/privacy` に書き、全ページのフッターから張る

- 日付: 2026-11-30
- 状態: 採用（2026-12-01。4-3b の完了時に本人が了承）
- 関連: ADR `20260925-1906-access-analytics.md`（Cloudflare Web Analytics を入れた）、チケット `tickets/1-12-umami-cloud.md`（Umami Cloud を足した）、ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善の計画）、チケット `tickets/4-3b-privacy-policy.md`

## 背景

本番のどのページを開いても、読者のブラウザから Cloudflare と Umami の2社へ閲覧の情報が送られている（1-10、1-12）。サイトのどこにもそのことが書かれておらず、読者は DevTools を開かない限り知る手段がない。

電気通信事業法の外部送信規律（2023年6月施行）は、対象の事業者に、送る情報・送り先・目的を利用者に知らせることなどを求める。総務省の FAQ（1-8）によると、電気通信事業を営んでいなければ対象にならない。広告のない個人の技術ブログは当たりにくい見込みで、書く義務はおそらくない。

## 決定

- `/privacy` に「プライバシーポリシー」のページを作り、全ページのフッターの末尾からリンクする
- 書く項目は、外部送信規律が求める3項目（送り先・送る情報・目的）に、Cookie を使わないこと・止め方・最終更新日を足したものにする。送り先は会社名とドメインで書く
- 本文は本番の通信を DevTools で見たうえで書く。サービスの紹介ページの言葉は写さない
- 本文は `app/privacy/page.tsx` の JSX に直接書く。見た目は記事と同じ `prose` を使い、そのために `prose.ts` を `app/_components/style/` へ移す
- 最終更新日は固定の値として手で書く。`new Date()` では作らない
- `/privacy` を `app/sitemap.ts` と `e2e/a11y.spec.ts` の入口に足す
- 番号は 4-3b とし、4-4 の前に入れる

各案の詳しい比較は、チケット `tickets/4-3b-privacy-policy.md` の周辺知識にある。

## 採らなかった案

- **フッターに短い文を直接書く。** 2社ぶんの3項目が1文に収まらず、読み上げでフッターに入るたびに長文を聞くことになる
- **同意バナー。** 2つの解析はどちらも Cookie を使わないので、ePrivacy 指令の同意の条件に当たらない。読者に毎回の操作を求めることになる
- **何も書かない。** 法律の上では足りる見込みだが、別の会社に読者の情報を渡していることを、読者が確かめる手段がなくなる
- **`content/` の MDX を `createPostReader` で読む。** 記事一覧・RSS・sitemap の記事の欄に並び、将来は Zenn と Qiita にも配られる
- **`app/privacy/page.mdx` を `@next/mdx` で読む。** CLAUDE.md の「`@next/mdx` を使わない」制約に反する
- **Umami の `data-do-not-track` を入れる。** Umami のドキュメント自身が Do Not Track を非推奨と書いている

## 検証したこと

`dev` の `54224fc` を複製して確かめた（2026-11-30、Node 24.22.3 / bun 1.4.5 / Next.js 16.4.6）。

- `prose.ts` を移して import を2か所直すと、`bun run tc` が通る
- `/privacy` を足すと、`bun run b` のルートの一覧に `○ /privacy`（静的なページ）が出る
- 最終更新日を `new Date()` で作ると、`bun run b` が ``Route "/privacy": Next.js encountered the unstable value `new Date()` while prerendering.`` で止まる
- `bun run ay` は、`/privacy` を入口に足した状態で 8 件すべて通る

2026-12-01 に、本人が本番の DevTools で次を確かめた。

- Cloudflare の payload には、ページの URL、ブラウザのエンジンとバージョン、表示にかかった時間のほか、メモリの使用量（`memory`）が入っていた。資料には書かれていなかったので、ページの本文に「メモリの使用量などの性能の数値」と足した
- Umami の payload には、URL、ページの題名、参照元、画面の大きさ、ブラウザの言語が入っていた
- `www.65banseki.dev` の Cookie は空だった
- Umami は、Vercel の Production に `UMAMI_WEBSITE_ID` が入っておらず、本番では動いていなかった。1-12 のコードは入っていたが、設定が済んでいなかった。2026-12-01 に設定して、送られるようになった
- タグのクリックを送る `TagLink` は `/tags` の一覧でしか使っていない。ページの本文は「タグ一覧でタグを押したこと」と書く

## 未確認のこと

- Umami の `tag-click` の payload の画面
- Cloudflare がほかのサイトから来た訪問で参照元を送るか
- Cloudflare Web Analytics が IP アドレスを保存するか。Cloudflare は「個人データを集めない」とだけ書いている
- Umami Cloud のデータの保存場所（地域）と、URL の `?` から後ろを記録するか
- 総務省の資料にある「規律の対象外のサイトにも同様の対応を期待する」という趣旨の記述。検索結果の抜粋で見ただけで、原文は読んでいない
- 総務省の外部送信規律のページは取得時に文字化けしており、FAQ の文言は要点しか読み取れていない
- VoiceOver での読み上げの文言

## 参考

- 総務省「外部送信規律」: https://www.soumu.go.jp/main_sosiki/joho_tsusin/d_syohi/gaibusoushin_kiritsu.html
- 総務省「外部送信規律」FAQ: https://www.soumu.go.jp/main_sosiki/joho_tsusin/d_syohi/gaibusoushin_kiritsu_00002.html
- Cloudflare Web Analytics, FAQ: https://developers.cloudflare.com/web-analytics/faq/
- Cloudflare Web Analytics（紹介ページ）: https://www.cloudflare.com/web-analytics/
- Umami, Metric definitions: https://docs.umami.is/docs/metric-definitions
- Umami Cloud, Privacy Policy: https://umami.is/privacy
