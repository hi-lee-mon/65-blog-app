# 4-6 は Mermaid の実装のあとからチケットにして組み立て直し、remarkGfm を remarkPlugins へ移す

- 日付: 2026-12-13
- 状態: 提案
- 関連: ADR `20261209-2350-mermaid-with-beautiful-mermaid.md`（Mermaid の描き方の決定）、ADR `20261123-1531-post-first-publish-improvements.md`（4-6 の割り当てと `remarkGfm` の持ち越し）、チケット `tickets/4-6-mermaid-rebuild.md`

## 背景

Mermaid の図はチケットを作らずに実装した（コミット `174e088`、2026-12-09）。本人はどういう実装なのかを知りたい（2026-12-13）。

計画 ADR `20261123-1531` は 4-6 で `remarkGfm` を `rehypePlugins` から `remarkPlugins` へ移すと決めていた。先に済んだ実装では移していない。

## 決めたこと

1. 4-6 のチケットを、実装のあとから作る。`lib/rehypeMermaid.ts` を空にして4段階で組み立て直し、最後に `git diff` で元のファイルと同じになったことを確かめる
2. 段階ごとの出力は `sandbox/` に置いた試し書きの原稿と `render.ts` で端末に出して見る。`sandbox/` はコミットしない
3. `remarkGfm` を `rehypePlugins` から `remarkPlugins` へ移す。この回でコミットに残るコードの変更はこれだけになる
4. ADR `20261209-2350` に残る未確認のうち、WebKit・VoiceOver・スマートフォンの幅は本人がチケットの手順 11 で確かめ、完了のときに結果をその ADR に追記する。`bun run ay` は、この回の push で走る
5. Mermaid の描き方の決定は変えない。各案の比較はチケットの周辺知識に書き、決定は ADR `20261209-2350` に任せる
6. テストは書かない。学習チケットでは TDD を適用しない（本人の判断、2026-11-03）

## 理由

- 組み立て直すと、段階ごとに、足す前に何が壊れていたかを出力で見られる。最後に `git diff` で答え合わせもできる
- `createPostReader` は原稿のフォルダを引数で受け取り、Next.js に依存していないので、スクリプトから直接呼べる。開発サーバーなしで数秒ごとに出力を見られ、公開中の `content/` にも手を入れずに済む
- remark-gfm は処理器に「表の読み方」を登録するだけで木を書き換えないので、`rehypePlugins` でも偶然動いている。木を書き換える remark のプラグインを同じように置くと動かない

## 採らなかった案

- **コードを読むだけにする。** 短く済むが、どの行が何を防いでいるかを出力で確かめられない
- **動いているコードの一部を外して、戻すだけにする。** 速いが、どの処理が先に要るかという組み立ての順番が見えない
- **出力を開発サーバーとブラウザの DevTools で見る。** 見た目まで見られるが、属性の比較を10回以上繰り返すには手間がかかり、試し書きを `content/` に置くことになる。見た目の確かめ（手順 11）にだけ使う
- **出力を本番ビルドで見る。** 公開と同じ HTML を見られるが、毎回型検査とビルドを待つ
- **`remarkGfm` を今の場所に残す。** 動いてはいるが、偶然に頼った形が残り、プラグインを足すときの事故のもとになる

各案の使いどころはチケットの比較「図をどこで SVG にするか」「図の SVG に付ける役割」「変換の出力の見方」にある。

## 確かめた結果

2026-12-13 に、リポジトリの複製でチケットの全段階を動かした（bun 1.4.5、Node.js v24.22.3、beautiful-mermaid 1.1.3、next 16.4.6）。

- 組み立て直した `lib/rehypeMermaid.ts` はコミット `174e088` のファイルと差分なしで一致した
- 組み立ての途中で、accTitle と accDescr が箱として描かれること、矢印の `id="arrowhead"` が図ごとに重なること、Google Fonts の `@import`、明るい表示の色を焼き込んだ `style` 属性を、出力で確かめた
- accTitle を消すと、原稿の行番号付きのエラーでビルドが止まった。pie の図は `Invalid mermaid header: "pie"` で止まった
- `rehypeMermaid` を Shiki の後ろに置くと、エラーにならずに図がコードブロックになった
- `remarkGfm` は `rehypePlugins` に置いても `remarkPlugins` に置いても表が出た。外すと表がただの段落になった
- 最終形（`remarkGfm` の移動だけ）で `bun run tc`、`bun run l`、`bun run fc` が通った

## 未確認のこと

- VoiceOver で図がどう読まれるか（`sandbox/` の出力と、記事ページの両方）
- WebKit での表示、暗い表示での図の色、幅 375px での表示
- `bun run ay`（この回の push で走る）

## 参考

- [MDX: GitHub flavored markdown](https://mdxjs.com/guides/gfm/)
- [remarkjs/remark-gfm](https://github.com/remarkjs/remark-gfm)
- [lukilabs/beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid)
- [Mermaid: Accessibility Options](https://mermaid.js.org/config/accessibility.html)
