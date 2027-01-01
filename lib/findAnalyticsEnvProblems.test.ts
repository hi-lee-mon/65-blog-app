import { describe, expect, test } from "vitest";
import { findAnalyticsEnvProblems } from "./findAnalyticsEnvProblems";

const VALID = {
  CF_WEB_ANALYTICS_TOKEN: "0123456789abcdef0123456789abcdef",
  UMAMI_WEBSITE_ID: "01234567-89ab-4cde-8f01-23456789abcd",
};

describe("解析用の環境変数の検査", () => {
  test("2つとも正しい形なら、問題は見つからない", () => {
    expect(findAnalyticsEnvProblems(VALID)).toEqual([]);
  });

  test("値がどちらもないと、両方の名前が報告される", () => {
    const problems = findAnalyticsEnvProblems({});

    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("CF_WEB_ANALYTICS_TOKEN がありません");
    expect(problems[1]).toContain("UMAMI_WEBSITE_ID がありません");
  });

  test.each([
    ["ユーザーの API トークン", `cfut_${"a".repeat(48)}`],
    ["アカウントの API トークン", `cfat_${"a".repeat(48)}`],
    ["接頭辞のない古い形の API トークン", "A".repeat(40)],
    ["Umami の番号", VALID.UMAMI_WEBSITE_ID],
    ["末尾に空白が付いた値", `${VALID.CF_WEB_ANALYTICS_TOKEN} `],
  ])("CF_WEB_ANALYTICS_TOKEN に%sが入っていると報告される", (_, value) => {
    const problems = findAnalyticsEnvProblems({ ...VALID, CF_WEB_ANALYTICS_TOKEN: value });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("CF_WEB_ANALYTICS_TOKEN の形が違います");
  });

  test("UMAMI_WEBSITE_ID に別の値が入っていると報告される", () => {
    const problems = findAnalyticsEnvProblems({
      ...VALID,
      UMAMI_WEBSITE_ID: VALID.CF_WEB_ANALYTICS_TOKEN,
    });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("UMAMI_WEBSITE_ID の形が違います");
  });

  test("報告には、入っていた値そのものが出ない", () => {
    const secret = `cfut_${"a".repeat(48)}`;
    const problems = findAnalyticsEnvProblems({
      CF_WEB_ANALYTICS_TOKEN: secret,
      UMAMI_WEBSITE_ID: secret,
    });

    expect(problems.join("\n")).not.toContain(secret);
  });
});
