import type { Metadata, ResolvingMetadata } from "next";
import { feedAlternateTypes, siteOpenGraph } from "../../lib/siteMetadata";
import { PageContainer } from "../_components/page-container";
import { PageHeader } from "../_components/page-header";
import { prose } from "../_components/style/prose";

// 方針を書き換えた日。ビルドした日ではないので、new Date() では作らない
const UPDATED_AT = "2026-12-01";
const DESCRIPTION = "このサイトが使うアクセス解析について、送る情報・送り先・目的を説明します。";

export async function generateMetadata(
  _props: PageProps<"/privacy">,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // openGraphを上書きすると親で指定したopengraph-imageを上書きしてしまうため、parentで参照
  const { openGraph } = await parent;
  return {
    title: "プライバシーポリシー",
    description: DESCRIPTION,
    alternates: { canonical: "/privacy", types: feedAlternateTypes },
    openGraph: {
      ...siteOpenGraph,
      type: "website",
      description: DESCRIPTION,
      url: "/privacy",
      images: openGraph?.images,
    },
  };
}

export default function Page() {
  return (
    <PageContainer>
      <PageHeader parents={[{ href: "/", label: "ホーム" }]} title="プライバシーポリシー" />
      <div className={prose}>
        <p>
          このサイトは、どの記事がどれだけ読まれているかを知るために、2つのアクセス解析サービスを使っています。ページを開くと、閲覧に関する情報がそれぞれのサービスへ送られます。このページでは、何を、どこへ、何のために送っているかを説明します。
        </p>

        <h2>送り先と送る情報</h2>

        <h3>Cloudflare Web Analytics</h3>
        <ul>
          <li>
            送り先: Cloudflare, Inc.（<code>cloudflareinsights.com</code>）
          </li>
          <li>
            送る情報: 開いたページの
            URL、どのサイトから来たか、ブラウザ・OS・端末の種類、国、ページの表示にかかった時間やメモリの使用量などの性能の数値
          </li>
          <li>
            URL の <code>?</code> から後ろは記録されません
          </li>
          <li>
            詳しい説明:{" "}
            <a href="https://www.cloudflare.com/web-analytics/">
              Cloudflare Web Analytics の紹介ページ
            </a>
            （英語）
          </li>
        </ul>

        <h3>Umami Cloud</h3>
        <ul>
          <li>
            送り先: Umami Software, Inc.（<code>gateway.umami.is</code>）
          </li>
          <li>
            送る情報: 開いたページの URL
            と題名、どのサイトから来たか、画面の大きさ、ブラウザの言語、ブラウザ・OS・端末の種類、国・地域・都市、タグ一覧でタグを押したことと、そのタグの名前
          </li>
          <li>
            詳しい説明: <a href="https://umami.is/privacy">Umami のプライバシーポリシー</a>
            （英語）
          </li>
        </ul>

        <h2>使う目的</h2>
        <p>
          どの記事がよく読まれているか、Zenn や Qiita
          など、どのサイトから来た人が多いかを知り、次に書く記事の参考にするためです。広告には使いません。
        </p>

        <h2>Cookie は使いません</h2>
        <p>
          どちらのサービスも Cookie を使いません。Cloudflare は、Cookie も localStorage
          も使わないと説明しています。
        </p>
        <p>
          Umami は Cookie の代わりに、IP
          アドレスとブラウザの情報などから作った値で、同じ人の訪問をまとめて数えます。IP
          アドレスそのものは保存しないと説明しています。
        </p>

        <h2>送らないようにする方法</h2>
        <p>
          ブラウザの拡張機能などで、<code>static.cloudflareinsights.com</code> と{" "}
          <code>cloud.umami.is</code>{" "}
          からの読み込みを止めると、どちらにも何も送られません。JavaScript
          を切った場合も送られません。
        </p>

        <h2>このページの更新</h2>
        <p>使うサービスや送る情報が変わったら、このページを書き直します。</p>
        <p>
          最終更新日: <time dateTime={UPDATED_AT}>{UPDATED_AT}</time>
        </p>
      </div>
    </PageContainer>
  );
}
