import { writeFileSync } from "node:fs";

const values = {};
for (const name of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BOT_PRIVATE_KEY"]) {
  if (!process.env[name]?.trim()) throw new Error(`Missing ${name}`);
  values[name] = process.env[name];
}
if (!values.BOT_PRIVATE_KEY.includes("-----BEGIN PRIVATE KEY-----")) {
  throw new Error("BOT_PRIVATE_KEY must be PKCS8 PEM");
}
for (const name of ["RESEND_API_KEY", "GITHUB_WEBHOOK_SECRET"]) {
  if (process.env.NOTIFICATIONS_ENABLED === "true" && !process.env[name]?.trim())
    throw new Error(`Missing ${name}`);
  if (process.env[name]?.trim()) values[name] = process.env[name];
}
const analyticsKeys = ["GA_MEASUREMENT_ID", "GA_API_SECRET"];
if (analyticsKeys.some((name) => process.env[name]?.trim())) {
  for (const name of analyticsKeys) {
    if (!process.env[name]?.trim()) throw new Error(`Missing ${name}`);
    values[name] = process.env[name].trim();
  }
}
values.GITHUB_PRIVATE_KEY = values.BOT_PRIVATE_KEY;
delete values.BOT_PRIVATE_KEY;
writeFileSync(new URL("../.deploy-secrets.json", import.meta.url), JSON.stringify(values), {
  mode: 0o600,
});
