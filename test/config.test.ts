import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { defaultTokenPath, loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  let home: string;

  before(() => {
    home = mkdtempSync(join(tmpdir(), "todoist-mcp-config-"));
  });

  after(() => {
    rmSync(home, { recursive: true, force: true });
  });

  it("prefers the environment token", () => {
    const config = loadConfig({ HOME: home, TODOIST_API_TOKEN: "  env-token  " });
    assert.equal(config.token, "env-token");
    assert.equal(config.baseUrl, "https://api.todoist.com/api/v1");
    assert.equal(config.timeoutMs, 30_000);
    assert.equal(config.readOnly, false);
  });

  it("reads the token from the default config file", () => {
    const path = defaultTokenPath({ HOME: home });
    mkdirSync(join(home, ".config", "todoist-mcp"), { recursive: true });
    writeFileSync(path, "file-token\n", { mode: 0o600 });

    const config = loadConfig({ HOME: home });
    assert.equal(config.token, "file-token");
  });

  it("reads an explicit token file", () => {
    const path = join(home, "custom-token");
    writeFileSync(path, "custom-token-value\n");

    const config = loadConfig({ HOME: home, TODOIST_API_TOKEN_FILE: path });
    assert.equal(config.token, "custom-token-value");
  });

  it("fails with a helpful message when no token exists", () => {
    assert.throws(
      () => loadConfig({ HOME: join(home, "empty") }),
      /No Todoist API token found.*TODOIST_API_TOKEN/,
    );
  });

  it("parses overrides", () => {
    const config = loadConfig({
      HOME: home,
      TODOIST_API_TOKEN: "token",
      TODOIST_API_BASE_URL: "http://localhost:1234/api/v1/",
      TODOIST_TIMEOUT_MS: "5000",
      TODOIST_READ_ONLY: "yes",
    });

    assert.equal(config.baseUrl, "http://localhost:1234/api/v1");
    assert.equal(config.timeoutMs, 5000);
    assert.equal(config.readOnly, true);
  });

  it("rejects invalid numbers and URLs", () => {
    assert.throws(() => loadConfig({ HOME: home, TODOIST_API_TOKEN: "t", TODOIST_TIMEOUT_MS: "0" }));
    assert.throws(() => loadConfig({ HOME: home, TODOIST_API_TOKEN: "t", TODOIST_API_BASE_URL: "nie-url" }));
  });
});
