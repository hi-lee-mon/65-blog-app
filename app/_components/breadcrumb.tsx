import Link from "next/link";
import { css } from "../../styled-system/css";

// 青いリンク色だと、すぐ下のページの題より先に目に入る。灰色でも下線でリンクだと分かる
const crumbLink = css({
  display: "inline-flex",
  alignItems: "center",
  // 14px の行の高さは約 23.8px で、WCAG 2.5.8 の 24px にわずかに届かない
  minHeight: "24",
  textDecoration: "underline",
  textUnderlineOffset: "[0.2em]",
  _hover: { color: "fg.default" },
});

type BreadcrumbParent = { href: string; label: string };

type BreadcrumbProps = {
  parents: BreadcrumbParent[];
};

// 今のページを最後に入れないのは、どのページにも見出しがあり、現在地は見出しで分かるから。
// 入れると同じ題が2回並び、長い題ではパンくずが折り返して見出しと二重に見える（GOV.UK と同じ考え方）
export function Breadcrumb({ parents }: BreadcrumbProps) {
  return (
    <nav aria-label="パンくずリスト" className={css({ marginBlockEnd: "24" })}>
      <ol
        className={css({
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: "8",
          fontSize: "14",
          color: "fg.muted",
        })}
      >
        {parents.map((parent, index) => (
          <li
            key={parent.href}
            className={css({ display: "flex", alignItems: "center", columnGap: "8" })}
          >
            {/* 区切りを項目の前に置くのは、最後の項目のあとに「/」が残らないようにするため */}
            {index > 0 && <span aria-hidden="true">/</span>}
            <Link href={parent.href} className={crumbLink}>
              {parent.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
