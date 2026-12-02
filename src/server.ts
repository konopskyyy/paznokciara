import { McpServer } from "@modelcontextprotocol/server";
import type { TodoistClient } from "./todoist/client.js";
import { registerTools } from "./tools/index.js";

export const SERVER_NAME = "todoist-mcp";
export const SERVER_VERSION = "0.1.0";

const INSTRUCTIONS = `Todoist integration. Prefer these workflows:
- Find IDs first: call todoist_list_projects / todoist_list_sections / todoist_list_labels before creating tasks when the user names a project, section or label.
- Use todoist_filter_tasks for relative or natural-language queries ("today", "overdue", "this week", "p1 & @work"); use todoist_list_tasks for plain filters by project, section, parent or label.
- Todoist priority 1 is the HIGHEST priority (p1); 4 is the lowest.
- Due dates can be natural language via due_string (e.g. "tomorrow at 9am", "every Monday").
- Task content is Markdown; descriptions are Markdown as well.
- List tools are cursor-paginated ({ results, next_cursor }). Continue with the returned next_cursor until it is null.
- Destructive tools (delete_*) need an explicit user request; otherwise prefer completing or archiving.`;

export interface CreateTodoistServerOptions {
  client: TodoistClient;
  readOnly?: boolean;
}

export function createTodoistServer(options: CreateTodoistServerOptions): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: INSTRUCTIONS },
  );

  registerTools(server, options.client, { readOnly: options.readOnly ?? false });
  return server;
}
