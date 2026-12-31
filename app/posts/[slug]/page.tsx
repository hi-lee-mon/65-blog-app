import path from "node:path";
import { createPostReader } from "../../../lib/createPostReader";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { feedAlternateTypes, siteOpenGraph } from "../../../lib/siteMetadata";
import { css } from "../../../styled-system/css";
import { Tag } from "../../_components/tag";
import { Breadcrumb } from "../../_components/breadcrumb";
import { PageContainer } from "../../_components/page-container";
import { linkStyle } from "../../_components/style/link";
import { prose } from "../../_components/style/prose";
import { cacheLife } from "next/cache";

const toc = css({
  // タイトルと日付の組（間は 16）とは別の塊に見えるよう、記事の頭の gap 16 に足して 32 あける
  marginBlockStart: "16",
  padding: "16",
  borderWidth: "1",
  borderColor: "border.default",
  borderRadius: "8",
  fontSize: "14",
  lg: {
    // 本文の右の余白に置き、スクロールしても同じ位置に見えるよう画面に固定する
    position: "fixed",
    // ヘッダー（約 61px）が出てきても重ならない高さ
    top: "[calc({spacing.48} + {spacing.32})]",
    insetInlineStart: "[calc(50% + {sizes.672} / 2 + {spacing.32})]",
    width: "[calc(50% - {sizes.672} / 2 - {spacing.48} - {spacing.16})]",
    // 見出しが多くても画面からはみ出さず、目次の中でスクロールできるようにする
    maxHeight: "[calc(100dvh - {spacing.48} - {spacing.48})]",
    overflowY: "auto",
    marginBlockStart: "0",
  },
});

const { getAllSlugs, getPost } = createPostReader(path.join(process.cwd(), "content"));

// 本体・generateMetadata・opengraph-image.tsx のすべてが params を読む。
// 本体は <Suspense> に移せるが、メタデータの2つは <head> に入るので移せず、警告が残る。
// ADR 20261115-0059-instant-false-for-dynamic-routes.md
export const instant = false;

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/posts/[slug]">): Promise<Metadata> {
  "use cache";
  cacheLife("content");

  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};

  return {
    title: post.frontmatter.title,
    description: post.frontmatter.description,
    alternates: { canonical: `/posts/${slug}`, types: feedAlternateTypes },
    openGraph: {
      ...siteOpenGraph,
      type: "article",
      description: post.frontmatter.description,
      publishedTime: post.frontmatter.date,
      url: `/posts/${slug}`,
    },
  };
}

export default async function Page({ params }: PageProps<"/posts/[slug]">) {
  "use cache";
  cacheLife("content");

  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    notFound();
  }

  const { frontmatter, Content, headings } = post;

  return (
    <PageContainer>
      <Breadcrumb
        parents={[
          { href: "/", label: "ホーム" },
          { href: "/posts", label: "記事一覧" },
        ]}
      />
      <article>
        {/* <hr> で区切らないのは、ここが話題の切れ目ではなく「記事の頭」と「本文」の境目だから */}
        <header
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "16",
            paddingBlockEnd: "32",
            marginBlockEnd: "40",
            borderBlockEndWidth: "1",
            borderColor: "border.subtle",
          })}
        >
          <h1
            className={css({
              textStyle: "heading.1",
              // 長い題を文節の切れ目で折り返し、行の長さを均す。auto-phrase は Chromium だけが対応している
              textWrap: "balance",
              wordBreak: "auto-phrase",
            })}
          >
            {frontmatter.title}
          </h1>
          {/* 一覧のカードと同じ要約を、本文に入る前の案内として出す。本文より一歩引かせるため灰色にする */}
          <p className={css({ color: "fg.muted", textWrap: "pretty" })}>
            {frontmatter.description}
          </p>
          <div
            className={css({
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              columnGap: "16",
              rowGap: "8",
            })}
          >
            <time
              dateTime={frontmatter.date}
              className={css({ color: "fg.muted", fontSize: "14" })}
            >
              {frontmatter.date}
            </time>
            <ul className={css({ display: "flex", flexWrap: "wrap", gap: "8" })}>
              {frontmatter.tags.map((tag) => (
                <li key={tag}>
                  <Tag tag={tag} size="sm" />
                </li>
              ))}
            </ul>
          </div>
          {headings.length > 0 && (
            <nav aria-label="目次" className={toc}>
              {/* 名前は aria-label で付けてあるので、見出しの一覧に増やさないよう読み上げから外す */}
              <p aria-hidden="true" className={css({ fontWeight: "bold", marginBlockEnd: "8" })}>
                目次
              </p>
              <ol
                className={css({
                  display: "flex",
                  flexDirection: "column",
                  gap: "8",
                })}
              >
                {headings.map(({ id, text }) => (
                  <li key={id}>
                    <a href={`#${id}`} className={linkStyle}>
                      {text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </header>
        <div className={prose}>
          <Content />
        </div>
      </article>
    </PageContainer>
  );
}
