import { createPlugin, createRule } from "@markuplint/ml-core";

const noRawUrl = createRule({
  async verify({ document, report }) {
    await document.walkOn("Element", (el) => {
      if (el.localName !== "a") return;
      // MDX パーサーは、そのまま書いた URL のリンクに後ろの文まで含めるので、文字と href の一致では判定しない
      // GFM は www. で始まる文字も自動でリンクにするので、http だけでは足りない
      if (!/^(https?:\/\/|www\.)/.test(el.textContent.trim())) return;
      report({
        scope: el,
        message:
          "リンクの文字が URL です。読み上げで1文字ずつ読まれ、行き先も伝わらないので、[記事の題](URL) の形にしてください",
      });
    });
  },
});

export default createPlugin({
  name: "link-text",
  create() {
    return { rules: { "no-raw-url": noRawUrl } };
  },
});
