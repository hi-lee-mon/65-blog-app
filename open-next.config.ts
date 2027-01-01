import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default {
  ...defineCloudflareConfig({
    // ビルドで作ったページを、Worker と一緒に配る静的ファイルとして置く
    incrementalCache: staticAssetsIncrementalCache,
    // 保存済みのページは、Next.js のサーバーを動かさずに返す
    enableCacheInterception: true,
  }),
  // 指定しないと `bun run build` を探すが、このリポジトリのスクリプト名は b
  buildCommand: "bun run b",
};
