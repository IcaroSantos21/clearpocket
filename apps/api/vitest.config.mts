import { config } from "dotenv";
import { defineConfig } from "vitest/config";

config({ path: "../../.env", quiet: true });

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    env: { LOG_LEVEL: "silent" },
    globalSetup: "./test/global-setup.ts",
    // Test files share one database.
    fileParallelism: false,
  },
});
