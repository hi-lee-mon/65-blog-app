import { css } from "../../../styled-system/css";

// MDX の本文のリンクには className を渡せないので、`& a` に展開できる形も公開する
export const linkStyleRaw = css.raw({
  color: "fg.link",
  textDecoration: "underline",
  // 既定の位置だと、下線が「ぐ」「ょ」などの下端に触れて読みにくい
  textUnderlineOffset: "[0.2em]",
  _hover: {
    textDecorationThickness: "[0.2em]",
  },
});
export const linkStyle = css(linkStyleRaw);
