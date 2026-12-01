# トップページの見出しの id は、トップページのファイルに限って markuplint の警告から外す

- 日付: 2026-12-01
- 状態: 採用
- 関連: ADR `20261115-2130-site-header-footer.md`（`main#main` を同じ方法で外した）、ADR `20261122-2332-top-page.md`（トップページの区画）

## 背景

`bun run lm` が、トップページ `app/page.tsx` の2つの見出しに警告を出していた。

```
warning: It is hard-coded (react/no-hard-code-id) app/page.tsx:61:13
warning: It is hard-coded (react/no-hard-code-id) app/page.tsx:84:13
```

`<section aria-labelledby="latest-posts">` と `<h2 id="latest-posts">` のように、区画の名前を見出しから取るために `id` を直接書いている（「最新のふせん」も同じ）。この規則は、部品が1ページに2回描かれると `id` が重複するので、`id` を直接書かないよう知らせる。

## 決定

markuplint の設定の `overrides` で、`./app/page.tsx` に限って `nodeRules` に `h2#latest-posts, h2#latest-notes` を足し、この2つの見出しだけ規則を外す。

最初は `nodeRules` を設定の全体に書いたが、それだとほかのファイルで同じ `id` を書いても警告が出ない。ファイル単位に絞り直した（ADR `20261201-1216`）。

## 理由

- トップページは1つのページに1回しか描かれないので、`id` は重複しない
- `Home` は `async` の部品なので、重複しない `id` を作る React の `useId()` を呼べない。フックは `async` の部品の中では使えない
- `<main id="main">` でも同じ警告が出て、同じ方法で外している（ADR `20261115-2130`）

## 採らなかった案

- **区画を部品に切り出し、その中で `useId()` を使う。** 警告は消えるが、1回しか使わない区画のために部品が2つ増える
- **`aria-labelledby` をやめる。** 名前のない `section` はランドマーク（読み上げソフトで直接移動できる区画）にならず、トップページの区画へ移動できなくなる

## 検証したこと（2026-12-01 実測、markuplint 5.5.0）

- 除外を足すと、`bun run lm` が `48 files checked, 0 problems` で通る
- 除外していない `id`（`h2#other`）と、同じ `id` を `h3` に付けた場合（`h3#latest-posts`）は、今までどおり警告が出る
- `./app/page.tsx` に絞ると、ほかのファイルに `h2#latest-posts` を書いた場合も警告が出る

## 見直す条件

これらの区画を部品に切り出して、ほかのページでも使うようになったら、除外を消して `useId()` に変える。
