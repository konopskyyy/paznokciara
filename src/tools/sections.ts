import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { Section } from "../todoist/types.js";
import { cursorSchema, idSchema, jsonResult, limitSchema, okResult } from "./shared.js";

const sectionId = idSchema("section");
const projectId = idSchema("project");

export function registerSectionTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_list_sections",
    {
      title: "List Todoist sections",
      description:
        "List active sections, optionally limited to one project. Returns a paginated page: { results, next_cursor }.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        project_id: projectId.optional().describe("Only return sections from this project."),
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) => jsonResult(await client.page<Section>("/sections", args)),
  );
}

export function registerSectionWriteTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_create_section",
    {
      title: "Create a Todoist section",
      description: "Create a section inside a project.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        name: z.string().min(1).describe("Section name."),
        project_id: projectId.describe("Project that will contain the section."),
        description: z.string().optional().describe("Section description."),
        order: z.number().int().optional().describe("Position of the section in the project."),
      }),
    },
    async (args) => jsonResult(await client.post<Section>("/sections", args)),
  );

  server.registerTool(
    "todoist_update_section",
    {
      title: "Update a Todoist section",
      description: "Rename or reorder a section. Omitted fields are left unchanged.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        section_id: sectionId,
        name: z.string().min(1).optional().describe("New section name."),
        description: z.string().optional().describe("New section description."),
        section_order: z.number().int().optional().describe("New position in the project."),
        is_collapsed: z.boolean().optional().describe("Collapsed state in the UI."),
      }),
    },
    async ({ section_id, ...body }) =>
      jsonResult(await client.post<Section>(`/sections/${encodeURIComponent(section_id)}`, body)),
  );

  server.registerTool(
    "todoist_delete_section",
    {
      title: "Delete a Todoist section",
      description:
        "Delete a section. Tasks inside it are not deleted by Todoist; they move out of the section. This cannot be undone.",
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ section_id: sectionId }),
    },
    async ({ section_id }) => {
      await client.delete(`/sections/${encodeURIComponent(section_id)}`);
      return okResult("Section deleted.", { section_id });
    },
  );
}
