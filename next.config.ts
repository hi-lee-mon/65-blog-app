import type { NextConfig } from "next";
import { createPostListReader } from "./lib/createPostListReader";

const CONTENT_SECURITY_POLICY =
  "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

// 一覧のどれとも一致しない1区切りの文字列に一致する
function noneOf(names: string[]) {
  return `((?!(?:${names.join("|")})$)[^/]+)`;
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // next build の型検査は `typescript` パッケージ（markuplint のため TS 6）を使ってしまう。
  // 型検査は build スクリプトで tsrs に任せるので、ここではignoreする
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    turbopackRustReactCompiler: true, // https://nextjs.org/blog/next-16-3
    useOffline: true, // https://nextjs.org/blog/next-16-3
  },
  cacheLife: {
    // 原稿（content/）だけから作る結果は、デプロイしないと変わらない。
    // デプロイすれば前の結果は使われないので、時間では作り直さない
    content: { revalidate: Infinity, expire: Infinity },
  },
  async redirects() {
    //
    return [
      {
        source: "/:path*", // 全てのパスを対象にする
        has: [{ type: "host", value: "65-blog-app\\.vercel\\.app" }], // host名が左記のときだけ発動
        destination: "https://www.65banseki.dev/:path*",
        permanent: true, // 308（恒久的な転送）にする
      },
      // VercelからCloudflareへ移行するためにrewrites設定
      {
        source: "/:path*",
        has: [{ type: "host", value: "65banseki\\.dev" }],
        destination: "https://www.65banseki.dev/:path*",
        permanent: true,
      },
    ];
  },
  // VercelからCloudflareへ移行するためにrewrites設定
  async rewrites() {
    // 開発サーバーは起動時に一度しか読まないので、書き足した記事が 404 になってしまう
    if (process.env.NODE_ENV === "development") return [];

    const { getAllSlugs, getAllTags } = createPostListReader("content");
    const [slugs, tags] = await Promise.all([getAllSlugs(), getAllTags()]);
    return {
      // Cloudflare Workers では、ビルドで作っていないページを描画できない。
      // 原稿にない記事とタグは描画させず、ビルドで作った 404 ページを返す
      beforeFiles: [
        { source: `/posts/:slug${noneOf(slugs)}`, destination: "/_not-found" },
        { source: `/tags/:tag${noneOf(tags)}`, destination: "/_not-found" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }],
      },
    ];
  },
};

export default nextConfig;
