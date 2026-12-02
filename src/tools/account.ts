import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { User } from "../todoist/types.js";
import { jsonResult } from "./shared.js";

export function registerAccountTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_get_user",
    {
      title: "Get Todoist user",
      description:
        "Return the authenticated Todoist user (id, name, email, plan). Useful for checking that the token works.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({}),
    },
    async () => jsonResult(await client.get<User>("/user")),
  );
}
