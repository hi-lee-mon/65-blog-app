# 3-5b: 共有画像にアイコンを載せ、トップページの共有で、止まっていてもアイコンが見える動画を出す

- 起票日: 2026-12-13
- 学習計画: ADR `20261123-1531-post-first-publish-improvements.md`（4-0 のあとの改善の7回目）。2026-12-13 の本人の依頼で、og:video を足し、記事の共有画像は 3-5c に分ける
- ADR: `docs/adr/20261213-1353-og-video-with-remotion.md`（この回で決めたこと。状態は「提案」）
- ステータス: 未着手

## 全体のどこか

4-0 のあとの改善（全7回）の最後の回。4-0 から持ち越した「共有画像の `alt` が中身を説明していない」もここで直す。

| Step | 内容                                                          | 進捗           |
| ---- | ------------------------------------------------------------- | -------------- |
| 4-3d | URL をそのままリンクの文字にした原稿を、lint で止める         | ■■■ 完了       |
| 4-3c | 記事の見出し全体を、その節へのリンクにする                    | □□□            |
| 4-4  | 記事の冒頭に読了時間と Markdown のコピーを置く                | □□□            |
| 4-5  | 記事の末尾に修正の提案と関連記事を置く                        | □□□            |
| 4-6  | Mermaid の図を描く                                            | ■■■ 完了       |
| 4-7  | よく読まれている記事の上位3本をトップページに出す             | □□□            |
| 3-5b | 共有画像にアイコンを載せ、トップページに動画を付ける          | □□□ ← いまここ |
| 3-5c | 記事の共有画像に題とアイコンを載せ、記事ごとの `alt` を付ける | □□□（新設）    |

この回で扱わないもの: 記事ページの共有画像（題・アイコン・記事ごとの `alt`・日本語のフォント。3-5c）、サイトの画面の中で動画を流すこと、Discord で再生させるための `og:type` の変更、X の player カード。

## なぜこれをやるか

いまの共有画像（`app/opengraph-image.tsx`）は、白地にサイト名の文字があるだけだ。`alt` も「サイト名を載せた画像」で、画像の種類しか伝えていない。リンクを受け取った人の手元に、誰のブログかを覚える手がかりが残らない。

この回では手描きのアイコン（`app/_assets/avatar.png`）とサイト名を共有画像に載せる。さらにトップページには `og:video` を付け、アイコンが小さく2回跳ねる4秒の動画を出す。iPhone のメッセージは、`og:video` に MP4 があると、プレビューの中で動画を自動で再生する（Apple TN3156）。

ただし、動画を再生するかどうかを決めるのは、受け取った側のアプリだ。X や Slack は静止画を出す。iPhone でも、「視差効果を減らす」や低電力モードで自動再生が止まると報告されている（posts.design。Apple の資料では未確認）。**どこで止まってもアイコンが見えるように、動画の最初のコマと共有画像を同じ1枚にする。** これがこの回の a11y の要になる。手順 8 では、最初のコマを空にしたとき、止まった人に何が届くかを実際に見る。

動画は Remotion で作る。Claude は動画ファイルそのものを出力できないが、動画を書き出すコードなら書ける。Remotion はそのコードを React の部品として書く道具だ。このリポジトリで使っている React の書き方のまま、「コマ番号を受け取って1枚の絵を返す部品」として動画を組み立てられる。

## 周辺知識

### 全体の地図

この回の部品は自分の Mac で動画と静止画を書き出すときと、誰かがリンクを共有したときの2つの場面で働く。

まず、書き出すとき。

```mermaid
flowchart LR
  AV["app/_assets/avatar.png<br/>アイコンの正本"]
  OG["video/og-top.tsx<br/>コマ番号から絵を作る React の部品"]
  subgraph mac["自分の Mac（bun run og）"]
    RM["Remotion<br/>Chrome Headless Shell で1コマずつ撮る"]
  end
  AV --> OG --> RM
  RM -->|"0コマ目だけ"| PNG["app/opengraph-image.png<br/>静止画"]
  RM -->|"120コマ"| MP4["public/og/top-v1.mp4<br/>動画"]
  PNG --> NX["Next.js のビルド<br/>og:image と og:image:alt を書く"]
  MP4 --> PG["app/page.tsx<br/>og:video を書く"]
```

図から分かること:

- 静止画と動画は、同じ部品 `video/og-top.tsx` から書き出す。静止画は動画の0コマ目そのものなので、2つの絵がずれない
- 書き出すのは自分の Mac で、Vercel のビルドでは Remotion を動かさない。書き出した PNG と MP4 をコミットし、Next.js はそれを配るだけ
- Next.js が受け持つのは、`<head>` に `og:image` と `og:video` を書くところまで

次に、共有されたとき。

```mermaid
sequenceDiagram
  participant S as 送る人
  participant A as アプリ（メッセージ・X など）
  participant W as サイト（Vercel）
  participant R as 受け取る人
  S->>A: トップページの URL を貼る
  A->>W: HTML を取りに行く
  W-->>A: og:image と og:video の meta
  alt 動画を再生するアプリ（iPhone のメッセージ）
    A->>W: top-v1.mp4 を取りに行く
    A-->>R: 音なしで自動再生する。止まると、その時点のコマが見える
  else 静止画だけを出すアプリ（X・Slack など）
    A->>W: opengraph-image.png を取りに行く
    A-->>R: 静止画を出す
  end
```

図から分かること:

- 再生するか、止めるか、繰り返すかを決めるのはアプリで、サイトは口を出せない
- サイトにできるのは、どのコマで止まってもアイコンが見える素材を渡すことだけ
- 動画を付けても、静止画は外せない。多くのアプリは静止画しか出さない

### 用語

| 用語                       | たとえ                                                     | 正確な意味                                                                                                                       | この回での出番                |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| OGP（Open Graph protocol） | 荷物に貼る送り状。中を開けなくても、何が入っているか分かる | ページの題・説明・画像・動画を `<meta property="og:...">` で書いておく決まり。アプリはこれを読んでリンクのプレビューを作る       | `app/page.tsx` の `openGraph` |
| `og:image`                 | 送り状に貼った写真                                         | プレビューに出す画像の URL                                                                                                       | 手順 9                        |
| `og:video`                 | 送り状に添えた短い動画。再生するかは受け取った側が決める   | プレビューに出す動画の URL。MP4 のような、そのまま再生できるファイルを指す                                                       | 手順 10・11                   |
| `og:image:alt`             | 写真の裏に書いた説明                                       | 画像を見られない人に、何の画像かを文字で伝える。Next.js では `opengraph-image.alt.txt` に書く                                    | 手順 9                        |
| コマ（フレーム）と fps     | パラパラ漫画の1枚と、1秒に何枚めくるか                     | 動画は静止画の連なり。fps（frames per second）は1秒あたりのコマ数。この回は 30 fps で 120 コマ、つまり4秒                        | 手順 3・6                     |
| コンポジション             | 動画の設計図                                               | Remotion で、どの部品を、どの大きさ・fps・長さで撮るかを決めたもの。`id` で呼び分ける                                            | 手順 3                        |
| Remotion Studio            | 撮影前のリハーサル室                                       | ブラウザでコンポジションを再生し、コマを行き来して確かめる Remotion の画面                                                       | 手順 5・6                     |
| Chrome Headless Shell      | 画面を持たないカメラマン                                   | 画面を表示しない Chrome。Remotion はこれで部品を1コマずつ描かせて撮る。初回の書き出しで `node_modules/.remotion/` に落ちてくる   | 手順 5                        |
| H.264（MP4）               | 世界中の再生機が読める標準の封筒                           | 動画の圧縮方式の一つで、ほぼすべての端末とアプリが再生できる。MP4 はそれを入れるファイル形式                                     | 手順 6                        |
| 視差効果を減らす           | 「画面を揺らさないで」という利用者からの頼み               | iPhone の 設定 → アクセシビリティ → 動作 にある設定（英語では Reduce Motion）。Web では CSS の `prefers-reduced-motion` で読める | 受け入れ条件                  |
| 前庭障害                   | 船酔いが、陸の上の画面で起きる                             | 平衡感覚をつかさどる内耳の障害。画面の大きな動きで、めまいや吐き気、頭痛が起きることがある                                       | a11y の解説                   |

### 設計の考え方

#### Remotion は、動画を「コマ番号の関数」として書く

Remotion の部品は `useCurrentFrame()` で「いま何コマ目か」を受け取り、そのコマの絵を返す。動画全体を流しながら録画するのではなく、0コマ目、1コマ目、2コマ目……と1枚ずつ描かせて撮り、最後に H.264 の動画にまとめる。

この形にしたことで、同じコマ番号からは必ず同じ絵ができる。だから「0コマ目だけを PNG にする」（`remotion still`）と「全部のコマを MP4 にする」（`remotion render`）を、同じ部品から別々に呼べる。この回はこの性質を使って静止画と動画の最初のコマをそろえる。

引き換えにしたのは重さだ。絵を描くのは本物のブラウザ（Chrome Headless Shell）なので、初回の書き出しで 140.3 MB を落とし、展開すると `node_modules/.remotion/` が 459 MB になった（実測）。`bun add` で増えたパッケージは 203 個だった（実測）。

#### `og:video` は「渡すだけ」の仕組み

`og:video` は、サイトがアプリに「この動画もあります」と知らせるだけの印だ。再生するか、音を出すか、繰り返すか、利用者の設定でいつ止めるかは、すべてアプリが決める。自分のサイトの中なら `prefers-reduced-motion` を読んで動きを止められるが、他人のアプリの中では、それができない。

そこでこの回は止まった状態を先に完成させ、動きはその上に飾りとして足す。0コマ目にアイコンとサイト名が全部そろっていれば、どこで止められても、再生されなくても、伝えたいものは届く。

### ベストプラクティス

- **静止画（`og:image`）は必ず置く。** Apple の TN3156 はプレビューの画像に `og:image` を使うよう書いている。posts.design（2026-12-02）は、X、Facebook、Slack、LinkedIn、Bluesky、Mastodon などは `og:image` を出すと整理している。このリポジトリでも採る
- **動画は再生できるファイルを直接指す。** TN3156 は、MP4 のようなファイルは「ダウンロードして自動で再生する」、HLS（ストリーミング）は「タップしないと再生しない」、HTML の埋め込みは「その場では再生しない」と書いている。採る。`public/og/top-v1.mp4` を直接指す
- **大きさを抑える。** TN3156 はページ本体を 1 MB まで、画像や動画などを合わせて 10 MB までとしている（「目安で、変わることがある」とも書いている）。この回の MP4 は 75.8 kB、PNG は 232 kB だった（実測）
- **H.264・yuv420p・音声なし・先頭に目次（faststart）。** posts.design が勧める形。Remotion の既定の書き出しが、H.264・yuv420p で、動画の目次にあたる `moov` がデータ（`mdat`）より前に来ていた（実測）。音声は `Config.setMuted(true)` で入れない
- **動画の最初のコマを `og:image` とそろえる。** posts.design は、静止画から動画に切り替わるときに絵が跳ばないよう、1コマ目を `og:image` と同じにするよう勧めている。この回は a11y の理由でも同じことをする
- **ファイル名に版を入れる。** posts.design によると、Apple のプレビューは端末ごとに残る。絵を変えたら `top-v2.mp4` のように名前を変える。採る
- **`og:video:secure_url` は付けない。** OGP の仕様では、`secure_url` は HTTPS が要るときの別の URL を書く欄で、`og:video` と同じ形の付属の項目を持つ。この回の `og:video` は最初から HTTPS なので要らない

### a11y の解説

| 実装                                              | 入れたとき、どう伝わるか                                                                                         | 入れないと、どうなるか                                                                                                 | 誰が困るか                                                                           | 根拠                                                                                                                        |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 0コマ目と最後のコマを、アイコンのそろった絵にする | 自動再生が止まっても、再生されなくても、アイコンとサイト名が見える                                               | フェードインで始めると、止まった人の画面には「アイコンのない画像」が残る（手順 8 で実際に見る）                        | 「視差効果を減らす」を入れている人、低電力モードの人、動画を再生しないアプリで見る人 | WCAG 2.2 の 2.2.2（自動で動く内容は、利用者が止められるようにする）。止められる前提なら、止めた絵で用が足りている必要がある |
| 動きを小さく、短く、点滅させない                  | アイコンが 32px（画面の高さの約5%）浮いて戻るだけで、1秒で終わる                                                 | 画面全体が流れたりズームしたりすると、めまいや吐き気を起こす人がいる。1秒に3回を超える点滅は、発作を起こすおそれがある | 前庭障害のある人、光で発作が起きやすい人                                             | WCAG 2.2 の 2.3.1（3回の閃光）、2.3.3（操作による動き。AAA）の解説                                                          |
| 音を入れない                                      | 自動で再生されても音は鳴らない                                                                                   | 勝手に鳴る音が読み上げソフトの声と重なり、ページの中身が聞き取れなくなる                                               | 読み上げソフトを使う人                                                               | WCAG 2.2 の 1.4.2（音声の制御）                                                                                             |
| `og:image:alt` に画像の中身を書く                 | 画像を見られない人にも「誰のどんなアイコンで、どのサイトか」が文字で届く（どのアプリが読み上げに使うかは未確認） | いまの「サイト名を載せた画像」では、画像の種類しか分からない                                                           | 画面を見ずに読み上げで使う人、画像を読み込まない設定の人                             | WCAG 2.2 の 1.1.1（非テキストコンテンツ）                                                                                   |
| 動画にしかない情報を作らない                      | 動きは飾りで、伝えたいことはすべて止まった絵と文字にある                                                         | 動きで何かを伝えると、止めた人・見えない人には届かない                                                                 | 上のすべての人                                                                       | WCAG 2.2 の 1.1.1                                                                                                           |

いちばん大事なのは1行目だ。「視差効果を減らす」は前庭障害のある人だけの設定ではない。乗り物酔いしやすい人、動くものに気を取られて読めなくなる人も使う。低電力モードは、電池が減れば誰でも入れる。WCAG 2.3.3 の解説は前庭障害の反応として、気が散ること、めまい、頭痛、吐き気を挙げている。こうした人たちは、動きを止める設定を自分で選んで使いこなしている。サイトの側がすべきことは、止めた画面でも欠けのない絵を渡すことだ。

音を入れない理由は読み上げソフトの使い方にある。画面を見ずに使う人は、ページの中身を合成音声で聞いている。そこへ別の音が勝手に鳴ると、音声が聞き取れなくなる。WCAG 1.4.2 は、3秒を超えて自動で鳴る音には止める手段を求めている。メッセージのプレビューは音なしで再生されるとされているが（posts.design）、音声のトラックそのものを入れなければ、どのアプリでも鳴らない。

### 比較（動画を作る道具）

**決めること:** 1200×630、4秒、音なしの MP4 を1本と、その0コマ目の PNG を1枚作る。どの道具で作るかを決める。素材は手描きのアイコン（391×391 の PNG）とサイト名の文字だけ。

#### Remotion（この回で採る）

- **何をするものか:** React の部品を、ブラウザで1コマずつ描かせて撮り、動画や静止画にする
- **なぜ候補になるのか:** 「コードで動画を作る」ための道具として作られ、React の部品と `useCurrentFrame()`・`interpolate()` で動きを書ける（出典: [Remotion のドキュメント](https://www.remotion.dev/docs/)）。個人と3人までの会社は無料で使える（出典: [License FAQ](https://www.remotion.dev/docs/license/faq)）
- **使う場面:** 文字やデータを差し替えて同じ型の動画を何本も作るとき。動画と同じ絵の静止画が要るとき。React を書ける人が動画を作るとき
- **避ける場面:** 4人以上の会社で使うとき（有料の会社向けライセンスが要る）。インストールの重さ（ブラウザで 459 MB）を払えない CI や小さな環境
- **今回の判断:** 採る。`still` と `render` を同じ部品から呼べるので、0コマ目と共有画像が必ずそろう。サイト名を `lib/siteMetadata.ts` から読めるので、サイト名を変えても書き出し直せば絵が追いつく
- **判断が変わる条件:** 動画を作るのがこの1本だけで終わり、Remotion を入れておく理由がなくなったら、書き出した MP4 だけを残して依存から外す

#### ffmpeg のフィルター（採らない）

- **何をするものか:** 動画の変換で広く使われるコマンド。画像を重ねる・動かす・切り替えるフィルターを、コマンドの引数に書いて動画を作る
- **なぜ候補になるのか:** 動画の変換の定番で、この Mac にも Homebrew の ffmpeg 9.0.1 が入っている（実測）。依存を1つも増やさずに済む
- **使う場面:** 既にある動画の変換、切り出し、圧縮。画像を並べてスライドショーにするような単純な動き
- **避ける場面:** 文字の組版や細かい動きを作るとき。フィルターの引数は1行に詰まり、どの数字が何の意味かを読み返しにくい
- **今回の判断:** 採らない。サイト名の日本語の折り返しや角丸を、引数で組むより React と CSS で書くほうが、このリポジトリの書き方に合う
- **判断が変わる条件:** できあがった MP4 を縮めたり、形式を変えたりする作業が出てきたら、その作業には ffmpeg を使う

#### 動画編集アプリ（iMovie、CapCut など）（採らない）

- **何をするものか:** 画面の上で素材を並べ、動きや文字を付けて書き出す
- **なぜ候補になるのか:** いちばん手軽で、コードを書かない人が動画を作る一般的な方法
- **使う場面:** 一度きりの動画。撮影した映像を切り貼りするとき
- **避ける場面:** サイト名を変えたときに作り直す必要があるもの。動画と静止画の絵をそろえたいもの
- **今回の判断:** 採らない。作り直す手順がファイルに残らず、0コマ目と共有画像をそろえる作業も手で行うことになる
- **判断が変わる条件:** 実写の映像や音楽を使う動画を作るなら、編集アプリのほうが早い

#### 生成 AI に動画を作らせる（採らない）

- **何をするものか:** 文章や画像を渡すと、AI が動画を作る
- **なぜ候補になるのか:** 指示だけで動画ができ、複雑な動きも作れる
- **使う場面:** 素材のない場面を絵にしたいとき。雰囲気の試作
- **避ける場面:** 手描きの線や形を、そのまま残したいとき。生成し直すたびに絵が変わる
- **今回の判断:** 採らない。覚えてほしいのは手描きのアイコンそのもので、線が描き直されると目的から外れる。Claude も動画ファイルは出力できない
- **判断が変わる条件:** アイコンを素材にした別の映像（記事の紹介動画など）を作るなら、試す価値がある

**見分け方:**

| 状況                                                     | 選ぶ案         |
| -------------------------------------------------------- | -------------- |
| 文字やデータを差し替えて、同じ型の動画を作り直す         | Remotion       |
| 既にある動画を変換・切り出し・圧縮する                   | ffmpeg         |
| 撮影した映像を一度だけ編集する                           | 動画編集アプリ |
| 素材のない場面を絵にしたい。絵が毎回変わってもかまわない | 生成 AI        |

### 比較（アイコンの動かし方）

**決めること:** 共有のプレビューで、アイコンをどう動かすか。最初の案は「🍣 がマトリックスのように降ってくる」だった。アプリが途中で再生を止めたり、繰り返したりしても、アイコンが見えている必要がある。

#### 0コマ目から完成形にし、途中で小さく2回跳ねる（この回で採る）

- **何をするものか:** 0コマ目はアイコンとサイト名がそろった静止画。0.5秒たったらアイコンが 32px、12px と2回跳ね、1.5秒で元の位置に戻る。残りの2.5秒は止まったまま
- **なぜ候補になるのか:** 動きを飾りにとどめ、止まった絵で用が足りる。最初と最後のコマが同じなので、繰り返し再生されても絵が跳ばない
- **使う場面:** 自分では再生を止められない場所（他人のアプリのプレビュー）に出す動き
- **避ける場面:** 動きそのものを見せたい作品。この動きは控えめで、目を引く力は弱い
- **今回の判断:** 採る。覚えてほしいのはアイコンの絵で、動きは「生きているアイコン」と気づかせるきっかけで足りる
- **判断が変わる条件:** プレビューを出すアプリが利用者の動きの設定を確実に守ると分かったら、もう少し大きな動きを試せる

#### 寿司が画面いっぱいに降ってくる（マトリックス風）（採らない）

- **何をするものか:** 画面の上から多数の寿司が流れ落ち、その中にアイコンが現れる
- **なぜ候補になるのか:** 目を引き、アイコンの寿司の絵ともつながる。最初の案
- **使う場面:** 利用者の設定で止められる場所。たとえばこのサイトの展示室（`/lab/[slug]`）で、`prefers-reduced-motion` のときは止める作り
- **避ける場面:** 他人のアプリの中。画面全体が流れる動きは、前庭障害のある人にめまいを起こしうるのに、サイトの側から止められない
- **今回の判断:** 採らない。共有のプレビューは、サイトが動きを止められない場所だから
- **判断が変わる条件:** 展示室に、動きの設定を読んで止まる作品として作るなら採れる

#### フェードインで現れる（採らない）

- **何をするものか:** 何もない画面から、アイコンがだんだん濃くなって現れる
- **なぜ候補になるのか:** 動画の始まり方として最もよく見かける
- **使う場面:** 最初から最後まで必ず再生される場所（自分のサイトで、利用者が再生ボタンを押す動画など）
- **避ける場面:** 自動再生が止まるかもしれない場所。止まった画面にはアイコンがない
- **今回の判断:** 採らない。手順 8 で、わざとこの形にして、0コマ目からアイコンが消えることを見る
- **判断が変わる条件:** なし。共有のプレビューでは、0コマ目が空になる動きは選ばない

**見分け方:**

| 状況                                                      | 選ぶ案                        |
| --------------------------------------------------------- | ----------------------------- |
| 再生を止めるかどうかを、他人のアプリが決める              | 0コマ目から完成形の小さな動き |
| 自分のサイトの中で、`prefers-reduced-motion` で止められる | 大きな動きも選べる            |
| 利用者が自分で再生を始める                                | フェードインも選べる          |

### 比較（共有画像の作り方）

**決めること:** `og:image` の静止画を何で作るか。いまは `app/opengraph-image.tsx` が `ImageResponse` で白地にサイト名を描いている。

#### Remotion の0コマ目を `app/opengraph-image.png` に書き出す（この回で採る）

- **何をするものか:** 動画と同じ部品の0コマ目を PNG にし、Next.js の決まった名前で置く。`opengraph-image.alt.txt` に `alt` を書く
- **なぜ候補になるのか:** Next.js は `opengraph-image.png` を置くだけで `og:image` を書く（出典: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/opengraph-image.md`）。動画の0コマ目と同じ絵になる
- **使う場面:** 静止画と動画を同じ絵にそろえたいとき。凝った絵を載せたいとき
- **避ける場面:** 記事ごとに題を変えるような、ページごとに違う画像。ページの数だけ書き出すことになる
- **今回の判断:** 採る。サイト全体の画像は1枚で、動画の0コマ目と一致させたい
- **判断が変わる条件:** トップページ以外のページに、ページごとの画像が要るようになったら、そのページだけ `ImageResponse` で作る（3-5c の記事がそれにあたる）

#### `ImageResponse` で同じ絵を描く（採らない）

- **何をするものか:** いまの `opengraph-image.tsx` を書き換え、アイコンとサイト名を載せた絵を、ビルドのたびに描く
- **なぜ候補になるのか:** いまの作りのまま直せる。サイト名を変えれば、書き出し直さなくても画像が追いつく
- **使う場面:** ページごとに違う画像。記事の題を載せる画像
- **避ける場面:** 別の道具で作った動画と同じ絵にしたいとき。2か所に同じ見た目を書くことになり、片方だけ直すとずれる
- **今回の判断:** 採らない。動画の0コマ目と一致させるには、同じ絵を Remotion と `ImageResponse` の2か所に書くことになる
- **判断が変わる条件:** 動画をやめたら、こちらに戻す

**見分け方:**

| 状況                                 | 選ぶ案                  |
| ------------------------------------ | ----------------------- |
| 別の道具で作った動画と絵をそろえたい | 動画の0コマ目を書き出す |
| ページごとに文字が変わる画像         | `ImageResponse`         |

### 比較（`og:video` を付けるページ）

**決めること:** `og:video` をどのページに付けるか。Next.js では、レイアウトに書くと下のページに引き継がれるが、ページで `openGraph` を書くと丸ごと置き換わる。

#### トップページだけ（この回で採る）

- **何をするものか:** `app/page.tsx` の `openGraph` に `videos` を書く
- **なぜ候補になるのか:** サイトそのものを紹介するページで、アイコンを覚えてもらう目的に合う
- **使う場面:** サイトや人を紹介するページ
- **避ける場面:** 中身を伝えるべきページ
- **今回の判断:** 採る。記事のプレビューでは、記事の題を見せるほうが大事
- **判断が変わる条件:** 独立した `/about` ページを作ったら、そこにも付ける

#### サイトのすべてのページ（採らない）

- **何をするものか:** `app/layout.tsx` の `openGraph` に `videos` を書く
- **なぜ候補になるのか:** 1か所に書けば済み、どのページを共有してもアイコンが動く
- **使う場面:** ページごとの画像を持たないサイト
- **避ける場面:** 記事ごとの画像があるサイト。iPhone のメッセージで記事を共有すると、記事の題の画像ではなくアイコンの動画が流れる
- **今回の判断:** 採らない。さらに、`app/page.tsx` や記事のページは自分で `openGraph` を書いているので、レイアウトに書いた `videos` はそこで消える。Next.js は `openGraph` を浅く合わせ、後のセグメントで書いた `openGraph` が前のものを丸ごと置き換える（出典: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-metadata.md` の Merging）
- **判断が変わる条件:** 記事のプレビューにもアイコンを出したくなったら、動画ではなく記事の画像にアイコンを載せる（3-5c）

**見分け方:**

| 状況                                       | 選ぶ案             |
| ------------------------------------------ | ------------------ |
| ページの中身より、サイトや人を覚えてほしい | そのページに付ける |
| ページの中身（記事の題）を見せたい         | 付けない           |

### 現時点のバージョン（2026-12-13 確認）

| パッケージ・道具      | バージョン                 | この回での扱い                                                             |
| --------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `remotion`            | 4.0.549（2026-12-07 公開） | 新しく入れる（`devDependencies`）                                          |
| `@remotion/cli`       | 4.0.549（2026-12-07 公開） | 新しく入れる（`devDependencies`）。Remotion のパッケージは同じ版でそろえる |
| Chrome Headless Shell | 158.0.8127.2               | 初回の書き出しで `node_modules/.remotion/` に落ちてくる（実測）            |
| `next`                | 16.4.6                     | そのまま                                                                   |
| `react` / `react-dom` | 19.3.1                     | そのまま。Remotion が求める版は `>=16.8.0`                                 |
| Node.js / Bun         | 24.22.3 / 1.4.5            | そのまま（`mise.toml`）                                                    |

4.0.549 は公開から6日たっており、`bunfig.toml` の `minimumReleaseAge`（3日）を越えている。

## 作業手順（全体の地図）

1. Remotion を入れ、設定ファイル・動画の入口・設計図を置く
2. 0コマ目の絵（アイコンとサイト名）を書き、静止画と動画を書き出す
3. アイコンを2回跳ねさせ、最初と最後のコマが同じことを確かめる
4. わざとフェードインにして、自動再生が止まった人に届く絵を見る
5. 0コマ目を Next.js の共有画像にし、`alt` を書く
6. トップページに `og:video` を足し、ビルドした HTML で確かめる

## 確認事項

- [ ] **この回の範囲。** 推奨案「サイト全体の共有画像とトップページの動画に絞り、記事の共有画像（題・アイコン・記事ごとの `alt`・日本語のフォント）は 3-5c に分ける」で作成。理由は記事の画像には `generateImageMetadata` への書き換えとフォントの確認が要り、動画とは別の学びになるから。ただし、記事を共有したときには、まだアイコンが出ない。共有されるのは、おそらくトップページより記事のほうが多い。**【学習計画からの変更】** 計画の 3-5b は、記事の題を載せるところまでを1回で扱う予定だった
- [ ] **動画を作る道具。** 推奨案「Remotion」で作成。理由は静止画と動画を同じ部品から書き出せて、0コマ目と共有画像が必ずそろうから（比較を参照）。ただし、依存が 203 パッケージ増え、初回の書き出しでブラウザが 459 MB 入る（実測）。ライセンスは独自のもので、個人は無料だが、4人以上の会社で使うなら有料になる
- [ ] **アイコンの動かし方。** 推奨案「0コマ目と最後のコマを同じ完成形にし、0.5秒後にアイコンが 32px と 12px の2回跳ねて、1.5秒で戻る。4秒・30 fps・音なし」で作成。理由はどこで止まってもアイコンが見え、繰り返されても絵が跳ばないから。ただし、動きは控えめで目を引く力は弱い。最初の案だった、寿司が降ってくる動きは採らない（比較を参照）。iPhone のプレビューが繰り返し再生するなら、4秒ごとに跳ねる（繰り返すかは未確認）
- [ ] **共有画像の作り方。** 推奨案「Remotion の0コマ目を `app/opengraph-image.png` に書き出し、`app/opengraph-image.tsx` を消す」で作成。理由は動画の0コマ目と同じ絵になるから（比較を参照）。ただし、サイト名やアイコンを変えたら `bun run og` を流し直す必要があり、忘れても止める仕組みはまだない
- [ ] **書き出す場所。** 推奨案「自分の Mac で書き出し、PNG（232 kB）と MP4（75.8 kB）をコミットする」で作成。理由は Vercel のビルドに 459 MB のブラウザを持ち込まずに済むから。ただし、部品を直して書き出しを忘れると、コードとコミットした画像がずれる
- [ ] **`og:video` を付けるページ。** 推奨案「トップページだけ」で作成。理由は記事のプレビューでは記事の題を見せたいから（比較を参照）。ただし、記事やタグのページを共有しても、動画は出ない
- [ ] **`og:type`。** 推奨案「`website` のまま」で作成。理由は、このサイトはトップページを `website`、記事を `article` にすると決めているから（`content/notes/ogp-type.mdx`）。ただし、Discord で動画を再生させるには `video.other` が要ると書く資料がある（posts.design）。別の資料は要らないと書いており、食い違っている（未確認）。Discord では静止画だけになるかもしれない
- [ ] **【構成の決まりからの逸脱】動画の置き場所。** 推奨案「`public/og/top-v1.mp4`」で作成。ADR `20260925-1907-content-in-same-repo.md` と `CLAUDE.md` は、リポジトリ直下の `public/` を Qiita CLI の原稿の置き場所としている。それでも使う理由は、Next.js アプリがリポジトリ直下に移り、`public/` が Next.js の静的ファイルの置き場所になったから。Qiita CLI は `--root` で置き場所を変えられる（`@qiita/qiita-cli` 1.13.0 の README）。ただし、Qiita に配る回で、Qiita の原稿を `qiita/public/` のような別の場所に置き、ADR `20260925-1907` も書き直す必要がある
- [ ] **共有画像の `alt` の文言。** 推奨案「65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」」で作成。理由は画像に載っている絵と文字を、見えない人にも短く伝えられるから。ただし、寿司のネタは Claude が絵から読み取ったもので、違っていたら直してほしい。アドレス（`www.65banseki.dev`）は入れていない
- [ ] **【依存の決まりからの逸脱】ブラウザのダウンロード。** ADR `20261103-1657-supply-chain-hardening.md` は、依存を `bun install` の検査（3日の待機・Socket の検査・スクリプトの停止）を通して入れると決めている。Chrome Headless Shell は、初回の書き出しのときに Remotion が `remotion.media` から落とし、この検査を通らない。それでも使う理由は、Remotion が自前の Chrome を指定せず、このダウンロードに任せるよう勧めているから。ただし、140 MB の実行ファイルが版の固定と待機日数の外で入る。`trustedDependencies` は空のままにし、`bun add` で止められた esbuild の `postinstall` も許さない（許さなくても書き出せた。実測）

## ハンズオン

出力は 2026-12-13 に Bun 1.4.5 / Node.js 24.22.3 / Next.js 16.4.6 / Remotion 4.0.549 で、リポジトリの複製の上で実際に動かして写した。

---

### 準備：この回で何をするのか

手描きのアイコンとサイト名を並べた 1200×630 の絵を、React の部品として1つ書く。その部品から、0コマ目だけの PNG と、4秒の MP4 を書き出す。PNG は全ページの共有画像に、MP4 はトップページの `og:video` にする。最後に、ビルドした HTML の `<head>` を見て、アプリに渡る `meta` を確かめる。

#### 動画は「パラパラ漫画」で、Remotion は1枚ずつ描かせる

動画は少しずつ違う静止画を速くめくるパラパラ漫画だ。この回の動画は 30 fps（1秒に30枚）で4秒なので、120枚になる。

Remotion では、この1枚1枚を React の部品が描く。部品は `useCurrentFrame()` で「いま何枚目か」を受け取り、その枚の絵を返す。Remotion は画面を持たない Chrome（Chrome Headless Shell）に部品を表示させ、0枚目から119枚目まで写真を撮り、最後に MP4 にまとめる。この流れは周辺知識の1枚目の図にある。

同じ枚数を渡せば同じ絵が返るので、「0枚目だけ撮って PNG にする」こともできる。これが、この回で静止画と動画をそろえられる理由になる。

#### 用意するもの

- ディスクの空き 600 MB ほど。初回の書き出しで、`node_modules/.remotion/` にブラウザが 459 MB 入る
- 公開後に確かめる iPhone（受け入れ条件の「公開後」の3つで使う）

---

### 手順 1：Remotion を入れる

```bash
cd ~/ghq/github.com/hi-lee-mon/65-blog-app
bun add -d remotion@4.0.549 @remotion/cli@4.0.549
```

期待される出力（抜粋）:

```
installed remotion@4.0.549
installed @remotion/cli@4.0.549 with binaries:
 - remotion
 - remotionb
 - remotiond

203 packages installed [13.52s]

Blocked 1 postinstall. Run `bun pm untrusted` for details.
```

止められた `postinstall` は、Remotion の部品をまとめる道具が持つ esbuild のものだ。許さなくても書き出せるので、`bun pm trust` はしない。

版がそろっているかを確かめる。

```bash
bun run remotion versions
```

期待される出力（抜粋）:

```
On version: 4.0.549
All packages have the correct version.
```

**なぜ** — 動画を書き出すのは自分の Mac だけで、Vercel のビルドでは Remotion を動かさない。だから `devDependencies` に入れる。Remotion は `remotion`、`@remotion/cli`、その下の部品をすべて同じ版でそろえる決まりで、`versions` はそれを確かめるコマンドだ。

---

### 手順 2：Remotion の設定ファイルを置く

リポジトリ直下に `remotion.config.ts` を作る。

```ts
import { Config } from "@remotion/cli/config";

// アイコンの正本は app/_assets/avatar.png の1枚にする。public/ に写すと、Next.js が同じ画像をもう1枚公開してしまう
Config.setPublicDir("./app/_assets");
// 共有のプレビューは音を出さない。無音でも音声トラックが入ると、そのぶんファイルが重くなる
Config.setMuted(true);
```

**なぜ** — Remotion は、部品から読む画像を `public/` から探すのが既定だ。ところが、このリポジトリの `public/` は Next.js がそのまま公開する場所なので、アイコンを写すと同じ画像がサイトにもう1枚出てしまう。そこで、読む場所を `app/_assets/` に向け、トップページで使っている `avatar.png` をそのまま使う。

`setMuted(true)` は、音声のトラックを入れない設定だ。理由は周辺知識の「a11y の解説」にある。

---

### 手順 3：動画の入口と設計図を書く

`video/` ディレクトリを作り、2つのファイルを置く。

`video/index.ts`:

```ts
import { registerRoot } from "remotion";
import { RemotionRoot } from "./root";

registerRoot(RemotionRoot);
```

`video/root.tsx`:

```tsx
import { Composition } from "remotion";
import { OgTop } from "./og-top";

export function RemotionRoot() {
  return (
    <Composition
      id="og-top"
      component={OgTop}
      durationInFrames={120}
      fps={30}
      width={1200}
      height={630}
    />
  );
}
```

**なぜ** — `registerRoot` は「動画の一覧はここから始まる」と Remotion に教える入口だ。`<Composition>` が動画の設計図で、どの部品を、どの大きさで、何枚撮るかを決める。

| 値                            | 意味                                              |
| ----------------------------- | ------------------------------------------------- |
| `id="og-top"`                 | 書き出すときに、この名前で呼ぶ                    |
| `width={1200}` `height={630}` | いまの共有画像と同じ大きさ。横と縦の比は約 1.91:1 |
| `fps={30}`                    | 1秒に30枚                                         |
| `durationInFrames={120}`      | 120枚。30 fps なので4秒                           |

---

### 手順 4：0コマ目の絵を書く

まず動かない絵を作る。`video/og-top.tsx` を作る。

```tsx
import { AbsoluteFill, Img, staticFile } from "remotion";
import { SITE_NAME, SITE_URL } from "../lib/siteMetadata";

export function OgTop() {
  return (
    <AbsoluteFill
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 64,
        padding: 96,
        backgroundColor: "#f1e8cf",
        color: "#2e2a24",
        fontFamily: "'Hiragino Sans', sans-serif",
      }}
    >
      <Img
        src={staticFile("avatar.png")}
        // 動画のコマに焼き込むので、alt が読み上げに渡る場面はない。画像の説明は app/opengraph-image.alt.txt が受け持つ
        alt=""
        style={{ width: 360, height: 360, borderRadius: 48 }}
      />
      <div>
        <p style={{ margin: 0, fontSize: 60, fontWeight: 700, wordBreak: "keep-all" }}>
          {SITE_NAME}
        </p>
        <p style={{ margin: "24px 0 0", fontSize: 32 }}>{new URL(SITE_URL).host}</p>
      </div>
    </AbsoluteFill>
  );
}
```

**なぜ** — 動きを足す前に、止まった状態で完成した絵を先に作る。この回で一番大事な考え方で、手順 7 と 8 で確かめる。

- `AbsoluteFill` は、画面いっぱいに広がる `div`。ここに背景の色と並べ方を書く
- `Img` は、画像を読み込み終わるまで撮影を待つ `img`。ふつうの `<img>` だと、読み込み途中の空のコマが撮られることがある
- `staticFile("avatar.png")` は、手順 2 で決めた `app/_assets/` の中のファイルの URL を作る
- サイト名とアドレスは `lib/siteMetadata.ts` から読む。サイト名を変えても、書き出し直せば絵が追いつく
- `wordBreak: "keep-all"` は、日本語の途中で折り返さない指定。「65banseki」と「の技術ブログ」の間の空白でだけ折り返す

---

### 手順 5：書き出すコマンドを足して、静止画と動画を書き出す

`package.json` の `scripts` の最後（`"ay"` の行）を、次の3行に置き換える。

```json
"ay": "bun run b && playwright test",
"og:dev": "remotion studio video/index.ts",
"og": "remotion still video/index.ts og-top app/opengraph-image.png && remotion render video/index.ts og-top public/og/top-v1.mp4"
```

書き出す。

```bash
bun run og
```

初回は Chrome Headless Shell のダウンロードから始まる。期待される出力（抜粋。途中の `Getting Headless Shell`、`Bundling`、`Rendered` の行は省いた）:

```
Downloading Chrome Headless Shell https://www.remotion.dev/chrome-headless-shell
Got Headless Shell
Output               app/opengraph-image.png
+                    app/opengraph-image.png
Output               public/og/top-v1.mp4
+                    public/og/top-v1.mp4 48.4 kB
```

静止画を開いて、目で見る。

```bash
open app/opengraph-image.png
```

左にアイコン、右に「65banseki」「の技術ブログ」の2行と `www.65banseki.dev` が並ぶ（実測）。

**なぜ** — `og` は2つのコマンドを続けて流す。`remotion still` は1枚だけ撮って PNG にする（`--frame` を付けなければ0コマ目）。`remotion render` は120枚撮って MP4 にする。同じ `og-top` から書き出すので、PNG は MP4 の0コマ目と同じ絵になる。

動きを見ながら作りたいときは、もう1つの `og:dev` を使う。

```bash
bun run og:dev
```

Remotion Studio が起動し、ブラウザで `og-top` を再生したり、コマを1枚ずつ送ったりできる（画面は未確認。ブラウザが開かなければ、ターミナルに出た URL を開く）。止めるときは Control + C。

---

### 手順 6：アイコンを2回跳ねさせる

`video/og-top.tsx` を、次の内容に置き換える。

```tsx
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { SITE_NAME, SITE_URL } from "../lib/siteMetadata";

export function OgTop() {
  const frame = useCurrentFrame();
  // 0 コマ目と最後のコマは同じ位置にする。途中から始まる動きにすると、自動再生が止まった人には動きの途中の絵が残る
  const hop = interpolate(frame, [15, 24, 33, 39, 45], [0, -32, 0, -12, 0], {
    easing: Easing.inOut(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 64,
        padding: 96,
        backgroundColor: "#f1e8cf",
        color: "#2e2a24",
        fontFamily: "'Hiragino Sans', sans-serif",
      }}
    >
      <Img
        src={staticFile("avatar.png")}
        // 動画のコマに焼き込むので、alt が読み上げに渡る場面はない。画像の説明は app/opengraph-image.alt.txt が受け持つ
        alt=""
        style={{ width: 360, height: 360, borderRadius: 48, translate: `0 ${hop}px` }}
      />
      <div>
        <p style={{ margin: 0, fontSize: 60, fontWeight: 700, wordBreak: "keep-all" }}>
          {SITE_NAME}
        </p>
        <p style={{ margin: "24px 0 0", fontSize: 32 }}>{new URL(SITE_URL).host}</p>
      </div>
    </AbsoluteFill>
  );
}
```

**なぜこれを足すのか** — `interpolate` は「コマ番号を位置に換算する表」だ。1つ目の配列がコマ番号、2つ目がそのときの位置（px）で、間のコマはなめらかに埋める。

| コマ番号 | 時間     | 位置  | 起きること            |
| -------- | -------- | ----- | --------------------- |
| 0〜15    | 0〜0.5秒 | 0     | 止まったまま          |
| 24       | 0.8秒    | -32px | 1回目の頂点           |
| 33       | 1.1秒    | 0     | 着地                  |
| 39       | 1.3秒    | -12px | 2回目の頂点（小さく） |
| 45〜119  | 1.5〜4秒 | 0     | 元の位置で止まる      |

`extrapolateLeft` と `extrapolateRight` の `"clamp"` は、表の外（15より前、45より後）で値を表の端に止める指定だ。付けないと、表の外でも動きが続いてしまう。`Easing.inOut(Easing.quad)` は、動き出しと止まり際をゆっくりにする。

書き出して、動画の中身を調べる。`remotion ffprobe` は Remotion に入っている動画を調べる道具で、別に入れる必要はない。

```bash
bun run og
bun run remotion ffprobe -v error -show_entries stream=codec_type,codec_name,pix_fmt,width,height:format=duration,size -of default=noprint_wrappers=1 public/og/top-v1.mp4
```

期待される出力（後半）:

```
codec_name=h264
codec_type=video
width=1200
height=630
pix_fmt=yuv420p
duration=4.000000
size=75823
```

`codec_type=video` の組が1つだけで、`audio` がない。H.264（`h264`）、1200×630、4秒、75.8 kB になっている。`bun run og:dev` の画面で再生すると、アイコンが2回跳ねて元の位置に戻る（画面は未確認）。

---

### 手順 7：この回の本題。最初と最後のコマが同じことを確かめる

最後のコマ（`--frame=-1`）を撮り、0コマ目の `app/opengraph-image.png` とバイト単位で比べる。

```bash
bun run remotion still video/index.ts og-top /tmp/og-last.png --frame=-1
cmp app/opengraph-image.png /tmp/og-last.png && echo "最初と最後のコマは同じ"
```

期待される出力（最後の行）:

```
最初と最後のコマは同じ
```

ここが、この回のいちばん大事な確かめだ。0コマ目と最後のコマが同じであることには、2つの意味がある。

- **0コマ目**は、自動再生が止まった人と、動画を再生しないアプリで見る人に届く絵だ。共有画像（`og:image`）そのものでもある。ここにアイコンがそろっていれば、誰の画面にもアイコンが出る
- **最後のコマ**が0コマ目と同じなら、アプリが繰り返し再生しても、4秒目から0秒目へのつなぎ目で絵が跳ばない

この考え方は動画に限らない。自分のサイトでアニメーションを作るときも、「止まった状態で完成しているか」を先に確かめ、動きはその上に足す。`prefers-reduced-motion` で動きを止める実装も、止めた状態が完成していて初めて意味を持つ。

---

### 手順 8：わざと壊して、自動再生が止まった人に何が届くかを見る

よく見かける「フェードインで現れる」動きにしてみる。`video/og-top.tsx` の `hop` の定義を閉じる `});` の直後に、`const fadeIn` の1行を足す。足したあとは次の形になる。

```tsx
  extrapolateRight: "clamp",
});
const fadeIn = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });
```

`<Img>` の `style` を、次のように `opacity` を足した形に置き換える。

```tsx
style={{
  width: 360,
  height: 360,
  borderRadius: 48,
  translate: `0 ${hop}px`,
  opacity: fadeIn,
}}
```

書き出して、静止画を開く。

```bash
bun run og
open app/opengraph-image.png
```

左のアイコンが消え、ベージュの背景にサイト名とアドレスだけが残る（実測）。

動画として再生すれば、0.5秒でアイコンが浮かび上がってくるので、何も問題がないように見える。ところが、「視差効果を減らす」や低電力モードで自動再生が止まった人、動画を再生しないアプリで見る人の画面には、このアイコンのない絵が届く。この回の目的は「アイコンを覚えてもらう」ことなので、いちばん届けたい人に、いちばん届けたいものが欠けることになる。

確かめたら、足した1行を消し、`style` を元に戻す。`video/og-top.tsx` が次の内容になっていればよい。

```tsx
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { SITE_NAME, SITE_URL } from "../lib/siteMetadata";

export function OgTop() {
  const frame = useCurrentFrame();
  // 0 コマ目と最後のコマは同じ位置にする。途中から始まる動きにすると、自動再生が止まった人には動きの途中の絵が残る
  const hop = interpolate(frame, [15, 24, 33, 39, 45], [0, -32, 0, -12, 0], {
    easing: Easing.inOut(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 64,
        padding: 96,
        backgroundColor: "#f1e8cf",
        color: "#2e2a24",
        fontFamily: "'Hiragino Sans', sans-serif",
      }}
    >
      <Img
        src={staticFile("avatar.png")}
        // 動画のコマに焼き込むので、alt が読み上げに渡る場面はない。画像の説明は app/opengraph-image.alt.txt が受け持つ
        alt=""
        style={{ width: 360, height: 360, borderRadius: 48, translate: `0 ${hop}px` }}
      />
      <div>
        <p style={{ margin: 0, fontSize: 60, fontWeight: 700, wordBreak: "keep-all" }}>
          {SITE_NAME}
        </p>
        <p style={{ margin: "24px 0 0", fontSize: 32 }}>{new URL(SITE_URL).host}</p>
      </div>
    </AbsoluteFill>
  );
}
```

書き出し直し、最初と最後のコマが同じに戻ったことを確かめる。

```bash
bun run og
bun run remotion still video/index.ts og-top /tmp/og-last.png --frame=-1
cmp app/opengraph-image.png /tmp/og-last.png && echo "最初と最後のコマは同じ"
```

期待される出力（最後の行）:

```
最初と最後のコマは同じ
```

---

### 手順 9：0コマ目を共有画像にし、`alt` を書く

古い共有画像の部品を消し、`alt` の文を置く。

```bash
git rm app/opengraph-image.tsx
printf '%s' '65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」' > app/opengraph-image.alt.txt
```

ビルドして、トップページの HTML に書かれた `og:image` を見る。

```bash
bun run b
grep -o '<meta property="og:image[^>]*>' .next/server/app/index.html
```

期待される出力:

```
<meta property="og:image" content="https://www.65banseki.dev/opengraph-image.png?opengraph-image.0hz6nwlaq3ehn.png"/>
<meta property="og:image:type" content="image/png"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」"/>
```

**なぜ** — Next.js は `app/` に `opengraph-image.png` を置くだけで `og:image` を書き、隣の `opengraph-image.alt.txt` の中身を `og:image:alt` にする。`app/` の直下に置いたので、自分の画像を持たないすべてのページ（`/posts`、`/tags` など）がこの画像を使う。記事のページは `app/posts/[slug]/opengraph-image.tsx` を持っているので、これまでどおり記事の題の画像になる。

`opengraph-image.tsx` を消すのは、残すと2つの画像が両方とも `og:image` に並ぶからだ（実測）。OGP の仕様では、同じ項目が2つあると先の1つが優先され、古い白い画像のほうが先に来る。ビルドはエラーにならないので、気づきにくい。

`alt` の文を `printf '%s'` で書くのは、末尾に改行を入れないためだ。エディタで保存すると末尾に改行が付くことが多く、Next.js はその改行も `alt` の中身に含める（実測）。

---

### 手順 10：`og:video` を相対 URL で書き、ビルドの結果を見る

`app/page.tsx` の `metadata` の `openGraph` の行を、次のように置き換える。

```tsx
openGraph: {
  ...siteOpenGraph,
  type: "website",
  url: "/",
  videos: [{ url: "/og/top-v1.mp4", type: "video/mp4", width: 1200, height: 630 }],
},
```

`app/layout.tsx` には `metadataBase` があり、コメントにも「相対パスで書くことができる」とある。そこで、まず相対 URL で書いてみる。

```bash
bun run b
grep -o '<meta property="og:video[^>]*>' .next/server/app/index.html
```

期待される出力:

```
<meta property="og:video" content="/og/top-v1.mp4"/>
<meta property="og:video:type" content="video/mp4"/>
<meta property="og:video:width" content="1200"/>
<meta property="og:video:height" content="630"/>
```

`og:video` だけが `/og/top-v1.mp4` のままで、`https://www.65banseki.dev` が付いていない。ビルドは通り、警告も出ない。このまま公開すると、アプリは `/og/top-v1.mp4` がどのサイトのファイルか分からず、動画を取りに行けない。

Next.js のコードで理由を確かめる。

```bash
grep -n "'videos'\|resolveArray)(value)\|target.images = resolveImages" node_modules/next/dist/lib/metadata/resolvers/resolve-opengraph.js
```

期待される出力:

```
60:        'videos'
143:                target[key] = value ? (0, _utils.resolveArray)(value) : null;
146:        target.images = resolveImages(og.images, metadataBase, metadataContext.isStaticMetadataRouteFile);
```

`videos` は 143 行目で配列にそろえられるだけだ。`metadataBase` で絶対 URL に直すのは、146 行目の `images` だけになっている。Next.js のドキュメントの例にも、`videos` の URL に「Must be an absolute URL」とコメントがある（`generate-metadata.md`）。

---

### 手順 11：`og:video` を絶対 URL に直す

`app/page.tsx` の `lib/siteMetadata` を読む行を、`SITE_URL` を足した形に置き換える。

```tsx
import { feedAlternateTypes, SITE_NAME, SITE_URL, siteOpenGraph } from "../lib/siteMetadata";
```

手順 10 で足した `videos` の行を、次のように置き換える。

```tsx
videos: [
  {
    // images と違い、videos の相対 URL は metadataBase で絶対 URL に直されない
    url: `${SITE_URL}/og/top-v1.mp4`,
    type: "video/mp4",
    width: 1200,
    height: 630,
  },
],
```

ビルドして、トップページと `/posts` の `meta` を見る。

```bash
bun run b
grep -o '<meta property="og:[^>]*>' .next/server/app/index.html
echo "--- /posts"
grep -o '<meta property="og:\(image\|video\)[^>]*>' .next/server/app/posts.html
```

期待される出力:

```
<meta property="og:title" content="65banseki の技術ブログ"/>
<meta property="og:description" content="65banseki の技術ブログ。自分の手で試した記録を残しています。"/>
<meta property="og:url" content="https://www.65banseki.dev"/>
<meta property="og:site_name" content="65banseki の技術ブログ"/>
<meta property="og:locale" content="ja_JP"/>
<meta property="og:image" content="https://www.65banseki.dev/opengraph-image.png?opengraph-image.0hz6nwlaq3ehn.png"/>
<meta property="og:image:type" content="image/png"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」"/>
<meta property="og:video" content="https://www.65banseki.dev/og/top-v1.mp4"/>
<meta property="og:video:type" content="video/mp4"/>
<meta property="og:video:width" content="1200"/>
<meta property="og:video:height" content="630"/>
<meta property="og:type" content="website"/>
--- /posts
<meta property="og:image" content="https://www.65banseki.dev/opengraph-image.png?opengraph-image.0hz6nwlaq3ehn.png"/>
<meta property="og:image:type" content="image/png"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="65banseki のアイコン（手描きの「65」の数字と、まぐろとサーモンの握り）と、サイト名「65banseki の技術ブログ」"/>
```

**なぜ** — トップページには `og:image` と `og:video` が1つずつあり、どちらも `https://` から始まる。`/posts` には `og:image` だけがあり、`og:video` はない。`og:video` を `app/page.tsx` にだけ書いたからだ。

`og:video:type`（`video/mp4`）と大きさも書いておくと、アプリは動画を取りに行く前に、自分が再生できる形式かを判断できる。

---

実装は以上です。静的検証、テストがオールグリーンならcommitしてpushしてください。

---

### うまくいかないとき

| 症状                                                                                                    | 原因と対処                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run og` で `Error loading image with src: http://localhost:3000/public/avatar.png. Failed 3 times` | `remotion.config.ts` の `Config.setPublicDir("./app/_assets")` がないか、ファイル名が違う。Remotion が既定の `public/` から `avatar.png` を探している |
| ビルドは通るのに、`og:image` が2つ出て、1つ目の `alt` が「サイト名を載せた画像」                        | `app/opengraph-image.tsx` が残っている。`git rm app/opengraph-image.tsx` で消す                                                                       |
| `og:image:alt` の `content` の最後が改行で終わり、`grep` の出力から `og:image:alt` の行が消える         | `opengraph-image.alt.txt` の末尾に改行がある。手順 9 の `printf '%s'` で書き直す                                                                      |
| `og:video` の `content` が `/og/top-v1.mp4` のまま                                                      | `videos` の `url` が相対 URL。手順 11 のように `SITE_URL` を付ける                                                                                    |
| `bun run og` の初回がなかなか終わらない                                                                 | Chrome Headless Shell（140 MB）をダウンロードしている。`Getting Headless Shell - 9.6 Mb/140.3 Mb` のような行が増えていれば進んでいる                  |
| PNG や MP4 の絵が、直したはずの部品と違う                                                               | `bun run og` を流し直していない。部品を直したら、コミットの前に必ず書き出す                                                                           |

ここに載っていないエラーが出たら、そのまま貼って聞いてほしい。

---

## 受け入れ条件

- [ ] `bun run og` で `app/opengraph-image.png` と `public/og/top-v1.mp4` ができる
- [ ] 手順 6 の `ffprobe` で、`codec_name=h264`、`width=1200`、`height=630`、`duration=4.000000` が出て、`codec_type=audio` が出ない
- [ ] `app/opengraph-image.png` を開くと、左にアイコン、右にサイト名とアドレスが見える
- [ ] `bun run og:dev` の画面で再生すると、アイコンが2回跳ねて元の位置に戻る
- [ ] 手順 7 のコマンドで「最初と最後のコマは同じ」と出る
- [ ] `app/opengraph-image.tsx` がなく、`app/opengraph-image.alt.txt` の末尾に改行がない
- [ ] `bun run b` のあと、`.next/server/app/index.html` に `og:image`・`og:image:alt`・`og:video`（`https://www.65banseki.dev/og/top-v1.mp4`）が1つずつ出る
- [ ] `.next/server/app/posts.html` に `og:image` と `og:image:alt` が出て、`og:video` は出ない
- [ ] 静的検証が通り、push している
- [ ] 公開後: `curl -sI -r 0-1 https://www.65banseki.dev/og/top-v1.mp4` が `206` と `content-type: video/mp4` を返す（ファイルの一部だけを求める要求に答えられるか。posts.design が `Accept-Ranges: bytes` を確かめるよう勧めている。未確認）
- [ ] 公開後: iPhone のメッセージで、自分あてにトップページの URL を送ると、プレビューにアイコンが出る。動画が再生されるかどうかも、この行に書き残す（未確認）
- [ ] 公開後: 設定 → アクセシビリティ → 動作 →「視差効果を減らす」を入れた iPhone でも、プレビューにアイコンが見える。動いたか止まったかを、この行に書き残す（未確認。プレビューは端末に残るので、変わらなければ別の会話に送り直す）

## この回で理解したこと

着手後に埋める。受け入れ条件とは別に、何が分かったかを残す。

- [ ] 動画の0コマ目を完成形にする理由を、誰の画面に何が届くかで説明できる
- [ ] `og:video` を付けても `og:image` を外せない理由を説明できる
- [ ] Remotion が同じ部品から静止画と動画を書き出せる理由を、「コマ番号の関数」という言葉で説明できる
- [ ] Next.js の `metadata` で、`images` の相対 URL は直るのに `videos` は直らないことと、それをどう確かめたかを説明できる
- [ ] 共有のプレビューで、サイトが決められることとアプリが決めることを分けて説明できる

## 参考

- [TN3156: Create rich previews for Messages](https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages)（Apple。`og:video` の自動再生、大きさの目安）
- [Open Graph video (og:video) in 2026](https://posts.design/blog/og-video)（posts.design、2026-12-02。アプリごとの対応、書き出しの形式）
- [The Open Graph protocol](https://ogp.me/)（同じ項目が複数あるときの優先、`secure_url`）
- [Remotion のドキュメント](https://www.remotion.dev/docs/)（`interpolate`、`staticFile`、`remotion still`・`remotion render`、`Config.setPublicDir`）
- [Remotion License FAQ](https://www.remotion.dev/docs/license/faq)
- [Chrome Headless Shell（Remotion）](https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell)
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/opengraph-image.md`（`opengraph-image.png` と `.alt.txt`）
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-metadata.md`（`openGraph.videos`、Merging）
- [Understanding SC 2.2.2: Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
- [Understanding SC 2.3.1: Three Flashes or Below Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
- [Understanding SC 2.3.3: Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- [Understanding SC 1.4.2: Audio Control](https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html)
- [Technique C39: Using the CSS prefers-reduced-motion query to prevent motion](https://www.w3.org/WAI/WCAG22/Techniques/css/C39)
- [@qiita/qiita-cli の README](https://github.com/increments/qiita-cli)（`--root`）
