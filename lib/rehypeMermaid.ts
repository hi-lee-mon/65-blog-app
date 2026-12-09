import { renderMermaidSVG } from "beautiful-mermaid";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";
import type { VFile } from "vfile";

// Mermaid の書式に合わせる。Zenn・Qiita の Mermaid も同じ書式で読み上げ用の説明を付ける
const ACC_TITLE = /^[ \t]*accTitle[ \t]*:(.*)$/m;
const ACC_DESCR_LINE = /^[ \t]*accDescr[ \t]*:(.*)$/m;
const ACC_DESCR_BLOCK = /^[ \t]*accDescr[ \t]*\{([^}]*)\}/m;

type Diagram = { source: string; title: string; descr: string | undefined };

function isMermaidBlock(node: RootContent | ElementContent): node is Element {
  if (node.type !== "element" || node.tagName !== "pre") return false;
  const [code] = node.children;
  if (code?.type !== "element" || code.tagName !== "code") return false;
  const className = code.properties.className;
  return Array.isArray(className) && className.includes("language-mermaid");
}

// beautiful-mermaid は accTitle・accDescr を知らず、ノードとして描いてしまうので、渡す前に抜き出す
function extractAccessible(text: string) {
  const title = ACC_TITLE.exec(text)?.[1]?.trim() || undefined;
  const descrMatch = ACC_DESCR_BLOCK.exec(text) ?? ACC_DESCR_LINE.exec(text);
  const descr = descrMatch?.[1]?.replace(/\s+/g, " ").trim() || undefined;
  const source = text
    .replace(ACC_TITLE, "")
    .replace(ACC_DESCR_BLOCK, "")
    .replace(ACC_DESCR_LINE, "");
  return { source, title, descr };
}

function walk(node: Element, visit: (element: Element) => void) {
  visit(node);
  for (const child of node.children) {
    if (child.type === "element") walk(child, visit);
  }
}

// 矢印の部品の id がライブラリの中で固定されており、1ページに図が2つあると重複するので、図ごとの接頭辞を付ける
function prefixIds(svg: Element, prefix: string) {
  const renamed = new Map<string, string>();
  walk(svg, (element) => {
    const id = element.properties.id;
    if (typeof id !== "string") return;
    renamed.set(id, `${prefix}${id}`);
    element.properties.id = `${prefix}${id}`;
  });
  walk(svg, (element) => {
    for (const [key, value] of Object.entries(element.properties)) {
      if (typeof value !== "string" || !value.includes("url(#")) continue;
      element.properties[key] = value.replace(
        /url\(#([^)]+)\)/g,
        (_, id: string) => `url(#${renamed.get(id) ?? id})`,
      );
    }
  });
}

// Google Fonts を @import で読み込んでおり、記事を開くだけで読者のブラウザが Google に接続してしまうので消す。
// 書体は prose.ts でサイトのものを当てる
function removeFontImports(svg: Element) {
  for (const child of svg.children) {
    if (child.type !== "element" || child.tagName !== "style") continue;
    for (const text of child.children) {
      if (text.type === "text") text.value = text.value.replace(/@import\s+url\([^)]*\)\s*;/g, "");
    }
  }
}

function renderSvg({ source, title, descr }: Diagram, prefix: string): Element {
  const fragment = fromHtml(renderMermaidSVG(source, { transparent: true }), { fragment: true });
  const svg = fragment.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "svg",
  );
  if (!svg) throw new Error("beautiful-mermaid の出力に <svg> がありません");

  prefixIds(svg, prefix);
  removeFontImports(svg);

  // 色は prose.ts から CSS 変数で渡し、明るい表示と暗い表示の切り替えを Panda のトークンに任せる。
  // style 属性に色を残すと、そちらが優先されてトークンの色が効かない
  delete svg.properties.style;

  // role="img" にすると中の文字は読み上げられないので、図の内容は accTitle と accDescr で伝える
  const titleId = `${prefix}title`;
  const descrId = `${prefix}desc`;
  const labels: Element[] = [
    {
      type: "element",
      tagName: "title",
      properties: { id: titleId },
      children: [{ type: "text", value: title }],
    },
  ];
  if (descr) {
    labels.push({
      type: "element",
      tagName: "desc",
      properties: { id: descrId },
      children: [{ type: "text", value: descr }],
    });
  }
  svg.children.unshift(...labels);
  svg.properties.className = ["mermaid"];
  svg.properties.role = "img";
  svg.properties.ariaLabelledBy = [titleId];
  if (descr) svg.properties.ariaDescribedBy = [descrId];

  return svg;
}

export function rehypeMermaid() {
  return (tree: Root, file: VFile) => {
    let count = 0;

    function toDiagram(pre: Element): Diagram {
      const { source, title, descr } = extractAccessible(toString(pre));
      if (!title) {
        file.fail(
          "Mermaid の図に accTitle がありません。読み上げで図の名前として使うので、図の種類を書いた行の次に「accTitle: 図の名前」を書いてください",
          pre,
        );
      }
      return { source, title, descr };
    }

    function replace(parent: { children: (RootContent | ElementContent)[] }) {
      parent.children = parent.children.map((child) => {
        if (!isMermaidBlock(child)) {
          if ("children" in child) replace(child);
          return child;
        }

        const diagram = toDiagram(child);
        count += 1;
        // ふせんの一覧のように1ページに複数の原稿が並んでも重ならないよう、原稿の名前も入れる
        const prefix = `mermaid-${file.stem ?? "content"}-${count}-`;
        try {
          return renderSvg(diagram, prefix);
        } catch (error) {
          if (!(error instanceof Error)) throw error;
          return file.fail(`Mermaid の図を描けませんでした: ${error.message}`, {
            place: child.position,
            cause: error,
          });
        }
      });
    }

    replace(tree);
  };
}
