// PostToolUse hook: format the file Claude just edited with the project's Prettier.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";
import process from "node:process";

const input = JSON.parse(readFileSync(0, "utf8"));
const file = input.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR;
const prettier = root && join(root, "node_modules/prettier/bin/prettier.cjs");

if (file && prettier && existsSync(file) && existsSync(prettier)) {
  const path = relative(realpathSync(root), realpathSync(file));
  if (path !== ".." && !path.startsWith(`..${sep}`)) {
    try {
      // --ignore-unknown and .prettierignore make unsupported or ignored files a no-op.
      execFileSync(process.execPath, [prettier, "--write", "--ignore-unknown", path], {
        cwd: root,
        stdio: ["ignore", "ignore", "pipe"],
      });
    } catch (error) {
      process.stderr.write(`Prettier failed on ${path}:\n${error.stderr}`);
      process.exit(2);
    }
  }
}
