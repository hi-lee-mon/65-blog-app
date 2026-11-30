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
        display: "flex",
        flexDirection: "column",
        gap: "4",
        padding: "16",
        borderWidth: "1",
        borderColor: "border.default",
        borderRadius: "8",
      })}
    >
      <time dateTime={date} className={css({ color: "fg.muted", fontSize: "14" })}>
        {date}
      </time>
      <Heading>
        <AppLink href={`/posts/${slug}`} className={cx(linkStyle, css({ fontWeight: "bold" }))}>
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
