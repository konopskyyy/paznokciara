import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { Label } from "../todoist/types.js";
import { colorSchema, cursorSchema, idSchema, jsonResult, limitSchema, okResult } from "./shared.js";

const labelId = idSchema("label");

export function registerLabelTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_list_labels",
    {
      title: "List Todoist labels",
      description: "List all labels in the account. Returns a paginated page: { results, next_cursor }.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) => jsonResult(await client.page<Label>("/labels", args)),
  );
}

export function registerLabelWriteTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_create_label",
    {
      title: "Create a Todoist label",
      description: "Create a new personal label.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        name: z.string().min(1).describe("Label name (without the leading @)."),
        color: colorSchema,
        is_favorite: z.boolean().optional().describe("Mark the label as a favorite."),
        order: z.number().int().optional().describe("Position in the label list."),
      }),
    },
    async (args) => jsonResult(await client.post<Label>("/labels", args)),
  );

  server.registerTool(
    "todoist_update_label",
    {
      title: "Update a Todoist label",
      description: "Rename, recolor or reorder a label. Omitted fields are left unchanged.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        label_id: labelId,
        name: z.string().min(1).optional().describe("New label name."),
        color: colorSchema,
        is_favorite: z.boolean().optional().describe("Favorite state."),
        order: z.number().int().optional().describe("New position in the label list."),
      }),
    },
    async ({ label_id, ...body }) =>
      jsonResult(await client.post<Label>(`/labels/${encodeURIComponent(label_id)}`, body)),
  );

  server.registerTool(
    "todoist_delete_label",
    {
      title: "Delete a Todoist label",
      description: "Delete a label. It is removed from all tasks. This cannot be undone.",
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ label_id: labelId }),
    },
    async ({ label_id }) => {
      await client.delete(`/labels/${encodeURIComponent(label_id)}`);
      return okResult("Label deleted.", { label_id });
    },
  );
}
