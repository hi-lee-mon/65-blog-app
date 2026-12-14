# 記事カードは題のリンクの `::after` をカードいっぱいに広げて全体を押せるようにし、リンクの名前は題のまま保つ

- 日付: 2026-12-13
- 状態: 提案（チケット `tickets/4-2b-whole-card-link.md` の確認事項が了承されたら採用）
- 関連: ADR `20261128-1404-post-description.md`（カードに説明とタグを足した回）、ADR `20261123-1531-post-first-publish-improvements.md`（改善の進め方）

## 背景

記事カード（`app/_components/post-card.tsx`）で押せるのは題の文字だけだった。カードは枠で囲まれた1つの塊に見えるので、読者は説明文や余白を押しても記事が開くと期待する。カードの中にはタグのリンクもあり、タグはタグのページへ行く必要がある。

## 決めたこと

1. カードの `div` に `position: relative` を付け、題のリンクの `::after` を `position: absolute; inset: 0` でカードいっぱいに広げる。リンクの名前は題の文字のまま
2. タグの `ul` に `position: relative` を付け、`z-index` を使わずに板より手前に出す。後ろに書かれた `position` 付きの要素が手前に描かれる順番を使う
3. フォーカスの枠は、題のリンク自身の枠を消し、`::after` に描く。Enter で開く範囲がカードの外周として見える
4. 題のリンクが `:hover` のときだけ、`:has()` でカードの枠を `fg.default` の色に濃くする。タグに乗ったときは変えない

## 採らなかった案

各案の詳しい説明はチケットの比較にある。

- **カード全体を `<a>` で包む。** タグのリンクが `a` の中の `a` になり HTML として正しくない。リンクの名前が日付・説明・タグまでつながって長くなる
- **カードに `onClick` を付けて JavaScript で移る。** 説明文を選べるようになるが、部品がクライアントコンポーネントになり、カードの余白では右クリックの「新しいタブで開く」が効かない

## 検証結果

`dev` の `df4b39b` を複製して確かめた（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / Panda CSS 2.6.0）。

- 型検査、oxlint、markuplint、oxfmt の確認が通る
- 本番ビルドを Playwright の Chromium で操作し、説明文の上を押すと記事が開き、タグを押すとタグのページが開くことを確かめた。題のリンクの名前は題の文字だけだった
- Tab で題に移ると、リンク自身の `outline-style` が `none`、`::after` の `outline-style` が `solid` になる
- 4-3e・4-5・4-8 の最終形と同じ複製に重ねても、`bun run ay`（axe の検査）が明るい表示・暗い表示・狭い画面の4通りすべてで通る
- `outlineWidth` を角かっこなしの `"2px"` で書くと、型検査が `Type '"2px"' is not assignable to type 'ConditionalValue<BorderWidthsValue>'.` で止まる

## 未確認のこと

- Safari（WebKit）での動き。手元の Playwright 1.65.1 に合う WebKit が入っておらず、確かめていない
- VoiceOver での読み上げの文言
- カードの `position: relative` を外したときの症状（板がどの箱まで広がるか）
