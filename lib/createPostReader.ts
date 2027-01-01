import { evaluate } from "@mdx-js/mdx";
import rehypeShiki, { RehypeShikiOptions } from "@shikijs/rehype";
import * as runtime from "react/jsx-runtime";
import type { GenericSchema } from "valibot";
import rehypeSlug from "rehype-slug";
import {
  type BaseFrontmatter,
  createListReader,
  NoteFrontmatterSchema,
  PostFrontmatterSchema,
} from "./createPostListReader";
import { rehypeCollectHeadings } from "./rehypeCollectHeadings";
import { rehypeMermaid } from "./rehypeMermaid";
import remarkGfm from "remark-gfm";

const SLUG_PATTERN = /^[a-z0-9-]+$/;

type ShikiTransformer = NonNullable<RehypeShikiOptions["transformers"]>[number];

const nameCodeBlock: ShikiTransformer = {
  pre(node) {
    const { lang } = this.options;
    node.properties.role = "group";
    node.properties["aria-label"] = lang === "text" ? "コード例" : `${lang} のコード例`;
  },
};

function isFileNotFound(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function createReader<T extends BaseFrontmatter>(
  contentDir: string,
  schema: GenericSchema<unknown, T>,
) {
  const { readPostFile, ...listReader } = createListReader(contentDir, schema);

  async function getPost(slug: string) {
    if (!SLUG_PATTERN.test(slug)) return null;
    try {
      const { file, frontmatter } = await readPostFile(slug);

      const { default: Content } = await evaluate(file, {
        ...runtime,
        rehypePlugins: [
          rehypeSlug,
          remarkGfm,
          rehypeCollectHeadings,
          // Shiki より後に置くと、Mermaid のコードが先に色付きのコードブロックになってしまう
          rehypeMermaid,
          [
            rehypeShiki,
            {
              themes: {
                light: "github-light-high-contrast",
                dark: "github-dark-high-contrast",
              },
              defaultColor: "light-dark()",
              // 言語の指定がないコードブロックも Shiki に通し、キーボードで横にスクロールできるようにする
              defaultLanguage: "text",
              transformers: [nameCodeBlock],
            },
          ],
        ],
      });

      return { frontmatter, Content, headings: file.data.headings ?? [] };
    } catch (error) {
      if (isFileNotFound(error)) return null;
      throw error;
    }
  }

  return { getPost, ...listReader };
}

export function createPostReader(contentDir: string) {
  return createReader(contentDir, PostFrontmatterSchema);
}

export function createNoteReader(contentDir: string) {
  return createReader(contentDir, NoteFrontmatterSchema);
}
