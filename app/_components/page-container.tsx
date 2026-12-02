import type { ReactNode } from "react";
import { css } from "../../styled-system/css";

export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <div
      className={css({
        width: "full",
        // これ以上広げないのは、WCAG 1.4.8（AAA）が日本語などの1行を40字までとしているから。
        // Chromium は「。「」のような記号の並びを詰めるので、688 では41字の行ができる
        maxWidth: "672",
        marginX: "auto",
        paddingX: "16",
        paddingY: "48",
      })}
    >
      {children}
    </div>
  );
}
