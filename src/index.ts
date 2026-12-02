#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { loadConfig } from "./config.js";
import { createTodoistServer } from "./server.js";
import { TodoistClient } from "./todoist/client.js";

async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error(`[todoist-mcp] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
    return;
  }

  const client = new TodoistClient({
    token: config.token,
    baseUrl: config.baseUrl,
    timeoutMs: config.timeoutMs,
  });

  const server = createTodoistServer({ client, readOnly: config.readOnly });
  const transport = new StdioServerTransport();

  const shutdown = () => {
    void server.close().finally(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  await server.connect(transport);

  const mode = config.readOnly ? "read-only" : "read-write";
  console.error(`[todoist-mcp] running on stdio (${mode})`);
}

main().catch((error: unknown) => {
  console.error(`[todoist-mcp] fatal: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exit(1);
});
