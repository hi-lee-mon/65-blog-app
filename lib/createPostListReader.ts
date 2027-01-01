import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { VFile } from "vfile";
import { matter } from "vfile-matter";
import * as v from "valibot";

// next.config.ts からも読むので、ここに本文の変換（createPostReader）を足さない。
// next.config.ts は CommonJS として読まれ、図を描く beautiful-mermaid が CommonJS に対応していない

const TAG_PATTERN = /^[a-z0-9]{1,18}$/;
// 一覧のカードが長くなりすぎないよう、上限を決めておく
const DESCRIPTION_MAX_LENGTH = 120;

export const NoteFrontmatterSchema = v.object({
  title: v.pipe(v.string(), v.nonEmpty()),
  date: v.pipe(v.string(), v.isoDate()),
  tags: v.pipe(v.array(v.pipe(v.string(), v.regex(TAG_PATTERN))), v.minLength(1), v.maxLength(5)),
});

// ふせんは本文がそのまま一覧に出るので、説明は記事にだけ求める
export const PostFrontmatterSchema = v.object({
  ...NoteFrontmatterSchema.entries,
  description: v.pipe(v.string(), v.nonEmpty(), v.maxLength(DESCRIPTION_MAX_LENGTH)),
});

export type BaseFrontmatter = v.InferOutput<typeof NoteFrontmatterSchema>;

export function createListReader<T extends BaseFrontmatter>(
  contentDir: string,
  schema: v.GenericSchema<unknown, T>,
) {
  async function readPostFile(slug: string) {
    const filePath = path.join(contentDir, `${slug}.mdx`);
    const file = new VFile({
      path: filePath,
      value: await readFile(filePath, "utf8"),
    });
    matter(file, { strip: true });
    const result = v.safeParse(schema, file.data.matter);

    if (!result.success) {
      throw new Error(
        `${slug}.mdx の frontmatter が正しくありません\n${v.summarize(result.issues)}`,
      );
    }

    return { file, frontmatter: result.output };
  }

  async function getAllSlugs(): Promise<string[]> {
    const files = await readdir(contentDir);
    return files.filter((file) => file.endsWith(".mdx")).map((file) => file.replace(/\.mdx$/, ""));
  }

  async function getAllPosts() {
    const slugs = await getAllSlugs();
    const posts = await Promise.all(
      slugs.map(async (slug) => {
        const { frontmatter } = await readPostFile(slug);
        return { slug, frontmatter };
      }),
    );
    return posts.toSorted((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));
  }

  async function getAllTags() {
    const posts = await getAllPosts();
    const tags = posts.flatMap((post) => post.frontmatter.tags);
    return [...new Set(tags)].toSorted();
  }

  async function getPostsByTag(tag: string) {
    const posts = await getAllPosts();
    return posts.filter((post) => post.frontmatter.tags.includes(tag));
  }

  return { readPostFile, getAllSlugs, getAllPosts, getAllTags, getPostsByTag };
}

export function createPostListReader(contentDir: string) {
  return createListReader(contentDir, PostFrontmatterSchema);
}
