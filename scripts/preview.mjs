import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

if (process.env.RENDER && existsSync(".output/server/index.mjs")) {
  await import("../.output/server/index.mjs");
} else {
  const args = process.argv.slice(2);
  const result = spawnSync("npx", ["vite", "preview", ...args], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  process.exit(result.status ?? 0);
}
