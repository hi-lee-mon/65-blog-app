const RULES = [
  {
    name: "CF_WEB_ANALYTICS_TOKEN",
    pattern: /^[0-9a-f]{32}$/,
    hint: "Cloudflare の Web Analytics → Manage site に出るスクリプトの token（32桁の英数字）を入れる。API トークンは入れない",
  },
  {
    name: "UMAMI_WEBSITE_ID",
    pattern: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
    hint: "Umami のサイトの設定にある Website ID を入れる",
  },
];

// 取り違えた秘密の値がログに残るので、報告に値そのものは入れない
export function findAnalyticsEnvProblems(env: Record<string, string | undefined>) {
  return RULES.flatMap(({ name, pattern, hint }) => {
    const value = env[name];
    if (!value) return [`${name} がありません。${hint}`];
    if (!pattern.test(value)) return [`${name} の形が違います。${hint}`];
    return [];
  });
}
