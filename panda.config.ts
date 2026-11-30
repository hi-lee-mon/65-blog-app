import { defineConfig } from "@pandacss/dev";
import { tokens } from "./theme/tokens";
import { semanticTokens } from "./theme/semantic";
import { textStyles } from "./theme/text-styles";

export default defineConfig({
  presets: ["@pandacss/preset-base"],
  preflight: true,
  strictTokens: true, // themeにない値の指定を禁止する
  include: ["./app/**/*.{ts,tsx}"],
  exclude: [],
  conditions: {
    extend: {
      dark: "@media (prefers-color-scheme: dark)",
    },
  },
  globalCss: {
    ":root": {
      colorScheme: "light dark",
      // 目次のジャンプや Tab の移動先が、固定したヘッダーの下に隠れないようにする
      // ヘッダーは約 61px。64px では飛んだ先の見出しがヘッダーに貼り付いて見えるので、下に約 19px あける
      scrollPaddingBlockStart: "calc({spacing.64} + {spacing.16})",
      "--global-font-body": "{fonts.sans}",
      "--global-font-mono": "{fonts.mono}",
    },
    // :focus はマウスでクリックしたときにもフォーカスを設定する。
    // :focus-visible は、キーボードで操作したときのように
    // 「フォーカスが要る」とブラウザが判断したときだけ当たる。
    // マウスで使う人には余計なフォーカスを見せず、キーボードで使う人には必ず見せられる。
    "*:focus-visible": {
      outlineWidth: "2px",
      outlineStyle: "solid",
      outlineColor: "fg.default",
      outlineOffset: "4",
    },
    "@media (prefers-reduced-motion: reduce)": {
      "::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*)": {
        animation: "none",
      },
    },

    body: {
      background: "bg.default",
      color: "fg.default",
      fontSize: "16",
      lineHeight: "170",
    },
  },
  theme: {
    // カスタムテーマ
    tokens,
    semanticTokens,
    textStyles,
    keyframes: {
      linkPendingPulse: {
        "50%": { opacity: "0.5" },
      },
    },
    // 本文の 640 の左右に、目次を置ける余白ができる幅
    breakpoints: { lg: "70rem" },
  },
  outdir: "styled-system",
});
