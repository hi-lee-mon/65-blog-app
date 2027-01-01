import { findAnalyticsEnvProblems } from "../lib/findAnalyticsEnvProblems";

const problems = findAnalyticsEnvProblems(process.env);

if (problems.length > 0) {
  console.error(
    "解析用の値が正しくないので、デプロイを止めました。.env.cloudflare を見直してください",
  );
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
