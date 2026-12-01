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
  },
});
