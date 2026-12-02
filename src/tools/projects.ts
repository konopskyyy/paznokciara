import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { Project } from "../todoist/types.js";
import {
  colorSchema,
  cursorSchema,
  idSchema,
  jsonResult,
  limitSchema,
  okResult,
  viewStyleSchema,
} from "./shared.js";

const projectId = idSchema("project");

export function registerProjectTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_list_projects",
    {
      title: "List Todoist projects",
      description:
        "List active projects. Returns a paginated page: { results, next_cursor }. Use the returned IDs for task and section tools.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) => jsonResult(await client.page<Project>("/projects", args)),
  );

  server.registerTool(
    "todoist_get_project",
    {
      title: "Get a Todoist project",
      description: "Fetch a single project by ID.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({ project_id: projectId }),
    },
    async ({ project_id }) =>
      jsonResult(await client.get<Project>(`/projects/${encodeURIComponent(project_id)}`)),
  );
}

export function registerProjectWriteTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_create_project",
    {
      title: "Create a Todoist project",
      description: "Create a project or a sub-project (via parent_id).",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        name: z.string().min(1).describe("Project name."),
        description: z.string().optional().describe("Project description."),
        parent_id: projectId.optional().describe("Parent project ID to create a sub-project."),
        color: colorSchema,
        icon: z.string().optional().describe('Project icon name, e.g. "lightbulb", "folder", "star".'),
        is_favorite: z.boolean().optional().describe("Mark the project as a favorite."),
        view_style: viewStyleSchema,
        workspace_id: z.number().int().optional().describe("Workspace ID to create a workspace project."),
      }),
    },
    async (args) => jsonResult(await client.post<Project>("/projects", args)),
  );

  server.registerTool(
    "todoist_update_project",
    {
      title: "Update a Todoist project",
      description: "Update project fields. Omitted fields are left unchanged.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        project_id: projectId,
        name: z.string().min(1).optional().describe("New project name."),
        description: z.string().optional().describe("New project description."),
        color: colorSchema,
        icon: z.string().nullable().optional().describe("New icon name; null resets to the default."),
        is_favorite: z.boolean().optional().describe("Favorite state."),
        view_style: viewStyleSchema,
      }),
    },
    async ({ project_id, ...body }) =>
      jsonResult(await client.post<Project>(`/projects/${encodeURIComponent(project_id)}`, body)),
  );

  server.registerTool(
    "todoist_archive_project",
    {
      title: "Archive a Todoist project",
      description: "Archive a project without deleting its tasks.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ project_id: projectId }),
    },
    async ({ project_id }) => {
      await client.post<void>(`/projects/${encodeURIComponent(project_id)}/archive`);
      return okResult("Project archived.", { project_id });
    },
  );

  server.registerTool(
    "todoist_unarchive_project",
    {
      title: "Unarchive a Todoist project",
      description: "Restore an archived project.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ project_id: projectId }),
    },
    async ({ project_id }) => {
      await client.post<void>(`/projects/${encodeURIComponent(project_id)}/unarchive`);
      return okResult("Project unarchived.", { project_id });
    },
  );

  server.registerTool(
    "todoist_delete_project",
    {
      title: "Delete a Todoist project",
      description:
        "Permanently delete a project and all of its tasks. This cannot be undone; prefer todoist_archive_project unless deletion was explicitly requested.",
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ project_id: projectId }),
    },
    async ({ project_id }) => {
      await client.delete(`/projects/${encodeURIComponent(project_id)}`);
      return okResult("Project deleted.", { project_id });
    },
  );
}
