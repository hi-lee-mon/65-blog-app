import { css } from "../../../styled-system/css";
import { linkStyleRaw } from "../../_components/style/link";

// 見出しの折り返しを文節の切れ目にそろえ、行の長さも均す。
// auto-phrase は Chromium だけが対応しており、ほかのブラウザでは今までどおりの折り返しになる
const headingWrap = { textWrap: "balance", wordBreak: "auto-phrase" } as const;

export const prose = css({
  textStyle: "body",
  "& h2": {
    ...headingWrap,
    textStyle: "heading.2",
    marginBlockStart: "48",
    marginBlockEnd: "16",
    // 節の切れ目を目で追えるよう、下線を引く
    paddingBlockEnd: "8",
    borderBlockEndWidth: "1",
    borderColor: "border.subtle",
  },
  "& h3": {
    ...headingWrap,
    fontSize: "18",
    fontWeight: "bold",
    lineHeight: "150",
    marginBlockStart: "32",
    marginBlockEnd: "8",
  },
  // 記号は見た目の飾りなので、「/ ""」で読み上げる名前から外す。
  // 見出しの文字と同じ太さだと記号が先に目に入るので、細い等幅の書体にして一歩引かせる。
  // 空白を content に入れないのは、等幅の書体の空白は幅が広く、記号と見出しが離れすぎるから
  "& h2::before": {
    content: '"##" / ""',
    color: "fg.muted",
    fontFamily: "mono",
    fontWeight: "normal",
    marginInlineEnd: "8",
  },
  "& h3::before": {
    content: '"###" / ""',
    color: "fg.muted",
    fontFamily: "mono",
    fontWeight: "normal",
    marginInlineEnd: "8",
  },
  // 行の間（約 11px）と段落の間を倍ほど離し、段落の切れ目を見分けやすくする。
  // pretty は、段落の最後の行に1〜2文字だけが残るのを避ける
  "& p": { marginBlockEnd: "24", textWrap: "pretty" },
  "& a": linkStyleRaw,
  // preflight がリストの記号と字下げを消すので、本文の中だけ戻す
  "& ul, & ol": { paddingInlineStart: "24", marginBlockEnd: "24" },
  "& ul": { listStyleType: "disc" },
  "& ol": { listStyleType: "decimal" },
  "& li + li": { marginBlockStart: "4" },
  "& li::marker": { color: "fg.muted" },
  "& li > ul, & li > ol": { marginBlockStart: "4", marginBlockEnd: "0" },
  // preflight が引用の字下げを消すので、左に線を引いて地の文と分ける
  "& blockquote": {
    // 太い線はここでしか使わないので、トークンを増やさず直接書く
    borderInlineStartWidth: "[4px]",
    borderColor: "border.default",
    paddingInlineStart: "16",
    color: "fg.muted",
    marginBlockEnd: "24",
  },
  // 引用の中の段落の余白が、引用自身の余白と重ならないようにする
  "& blockquote > p:last-child": { marginBlockEnd: "0" },
  "& pre": {
    // Shiki がテーマの背景色を style 属性で直接書き込むので、!important で面の色に置き換える
    background: "bg.surface !important",
    padding: "16",
    // overflow-inline にしないのは、Chromium と Safari がまだ対応していないから
    overflowX: "auto",
    marginBlockEnd: "24",
    borderWidth: "1",
    borderColor: "border.subtle",
    borderRadius: "8",
    fontSize: "14",
    lineHeight: "170",
  },
  // Mermaid の図（lib/rehypeMermaid.ts）。色は beautiful-mermaid が公開している CSS 変数に、トークンで渡す。
  // 横に広い図は、横スクロールではなく縮めて収める。スクロールにすると全体を一度に見渡せないため
  "& .mermaid": {
    display: "block",
    maxInlineSize: "full",
    blockSize: "auto",
    marginInline: "auto",
    marginBlockEnd: "24",
    "--bg": "{colors.bg.default}",
    "--fg": "{colors.fg.default}",
    "--muted": "{colors.fg.muted}",
    "--surface": "{colors.bg.surface}",
    // 線と枠は、図の形を見分けるのに要るので、背景と 3:1 以上の差がある色にする（WCAG 1.4.11）
    "--line": "{colors.border.default}",
    "--border": "{colors.border.default}",
    "--accent": "{colors.fg.default}",
    // 内部の変数なので本来は触らないが、既定では文字色を 25% に薄めた色になり、文字のコントラストが 4.5:1 を割る。
    // クラス図の「+」「:」や、ER 図の「(no attributes)」に使われている。
    // Panda の CSS はカスケードレイヤーの中にあり、レイヤーの外にある SVG の <style> に負けるので !important を付ける
    "--_text-faint": "{colors.fg.muted} !important",
  },
  // SVG の <style> が書体を Inter に決めているので、上と同じ理由で !important を付ける
  "& .mermaid text": { fontFamily: "sans !important" },
  "& .mermaid .mono": { fontFamily: "mono !important" },
  "& code": { letterSpacing: "0" },
  // 地の文に混ざったコードは、書体が違うだけでは見分けにくいので、小さな面に載せる
  "& :not(pre) > code": {
    background: "bg.surface",
    borderWidth: "1",
    borderColor: "border.subtle",
    borderRadius: "8",
    paddingInline: "4",
    fontSize: "[0.875em]",
    // 長い URL やパスが、狭い画面で横にはみ出さないようにする
    overflowWrap: "anywhere",
    // 行をまたいだときに、枠が行末で開いたままにならず、行ごとに閉じた面になるようにする
    boxDecorationBreak: "clone",
  },
  "& table": {
    inlineSize: "full",
    borderCollapse: "collapse",
    marginBlockEnd: "24",
  },
  "& th, & td": {
    borderWidth: "1",
    borderColor: "border.default",
    padding: "8",
    textAlign: "start",
    // 「JIS X 25010:2013(ISO/IEC 25010:2011)」のように空白のない英数字が続くと、表が狭い画面からはみ出す。
    // break-word にしないのは、表の列の最小幅を計算するときに効かず、はみ出しが直らないから
    overflowWrap: "anywhere",
  },
});
