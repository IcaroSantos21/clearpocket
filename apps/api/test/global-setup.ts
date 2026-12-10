import { execFileSync } from "node:child_process";
import { testDatabaseUrl } from "./database-url";

export default function setup() {
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: "inherit",
  });
}
