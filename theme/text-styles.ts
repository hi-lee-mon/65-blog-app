import { defineTextStyles } from "@pandacss/dev";

export const textStyles = defineTextStyles({
  heading: {
    1: {
      // 大きい文字は行の間も大きく開くので、本文より詰めて2行目以降を1つの塊に見せる
      value: { fontSize: "32", fontWeight: "bold", lineHeight: "140", letterSpacing: "1" },
    },
    2: {
      value: { fontSize: "24", fontWeight: "bold", lineHeight: "140", letterSpacing: "2" },
    },
  },
  body: {
    value: { fontSize: "16", fontWeight: "normal", lineHeight: "170", letterSpacing: "2" },
  },
});
