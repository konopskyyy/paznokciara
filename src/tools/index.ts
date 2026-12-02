import type { McpServer } from "@modelcontextprotocol/server";
import type { TodoistClient } from "../todoist/client.js";
import { registerAccountTools } from "./account.js";
import { registerCommentTools, registerCommentWriteTools } from "./comments.js";
import { registerLabelTools, registerLabelWriteTools } from "./labels.js";
import { registerProjectTools, registerProjectWriteTools } from "./projects.js";
import { registerSectionTools, registerSectionWriteTools } from "./sections.js";
import { registerTaskTools, registerTaskWriteTools } from "./tasks.js";

export interface RegisterToolsOptions {
  readOnly?: boolean;
}

export function registerTools(
  server: McpServer,
  client: TodoistClient,
  options: RegisterToolsOptions = {},
): void {
  registerAccountTools(server, client);
  registerTaskTools(server, client);
  registerProjectTools(server, client);
  registerSectionTools(server, client);
  registerLabelTools(server, client);
  registerCommentTools(server, client);

  if (options.readOnly) return;

  registerTaskWriteTools(server, client);
  registerProjectWriteTools(server, client);
  registerSectionWriteTools(server, client);
  registerLabelWriteTools(server, client);
  registerCommentWriteTools(server, client);
}
