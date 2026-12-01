// .markuplintrc.jsonc にしないのは、markuplint の JSONC の読み込みが、コメントと末尾のカンマが並ぶと項目名を読み違え、
// 検査が黙って外れるため（ADR 20261201-1216）
export default {
  extends: ["markuplint:recommended-react"],
  plugins: ["./markuplint-plugins/link-text.mts"],
  parser: {
    "\\.[jt]sx$": "@markuplint/jsx-parser",
    "\\.mdx$": "@markuplint/mdx-parser",
  },
  specs: {
    "\\.[jt]sx$": "@markuplint/react-spec",
    "\\.mdx$": "@markuplint/react-spec",
  },
  excludeFiles: ["./.next/**/*"],
  rules: {
    "link-text/no-raw-url": true,
  },
  // 規則の除外は避け、やむを得ないときは overrides で効く範囲をファイル単位に絞り、理由をコメントに書く。
  // 既定の reset だと overrides が設定を丸ごと置き換え、パーサーの指定まで外れて検査されなくなるので、merge にする（ADR 20261201-0039）
  overrideMode: "merge",
  overrides: {
    "**/*.tsx": {
      rules: {
        // React の onClick には関数を渡す。この規則が防ぎたい、属性に文字列でスクリプトを埋め込む書き方ではない（ADR 20261121-1804）
        "security/no-event-handler-attr": false,
      },
    },
    "**/*.mdx": {
      rules: {
        // mdx-parser は、ファイルの最後がリストだと閉じていないと誤って報告する。本当の閉じ忘れは @mdx-js/mdx がビルドで止める（ADR 20261201-0039）
        "html-standard/no-unclosed-element-at-eof": false,
      },
      nodeRules: [
        {
          // markdown-parser はコードブロックに HTML の class を付けるが、react-spec は className だけを正しい名前とみなす（ADR 20261103-1756）
          selector: "code[class^='language-']",
          rules: { "no-unknown-attr": false },
        },
      ],
    },
    "./content/draft/**/*": {
      rules: {
        // 下書きは公開しないメモの置き場所で、URL を貼るたびに止まると書く手が止まる。content/ へ移した時点で検査される（ADR 20261201-0758）
        "link-text/no-raw-url": false,
      },
    },
    "./app/layout.tsx": {
      nodeRules: [
        {
          // スキップリンクの飛び先。レイアウトは1ページに1回しか描かれないので、id は重複しない（ADR 20261115-2130）
          selector: "main#main",
          rules: { "no-hardcoded-id": false },
        },
      ],
    },
    "./app/page.tsx": {
      nodeRules: [
        {
          // 区画の名前を見出しから取るための id。トップページは1回しか描かれず、async の部品なので useId() も使えない（ADR 20261201-1208）
          selector: "h2#latest-posts, h2#latest-notes",
          rules: { "no-hardcoded-id": false },
        },
      ],
    },
  },
};
