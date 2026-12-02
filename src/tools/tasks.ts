import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { CompletedTask, ProductivityStats, Task } from "../todoist/types.js";
import {
  cursorSchema,
  deadlineSchema,
  dueFields,
  idSchema,
  jsonResult,
  limitSchema,
  okResult,
  prioritySchema,
} from "./shared.js";

const taskId = idSchema("task");
const projectId = idSchema("project");
const sectionId = idSchema("section");

const listTaskFilters = {
  project_id: projectId.optional().describe("Only return tasks from this project."),
  section_id: sectionId.optional().describe("Only return tasks from this section."),
  parent_id: taskId.optional().describe("Only return subtasks of this task."),
  label: z.string().min(1).optional().describe("Only return tasks with this label name."),
  ids: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe("Fetch specific tasks by ID (sent as a comma-separated list)."),
  limit: limitSchema,
  cursor: cursorSchema,
};

export function registerTaskTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_list_tasks",
    {
      title: "List Todoist tasks",
      description:
        "List active (not completed) Todoist tasks, optionally narrowed by project, section, parent task, label or explicit IDs. Returns a paginated page: { results, next_cursor }.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object(listTaskFilters),
    },
    async (args) => jsonResult(await client.page<Task>("/tasks", args)),
  );

  server.registerTool(
    "todoist_get_task",
    {
      title: "Get a Todoist task",
      description: "Fetch a single active task by its ID.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({ task_id: taskId }),
    },
    async ({ task_id }) => jsonResult(await client.get<Task>(`/tasks/${encodeURIComponent(task_id)}`)),
  );

  server.registerTool(
    "todoist_filter_tasks",
    {
      title: "Filter Todoist tasks",
      description:
        'Run a Todoist filter query and return matching active tasks. Examples: "today", "overdue", "7 days", "p1 & @work", "##Shopping". Returns a paginated page: { results, next_cursor }.',
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        query: z.string().min(1).describe("Todoist filter query, e.g. \"today & @work\"."),
        lang: z
          .string()
          .min(2)
          .optional()
          .describe('Language of the filter query when it differs from the account language, e.g. "en".'),
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) =>
      jsonResult(
        await client.page<Task>("/tasks/filter", {
          query: args.query,
          ...(args.lang === undefined ? {} : { lang: args.lang }),
          ...(args.limit === undefined ? {} : { limit: args.limit }),
          ...(args.cursor === undefined ? {} : { cursor: args.cursor }),
        }),
      ),
  );

  server.registerTool(
    "todoist_list_completed_tasks",
    {
      title: "List completed Todoist tasks",
      description:
        "List tasks completed within a date range, filtered by completion date. `since` is inclusive and `until` is exclusive; both are RFC 3339 timestamps.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        since: z.string().min(1).describe("Start of the range, inclusive (RFC 3339), e.g. 2026-12-01T00:00:00Z."),
        until: z.string().min(1).describe("End of the range, exclusive (RFC 3339), e.g. 2026-12-08T00:00:00Z."),
        workspace_id: z.number().int().optional().describe("Limit to a workspace."),
        project_id: projectId.optional().describe("Limit to a project."),
        section_id: sectionId.optional().describe("Limit to a section."),
        parent_id: taskId.optional().describe("Limit to subtasks of a task."),
        filter_query: z.string().min(1).optional().describe("Additional Todoist filter query."),
        filter_lang: z.string().min(2).optional().describe("Language code for filter_query."),
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) =>
      jsonResult(
        await client.page<CompletedTask>("/tasks/completed/by_completion_date", {
          since: args.since,
          until: args.until,
          ...(args.workspace_id === undefined ? {} : { workspace_id: args.workspace_id }),
          ...(args.project_id === undefined ? {} : { project_id: args.project_id }),
          ...(args.section_id === undefined ? {} : { section_id: args.section_id }),
          ...(args.parent_id === undefined ? {} : { parent_id: args.parent_id }),
          ...(args.filter_query === undefined ? {} : { filter_query: args.filter_query }),
          ...(args.filter_lang === undefined ? {} : { filter_lang: args.filter_lang }),
          ...(args.limit === undefined ? {} : { limit: args.limit }),
          ...(args.cursor === undefined ? {} : { cursor: args.cursor }),
        }),
      ),
  );

  server.registerTool(
    "todoist_get_productivity_stats",
    {
      title: "Get Todoist productivity stats",
      description: "Return completion statistics for the authenticated Todoist user.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({}),
    },
    async () => jsonResult(await client.get<ProductivityStats>("/tasks/completed/stats")),
  );
}

export function registerTaskWriteTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_create_task",
    {
      title: "Create a Todoist task",
      description:
        "Create a task. Omit project_id to add it to the Inbox. Dates can be given with due_string (natural language, recommended) or due_date/due_datetime.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        content: z.string().min(1).describe("Task title. May contain Markdown and @label / #project syntax."),
        description: z.string().optional().describe("Task description (Markdown supported)."),
        project_id: projectId.optional().describe("Project to add the task to. Omit for the Inbox."),
        section_id: sectionId.optional().describe("Section to add the task to."),
        parent_id: taskId.optional().describe("Parent task ID to create a subtask."),
        labels: z.array(z.string()).optional().describe("Label names to attach."),
        priority: prioritySchema,
        ...dueFields,
        deadline_date: deadlineSchema,
        duration: z
          .number()
          .int()
          .positive()
          .optional()
          .describe("Task duration as a positive number of minutes or days."),
        duration_unit: z.enum(["minute", "day"]).optional().describe("Unit for `duration`."),
        assignee_id: z.string().min(1).optional().describe("User ID to assign the task to."),
      }),
    },
    async (args) => jsonResult(await client.post<Task>("/tasks", args)),
  );

  server.registerTool(
    "todoist_update_task",
    {
      title: "Update a Todoist task",
      description:
        "Update fields of an existing task. Omitted fields are left unchanged. Passing labels replaces the full label list; passing deadline_date null clears the deadline.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        task_id: taskId,
        content: z.string().min(1).optional().describe("New task title."),
        description: z.string().optional().describe("New task description."),
        labels: z
          .array(z.string())
          .optional()
          .describe("Replacement label list. Send an empty array to remove all labels."),
        priority: prioritySchema,
        ...dueFields,
        deadline_date: deadlineSchema,
        duration: z.number().int().positive().optional().describe("New duration value."),
        duration_unit: z.enum(["minute", "day"]).optional().describe("Unit for `duration`."),
        assignee_id: z.string().min(1).nullable().optional().describe("User ID to assign; null to unassign."),
        is_collapsed: z.boolean().optional().describe("Collapsed state in the UI."),
      }),
    },
    async ({ task_id, ...body }) =>
      jsonResult(await client.post<Task>(`/tasks/${encodeURIComponent(task_id)}`, body)),
  );

  server.registerTool(
    "todoist_move_task",
    {
      title: "Move a Todoist task",
      description:
        "Move a task to another project, section or parent task. Provide at least one destination field. Pass null to clear section_id or parent_id.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        task_id: taskId,
        project_id: projectId.nullable().optional().describe("Destination project ID (null moves it to the Inbox)."),
        section_id: sectionId.nullable().optional().describe("Destination section ID, or null to remove it from a section."),
        parent_id: taskId.nullable().optional().describe("Destination parent task ID, or null to make it top-level."),
      }),
    },
    async (args) => {
      if (!hasDefinedValue(args, ["project_id", "section_id", "parent_id"])) {
        throw new Error("Provide at least one of project_id, section_id or parent_id.");
      }

      const { task_id, ...body } = args;
      return jsonResult(await client.post<Task>(`/tasks/${encodeURIComponent(task_id)}/move`, body));
    },
  );

  server.registerTool(
    "todoist_quick_add_task",
    {
      title: "Quick-add a Todoist task",
      description:
        'Create a task from natural language using Todoist Quick Add. Example: "Buy milk tomorrow #Shopping @errands p1". Supports dates, projects, labels, priorities, assignees and reminders.',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        text: z.string().min(1).describe("Quick Add text, e.g. \"Meeting tomorrow at 2pm #Work @calls p2\"."),
        note: z.string().optional().describe("Note added as a comment on the new task."),
        reminder: z
          .string()
          .optional()
          .describe('Natural-language reminder, e.g. "tomorrow at 9am". Ignored without reminder support.'),
        auto_reminder: z.boolean().optional().describe("Add the user's default reminder."),
        meta: z.boolean().optional().describe("Include parsed metadata in the response."),
      }),
    },
    async (args) => jsonResult(await client.post<Task>("/tasks/quick", args)),
  );

  server.registerTool(
    "todoist_complete_task",
    {
      title: "Complete a Todoist task",
      description:
        "Close a task. Regular tasks are completed; recurring tasks are rescheduled to their next occurrence.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ task_id: taskId }),
    },
    async ({ task_id }) => {
      await client.post<void>(`/tasks/${encodeURIComponent(task_id)}/close`);
      return okResult("Task closed.", { task_id });
    },
  );

  server.registerTool(
    "todoist_reopen_task",
    {
      title: "Reopen a Todoist task",
      description: "Reopen a previously completed task.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ task_id: taskId }),
    },
    async ({ task_id }) => {
      await client.post<void>(`/tasks/${encodeURIComponent(task_id)}/reopen`);
      return okResult("Task reopened.", { task_id });
    },
  );

  server.registerTool(
    "todoist_delete_task",
    {
      title: "Delete a Todoist task",
      description: "Permanently delete a task. This cannot be undone; prefer todoist_complete_task for finished work.",
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ task_id: taskId }),
    },
    async ({ task_id }) => {
      await client.delete(`/tasks/${encodeURIComponent(task_id)}`);
      return okResult("Task deleted.", { task_id });
    },
  );
}

function hasDefinedValue(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] !== undefined);
}
