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
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "8",
          maxWidth: "640",
          marginX: "auto",
          paddingX: "16",
          paddingY: "16",
        })}
      >
        <AppLink href="/" className={css({ fontWeight: "bold" })}>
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
