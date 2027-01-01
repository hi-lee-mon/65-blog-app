import { defineSemanticTokens } from "@pandacss/dev";

export const semanticTokens = defineSemanticTokens({
  colors: {
    // 背景色
    bg: {
      // 真っ白だと画面がまぶしく、白い面（コード）との差も付けられないので、わずかに灰色へ寄せる。
      // パレットには white と gray.50 の間の色がないため、ここだけ値を直接書く
      default: { value: { base: "#f7f7f7", _dark: "{colors.black}" } },
      // コードのように、ページから一段浮かせて見せる面。
      // 明るい表示を灰色にしないのは、Shiki のテーマの文字色が白い背景に合わせて作られており、
      // 灰色の上ではコメントの色のコントラストが 4.5:1 を割るから
      surface: {
        DEFAULT: {
          value: { base: "{colors.white}", _dark: "{colors.gray.900}" },
        },
        hover: {
          value: { base: "{colors.gray.100}", _dark: "{colors.gray.900}" },
        },
      },
    },
    // foreground(背景の上に載っている文字のこと)
    fg: {
      // 暗い表示で gray.50 にしないのは、黒の上では白に近すぎて（約 18.8:1）文字がにじんで見えるから
      default: {
        value: { base: "{colors.gray.900}", _dark: "{colors.gray.100}" },
      },
      muted: {
        value: { base: "{colors.gray.600}", _dark: "{colors.gray.400}" },
      },
      link: {
        DEFAULT: {
          value: { base: "{colors.blue.800}", _dark: "{colors.blue.300}" },
        },
        hover: {
          value: { base: "{colors.blue.800}", _dark: "{colors.blue.300}" },
        },
      },
    },
    border: {
      // タグや目次の枠など、部品の形を見分けるための線。背景と 3:1 以上の差を保つ（WCAG 1.4.11）
      default: { value: "{colors.gray.500}" },
      // 区切り線のような飾りの線。default を使わないのは、線が文字より目立ってしまうから
      subtle: {
        value: { base: "{colors.gray.200}", _dark: "{colors.gray.800}" },
      },
      hover: {},
    },
  },
});
