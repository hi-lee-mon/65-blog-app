# 4-3e: 目次で、いま読んでいる節を太字と左の線で示し、読み上げにも「現在の項目」として伝える

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善）。計画になかった回で、本人の依頼（2026-12-13）で足す
- ADR: `docs/adr/20261213-1402-toc-scroll-spy.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

2026-12-13 の依頼6件を、4枚の新しいチケットと、作成済みの 4-3c に振り分けた。どの回も別の場所を触るので、どの順に進めてもよい（4枚の最終形を1つの複製に重ねて、ぶつからないことを確かめた）。

| Step | 内容                                                               | 進捗           |
| ---- | ------------------------------------------------------------------ | -------------- |
| 4-2b | 記事のカードのどこを押しても記事が開くようにする                   | □□□            |
| 4-3c | 記事の見出し全体を、その節へのリンクにする（作成済み）             | □□□            |
| 4-3e | 目次で、いま読んでいる節を示す                                     | □□□ ← いまここ |
| 4-5  | 記事の末尾に X の共有リンクと、front matter で選んだ関連記事を置く | □□□            |
| 4-8  | 配色を「端末に合わせる・ライト・ダーク」から選べるようにする       | □□□            |

この回で扱わないもの: 目次に `h3` を足すこと、目次の開け閉め（見本の画像の「目次 ⌄」）、長い目次の中で今の項目が見える位置まで目次を自動でスクロールすること、記事の最後の短い節を「いまここ」にすること。

## なぜこれをやるか

PC の幅では、4-3 で目次を本文の右に固定した。ところが今の目次は、どの節を読んでいるかを示さない。長い記事の途中で目を移しても、目次のどこが今の位置なのかは自分で探すしかない。

本人が見せた見本（左に縦の線があり、今の項目だけが太字で、線の太い部分と背景で目立つ目次）のように、スクロールに合わせて今の節を示す。この仕組みは「スクロールスパイ」と呼ばれる。

この回で学ぶことは2つある。1つは、ブラウザの `IntersectionObserver` で「見出しが画面のある線をまたいだ」瞬間を受け取ること。もう1つは、画面の見た目を `aria-current` という状態から決めることだ。見た目と、読み上げソフトに伝える状態を1つにしておけば、片方だけが更新されてずれることがない。

## 周辺知識

### 全体の地図

目次は今、記事ページ（サーバーコンポーネント）の中に直接書かれている。スクロールを見張るにはブラウザで動く JavaScript が要るので、目次の一覧（`ol`）だけをクライアントコンポーネントに切り出す。

```mermaid
sequenceDiagram
  participant U as 読者
  participant B as ブラウザ
  participant IO as IntersectionObserver
  participant T as TocList（React）
  U->>B: スクロールする
  B->>IO: 見出しが線をまたいだ
  IO->>T: コールバックを呼ぶ
  T->>B: 見出しの位置を測る<br/>getBoundingClientRect
  T->>T: 線より上の最後の見出しを<br/>「いま読んでいる節」にする
  T->>B: その項目に aria-current="true"
  B->>U: CSS が太字と左の線を描く<br/>読み上げソフトにも状態が渡る
```

図から分かること:

- ブラウザが「またいだ」ことだけを知らせ、どの節を「いまここ」にするかは自分のコードで数え直す。知らせを受けたときに毎回すべての見出しを測り直すので、速くスクロールしても、目次で離れた節へ飛んでも、結果がずれない
- React が書き換えるのは `aria-current` の1属性だけで、色や線は CSS がその属性を見て描く。見た目と読み上げの状態が同じ1か所から決まる
- 見張るのは見出しの数（記事によって6〜12個）だけで、スクロールのたびには呼ばれない

```mermaid
flowchart LR
  subgraph server["サーバー（ビルド時）"]
    PAGE["app/posts/[slug]/page.tsx<br/>nav と見出しの一覧を渡す"]
  end
  subgraph client["ブラウザ"]
    TOC["app/_components/toc-list.tsx<br/>use client"]
    DOM["本文の h2<br/>id は rehype-slug が付けた"]
  end
  PAGE -->|"headings（id と文字）"| TOC
  TOC -->|"id で探して見張る"| DOM
```

図から分かること:

- `nav`、「目次」の文字、PC で右に固定する CSS はサーバーコンポーネントに残す。ブラウザに送る JavaScript は一覧の部分だけになる
- 見出しの `id` はビルド時に `rehype-slug` が付けたもので、目次の `href="#id"` と同じ値を使って本文の見出しを探す

### 用語

| 用語                       | たとえ                                             | 正確な意味                                                                                     | この回での出番 |
| -------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------- |
| スクロールスパイ           | 地図アプリの「現在地」の青い点                     | スクロールの位置に合わせて、目次やメニューの今の項目を示す仕組み                               | この回の全体   |
| `IntersectionObserver`     | 改札の係員。人が改札を通ったときだけ知らせてくれる | 要素が見張る範囲に入った・出たときに、コールバックを呼ぶブラウザの機能                         | 手順 2         |
| `rootMargin`               | 改札の位置をずらす指定                             | 見張る範囲（ふつうは画面全体）を上下左右に広げたり縮めたりする値。`-70%` なら下から 70% を削る | 手順 2         |
| `getBoundingClientRect()`  | 定規で画面の上端からの距離を測る                   | 要素の今の位置と大きさを、画面の左上を基準に返す                                               | 手順 2         |
| `useEffect` の後片付け     | 帰るときに電気を消す                               | `useEffect` が返した関数。部品が画面から消えるときに呼ばれ、見張りを止める                     | 手順 2         |
| クライアントコンポーネント | ブラウザに出張して働く部品                         | ファイルの先頭に `"use client"` を書いた部品。`useState` や `useEffect` を使える               | 手順 1、4      |
| `aria-current`             | 「現在地」のシール                                 | 一連の項目のうち、今の項目を示す属性。`"page"`、`"location"`、`"true"` などの値を取る          | 手順 2、3      |

### 設計の考え方

`IntersectionObserver` は「要素が範囲に入った・出た」ことは知らせるが、「どれが今の節か」は教えてくれない。知らせの中身（どの見出しが入ったか）だけで今の節を決めると、1回の知らせに複数の見出しが入っていたとき、順番によって答えが変わる。目次で離れた節へ飛ぶと、飛ぶ前の見出しが「出た」知らせと、飛んだ先の見出しが「入った」知らせが同時に届く。

そこでこの回では、知らせは「数え直す合図」としてだけ使う。合図が来たら、すべての見出しの位置を測り、画面の上から 30% の線より上にある見出しのうち、いちばん下のものを今の節とする。本を読むときに、今いるページの直前の章題を見れば今の章が分かるのと同じ考え方だ。

線を 30% にしたのは、目次で飛んだ先の見出しが、固定したヘッダーの下（上から約 80px）に止まるからだ。高さ 800px の画面なら線は 240px で、飛んだ先の見出しは線より上に来て、すぐ「いまここ」になる（実測）。

### ベストプラクティス

Chrome の「Build a Scrollspy Navigation」は、見た目の状態を `aria-current` にも写すことを必須としている（出典: [Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/scrollspy)）。値は `"true"` を使い、今の項目以外は `"false"` にしている。CSS だけで今の項目を光らせる新しい機能（`scroll-target-group` と `:target-current`）も紹介しているが、その状態は読み上げソフトに伝わらないので、JavaScript で `aria-current` を付ける処理を併せて書いている。対応していないブラウザ向けには、`IntersectionObserver` を使う代わりの実装を勧めている。

このリポジトリでは `aria-current="true"` を採る。今の項目以外は属性を付けない（`undefined`）。`"false"` と書いても付けなくても、支援技術には同じく「現在ではない」と伝わる（WAI-ARIA 1.2 の既定値は `false`）。

### 比較（今の節を見つける仕組み）

**決めること:** `/posts/understanding-quality` には `h2` が10個ほど並び、PC では目次が右に固定されている。スクロールに合わせて、今の節を目次で示す仕組みを選ぶ。

#### `IntersectionObserver` を合図にして数え直す（この回で採る）

- **何をするものか:** 見出しが線をまたいだときだけ呼ばれ、そのたびにすべての見出しの位置を測って今の節を決める
- **なぜ候補になるのか:** Chrome のガイドが、CSS の新機能に対応していないブラウザ向けの方法として示している。MDN も、スクロールのたびに位置を測る方法より負担が少ないと説明している
- **使う場面:** 目次のスクロールスパイ、画面に入った画像だけを読み込む遅延読み込み、広告が見えたかの計測
- **避ける場面:** スクロールの量に合わせて少しずつ動かす演出（読んだ割合を示す進捗バーなど）。線をまたいだ瞬間しか知らせないので、途中の値が取れない
- **今回の判断:** 採る。Safari を含め今のブラウザすべてで動き、呼ばれる回数が見出しの数に比例する
- **判断が変わる条件:** 読んだ割合のバーも出したくなったら、スクロールのイベントと組み合わせる

#### スクロールのイベントで毎回測る（採らない）

- **何をするものか:** `window` の `scroll` イベントで、スクロールするたびにすべての見出しの位置を測る
- **なぜ候補になるのか:** 仕組みがいちばん分かりやすい。4-1 の自動で隠れるヘッダー（`auto-hide-header.tsx`）もこの方法で、すでにリポジトリにある
- **使う場面:** スクロールの量そのものを使う処理。ヘッダーの出し入れや、読んだ割合のバー
- **避ける場面:** 測る対象が多いとき。スクロール中は1秒に数十回呼ばれ、そのたびに見出しの数だけ位置を測る
- **今回の判断:** 採らない。今の節が変わるのは見出しが線をまたいだときだけで、その間に測り直しても答えは変わらない
- **判断が変わる条件:** 線をまたぐ前から少しずつ色を変えるなど、途中の位置を使う見た目にしたくなったら採る

#### CSS の `scroll-target-group` と `:target-current`（採らない）

- **何をするものか:** 目次の `nav` に `scroll-target-group: auto` を書くと、ブラウザが今の項目を決め、`:target-current` で光らせられる。JavaScript なしで見た目ができる
- **なぜ候補になるのか:** Chrome のガイドが最初に紹介している新しい方法
- **使う場面:** 見た目だけを先に作りたい試作。対応ブラウザが Chrome だけでよい社内の画面
- **避ける場面:** 読み上げソフトに今の項目を伝えたいとき。`:target-current` の状態は支援技術に渡らないので、結局 JavaScript で `aria-current` を付ける処理が要る。Chrome 以外のブラウザでの対応状況は確かめていない（未確認）
- **今回の判断:** 採らない。Safari での確認を求めているこのサイトでは、代わりの実装と二重に持つことになる
- **判断が変わる条件:** Safari と Firefox が対応し、状態が `aria-current` と同じように支援技術に伝わるようになったら、JavaScript を減らせる

**見分け方:**

| 状況                                           | 選ぶ案                       |
| ---------------------------------------------- | ---------------------------- |
| 要素が境目をまたいだ瞬間だけ分かればよい       | `IntersectionObserver`       |
| スクロールの量そのもの（何 px 進んだか）を使う | スクロールのイベント         |
| 見た目だけで足り、対応ブラウザを限れる         | CSS の `scroll-target-group` |

### a11y の解説

| 実装                                                | 入れたとき、どう伝わるか                                                                                               | 入れないと、どうなるか                                                                 | 誰が困るか                                                               | 根拠                                                           |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| 今の項目に `aria-current="true"`                    | 目次の項目に移ったとき、読み上げソフトが「現在の項目」のように今の節であることを添えて読む（VoiceOver の文言は未確認） | 画面では太字と線で分かる「いまここ」が、音だけで読む人には届かない                     | 画面を見ずに読み上げソフトで目次をたどる人                               | WAI-ARIA 1.2 `aria-current`、Chrome のスクロールスパイのガイド |
| 見た目を `[aria-current=true]` のセレクターで決める | 見た目と読み上げの状態が、いつも同じ値から決まる                                                                       | 見た目用のクラスと `aria-current` を別々に付けると、片方だけを直したときにずれる       | 読み上げソフトの人（見た目だけ直って状態が古いまま、という不具合を防ぐ） | WCAG 1.3.1（情報と関係性）                                     |
| 色だけでなく太字と左の線でも示す                    | 色の見え方が違っても、線の太さと文字の太さで今の項目が分かる                                                           | 灰色と白の差だけだと、色の差を感じにくい人や、明るい屋外で画面を見る人には区別しにくい | 色覚の多様性がある人、画面が見えにくい環境にいる人                       | WCAG 1.4.1（色の使用）、1.4.11（非テキストのコントラスト）     |

`aria-current` は、値が変わっても読み上げソフトがその場で声に出すわけではない。スクロールのたびに「現在の項目」と読み上げられると、本文を聞いている人の邪魔になるので、それで正しい。目次に移ったときに初めて、今の節がどれかが伝わる。

### 現時点のバージョン（2026-12-13 確認）

| パッケージ    | バージョン              | この回での扱い |
| ------------- | ----------------------- | -------------- |
| next          | 16.4.6（最新は 16.5.1） | そのまま       |
| react         | 19.3.1                  | そのまま       |
| @pandacss/dev | 2.6.0（最新は 2.7.0）   | そのまま       |

新しく入れるパッケージはない。`IntersectionObserver` はブラウザに組み込まれている。

## 作業手順（全体の地図）

1. 目次の一覧（`ol`）を、クライアントコンポーネント `TocList` に切り出す
2. `IntersectionObserver` で見出しを見張り、今の節に `aria-current="true"` を付ける（この回の本題）
3. 見本のように、左の縦線と、今の項目の太字・太い線・背景を付ける
4. `"use client"` を消して、ビルドが止まるのを見る
5. 元に戻し、キーボードと読み上げソフトで今の項目を確かめる

## 確認事項

- [ ] **今の節を見つける仕組み** 推奨案「`IntersectionObserver` を合図にして、すべての見出しの位置を数え直す」で作成。理由は、Safari を含む今のブラウザで動き、スクロールのたびには呼ばれないから（比較を参照）。ただし、見出しが線をまたがない限り更新されないので、記事の最後の短い節（「参考文献」など）は、ページの下端まで行っても「いまここ」にならないことがある
- [ ] **「いまここ」を決める線の高さ** 推奨案「画面の上から 30%」で作成。理由は、目次で飛んだ先の見出しが固定ヘッダーの下（上から約 80px）に止まり、線より上に来てすぐ「いまここ」になるから。ただし、高さが 260px ほどより低い画面では線が 80px より上になり、飛んだ直後の見出しが線の下に残って、1つ前の節が示されることがある（理屈から推測、未確認）
- [ ] **`aria-current` の値** 推奨案「今の項目だけ `"true"`、ほかは属性を付けない」で作成。理由は、Chrome のガイドと同じ値で、目次の項目は「ページ」でも「手順」でもないから。ただし、`"location"`（図やフローの中の現在地）を勧める資料もあり、読み上げソフトによって読み方が少し違う
- [ ] **目次の見た目** 推奨案「見本の画像に合わせ、文字の色を `fg.muted` にして下線を消し、今の項目だけ `fg.default`・太字・`bg.surface` の背景・左の 3px の線にする」で作成。理由は、本人が見本を示したから。ただし、目次のリンクから下線が消え、本文のリンク（青と下線）と見た目が変わる。目次は `nav` の中の一覧で、リンクであることは文脈から分かるので、WCAG 1.4.1 の対象（文章の中のリンク）には当たらないと判断した。明るい表示では背景の差（`#f7f7f7` と白）がほとんど見えず、線と太字だけが頼りになる

## ハンズオン

出力は検証用に複製したリポジトリで実際に動かして写した（2026-12-13、bun 1.4.5 / Next.js 16.4.6 / React 19.3.1）。スクロールしたときの動き（一番上では何も示さない、3つ目の見出しまで進むと3つ目、少し戻ると2つ目、目次で5つ目へ飛ぶと5つ目）は、4つの回を重ねた本番ビルドを Playwright の Chromium（1280×800）で操作して確かめた。Safari では確かめていない（未確認）。

---

### 準備：この回で何をするのか

記事ページの目次を、スクロールに合わせて今の節を示すものに変える。最初に一覧だけを別の部品に切り出し、見た目が変わらないことを確かめてから、見張る処理と見た目を1つずつ足す。

#### この回に必要な前提知識：サーバーコンポーネントとクライアントコンポーネント

このリポジトリの部品は、何も書かなければサーバーコンポーネントになる。ビルドのときにサーバーで HTML を作って終わりで、ブラウザには JavaScript を送らない。スクロールを見張るような「ブラウザに着いてから動く」処理は書けない。

ファイルの先頭に `"use client"` と書くと、その部品はクライアントコンポーネントになる。HTML はサーバーで作るのは同じだが、部品の JavaScript もブラウザに送られ、ブラウザで `useEffect` や `useState` が動く。4-1 の自動で隠れるヘッダー（`auto-hide-header.tsx`）や、ふせんのカード（`note-card.tsx`）がこの形だ。

この回では、目次の `nav` は記事ページ（サーバー）に残し、中の一覧だけをクライアントコンポーネントにする。周辺知識の2枚目の図がその分け方だ。

#### 用意するもの

開発サーバーを起動し、PC の幅（横 1152px 以上）のブラウザで `http://localhost:3000/posts/understanding-quality` を開いておく。目次が本文の右に固定されて見える幅で確かめる。

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun run d
```

---

### 手順 1：目次の一覧を `TocList` に切り出す

#### 1-a：新しい部品を作る

`app/_components/toc-list.tsx` を作り、次の内容にする。今の `page.tsx` の `ol` の部分をそのまま移しただけで、動きはまだ何も変えていない。

```tsx
"use client";

import type { Heading } from "../../lib/rehypeCollectHeadings";
import { css } from "../../styled-system/css";
import { linkStyle } from "./style/link";

type TocListProps = { headings: Heading[] };

export function TocList({ headings }: TocListProps) {
  return (
    <ol className={css({ display: "flex", flexDirection: "column", gap: "8" })}>
      {headings.map(({ id, text }) => (
        <li key={id}>
          <a href={`#${id}`} className={linkStyle}>
            {text}
          </a>
        </li>
      ))}
    </ol>
  );
}
```

#### 1-b：記事ページから使う

`app/posts/[slug]/page.tsx` で2か所を変える。

1か所目。`linkStyle` の import を、`TocList` の import に置き換える。`linkStyle` は目次でしか使っていなかったので、ここで要らなくなる。

```tsx
import { TocList } from "../../_components/toc-list";
```

2か所目。`<ol` から `</ol>` までの16行を、1行に置き換える。

```tsx
<TocList headings={headings} />
```

型検査と lint を走らせる。

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

ブラウザで記事を開き直し、目次の見た目が変わっていないことを確かめる。

**なぜ** — 動きを足す前に、切り出しだけを先に済ませておく。ここで見た目が変わっていれば、切り出し方の問題だと分かる。`Heading` の型を `import type` で読み込むのは、型だけを使い、`rehypeCollectHeadings` の処理（ビルド時に動く unified のプラグイン）をブラウザに送らないためだ。`import type` は型検査が終わると消える。

---

### 手順 2：この回の本題。見出しを見張り、今の節に `aria-current` を付ける

`app/_components/toc-list.tsx` を、次の内容に置き換える。

```tsx
"use client";

import { useEffect, useState } from "react";
import type { Heading } from "../../lib/rehypeCollectHeadings";
import { css } from "../../styled-system/css";
import { linkStyle } from "./style/link";

// 画面の上から 30% の高さに線を引き、線より上に来た見出しのうち、いちばん下のものを「いま読んでいる節」にする
const READING_LINE_PERCENT = 30;

function findCurrentId(elements: HTMLElement[]) {
  const line = (window.innerHeight * READING_LINE_PERCENT) / 100;
  let currentId: string | null = null;
  for (const element of elements) {
    if (element.getBoundingClientRect().top > line) break;
    currentId = element.id;
  }
  return currentId;
}

type TocListProps = { headings: Heading[] };

export function TocList({ headings }: TocListProps) {
  const [currentId, setCurrentId] = useState<string | null>(null);

  useEffect(() => {
    const elements = headings
      .map(({ id }) => document.getElementById(id))
      .filter((element) => element !== null);

    // 見張る範囲の下端を線に合わせる。見出しが線をまたいだときだけ呼ばれるので、スクロールのたびに数え直さずに済む
    const observer = new IntersectionObserver(() => setCurrentId(findCurrentId(elements)), {
      rootMargin: `0px 0px -${100 - READING_LINE_PERCENT}% 0px`,
    });
    for (const element of elements) observer.observe(element);

    return () => observer.disconnect();
  }, [headings]);

  return (
    <ol className={css({ display: "flex", flexDirection: "column", gap: "8" })}>
      {headings.map(({ id, text }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === currentId ? "true" : undefined}
            className={linkStyle}
          >
            {text}
          </a>
        </li>
      ))}
    </ol>
  );
}
```

型検査と lint を走らせる。

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

ブラウザで確かめる。

1. 記事を開き直し、DevTools の Elements タブで目次の `ol` を開いておく
2. ページの一番上では、どの `a` にも `aria-current` がない
3. ゆっくり下へスクロールする。見出しが画面の上から 3 割のあたりを越えるたびに、`aria-current="true"` が付いた `a` が1つ下へ移る
4. 少し上へ戻すと、1つ前の項目に戻る
5. 目次の5つ目の項目を押す。飛んだ先の項目に `aria-current="true"` が付く

見た目はまだ変わらない。手順 3 で、この属性を見て描くようにする。

**なぜ** — 上から順に、何をしているかを見ていく。

- `findCurrentId` は、見出しを記事の順に1つずつ測り、線より下の見出しが出てきたところで止まる。止まる直前の見出しが今の節になる。周辺知識の「設計の考え方」の、本の章題を探す動きだ。一番上にいるときは線より上に見出しがないので、`null`（どれでもない）が返る
- `rootMargin: "0px 0px -70% 0px"` は、見張る範囲の下端を画面の下から 70% 削り、上から 30% の線に合わせる。こうすると、見出しがこの線をまたいだときに知らせが来る
- 知らせの中身（`entries`）は使わず、来たら `findCurrentId` で数え直す。知らせの中身だけで決めると、目次で離れた節へ飛んだとき、届く順番によって答えがずれる
- `observer.observe` は、最初に見張り始めた時点でも1回知らせを出す。だから記事の途中のアドレス（`#節の-id` 付き）で開いても、最初から今の節が示される
- `useEffect` が返す `() => observer.disconnect()` は後片付けだ。別の記事へ移って目次が画面から消えるとき、前の記事の見出しを見張り続けないようにする
- `aria-current={id === currentId ? "true" : undefined}` は、今の項目だけに属性を付け、ほかの項目からは属性ごと消す

この手順で、目次は「どこを読んでいるか」をデータとして持つようになった。手順 3 の見た目も、読み上げソフトへの伝わり方も、すべてこの1つの属性から決まる。

---

### 手順 3：見本に合わせて、今の項目を太字と左の線で示す

`app/_components/toc-list.tsx` を、次の内容に置き換える。`ol` に左の縦線を付け、リンクの見た目を `linkStyle` から目次用のものに変える。

```tsx
"use client";

import { useEffect, useState } from "react";
import type { Heading } from "../../lib/rehypeCollectHeadings";
import { css } from "../../styled-system/css";

// 画面の上から 30% の高さに線を引き、線より上に来た見出しのうち、いちばん下のものを「いま読んでいる節」にする
const READING_LINE_PERCENT = 30;

function findCurrentId(elements: HTMLElement[]) {
  const line = (window.innerHeight * READING_LINE_PERCENT) / 100;
  let currentId: string | null = null;
  for (const element of elements) {
    if (element.getBoundingClientRect().top > line) break;
    currentId = element.id;
  }
  return currentId;
}

type TocListProps = { headings: Heading[] };

export function TocList({ headings }: TocListProps) {
  const [currentId, setCurrentId] = useState<string | null>(null);

  useEffect(() => {
    const elements = headings
      .map(({ id }) => document.getElementById(id))
      .filter((element) => element !== null);

    // 見張る範囲の下端を線に合わせる。見出しが線をまたいだときだけ呼ばれるので、スクロールのたびに数え直さずに済む
    const observer = new IntersectionObserver(() => setCurrentId(findCurrentId(elements)), {
      rootMargin: `0px 0px -${100 - READING_LINE_PERCENT}% 0px`,
    });
    for (const element of elements) observer.observe(element);

    return () => observer.disconnect();
  }, [headings]);

  return (
    <ol
      className={css({
        display: "flex",
        flexDirection: "column",
        // 項目の左に縦の線を引き、目次が1本の道筋だと分かるようにする
        borderInlineStartWidth: "1",
        borderColor: "border.subtle",
      })}
    >
      {headings.map(({ id, text }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === currentId ? "true" : undefined}
            className={css({
              display: "block",
              paddingBlock: "4",
              paddingInline: "16",
              color: "fg.muted",
              _hover: { color: "fg.default", textDecoration: "underline" },
              // 見た目を aria-current から決める。読み上げに伝える状態と、画面の見た目がずれない
              "&[aria-current=true]": {
                color: "fg.default",
                fontWeight: "bold",
                bg: "bg.surface",
                // 色だけに頼らず、線の太さでも「いまここ」を示す（WCAG 1.4.1）
                boxShadow: "[inset 3px 0 0 currentColor]",
              },
            })}
          >
            {text}
          </a>
        </li>
      ))}
    </ol>
  );
}
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

ブラウザで記事をスクロールする。目次の左に細い縦線があり、今の項目だけが濃い文字・太字になり、左に太い線と背景が付く。手順 2 で `aria-current` が移っていった項目と、同じ項目が光る。

**なぜ** — `"&[aria-current=true]"` は、「`aria-current="true"` を持つ自分」を選ぶセレクターだ。見た目専用のクラス（`is-active` など）を別に付けると、`aria-current` と付け忘れや外し忘れでずれることがある。状態から見た目を決めれば、ずれようがない。

左の太い線は `boxShadow` の `inset`（内側の影）で描く。線の太さのトークンが `1` しかないので、角かっこで `3px` を直接書いている。`currentColor` は文字の色と同じ色を使う指定で、明るい表示でも暗い表示でも文字と同じ濃さの線になる。

線と太字を色と一緒に使うのは、色の差だけに頼らないためだ（周辺知識の「a11y の解説」）。

---

### 手順 4：わざと `"use client"` を消して、ビルドが止まるのを見る

`app/_components/toc-list.tsx` の1行目の `"use client";` と、その下の空行を消す。

```tsx
import { useEffect, useState } from "react";
```

本番ビルドを走らせる。

```bash
bun run b
```

期待される出力（抜粋）:

```
Error: You're importing a module that depends on `useEffect` into a React Server Component module. This API is only available in Client Components. To fix, mark the file (or its parent) with the `"use client"` directive.
Error: You're importing a module that depends on `useState` into a React Server Component module. This API is only available in Client Components. To fix, mark the file (or its parent) with the `"use client"` directive.
```

**なぜ** — `useState` と `useEffect` は、ブラウザで動く部品でしか使えない。`"use client"` がないと、`TocList` はサーバーコンポーネントとして扱われ、Next.js はビルドの時点で止める。エラー文の「To fix, mark the file (or its parent) with the `"use client"` directive.」が、そのまま直し方になっている。

型検査（`bun run tc`）はこの間違いを見つけない。`"use client"` があるかどうかは型の問題ではなく、Next.js のビルドが決まりとして調べている。

---

### 手順 5：`"use client"` を戻し、キーボードと読み上げソフトで確かめる

#### 5-a：元に戻す

手順 4 で消した1行と空行を、ファイルの先頭に戻す。

```tsx
"use client";

import { useEffect, useState } from "react";
import type { Heading } from "../../lib/rehypeCollectHeadings";
```

```bash
bun run tc && bun run l
```

期待される出力（最後の行）:

```
✔ 61 files checked, 0 problems
```

#### 5-b：アクセシビリティツリーで状態を見る

1. 記事を途中までスクロールする
2. DevTools の Elements タブで、目次の光っている `a` を選ぶ
3. Accessibility タブの「Computed Properties」に、current の項目があるかを見る

#### 5-c：VoiceOver で聞く

1. ⌘ + F5 で VoiceOver を起動する
2. 記事を途中までスクロールしてから、Control + Option + U でローターを開き、「ランドマーク」から「目次」へ移る
3. Control + Option + 右矢印で目次の項目を1つずつ聞き、光っている項目でだけ「現在の項目」などの言葉が添えられるかを聞く
4. ⌘ + F5 で終了する

読み上げの文言は確かめていない（未確認）。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                                                                | 原因と対処                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ビルドが「Error: You're importing a module that depends on useState into a React Server Component module.」で止まる | `toc-list.tsx` の先頭の `"use client";` がない。手順 5-a で戻す（実測）                                                     |
| `bun run l` で `linkStyle` が使われていないと言われる                                                               | 手順 1-b の1か所目で、`page.tsx` の `linkStyle` の import を置き換え忘れている（エラー文は未確認）                          |
| スクロールしても `aria-current` がどこにも付かない                                                                  | `rootMargin` の `%` を書き忘れているか、見出しの `id` と目次の `href` が食い違っている。Elements タブで `h2` の `id` を見る |
| 一番上にいるのに、最初の項目が光る                                                                                  | 記事の最初の見出しが、開いた時点で画面の上から 30% より上にある。記事の冒頭が短いと起きる。正しい動き                       |
| 最後の「参考文献」がいつまでも光らない                                                                              | 最後の節が短く、ページの下端まで行っても見出しが線をまたがない。この回では扱わない（確認事項を参照）                        |
| 狭い画面で目次が光っても見えない                                                                                    | 狭い画面では目次は記事の冒頭にあり、固定されていない。光っているのは画面の外。正しい動き                                    |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] PC の幅で `/posts/understanding-quality` を開き、一番上ではどの項目も光っていない
- [ ] 下へスクロールすると、見出しが画面の上から 3 割を越えるたびに、光る項目が1つずつ下へ移る。上へ戻すと1つ前に戻る
- [ ] 目次の項目を押すと、飛んだ先の項目が光る
- [ ] 光っている項目は、太字・左の太い線・濃い文字色で示され、明るい表示と暗い表示の両方で見分けられる
- [ ] DevTools で、光っている `a` だけに `aria-current="true"` が付いている
- [ ] Tab で目次の項目に移ると、フォーカスの枠が見える
- [ ] Safari でも、スクロールに合わせて光る項目が移る
- [ ] 静的検証とテストが通り、push している

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] `IntersectionObserver` の知らせの中身を使わず、来るたびに数え直す理由を説明できる
- [ ] `rootMargin` の `-70%` が、画面のどこに線を引いているのかを説明できる
- [ ] 見た目を `[aria-current=true]` から決めると、何がずれなくなるのかを説明できる
- [ ] `"use client"` がないと、型検査は通るのにビルドが止まる理由を説明できる

## 参考

- [Chrome for Developers「Build a Scrollspy Navigation」](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/scrollspy)
- [MDN「Intersection Observer API」](https://developer.mozilla.org/ja/docs/Web/API/Intersection_Observer_API)
- [MDN「aria-current」](https://developer.mozilla.org/ja/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current)
- [Sara Soueidan「CSS-only scrollspy effect using scroll-marker-group and :target-current」](https://sarasoueidan.com/blog/css-scrollspy/)
- [WAI-ARIA 1.2 aria-current](https://www.w3.org/TR/wai-aria-1.2/#aria-current)
- [WCAG 2.2 達成基準 1.4.1 色の使用](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- Next.js 16.4 同梱のドキュメント `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md`
