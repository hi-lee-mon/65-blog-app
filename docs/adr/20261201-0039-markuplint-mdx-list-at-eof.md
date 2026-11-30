# MDX では markuplint の「ファイルの末尾で閉じていない要素」の規則を外す

- 日付: 2026-12-01
- 状態: 採用
- 関連: ADR `20261103-1640-markuplint-with-typescript6.md`（markuplint を入れた）、ADR `20261103-1756-fix-markuplint-on-mdx-and-lefthook.md`

## 背景

`content/understanding-quality.mdx` と `content/notes/blog.mdx` を足したところ、markuplint が次のエラーを出し、lefthook のコミット前の検査で止まった。

```
The "ul" element is not closed at the end of the file [normative] (html-standard/no-unclosed-element-at-eof)
The "a" element is not closed at the end of the file [normative] (html-standard/no-unclosed-element-at-eof)
```

どちらの原稿もリストは閉じており、HTML として誤りはない。小さな MDX で試すと、次のことが分かった（2026-12-01 実測）。

- ファイルの最後がリストだと、`ul` が閉じていないと報告する。末尾に空行があっても、改行がなくても同じ
- 最後のリスト項目に URL がそのまま書いてあると、`a` が閉じていないとも報告する
- リストのあとに段落が1つあれば、どちらも出ない
- `@markuplint/mdx-parser` の 5.5.0（手元の版）と 5.6.1 で同じように出る

markuplint の MDX の読み取りの不具合と考えられる。GitHub の issue に同じ報告は見つからなかった。

## 決定

`.markuplintrc.json` の `overrides` で、`*.mdx` に限って `html-standard/no-unclosed-element-at-eof` を外す。TSX では今のまま検査する。

`overrideMode` を `"merge"` にする。これを書かずに `overrides` だけを足すと、MDX のファイルが何も検査されなくなった。`alt` のない `<img>` を書いた MDX でもエラーが出ず、`bun run lm` の検査したファイルの数も 48 から 27 に減った（実測）。`overrides` の中身が、パーサーの指定を含む元の設定と合わさらず、置き換わったためと考えられる。`"merge"` にすると、`<img>` のエラーは出たまま、末尾のリストの誤検知だけが消えた（実測）。

## 理由

- MDX に本当に閉じていないタグがあれば、原稿を HTML にする `@mdx-js/mdx` が止める。`<div>` を閉じ忘れた MDX を渡すと ``Expected a closing tag for `<div>` (3:1-3:6)`` で失敗した（実測）。この規則を外しても、閉じ忘れは見逃さない
- 参考文献や「次に読む」のリストで記事を終えるのは、ふつうの書き方である。書き方を lint に合わせると、記事を書くたびに同じことで止まる

## 採らなかった案

- **原稿の末尾をリスト以外にする。** 設定は変えずに済むが、リストで終わる記事を書くたびに同じエラーで止まる
- **不具合を報告して、直るまで待つ。** 待つ間、リストで終わる原稿をコミットできない
- **markuplint を 5.7.0 に上げる。** 公開から3日たっておらず、`minimumReleaseAge` で入らない。リリースノートにもこの件の修正は見当たらない

## 欠点

閉じ忘れに気づくのが、コミットのときではなく、ビルドのとき（lefthook では push の前の `bun run ay`）になる。

## 見直す条件

markuplint の新しい版で、末尾がリストの MDX を誤って報告しなくなったら、`overrides` を消して規則を戻す。確かめるには、`- a` の1行だけの MDX を、`overrides` を消した設定で `markuplint` にかける。

## 未確認のこと

- 5.7.0 でこの不具合が直っているか。2026-12-03 以降に入れて確かめられる
