# 4-1: ヘッダーを短くして上に固定し、読むときは隠して、戻るときに出す

- 起票日: 2026-11-23
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善、全7回）
- ADR: `docs/adr/20261123-1531-auto-hide-header.md`（この回で決めたこと。状態は「提案」）
- 前提: 4-0 の実装が完了していること
- ステータス: 完了（Safari、VoiceOver、トラックパッドでの確認は未実施）

## 全体のどこか

4-0 のあとに挙げた改善12件を7回に分けた、1回目。

| Step | 内容                                                   | 進捗           |
| ---- | ------------------------------------------------------ | -------------- |
| 4-1  | ヘッダーを短くし、固定して、スクロールで出し入れする   | □□□ ← いまここ |
| 4-2  | 記事カードに説明とタグを足す                           | □□□            |
| 4-3  | 記事の見出しを整え、目次を PC は右、スマホは冒頭に置く | □□□            |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く         | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                 | □□□            |
| 4-6  | Mermaid の図を描く                                     | □□□            |
| 3-5b | 共有画像にアイコンとデザインを当てる                   | □□□            |

この回で扱わないもの: 目次の位置と見た目（4-3）、ナビの項目の変更、スマートフォン用のメニュー。

## なぜこれをやるか

トップ画面では、ヘッダーと大きな見出しに同じ「65banseki の技術ブログ」が並んでいる。ヘッダーは書き手の名前だけにして、見出しとの重複をなくす。

長い記事を読んでいると、ナビへ戻るのに先頭までスクロールすることになる。ヘッダーを固定すれば解決するが、スマートフォンでは本文を読める高さが減る。そこで、読み進めるときは隠し、戻ろうとしたときに出す。

ヘッダーを先に作るのは、次の 4-3 で作る目次の固定位置とジャンプ先が、ヘッダーの高さと動きで決まるからである。

## 周辺知識

### 全体の地図

```mermaid
flowchart LR
  S["SiteHeader<br/>サーバーで描く"] -->|"中身を渡す"| A["AutoHideHeader<br/>ブラウザで動く"]
  W["読者のスクロール"] --> A
  A -->|"下へ動いた"| H["data-hidden を付ける"]
  A -->|"上へ動いた"| N["data-hidden を外す"]
  H --> C["CSS がヘッダーを上へずらす"]
  F["キーボードのフォーカス"] -->|"ヘッダーに入った"| K["CSS がずらすのをやめる"]
  P["scroll-padding"] --> J["移動先をヘッダーの下に止める"]
```

図から分かること:

- JavaScript は「向きを調べて印を付ける」だけで、見た目は CSS が決める
- キーボードの対応は CSS だけで完結する。スクロールの判定とは別の経路になっている
- ヘッダーの中身はサーバーで描いたまま、ブラウザへ送る JavaScript は外側の小さな部品だけで済む

### 用語

| 用語                     | たとえ                                                 | 正確な意味                                                                                      | この回での出番 |
| ------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------- |
| `position: sticky`       | 本のしおり。ふだんは本文と一緒に動き、上端で引っかかる | 親の範囲の中で、指定した位置まではふつうに流れ、そこからは画面に張り付く配置                    | 手順 2         |
| `scroll-padding`         | 駐車場の白線。車を止める位置を壁から少し離す           | ジャンプやフォーカスでスクロールするときに、画面の端から空けておく幅                            | 手順 3         |
| `scroll` イベント        | 見張り番からの「動きました」という連絡                 | ページのスクロール位置が変わったときにブラウザが出す通知                                        | 手順 4         |
| `passive: true`          | 「返事は要らない」と書いた連絡                         | この処理がスクロールを止めないと先に宣言し、ブラウザが待たずに画面を動かせるようにする指定      | 手順 4         |
| `data-*` 属性            | 荷物に貼る付箋                                         | HTML の要素に自由な印を付ける仕組み。CSS のセレクターから読める                                 | 手順 4         |
| `translate`              | 机の上の紙を、置き場所は変えずに指でずらす             | ほかの要素の配置を変えずに、その要素の見える位置だけを動かす CSS                                | 手順 4         |
| `:focus-within`          | 「この部屋に誰かいる」のランプ                         | 自分か子孫にフォーカスがあるときに当たるセレクター。マウスで押してできたフォーカスにも当たる    | 手順 6         |
| `:focus-visible`         | キーボードで来た人にだけ点くランプ                     | フォーカスの位置を見せる必要があるとブラウザが判断したときだけ当たるセレクター                  | 手順 7         |
| `:has()`                 | 「中に〇〇が入っている箱」を選ぶ                       | 条件に合う子孫を持つ要素を選ぶセレクター                                                        | 手順 7         |
| `prefers-reduced-motion` | 「揺れが苦手です」と伝える設定                         | OS の「視差効果を減らす」などの設定を CSS から読む仕組み。Panda CSS では `_motionSafe` で書ける | 手順 8         |

### 設計の考え方

隠す判定と、隠さない例外を別の場所に置く。向きの判定には直前の位置を覚える必要があるので JavaScript に任せる。一方で「フォーカスがあるなら隠さない」は今の状態だけで決まるので、CSS の1行で書ける。JavaScript に寄せると、フォーカスの出入りを監視する処理が増え、状態の食い違いも起きやすくなる。

ヘッダーは隠している間も Tab で移動できる状態に保つ。`display: none` や `inert` で消すと、キーボードで使う人は「いったん上へスクロールしないとナビに行けない」ことになる。`translate` は見える位置を動かすだけなので、リンクは Tab の順番に残り続ける。

JavaScript が読み込めないときは `data-hidden` が付かないので、ヘッダーは固定されたまま見え続ける。機能が欠けても、読めなくなる方向には壊れない。

### ベストプラクティス

- **フォーカスした要素を固定ヘッダーで隠さない。** WCAG 2.2 の達成基準 2.4.11（AA）は、フォーカスした部品が作者の置いた内容で完全に隠れないことを求める。W3C は固定ヘッダーが隠してしまう例を失敗例 [F110](https://www.w3.org/WAI/WCAG22/Techniques/failures/F110) に挙げ、解決策の1つとして `scroll-padding` を使う [C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43) を示している。このリポジトリは WCAG 2.2 AA を基準にしているので採る
- **ページ全体に `scroll-padding` を当てる。** 見出しごとに `scroll-margin` を書く方法もあるが、Tab で移動する先は見出しに限らない。ルート要素に1回書けば、リンクにもコードブロックにも効く
- **動きは設定で止められるようにする。** WCAG 2.3.3（AAA）は操作をきっかけに起きる動きを止められることを求める。AA の範囲外だが、このサイトは 4-0 で動きを減らす設定に対応したので、同じ扱いにする
- **スクロールの監視は `passive` にする。** MDN はスクロールの処理を止めない監視に `passive: true` を勧めている（出典: [EventTarget.addEventListener](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#using_passive_listeners)）

### 比較（ヘッダーを固定する配置）

**決めること:** いまのヘッダーは本文と一緒に流れている。画面の上に残す配置を選ぶ。

#### `position: sticky`（この回で採る）

- **何をするものか:** ふだんは文書の流れの中にあり、画面の上端に来たら張り付く
- **なぜ候補になるのか:** ヘッダーの高さぶんの場所を文書の中に残すので、本文の位置を調整しなくて済む
- **使う場面:** ブログや文書サイトのヘッダー、表の見出し行
- **避ける場面:** 親に `overflow: hidden` があるページ。張り付く基準が親に変わり、画面に残らなくなる
- **今回の判断:** 採る。`body` までの親に `overflow` の指定がなく、1行足すだけで動く
- **判断が変わる条件:** ヘッダーを `body` の外の層へ移す必要が出たとき

#### `position: fixed`（採らない）

- **何をするものか:** 文書の流れから抜け、常に画面に対して位置を決める
- **なぜ候補になるのか:** 親の `overflow` の影響を受けにくく、古くから使われている
- **使う場面:** 親の構造を変えられないページの通知バー、チャットの起動ボタン
- **避ける場面:** 高さが変わるヘッダー。抜けた分の余白を本文側に足す必要があり、折り返すとずれる
- **今回の判断:** 採らない。このヘッダーは `flexWrap` で折り返すので高さが一定とは限らない
- **判断が変わる条件:** 親の `overflow` を外せない構造に変わったとき

**見分け方:**

| 状況                                           | 選ぶ案   |
| ---------------------------------------------- | -------- |
| 親に `overflow` がなく、高さが変わることがある | `sticky` |
| 親の `overflow` を外せず、高さが一定である     | `fixed`  |

### 比較（スクロールの向きを知る方法）

**決めること:** 下へ動いたら隠し、上へ動いたら出す。向きをどこで判定するかを決める。

#### `scroll` イベントと JavaScript（この回で採る）

- **何をするものか:** スクロールのたびに今の位置と直前の位置を比べ、向きを調べる
- **なぜ候補になるのか:** どのブラウザでも動き、揺れを無視するしきい値のような細かい調整も書ける
- **使う場面:** すべての主要ブラウザで同じ動きにしたいとき
- **避ける場面:** 重い処理を毎回実行するとき。スクロールがかくつく
- **今回の判断:** 採る。処理は数値の比較だけで、React の再描画は向きが変わったときだけ起きる
- **判断が変わる条件:** 次の案が Safari と Firefox でも使えるようになったとき

#### CSS の `scroll-state(scrolled)`（採らない）

- **何をするものか:** JavaScript なしで、直近のスクロールの向きを CSS の条件にする
- **なぜ候補になるのか:** Chrome チームの Una Kravets がこの種のヘッダーの例として紹介している（出典: [Directional CSS with scroll-state(scrolled)](https://una.im/scroll-state-scrolled)）
- **使う場面:** 動かなくても困らない飾りの動き、Chromium だけの社内ツール
- **避ける場面:** すべての読者に同じ動きを届けたいとき
- **今回の判断:** 採らない。調べた時点の資料では Safari と Firefox が未対応で（出典: [Can I use](https://caniuse.com/mdn-css_at-rules_container_scroll-state_queries_scrolled)）、iPhone の読者には動かない
- **判断が変わる条件:** Can I use で Safari と Firefox の対応が確認できたとき

#### 固定だけにして隠さない（採らない）

- **何をするものか:** ヘッダーを常に見せておく
- **なぜ候補になるのか:** JavaScript が要らず、ナビにいつでも手が届く
- **使う場面:** 縦に余裕がある PC 向けの管理画面
- **避ける場面:** スマートフォンの横向きや画面の拡大時。本文を読める高さが減る
- **今回の判断:** 採らない。スマートフォンで読まれる前提のサイトで、読む間は本文に場所を譲りたい
- **判断が変わる条件:** 隠れる動きが読者の邪魔になると分かったとき

**見分け方:**

| 状況                                        | 選ぶ案            |
| ------------------------------------------- | ----------------- |
| 全ブラウザで動かしたい                      | `scroll` イベント |
| Chromium だけで足りる、動かなくても困らない | `scroll-state`    |
| 画面の高さに余裕があり、常にナビが要る      | 固定だけ          |

### 比較（隠れたヘッダーにフォーカスが来たとき）

**決めること:** ナビのリンクを Tab で選んだまま PageDown を押すと、ヘッダーが隠れ、フォーカスの輪も画面の外に出る（Chromium で実測）。これをどう防ぐかを決める。なお、隠れたヘッダーへ Shift + Tab で戻る場合は、ブラウザが先頭までスクロールするのでヘッダーは現れる（Chromium で実測）。

#### `:has(:focus-visible)` で隠すのをやめる（この回で採る）

- **何をするものか:** キーボードでヘッダーに入ったときだけ、ヘッダーを画面に戻す
- **なぜ候補になるのか:** フォーカスを見せたいときだけ反応し、マウスの操作には影響しない。`:has()` は2023年12月に主要ブラウザすべてで使えるようになった（出典: [MDN :has()](https://developer.mozilla.org/en-US/docs/Web/CSS/:has)）
- **使う場面:** 開閉する部品の中にリンクがあり、マウスとキーボードで動きを分けたいとき
- **避ける場面:** マウスで押したあとも開いたままにしたいメニュー
- **今回の判断:** 採る。手順 6 と 7 で、次の案との違いを実際に見る
- **判断が変わる条件:** ヘッダーの中に入力欄を置くとき。入力欄はマウスで押しても `:focus-visible` になるので、動きを確かめ直す

#### `:focus-within` で隠すのをやめる（採らない）

- **何をするものか:** ヘッダーの中にフォーカスがあれば、入り方を問わず画面に戻す
- **なぜ候補になるのか:** ドロップダウンを CSS だけで開く定番の書き方で、広く知られている
- **使う場面:** マウスで押したあとも開いたままでよいメニュー
- **避ける場面:** ページを移動してもフォーカスが残る部品
- **今回の判断:** 採らない。Next.js の画面遷移ではヘッダーが作り直されず、押したリンクにフォーカスが残るので、移動先でヘッダーが隠れなくなる
- **判断が変わる条件:** 遷移のたびにフォーカスを本文へ移す実装を入れたとき

#### 隠すときに `inert` か `visibility: hidden` を付ける（採らない）

- **何をするものか:** 隠している間、ヘッダーを Tab の順番と読み上げから外す
- **なぜ候補になるのか:** 見えないものにフォーカスが行かないという、分かりやすい解決になる
- **使う場面:** 閉じているドロワーのように、開くボタンが別にある部品
- **避ける場面:** その部品へ行く手段がほかにない場合
- **今回の判断:** 採らない。キーボードだけで使う人は、上へスクロールしないとナビへ移れなくなる
- **判断が変わる条件:** ヘッダーを開くボタンを別に置く形に変えたとき

**見分け方:**

| 状況                                         | 選ぶ案                 |
| -------------------------------------------- | ---------------------- |
| キーボードで入ったときだけ見せたい           | `:has(:focus-visible)` |
| マウスで押したあとも開いたままでよい         | `:focus-within`        |
| 開くボタンが別にあり、閉じたら完全に外したい | `inert`                |

### a11y の解説

| 実装                   | 入れたとき、どう伝わるか                                 | 入れないと、どうなるか                                                   | 誰が困るか                               | 根拠              |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------- | ----------------- |
| `:has(:focus-visible)` | ナビを選んだまま PageDown を押しても、ヘッダーと輪が残る | フォーカスが画面の外へ出て、いま何を選んでいるかが見えなくなる           | キーボードで操作する人、スイッチ操作の人 | WCAG 2.4.7        |
| `scroll-padding`       | 目次で飛んだ見出しや Tab の移動先がヘッダーの下に見える  | 飛んだ先がヘッダーの裏に隠れ、どこへ来たのかが分からない                 | キーボードの人、画面を拡大して読む人     | WCAG 2.4.11、C43  |
| `translate` で隠す     | 隠れていても、ナビは Tab と読み上げの対象に残る          | `display: none` だと、スクロールしないとナビへ移れない                   | キーボードの人、読み上げソフトの人       | WCAG 2.1.1        |
| `_motionSafe`          | 動きを減らす設定の人には、ヘッダーが動かずに切り替わる   | スクロールのたびに視界の上端が動き、人によっては酔いや気の散りにつながる | 前庭障害のある人、動きが苦手な人         | WCAG 2.3.3（AAA） |

キーボードで読む人は Tab でリンクを移り、PageDown やスペースキーでページを送る。ナビの「記事」を選んだままページを送ると、下へのスクロールと判定されてヘッダーが隠れ、フォーカスの輪も一緒に画面の外へ出る。Enter を押せばどこかへ移動できるのに、どのリンクを選んでいるかが見えない状態になる。

画面を拡大して読む人にとっては、固定ヘッダーの負担がさらに大きくなる。ブラウザを 400% に拡大すると、CSS の上では幅 320px ほどの画面になり、ヘッダーが縦の領域の大きな割合を占める。読むときに隠れる動きは、拡大して読む人が一度に読める範囲を広げる効果もある。W3C の [How People with Disabilities Use the Web](https://www.w3.org/WAI/people-use-web/user-stories/) には、キーボードや拡大を使う人の場面が載っている。

VoiceOver の読み上げは、見た目の位置を動かしても変わらないはずだが、この回では未確認なので手順 9 で自分の耳で確かめる。

### 現時点のバージョン（2026-11-23 確認）

| パッケージ         | バージョン | この回での扱い |
| ------------------ | ---------- | -------------- |
| `next`             | 16.4.6     | そのまま       |
| `react`            | 19.3.1     | そのまま       |
| `@pandacss/dev`    | 2.5.0      | そのまま       |
| `@playwright/test` | 1.65.0     | そのまま       |

新しいパッケージは入れない。

## 作業手順（全体の地図）

1. ヘッダーの名前を `65banseki` にする
2. ヘッダーを画面の上に固定し、記事の奥でも外れないようにする
3. ジャンプ先がヘッダーの裏に隠れないようにする
4. スクロールの向きでヘッダーを出し入れする
5. 細かな揺れと、ページの先頭での誤動作を防ぐ
6. `:focus-within` で隠すのをやめ、起きる不具合を見る
7. この回の本題。`:has(:focus-visible)` でキーボードとマウスを両立する
8. 動きを付け、動きを減らす設定に対応する
9. キーボード、VoiceOver、Safari で確かめる

## 確認事項

- [x] **1. ヘッダーの文言。** 推奨「`65banseki`」で作成。トップの見出し、タブの題、RSS は `65banseki の技術ブログ` のまま。理由は見出しとの重複をなくすため。欠点はヘッダーだけでは技術ブログだと伝わらないこと
- [x] **2. 固定の方法。** 推奨「`position: sticky`」で作成。理由は本文の位置を調整せずに済み、ヘッダーが折り返しても崩れないため。欠点は親に `overflow` を足すと固定が効かなくなること
- [x] **3. 向きの判定。** 推奨「`scroll` イベントと小さな Client Component」で作成。理由は Safari と Firefox でも動くため。欠点はブラウザへ送る JavaScript が少し増えること
- [x] **4. 揺れの幅。** 推奨「8px 未満の動きは無視する」で作成。理由は指やトラックパッドの揺れでちらつかせないため。欠点はごくゆっくり戻すと、出るまでに少し間があること
- [x] **5. ページの先頭。** 推奨「ヘッダーの高さより上では隠さない」で作成。理由は先頭で少し動かしただけで消えると落ち着かないため。欠点は判定のためにヘッダーの高さを読む処理が増えること
- [x] **6. フォーカスの扱い。** 推奨「`:has(:focus-visible)` の間は隠さない」で作成。理由はキーボードの輪を画面に残し、マウスの操作では隠れるようにするため。欠点はキーボードでナビを選んだ間は、読み進めてもヘッダーが残ること
- [x] **7. ジャンプ先の余白。** 推奨「`scroll-padding-block-start` を 64px（`spacing.48` + `spacing.16`）」で作成。ヘッダーの高さは 60px（実測）。欠点はヘッダーが隠れているときも、見出しの上に 64px の空きができること
- [x] **8. 動き。** 推奨「200ms で動かし、動きを減らす設定では動かさない」で作成。理由は消えたことが分かり、視線を奪いにくい長さだから。欠点は時間の値がトークンにないこと（ADR `20261120-0914-escape-hatch-rule.md` の例外の範囲）
- [x] **9. 【標準ルールからの逸脱】テスト。** 全体のルールは TDD だが、学習チケットでは求めない方針なので、自動テストは足さない。動きは測定と受け入れ条件で確かめる。欠点はあとで動きが壊れても自動では気づけないこと
- [x] **10. 【未確認】Safari。** Playwright の WebKit（Safari のエンジン）では、マウスでナビを押して移動したあと下へスクロールしても、ヘッダーが隠れないままだった。原因は未確認で、Chromium では隠れる。手順 9 で本物の Safari を確かめ、隠れなければ次へ進む前に直す

## ハンズオン

コードと動きは、`dev` の `4971f73` を複製して確かめた（2026-11-23、Node 24.22.1 / bun 1.4.4 / Next.js 16.4.6 / Chromium）。VoiceOver と本物の Safari は未確認。

---

### 準備：この回で何をするのか

ヘッダーの部品に「固定」「向きの判定」「キーボードへの配慮」を1つずつ足す。足すたびにブラウザで動きを見る。

開発サーバーを起動する。

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun run d
```

ブラウザで `http://localhost:3000/posts/blog` を開く。この記事は目次があり、長さも十分あるので、この回の確認に使う。

---

### 手順 1：ヘッダーの名前を `65banseki` にする

`lib/siteMetadata.ts` の1行目を、次の2行に置き換える。

```ts
export const AUTHOR_NAME = "65banseki";
export const SITE_NAME = `${AUTHOR_NAME} の技術ブログ`;
```

`app/_components/site-header.tsx` の1行目の import を変える。

```tsx
import { AUTHOR_NAME } from "../../lib/siteMetadata";
```

同じファイルの `{SITE_NAME}` を `{AUTHOR_NAME}` に変える。

```tsx
{
  AUTHOR_NAME;
}
```

`http://localhost:3000/` を開き、ヘッダーが `65banseki`、大きな見出しが `65banseki の技術ブログ` になっていることを見る。

**なぜ** — `SITE_NAME` を `AUTHOR_NAME` から組み立てると、名前を変えるときの修正が1か所で済む。タブの題や RSS は `SITE_NAME` を使い続けるので、検索結果や購読の表示は変わらない。

---

### 手順 2：ヘッダーを画面の上に固定する

`app/_components/site-header.tsx` を次の内容に置き換える。

```tsx
import { AUTHOR_NAME } from "../../lib/siteMetadata";
import { css } from "../../styled-system/css";
import { AppLink } from "./app-link";
import { NavLink } from "./nav-link";

const navItems = [
  { href: "/posts", label: "記事" },
  { href: "/tags", label: "タグ" },
  { href: "/notes", label: "ふせん" },
];
export function SiteHeader() {
  return (
    <header
      className={css({
        position: "sticky",
        top: "0",
        // 本文の中の位置指定された部品より手前に出す。本文に正の z-index はないので 10 で足りる
        zIndex: "[10]",
        // 背景を塗らないと、下を流れる本文の文字が透けて読めなくなる
        background: "bg.default",
        borderBottomWidth: "1",
        borderColor: "border.default",
      })}
    >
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
    </header>
  );
}
```

`/posts/blog` で下へスクロールすると、ヘッダーが画面の上に残る。

**なぜ** — `sticky` は上端に来るまでふつうに流れるので、本文を押し下げる余白が要らない。背景を塗るのは、塗らないとヘッダーの下を通る本文の文字が透けるためである。

#### 手順 2 の続き：記事の奥でも固定が外れないようにする

`/posts/blog` を一番下までスクロールすると、途中からヘッダーが本文と一緒に流れていく。画面の高さが 800px のとき、上から約 740px を過ぎたところで外れた（2026-11-28 実測）。

`app/layout.tsx` の `<body>` の `css()` で、`minHeight: "full",` の上に2行足す。

```tsx
// Panda の preflight が body に height: 100% を当て、画面の高さで止まってしまうので戻す
height: "auto",
```

もう一度一番下までスクロールすると、ヘッダーが最後まで画面の上に残る。`body` の高さは 800px から 4204px に伸びた。`/tags` のような短いページでは、フッターが画面の下に残ったままだった（どちらも 2026-11-28 実測）。

**なぜ** — `sticky` は親の箱の中でしか張り付けない。ヘッダーの親は `body` で、Panda CSS の preflight（ブラウザごとの差をならす初期化の CSS）が `body` に `height: 100%` を当てている。`html` も画面の高さなので、`body` は画面と同じ高さで止まり、記事はその箱からはみ出して表示される。箱の下端が画面の上を通り過ぎると、ヘッダーも一緒に流れていく。`height: "auto"` で本文に合わせて伸ばし、`minHeight: "full"` で短いページのフッターを画面の下に置く形は保つ。

---

### 手順 3：ジャンプ先がヘッダーの裏に隠れないようにする

先に不具合を見る。目次の「App Shell」を押すと、見出しが画面の一番上に来て、固定したヘッダーの裏に隠れる。測ると見出しの上端が 0px、ヘッダーの下端が 60px だった（実測）。

`panda.config.ts` の `":root"` の中で、`colorScheme` の下に2行足す。

```ts
colorScheme: "light dark",
// 目次のジャンプや Tab の移動先が、固定したヘッダーの下に隠れないようにする
scrollPaddingBlockStart: "calc({spacing.48} + {spacing.16})",
```

もう一度、目次の「App Shell」を押す。見出しの上端が 64px になり、ヘッダーの下に見える（実測）。変わらないときは、開発サーバーを止めて `bun run d` で起動し直す。

**なぜ** — 見出しに個別の余白を付けても、Tab で移動するリンクやコードブロックは守れない。ページ全体のスクロールの基準に余白を持たせれば、ジャンプにもフォーカスの移動にも1か所で効く。WCAG の達成方法 C43 と同じ考え方である。

---

### 手順 4：スクロールの向きでヘッダーを出し入れする

`app/_components/auto-hide-header.tsx` を新しく作る。

```tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { css } from "../../styled-system/css";

export function AutoHideHeader({ children }: { children: ReactNode }) {
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;

    function handleScroll() {
      const y = window.scrollY;
      setIsHidden(y > lastY);
      lastY = y;
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      data-hidden={isHidden ? "" : undefined}
      className={css({
        position: "sticky",
        top: "0",
        // 本文の中の位置指定された部品より手前に出す。本文に正の z-index はないので 10 で足りる
        zIndex: "[10]",
        // 背景を塗らないと、下を流れる本文の文字が透けて読めなくなる
        background: "bg.default",
        borderBottomWidth: "1",
        borderColor: "border.default",
        "&[data-hidden]": { translate: "[0 -100%]" },
      })}
    >
      {children}
    </header>
  );
}
```

`app/_components/site-header.tsx` を次の内容に置き換える。

```tsx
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
```

下へスクロールするとヘッダーが消え、上へ動かすと現れる。

**なぜ** — 直前の位置を覚えておく処理はブラウザでしか動かないので、Client Component にする。ナビの中身は `children` として受け取るので、サーバーで描いたまま変わらない。全体の地図の「SiteHeader から AutoHideHeader へ」の矢印がこの形である。

ここで2つの粗さを見ておく。トラックパッドでわずかに戻すだけでヘッダーが現れる。ページの先頭から少し下げるだけでヘッダーが消える。測ると、上へ 3px でも現れ、先頭から 20px でも消えた（実測）。

---

### 手順 5：細かな揺れと、ページの先頭での誤動作を防ぐ

`app/_components/auto-hide-header.tsx` を次の内容に置き換える。

```tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { css } from "../../styled-system/css";

// 指やトラックパッドの細かな揺れで、ヘッダーが出たり消えたりしないようにする
const SCROLL_THRESHOLD = 8;

// iOS Safari の引っぱる動きでは、スクロール量が 0 未満や最大値より大きくなる
function getScrollY() {
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(Math.min(window.scrollY, maxY), 0);
}

export function AutoHideHeader({ children }: { children: ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    let lastY = getScrollY();

    function handleScroll() {
      const y = getScrollY();
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;

      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      setIsHidden(delta > 0 && y > headerHeight);
      lastY = y;
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      ref={headerRef}
      data-hidden={isHidden ? "" : undefined}
      className={css({
        position: "sticky",
        top: "0",
        // 本文の中の位置指定された部品より手前に出す。本文に正の z-index はないので 10 で足りる
        zIndex: "[10]",
        // 背景を塗らないと、下を流れる本文の文字が透けて読めなくなる
        background: "bg.default",
        borderBottomWidth: "1",
        borderColor: "border.default",
        "&[data-hidden]": { translate: "[0 -100%]" },
      })}
    >
      {children}
    </header>
  );
}
```

もう一度スクロールする。少し戻しただけでは現れず、ページの先頭付近では消えない。上へ 3px では隠れたままで、100px で現れ、先頭から 20px では見えたままになった（実測）。

**なぜ** — `lastY` を8px以上動いたときだけ更新するので、ゆっくりした動きも積み重なって判定される。`getScrollY` で範囲に収めるのは、iPhone の Safari でページの端を引っぱると、位置が 0 未満や最大値より大きくなり、跳ね返りを「上へのスクロール」と誤認するためである。この跳ね返りは実機では未確認。

---

### 手順 6：`:focus-within` で隠すのをやめ、起きる不具合を見る

先に困る場面を体験する。`/posts/blog` をページの先頭で開き、Tab を3回押して、ナビの「記事」に輪を合わせる。そのまま PageDown を押す。ヘッダーと一緒に輪が画面の外へ消え、どこを選んでいるか分からなくなる（実測）。

`app/_components/auto-hide-header.tsx` の `"&[data-hidden]"` の行を次に置き換える。

```tsx
"&[data-hidden]:not(:focus-within)": { translate: "[0 -100%]" },
```

同じ操作をすると、今度はヘッダーと輪が残る（実測）。

次に、マウスで操作する。ページを再読み込みし、ヘッダーの「記事」をマウスで押して `/posts` へ移る。そのまま下へスクロールする。**ヘッダーが隠れなくなった**（実測）。

**なぜ** — Next.js の画面遷移では layout が作り直されないので、押したリンクにフォーカスが残る。`:focus-within` はマウスでできたフォーカスにも当たるので、「まだヘッダーの中にフォーカスがある」と判定され続ける。

---

### 手順 7：この回の本題。`:has(:focus-visible)` でキーボードとマウスを両立する

さきほどの行を次の2行に置き換える。

```tsx
// :focus-within だと、マウスで押したリンクにフォーカスが残り、移動先で隠れなくなる
"&[data-hidden]:not(:has(:focus-visible))": { translate: "[0 -100%]" },
```

手順 6 の2つの操作をもう一度行う。

| 操作                               | `:focus-within` | `:has(:focus-visible)` |
| ---------------------------------- | --------------- | ---------------------- |
| Tab でナビを選び、PageDown         | 輪が残る        | 輪が残る               |
| マウスでナビを押し、下へスクロール | 隠れない        | 隠れる                 |

どちらも Chromium で実測した結果である。

**なぜ** — `:focus-visible` は「この人にはフォーカスの位置を見せる必要がある」とブラウザが判断したときだけ当たる。マウスで押したリンクには当たらないので、キーボードの人だけを例外にできる。

この考え方はこれから先の部品でも使う。**見た目の状態を「フォーカスがあるか」で決めるときは、その状態がマウスの操作でも起きてよいかを先に考える。** 4-3 の目次や、のちに作る開閉する部品でも同じ判断が出てくる。

---

### 手順 8：動きを付け、動きを減らす設定に対応する

`app/_components/auto-hide-header.tsx` の `borderColor` の行の下に2行足す。

```tsx
// 動きを減らす設定の人には動かさない。200ms は、視線を奪わず、消えたことは分かる長さ
_motionSafe: { transition: "[translate 200ms ease-out]" },
```

スクロールすると、ヘッダーがなめらかに出入りする。

macOS のシステム設定で「アクセシビリティ」→「ディスプレイ」→「視差効果を減らす」をオンにしてブラウザに戻る。ヘッダーが動かずに切り替わる。確かめたら元に戻す。測ると、動きの時間は通常が 0.2s、減らす設定が 0s だった（実測）。

**なぜ** — `_motionSafe` は「動きを減らす設定になっていない人」にだけ当たる。動きを足す側を条件に入れると、設定を読めない環境では動かない側に倒れる。

#### 完成形

`app/_components/auto-hide-header.tsx` の全文。

```tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { css } from "../../styled-system/css";

// 指やトラックパッドの細かな揺れで、ヘッダーが出たり消えたりしないようにする
const SCROLL_THRESHOLD = 8;

// iOS Safari の引っぱる動きでは、スクロール量が 0 未満や最大値より大きくなる
function getScrollY() {
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(Math.min(window.scrollY, maxY), 0);
}

export function AutoHideHeader({ children }: { children: ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    let lastY = getScrollY();

    function handleScroll() {
      const y = getScrollY();
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;

      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      setIsHidden(delta > 0 && y > headerHeight);
      lastY = y;
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      ref={headerRef}
      data-hidden={isHidden ? "" : undefined}
      className={css({
        position: "sticky",
        top: "0",
        // 本文の中の位置指定された部品より手前に出す。本文に正の z-index はないので 10 で足りる
        zIndex: "[10]",
        // 背景を塗らないと、下を流れる本文の文字が透けて読めなくなる
        background: "bg.default",
        borderBottomWidth: "1",
        borderColor: "border.default",
        // 動きを減らす設定の人には動かさない。200ms は、視線を奪わず、消えたことは分かる長さ
        _motionSafe: { transition: "[translate 200ms ease-out]" },
        // :focus-within だと、マウスで押したリンクにフォーカスが残り、移動先で隠れなくなる
        "&[data-hidden]:not(:has(:focus-visible))": { translate: "[0 -100%]" },
      })}
    >
      {children}
    </header>
  );
}
```

---

### 手順 9：キーボード、VoiceOver、Safari で確かめる

**キーボード。** `/posts/blog` で Tab を押していく。「本文へスキップ」、`65banseki`、ナビの順に輪が移る。

**上へのジャンプ。** ページの一番下までスクロールし、アドレスバーの URL を `http://localhost:3000/posts/blog#alternatesの設定` に変えて Enter を押す。見出しがヘッダーの下に見える。

**VoiceOver。** ⌘ + F5 で起動する。Control + Option + U でローターを開き、左右の矢印で「ランドマーク」を選ぶ。ヘッダーを隠した状態でも、「メインメニュー」が一覧に残ることを聞いて確かめる。終わったら ⌘ + F5 で止める。

**Safari。** `bun run d` のまま Safari で `/posts/blog` を開き、次を見る。Safari のキーボード移動は、Tab の代わりに Option + Tab を使う。

1. 下へスクロールして隠れ、上へ戻して現れる
2. ヘッダーの「記事」をマウスで押し、`/posts` で下へスクロールして隠れる

2 は Playwright の WebKit で隠れなかった操作である。本物の Safari でも隠れない場合は、ここで止めて結果を教えてほしい。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                             | 原因と対処                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 下へスクロールしてもヘッダーが固定されない       | 親に `overflow` が付いていないかを DevTools で見る。`sticky` は親の `overflow` に影響される |
| 記事の途中から、ヘッダーが本文と一緒に流れていく | `body` の `height: "auto"` が抜けている。手順 2 の続きを見る                                |
| ジャンプした見出しが隠れたまま                   | `panda.config.ts` を変えたあと、開発サーバーを起動し直していない                            |
| `useState` が使えないというエラーが出る          | `auto-hide-header.tsx` の1行目の `"use client"` が抜けている                                |
| ヘッダーの裏に本文の文字が透ける                 | `background: "bg.default"` が抜けている                                                     |
| マウスで押したあと、ヘッダーが隠れない（Chrome） | セレクターが `:focus-within` のまま。手順 7 の行に置き換える                                |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [x] ヘッダーの名前が `65banseki` で、トップの大きな見出しは `65banseki の技術ブログ` のまま
- [x] `/posts/blog` で下へスクロールするとヘッダーが隠れ、上へ戻すと現れる
- [x] `/posts/blog` の一番下まで下げてから上へ戻しても、ヘッダーが出る
- [x] ページの先頭付近で少し動かしても、ヘッダーが消えない
- [ ] トラックパッドで少し戻しただけでは、ヘッダーがちらつかない（未確認のまま本人が了承。2026-11-28）
- [x] ページの一番下から `#alternatesの設定` へジャンプしても、見出しがヘッダーに隠れない
- [x] Tab でナビを選んで PageDown を押しても、ヘッダーとフォーカスの輪が見えている
- [x] Chrome でヘッダーの「記事」をマウスで押し、移動先で下へスクロールすると隠れる
- [ ] Safari で同じ操作をしても隠れる（未確認のまま本人が了承。2026-11-28）
- [x] 「視差効果を減らす」をオンにすると、ヘッダーが動かずに切り替わる
- [x] 幅 320px でヘッダーが1行に収まり、横スクロールが出ない
- [ ] VoiceOver のランドマークの一覧に、ヘッダーを隠した状態でも「メインメニュー」がある（未確認のまま本人が了承。2026-11-28）
- [x] 静的検証と `bun run ay` が通り、push している

## この回で理解したこと

着手後に埋める。

- [ ] `sticky` と `fixed` の違いを、本文の余白の観点で説明できる
- [ ] `scroll-padding` が見出しごとの余白より広い範囲を守れる理由を説明できる
- [ ] 向きの判定を JavaScript、見た目を CSS に分けた理由を説明できる
- [ ] `:focus-within` だとマウスの操作で何が起きるかを説明できる
- [ ] `translate` で隠すと、`display: none` と違って何が残るかを説明できる

## 参考

- WCAG 2.2 Understanding 2.4.11 Focus Not Obscured: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html
- W3C C43, Using CSS scroll-padding to un-obscure content: https://www.w3.org/WAI/WCAG22/Techniques/css/C43
- W3C F110, sticky header completely hiding focused elements: https://www.w3.org/WAI/WCAG22/Techniques/failures/F110
- MDN `:focus-visible`: https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible
- MDN `:has()`: https://developer.mozilla.org/en-US/docs/Web/CSS/:has
- MDN `scroll-padding`: https://developer.mozilla.org/en-US/docs/Web/CSS/scroll-padding
- Can I use, scroll-state scrolled: https://caniuse.com/mdn-css_at-rules_container_scroll-state_queries_scrolled
- Next.js `Link` の `scroll`（同梱ドキュメント `node_modules/next/dist/docs/01-app/03-api-reference/02-components/link.md`）
