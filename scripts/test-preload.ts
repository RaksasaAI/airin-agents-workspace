// Loaded before every `bun test` run from the repository root (bunfig.toml).
// Without AIRIN_CONFIG_DIR the server, workers and core code fall back to
// ~/.airin, the developer's real data directory, so a test that forgot to set
// it wrote config.ini and channel claims there. Every run gets its own empty
// directory instead; tests that set their own value still win, and tests that
// "restore" the variable restore this one.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const configDir = mkdtempSync(join(tmpdir(), "airin-test-config-"));

process.env.AIRIN_CONFIG_DIR = configDir;

process.on("exit", () => {
  rmSync(configDir, { force: true, recursive: true });
});
