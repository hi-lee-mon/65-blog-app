import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // 既定の範囲だと、Playwright で動かす e2e/*.spec.ts まで拾ってしまう
    include: ["lib/**/*.test.ts"],
  },
});
