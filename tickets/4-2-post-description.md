# 4-2: 記事のカードに説明とタグを出し、題だけでは分からない中身を伝える

- 起票日: 2026-11-28
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善、全7回）
- ADR: `docs/adr/20261128-1404-post-description.md`（この回で決めたこと。状態は「提案」）
- 前提: 4-1 が完了していること
- ステータス: 完了（VoiceOver での確認は未実施）

## 全体のどこか

4-0 のあとに挙げた改善12件を7回に分けた、2回目。

| Step | 内容                                                   | 進捗           |
| ---- | ------------------------------------------------------ | -------------- |
| 4-1  | ヘッダーを短くし、固定して、スクロールで出し入れする   | ■■■ 完了       |
| 4-2  | 記事カードに説明とタグを足す                           | □□□ ← いまここ |
| 4-3  | 記事の見出しを整え、目次を PC は右、スマホは冒頭に置く | □□□            |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く         | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                 | □□□            |
| 4-6  | Mermaid の図を描く                                     | □□□            |
| 3-5b | 共有画像にアイコンとデザインを当てる                   | □□□            |

この回で扱わないもの: RSS の各項目への説明、ふせんのカード、カードの日付の位置。

## なぜこれをやるか

トップ画面の「最新の記事」は題しかなく、`pandaCSS` のような短い題では何が書いてあるか分からない。題の下に要約とタグを出し、読むかどうかを一覧で決められるようにする。

同じ説明を検索結果の説明文にも使う。今は全記事の `<meta name="description">` がサイト共通の文で、どの記事も検索結果で同じ説明になる。4-5 で作る関連記事のカードも、この説明を使う。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  MDX["記事の原稿<br/>content/*.mdx"] -->|"frontmatter"| PS["PostFrontmatterSchema<br/>説明が必須"]
  NOTE["ふせんの原稿<br/>content/notes/*.mdx"] -->|"frontmatter"| NS["NoteFrontmatterSchema<br/>説明なし"]
  PS --> CARD["PostCard<br/>トップ、記事一覧、タグ別一覧"]
  PS --> META["generateMetadata<br/>meta description、og:description"]
  META --> SE["検索結果、SNS の共有"]
  NS --> NC["NoteCard<br/>本文をそのまま表示"]
```

図から分かること:

- 説明は frontmatter に1回だけ書き、カードと検索結果の両方に使う
- 記事とふせんで、説明を求めるかどうかを分けるのはスキーマである
- 4-5 の関連記事や 3-5b の共有画像も、同じ説明を使える

### 用語

| 用語                  | たとえ                                             | 正確な意味                                                                                   | この回での出番 |
| --------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------- |
| meta description      | 本の帯に書く紹介文                                 | ページの内容を短く説明する `<meta name="description">`。検索結果の説明文に使われることがある | 手順 5         |
| `og:description`      | SNS に貼ったときのカードの紹介文                   | Open Graph の説明。X などがリンクのカードを作るときに読む                                    | 手順 5         |
| ジェネリクス（`<T>`） | 中身の種類を後から決められる入れ物                 | 型を引数のように受け取り、関数を呼ぶときに具体的な型を決める仕組み                           | 手順 1         |
| `T extends 型`        | 「最低でもこれは入っていること」という入れ物の条件 | ジェネリクスで受け取る型に、満たすべき形を付ける書き方                                       | 手順 1         |
| `v.GenericSchema`     | 「何かを検査するスキーマ」という広い呼び名         | valibot のスキーマ全般を表す型。2つ目の型引数で、検査に通ったあとのデータの形を表す          | 手順 1         |
| `.entries`            | スキーマの部品表                                   | `v.object()` の中の各項目のスキーマ。広げて別の `v.object()` に渡すと、項目を受け継げる      | 手順 1         |

### 設計の考え方

説明は本人が手で書く。本文の冒頭を自動で抜き出すと、今の記事では「このブログは vercel で公開されています。」のように、記事の中身を表さない文が出る（`content/dns.mdx` の1行目）。`content/blog.mdx` と `content/canonical.mdx` は冒頭の段落がほぼ同じで、抜き出すと2枚のカードが同じ説明になる。

ふせんには説明を求めない。ふせんのカードは本文をそのまま見せるので、説明を書くと同じことを二度書くことになる。そこで、記事とふせんで別のスキーマを使い、読み込み処理は共通にする。共通の処理には「題、日付、タグは必ずある」とだけ約束させ、説明があるかどうかは呼ぶ側のスキーマに任せる。これがジェネリクスの `T extends BaseFrontmatter` の役目になる。

### ベストプラクティス

- **ページごとに違う説明を書く。** Google はページの内容を正確に要約した説明を、ページごとに書くよう勧めている。長さの上限は決めておらず、検索結果では画面の幅に合わせて切られる。説明より本文のほうが検索した語に合うと判断すれば、本文から抜き出して表示することもある（出典: [Google 検索セントラル「検索結果のスニペットを管理する」](https://developers.google.com/search/docs/appearance/snippet)）。このリポジトリでは記事ごとに手で書く
- **`openGraph` を上書きするページでは、`og:description` も書く。** Next.js のメタデータは浅く結合されるので、ページで `openGraph` を書くと、親の `openGraph` の項目はすべて置き換わる（同梱ドキュメント `generate-metadata.md` の Merging）。記事ページは `openGraph` を書いているので、`description` とは別に `openGraph.description` も渡す

### 比較（カードに出す説明の作り方）

**決めること:** カードに題しかないので、中身が分かる文を足したい。その文をどこから持ってくるかを決める。

#### frontmatter に手で書く（この回で採る）

- **何をするものか:** 記事ごとに `description` を書き、カードと検索結果に使う
- **なぜ候補になるのか:** Google が勧める「ページごとに内容を要約した説明」をそのまま満たせる。
- **使う場面:** 記事の数が手で書ける範囲で、冒頭の文が要約になっていないとき
- **避ける場面:** 記事が数千本あり、手で書く時間がとれないとき
- **今回の判断:** 採る。公開中の記事は7本で、冒頭の文が要約になっていない記事がある
- **判断が変わる条件:** 書き忘れが続き、記事を書く手間の大半が説明になったとき

#### 本文の冒頭から自動で抜き出す（採らない）

- **何をするものか:** 本文の最初の数十字をカードに出す
- **なぜ候補になるのか:** 書く手間がなく、Markdown のブログの雛形でよく使われる
- **使う場面:** 冒頭に要約を書く習慣があるサイト
- **避ける場面:** 冒頭が前置きや導入の一言で始まる記事が多いとき
- **今回の判断:** 採らない。`dns` の冒頭は記事の中身を表さず、`blog` と `canonical` は冒頭がほぼ同じになる
- **判断が変わる条件:** 記事の冒頭に必ず要約を書く決まりを作ったとき

#### 説明を出さず、タグだけ足す（採らない）

- **何をするものか:** カードに題と日付とタグだけを並べる
- **なぜ候補になるのか:** 原稿を何も変えずに済む
- **使う場面:** 題だけで中身が分かる記事が多いとき
- **避ける場面:** 題が短く、何の記事か分かりにくいとき
- **今回の判断:** 採らない。`pandaCSS` のように、題だけでは何が書いてあるか分からない記事がある
- **判断が変わる条件:** 題を「何が分かるか」まで書く決まりにしたとき

**見分け方:**

| 状況                             | 選ぶ案   |
| -------------------------------- | -------- |
| 記事の冒頭が要約になっていない   | 手で書く |
| 冒頭に必ず要約を書く決まりがある | 自動     |
| 題だけで中身が分かる             | タグだけ |

### 比較（記事とふせんで、説明の要否を分ける方法）

**決めること:** 記事とふせんは同じ `createPostReader` で読んでいる。説明を記事にだけ求める方法を決める。

#### スキーマを2つにし、読み込み処理を共通にする（この回で採る）

- **何をするものか:** 記事用とふせん用のスキーマを作り、共通の処理にスキーマを渡す
- **なぜ候補になるのか:** 記事で説明を書き忘れると、ビルドが止まって気づける。ふせんは今のまま動く
- **使う場面:** 種類ごとに必須の項目が違い、読み込み方は同じとき
- **避ける場面:** 種類が1つしかないとき。ジェネリクスの分だけ読みにくくなる
- **今回の判断:** 採る。書き忘れをビルドで止めたい
- **判断が変わる条件:** ふせんにも説明が要るようになったとき

#### 説明を「任意」にする（採らない）

- **何をするものか:** `v.optional()` で、説明があってもなくても通す
- **なぜ候補になるのか:** スキーマの変更が1行で済む
- **使う場面:** 説明がない記事も認めたいとき
- **避ける場面:** 説明を必ず書きたいとき。書き忘れても誰も気づかない
- **今回の判断:** 採らない。説明のないカードと、サイト共通の説明のままの検索結果ができる
- **判断が変わる条件:** 説明のない短い記事を公開する方針にしたとき

#### ふせんにも説明を必須にする（採らない）

- **何をするものか:** 1つのスキーマのまま、全部の原稿に説明を書く
- **なぜ候補になるのか:** コードの変更が一番少ない
- **使う場面:** どの原稿にも要約が要るとき
- **避ける場面:** 本文がそのまま一覧に出るふせん
- **今回の判断:** 採らない。ふせんの本文と同じことを二度書くことになる
- **判断が変わる条件:** ふせんの一覧を、題と説明だけの形に変えたとき

**見分け方:**

| 状況                       | 選ぶ案           |
| -------------------------- | ---------------- |
| 種類ごとに必須の項目が違う | スキーマを分ける |
| その項目がなくても困らない | 任意にする       |
| どの種類にもその項目が要る | 全部に必須       |

### 比較（説明が長すぎるときの扱い）

**決めること:** 説明が長いと、カードが縦に伸びて一覧が読みにくくなる。長さをどこで抑えるかを決める。

#### スキーマで 120 字までにする（この回で採る）

- **何をするものか:** 120 字を超えた説明はビルドで止める
- **なぜ候補になるのか:** 書いた時点で気づけ、画面では全文がそのまま読める
- **使う場面:** 書く人が自分で、直すのが簡単なとき
- **避ける場面:** 外部から受け取る文章で、こちらで直せないとき
- **今回の判断:** 採る。7本の説明はどれも 70 字前後に収まる
- **判断が変わる条件:** 長い説明を検索結果用に書きたくなったとき

#### CSS の `line-clamp` で2行に切る（採らない）

- **何をするものか:** 決めた行数を超えた部分を「…」で隠す。本人のふせん `line-clamp` で扱った仕組み
- **なぜ候補になるのか:** 長さが不ぞろいでもカードの高さがそろう
- **使う場面:** 外部の文章や利用者の投稿など、長さを決められない文章
- **避ける場面:** 全文を読んでほしい文章。画面では隠れるが、読み上げソフトは全文を読むので、見ている人と聞いている人で受け取る量が変わる
- **今回の判断:** 採らない。説明は自分で書くので、長さは書く時点で決められる
- **判断が変わる条件:** カードを横に並べ、高さをそろえる必要が出たとき

**見分け方:**

| 状況                           | 選ぶ案       |
| ------------------------------ | ------------ |
| 自分で書き、直せる             | スキーマ     |
| 長さを決められない文章を並べる | `line-clamp` |

### a11y の解説

| 実装                       | 入れたとき、どう伝わるか                        | 入れないと、どうなるか                                                         | 誰が困るか                         | 根拠                              |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------- | --------------------------------- |
| 説明を見出しのあとに置く   | 見出しで移動した直後に、説明が続けて読まれる    | 見出しの前に置くと、見出しで移動したときに説明を飛ばす                         | 読み上げソフトで見出しを渡り歩く人 | WCAG 1.3.2                        |
| タグを `ul` と `li` にする | 「リスト、2項目」のように、タグの数が先に伝わる | リンクが続けて読まれ、どこまでがタグかが分かりにくい                           | 読み上げソフトの人                 | WCAG 1.3.1                        |
| カード全体をリンクにしない | 題のリンクとタグのリンクを、別々に Tab で選べる | カード全体を押せるようにすると、リンクの中にリンクが入り、押した先が曖昧になる | キーボードの人、読み上げソフトの人 | HTML の仕様（`a` の入れ子の禁止） |

読み上げソフトを使う人の多くは、見出しキー（VoiceOver では Control + Option + Command + H）でページの見出しを渡り歩き、気になった見出しの続きを聞く。説明が見出しのすぐあとにあれば、題を聞いた直後に中身の要約が聞ける。日付は今も見出しの前にあり、見出しで移動すると読まれない。この回では変えないが、日付も聞きたいという声が出たら並びを見直す。

説明の文字色 `fg.muted` が背景と十分なコントラストを持つかは、`bun run ay` の axe が明るい表示と暗い表示の両方で確かめる。

### 現時点のバージョン（2026-11-28 確認）

| パッケージ | バージョン | この回での扱い |
| ---------- | ---------- | -------------- |
| `valibot`  | 1.5.0      | そのまま       |
| `next`     | 16.4.6     | そのまま       |

新しいパッケージは入れない。

## 作業手順（全体の地図）

1. 記事とふせんで、frontmatter のスキーマを分ける
2. 説明を書く前にビルドし、書き忘れが止まることを見る
3. 7本の記事に説明を書く
4. カードの部品に説明とタグを足し、型エラーで渡し忘れを見つける
5. カードを使う4か所に説明とタグを渡す
6. 検索結果と SNS の説明文にも使う
7. 読み上げとキーボードで確かめる

## 確認事項

- [x] **1. 説明の作り方。** 推奨「frontmatter に手で書く」で作成。理由は本文の冒頭が要約になっていない記事があるため（比較を参照）。欠点は記事を書くたびに説明を書く手間が増えること
- [x] **2. 項目の名前。** 推奨「`description`」で作成。理由は Next.js のメタデータの項目名と同じで、どこに使われるかが分かりやすいため。欠点は Zenn と Qiita の原稿を作る処理（予定）で、この項目を外す必要があること
- [x] **3. 必須にする範囲。** 推奨「記事は必須、ふせんは不要。スキーマを2つに分ける」で作成。理由は書き忘れをビルドで止め、ふせんを今のまま動かすため（比較を参照）。欠点は読み込み処理にジェネリクスが入り、型が読みにくくなること
- [x] **4. 長さの上限。** 推奨「120 字まで。超えたらビルドで止める」で作成（比較を参照）。欠点は検索結果用に長い説明を書きたくなったとき、上限を変える必要があること
- [x] **5. カードの見た目。** 推奨「見出しの下に `fg.muted` の段落、その下に小さいタグ」で作成。理由は題を先に読み、補足として説明を読む順にするため。欠点はカードが2〜3行ぶん高くなり、トップ画面が縦に伸びること
- [x] **6. 検索結果にも使う。** 推奨「`description` と `openGraph.description` の両方に渡す」で作成。理由はカードと検索結果の説明を1か所で管理するため。欠点はカード用と検索結果用で文を書き分けられないこと
- [x] **7. 【AI が書いた原稿】説明の文。** 7本の説明は Claude が本文を読んで下書きした（手順 3 の表）。自分の言葉に直してから使ってよい。欠点は、直さないと本人の書き方と違う文が公開されること
- [x] **8. RSS は扱わない。** RSS の各項目に説明を足すのは別の回にする。理由はこの回をカードと検索結果に絞るため。欠点は RSS リーダーでは、しばらく題だけが表示されること
- [x] **9. 【標準ルールからの逸脱】テスト。** 全体のルールは TDD だが、学習チケットでは求めない方針なので、自動テストは足さない。説明の書き忘れはスキーマとビルドで止める。欠点はカードの見た目が崩れても自動では気づけないこと

## ハンズオン

コードと出力は、`dev` の `160fd13` を複製して確かめた（2026-11-28、Node 24.22.1 / bun 1.4.4 / Next.js 16.4.6 / valibot 1.5.0）。

---

### 準備：この回で何をするのか

説明を「データ」「部品」「`<head>`」の順に通していく。まず原稿の決まり（スキーマ）を変え、次に原稿を書き、最後に画面と `<head>` に出す。データから先に決めると、部品を作るときに型が足りないものを教えてくれる。

開発サーバーを起動しておく。

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun run d
```

確かめるページは `http://localhost:3000/`、`/posts`、`/tags/css` の3つ。

---

### 手順 1：記事とふせんで、frontmatter のスキーマを分ける

`lib/createPostReader.ts` を次の内容に置き換える。

```ts
import { evaluate } from "@mdx-js/mdx";
import rehypeShiki, { RehypeShikiOptions } from "@shikijs/rehype";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import * as runtime from "react/jsx-runtime";
import { VFile } from "vfile";
import { matter } from "vfile-matter";
import * as v from "valibot";
import rehypeSlug from "rehype-slug";
import { rehypeCollectHeadings } from "./rehypeCollectHeadings";
import remarkGfm from "remark-gfm";

const SLUG_PATTERN = /^[a-z0-9-]+$/;
const TAG_PATTERN = /^[a-z0-9]{1,18}$/;
// 一覧のカードが長くなりすぎないよう、上限を決めておく
const DESCRIPTION_MAX_LENGTH = 120;

type ShikiTransformer = NonNullable<RehypeShikiOptions["transformers"]>[number];

const nameCodeBlock: ShikiTransformer = {
  pre(node) {
    const { lang } = this.options;
    node.properties.role = "group";
    node.properties["aria-label"] = lang === "text" ? "コード例" : `${lang} のコード例`;
  },
};

const NoteFrontmatterSchema = v.object({
  title: v.pipe(v.string(), v.nonEmpty()),
  date: v.pipe(v.string(), v.isoDate()),
  tags: v.pipe(v.array(v.pipe(v.string(), v.regex(TAG_PATTERN))), v.minLength(1), v.maxLength(5)),
});

// ふせんは本文がそのまま一覧に出るので、説明は記事にだけ求める
const PostFrontmatterSchema = v.object({
  ...NoteFrontmatterSchema.entries,
  description: v.pipe(v.string(), v.nonEmpty(), v.maxLength(DESCRIPTION_MAX_LENGTH)),
});

type BaseFrontmatter = v.InferOutput<typeof NoteFrontmatterSchema>;

function isFileNotFound(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function createReader<T extends BaseFrontmatter>(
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

  return { getPost, getAllSlugs, getAllPosts, getAllTags, getPostsByTag };
}

export function createPostReader(contentDir: string) {
  return createReader(contentDir, PostFrontmatterSchema);
}

export function createNoteReader(contentDir: string) {
  return createReader(contentDir, NoteFrontmatterSchema);
}
```

変えたのは4か所である。

- `FrontmatterSchema` を、ふせん用の `NoteFrontmatterSchema` に改名した
- `NoteFrontmatterSchema.entries` を広げ、`description` を足した `PostFrontmatterSchema` を作った
- 読み込み処理を `createReader` という内部の関数にし、スキーマを引数で受け取るようにした
- 外から使う関数を `createPostReader`（記事）と `createNoteReader`（ふせん）の2つにした

`app/page.tsx` の import と、ふせんを読む行を変える。

```tsx
import { createNoteReader, createPostReader } from "../lib/createPostReader";
```

```tsx
const noteReader = createNoteReader(path.join(process.cwd(), "content", "notes"));
```

`app/notes/page.tsx` も同じように変える。

```tsx
import { createNoteReader } from "../../lib/createPostReader";
```

```tsx
const { getAllPosts, getPost } = createNoteReader(path.join(process.cwd(), "content", "notes"));
```

**なぜ** — `createReader<T extends BaseFrontmatter>` は「題、日付、タグは必ず持っているデータなら、どんな形でも受け取る」という約束である。並べ替えでは `date` を、タグの一覧では `tags` を使うので、この3つだけは保証が要る。説明があるかどうかは、渡すスキーマで決まる。`createPostReader` から読んだ記事では `frontmatter.description` が使え、`createNoteReader` から読んだふせんでは使えない。

---

### 手順 2：説明を書く前にビルドし、書き忘れが止まることを見る

```bash
bun run b
```

ビルドが止まる。

```text
Error: blog.mdx の frontmatter が正しくありません
× Invalid key: Expected "description" but received undefined
  → at description
  61 |         `${slug}.mdx の frontmatter が正しくありません\n${v.summarize(result.issues)}`,
```

**なぜ** — 説明を必須にしたので、説明のない記事を読んだ時点で止まる。書き忘れたまま公開されることはない。止まった場所が `blog.mdx` なのは、最初に読んだ記事だからで、ほかの6本も同じ理由で止まる。

---

### 手順 3：7本の記事に説明を書く

各記事の frontmatter で、`tags:` の行の下に1行空けて `description:` を足す。`content/blog.mdx` ならこうなる。

```yaml
tags: [blog]

description: 65banseki.dev を作る中でつまずいた canonical の設定、共有画像が消える問題、App Shell の扱いをまとめた。
```

7本の説明の下書きは次のとおり。Claude が本文を読んで書いたので、自分の言葉に直してから使ってよい。

| ファイル                               | `description`                                                                                                         |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `content/blog.mdx`                     | 65banseki.dev を作る中でつまずいた canonical の設定、共有画像が消える問題、App Shell の扱いをまとめた。               |
| `content/canonical.mdx`                | Zenn や Qiita への転載と検索ページの URL に備えて、canonical で URL を1つにまとめる理由と Next.js での書き方。        |
| `content/cloudflare-web-analytics.mdx` | Cloudflare Web Analytics が beacon で閲覧を数える仕組みと、Next.js に手で組み込む手順。                               |
| `content/dns.mdx`                      | 65banseki.dev へのアクセスが Vercel のサーバーに届くまでをたどり、DNS の役割と Cloudflare での設定を説明する。        |
| `content/pandacss.mdx`                 | Panda CSS が css() から CSS を作る流れと、トークンとダークモードの設定のメモ。                                        |
| `content/rem.mdx`                      | 文字と余白を rem で書くと、読む人が設定した文字の大きさに合わせて広がる。その理由と、このサイトでのトークンの決め方。 |
| `content/umami.mdx`                    | Umami Cloud v3 にサイトを登録し、Next.js でページの閲覧とタグのクリックを記録するまでの手順。                         |

もう一度ビルドする。

```bash
bun run b
```

今度は最後まで通る。

```text
✓ Compiled successfully in 285ms
✓ Generating static pages using 9 workers (36/36) in 5.5s
```

**なぜ** — 説明は frontmatter に1回だけ書き、カード、検索結果、のちの関連記事の全部で使う。書く場所が1つなら、直すときも1か所で済む。自分で直すときは、`: `（コロンと空白）を文の途中に入れないよう気をつける。YAML では、その形が「名前: 値」の区切りに読まれる。使いたいときは、文全体を `"` で囲む。

---

### 手順 4：カードの部品に説明とタグを足し、型エラーで渡し忘れを見つける

`app/_components/post-card.tsx` を次の内容に置き換える。

```tsx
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
      <ul className={css({ display: "flex", flexWrap: "wrap", gap: "8", marginBlockStart: "4" })}>
        {tags.map((tag) => (
          <li key={tag}>
            <Tag tag={tag} size="sm" />
          </li>
        ))}
      </ul>
    </div>
  );
}
```

型検査をする。

```bash
bun run tc
```

失敗する。

```text
app/_components/post-card.stories.tsx(13,35): error TS2769: No overload matches this call.
app/design-system/page.tsx(62,10): error TS2739: Type '{ slug: string; title: string; date: string; headingLevel: "h3"; }' is missing the following properties from type 'PostCardProps': description, tags
app/page.tsx(73,16): error TS2739: Type '{ slug: string; title: string; date: string; headingLevel: "h3"; }' is missing the following properties from type 'PostCardProps': description, tags
app/posts/page.tsx(41,14): error TS2739: Type '{ slug: string; title: string; date: string; }' is missing the following properties from type 'PostCardProps': description, tags
app/tags/[tag]/page.tsx(65,14): error TS2739: Type '{ slug: string; title: string; date: string; }' is missing the following properties from type 'PostCardProps': description, tags
```

**なぜ** — `description` と `tags` を必須の props にしたので、渡していない場所を型検査が全部挙げてくれる。今回は5か所で、どれも次の手順で直す。任意の props（`description?: string`）にしていたら、この一覧は出ず、渡し忘れたカードだけ説明が出ないまま気づけなかった。

---

### 手順 5：カードを使う4か所に説明とタグを渡す

`app/posts/page.tsx` と `app/tags/[tag]/page.tsx` の `<PostCard ... />` を、どちらも次の形に置き換える。

```tsx
<PostCard
  slug={slug}
  title={frontmatter.title}
  date={frontmatter.date}
  description={frontmatter.description}
  tags={frontmatter.tags}
/>
```

`app/page.tsx` の `<PostCard>` には `date` と `headingLevel` の間に2行足す。

```tsx
date={frontmatter.date}
description={frontmatter.description}
tags={frontmatter.tags}
headingLevel="h3"
```

`app/design-system/page.tsx` の見本にも同じ位置に2行足す。

```tsx
date="2026-11-06"
description="65banseki.dev を作る中でつまずいた canonical の設定、共有画像が消える問題、App Shell の扱いをまとめた。"
tags={["blog"]}
headingLevel="h3"
```

`app/_components/post-card.stories.tsx` の `args` にも `date` の下に2行足す。

```tsx
date: "2026-09-25",
description: "Next.js でブログを作り始めた理由と、最初に決めたことをまとめた。",
tags: ["blog", "nextjs"],
```

型検査をする。

```bash
bun run tc
```

今度は通る。`/`、`/posts`、`/tags/css` を開き、題の下に説明とタグが出ていることを見る。

**なぜ** — Storybook のストーリーも、カードの props の型で検査されている。ストーリーの見本は実在しない記事なので、架空の説明とタグを渡している。

---

### 手順 6：検索結果と SNS の説明文にも使う

`app/posts/[slug]/page.tsx` の `generateMetadata` で、`title` の下と `type: "article"` の下に、それぞれ1行足す。

```tsx
title: post.frontmatter.title,
description: post.frontmatter.description,
```

```tsx
type: "article",
description: post.frontmatter.description,
```

ビルドして、`/posts/blog` の HTML を確かめる。

```bash
bun run b >/dev/null && grep -oE '<meta (name|property)="(og:)?description"[^>]*>' .next/server/app/posts/blog.html
```

```text
$ bun run tc && next build
$ panda codegen && next typegen && tsrs --noEmit
<meta name="description" content="65banseki.dev を作る中でつまずいた canonical の設定、共有画像が消える問題、App Shell の扱いをまとめた。"/>
<meta property="og:description" content="65banseki.dev を作る中でつまずいた canonical の設定、共有画像が消える問題、App Shell の扱いをまとめた。"/>
```

**なぜ** — `description` は検索結果の説明文に、`openGraph.description` は SNS のカードの説明文に使われる。記事ページは `openGraph` を自分で書いているので、親の `openGraph` は丸ごと置き換わる。`description` だけ書いても、`og:description` は出ない。

---

### 手順 7：読み上げとキーボードで確かめる

**VoiceOver。** ⌘ + F5 で起動し、`/posts` を開く。Control + Option + Command + H で見出しを1つずつ移る。題を読んだあと、Control + Option + 右矢印で次へ進むと、説明、タグのリストの順に読まれる。終わったら ⌘ + F5 で止める。

**キーボード。** `/posts` で Tab を押していく。1枚のカードの中で、題のリンク、タグのリンクの順に輪が移る。

**幅 320px。** DevTools の端末の表示で幅を 320px にし、カードが横にはみ出さないことを見る。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                               | 原因と対処                                                                                      |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `Invalid key: Expected "description" but received undefined`                       | その記事に `description:` がない。名前のつづりも確かめる                                        |
| 説明が 120 字を超えたときのエラー                                                  | 文言は未確認。`description` の長さを 120 字以内にする                                           |
| `is missing the following properties from type 'PostCardProps': description, tags` | そのファイルの `<PostCard>` に、`description` と `tags` を渡していない                          |
| `post-card.stories.tsx` で `No overload matches this call`                         | ストーリーの `args` に `description` と `tags` がない                                           |
| ふせんの一覧が表示されなくなった                                                   | `app/notes/page.tsx` か `app/page.tsx` で、ふせんを `createPostReader` で読んだままになっている |
| frontmatter の読み込みで YAML のエラーが出る                                       | 説明の途中に `: ` がある。文全体を `"` で囲む（エラーの文言は未確認）                           |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [x] `/`、`/posts`、`/tags/css` のカードに、題の下の説明とタグが出る
- [x] カードのタグを押すと、そのタグの記事一覧へ移る
- [x] `/notes` とトップ画面のふせんが、今までどおり表示される
- [x] 記事の `description` を一時的に消して `bun run b` すると、ビルドが止まる（確かめたら戻す）
- [x] `/posts/blog` の `<head>` に `meta name="description"` と `og:description` があり、記事の説明になっている
- [ ] VoiceOver で見出しを移ると、題のあとに説明とタグのリストが読まれる（未確認のまま本人が了承。2026-11-30）
- [x] Tab で、題のリンクのあとにタグのリンクへ移る
- [x] 幅 320px でカードが横にはみ出さない
- [x] 静的検証と `bun run ay` が通り、push している（push は本人が行う）

## この回で理解したこと

着手後に埋める。

- [ ] `createReader<T extends BaseFrontmatter>` が、何を約束しているかを説明できる
- [ ] 説明を任意ではなく必須にした理由を説明できる
- [ ] `description` とは別に `openGraph.description` を書く理由を説明できる
- [ ] 長さを `line-clamp` ではなくスキーマで抑えた理由を説明できる

## 参考

- Google 検索セントラル「検索結果のスニペットを管理する」: https://developers.google.com/search/docs/appearance/snippet
- Next.js `generateMetadata` の `description`、`openGraph`、Merging（同梱ドキュメント `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-metadata.md`）
- valibot `object` と `GenericSchema`: https://valibot.dev/api/object/
- TypeScript Handbook, Generics: https://www.typescriptlang.org/docs/handbook/2/generics.html
- 本人のふせん `content/notes/line-clamp.mdx`
