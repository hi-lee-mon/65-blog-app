import { AUTHOR_NAME } from "../../lib/siteMetadata";
import { css } from "../../styled-system/css";
import { AppLink } from "./app-link";
import { AutoHideHeader } from "./auto-hide-header";
import { NavLink } from "./nav-link";

const navItems = [
  { href: "/posts", label: "記事" },
  { href: "/tags", label: "タグ" },
  { href: "/notes", label: "ふせん" },
];
export function SiteHeader() {
  return (
    <AutoHideHeader>
      <div
        className={css({
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          columnGap: "16",
          maxWidth: "672",
          marginX: "auto",
          paddingX: "16",
          paddingY: "8",
        })}
      >
        <AppLink
          href="/"
          className={css({
            // 本文と同じ 16px だと、サイトの名前がメニューに埋もれる
            fontSize: "20",
            fontWeight: "bold",
            lineHeight: "140",
            // 上下の余白で、押せる高さを 44px（28 + 8 + 8）にする
            paddingBlock: "8",
          })}
        >
          {AUTHOR_NAME}
        </AppLink>
        <nav aria-label="メインメニュー">
          <ul className={css({ display: "flex", gap: "16" })}>
            {navItems.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href}>{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </AutoHideHeader>
  );
}
