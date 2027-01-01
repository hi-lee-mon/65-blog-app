import { css, cx } from "../../styled-system/css";
import { AppLink } from "./app-link";
import { linkStyle } from "./style/link";
import { Tag } from "./tag";

type PostCardProps = {
  slug: string;
  title: string;
  date: string;
  description: string;
  tags: string[];
  headingLevel?: "h2" | "h3";
};

export function PostCard({
  slug,
  title,
  date,
  description,
  tags,
  headingLevel = "h2",
}: PostCardProps) {
  const Heading = headingLevel;

  return (
    <div
      className={css({
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: "4",
        padding: "16",
        borderWidth: "1",
        borderColor: "border.default",
        borderRadius: "8",
        "&:has(:is(h2, h3) > a:hover)": {
          background: "bg.surface.hover",
        },
      })}
    >
      <time dateTime={date} className={css({ color: "fg.muted", fontSize: "14" })}>
        {date}
      </time>
      <Heading>
        <AppLink
          href={`/posts/${slug}`}
          className={cx(
            linkStyle,
            css({
              fontWeight: "bold",
              _after: {
                content: '""',
                position: "absolute",
                inset: "0", // 位置指定を全て0pxにする
                borderRadius: "8",
              },
              _focusVisible: {
                outlineStyle: "none",
                _after: {
                  outlineWidth: "2",
                  outlineStyle: "solid",
                  outlineColor: "fg.default",
                  outlineOffset: "4",
                },
              },
            }),
          )}
        >
          {title}
        </AppLink>
      </Heading>
      <p className={css({ color: "fg.muted" })}>{description}</p>
      <ul
        className={css({
          display: "flex",
          flexWrap: "wrap",
          gap: "8",
          marginBlockStart: "4",
          // z-index未指定でpositionを設定するとHTMLの後の方が手前にくる仕様を利用してリンクオーバーレイよりも上にタグを配置する
          position: "relative",
        })}
      >
        {tags.map((tag) => (
          <li key={tag}>
            <Tag tag={tag} size="sm" />
          </li>
        ))}
      </ul>
    </div>
  );
}
