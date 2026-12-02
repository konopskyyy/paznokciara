import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { TodoistClient } from "../todoist/client.js";
import type { Comment } from "../todoist/types.js";
import { cursorSchema, idSchema, jsonResult, limitSchema, okResult } from "./shared.js";

const commentId = idSchema("comment");
const taskId = idSchema("task");
const projectId = idSchema("project");

export function registerCommentTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_list_comments",
    {
      title: "List Todoist comments",
      description:
        "List comments on one task OR one project. Provide exactly one of task_id or project_id. Returns a paginated page: { results, next_cursor }.",
      annotations: { readOnlyHint: true, openWorldHint: true },
      inputSchema: z.object({
        task_id: taskId.optional().describe("Comments on this task."),
        project_id: projectId.optional().describe("Comments on this project."),
        limit: limitSchema,
        cursor: cursorSchema,
      }),
    },
    async (args) => {
      if ((args.task_id === undefined) === (args.project_id === undefined)) {
        throw new Error("Provide exactly one of task_id or project_id.");
      }

      return jsonResult(
        await client.page<Comment>("/comments", {
          task_id: args.task_id,
          project_id: args.project_id,
          limit: args.limit,
          cursor: args.cursor,
        }),
      );
    },
  );
}

export function registerCommentWriteTools(server: McpServer, client: TodoistClient): void {
  server.registerTool(
    "todoist_create_comment",
    {
      title: "Add a Todoist comment",
      description: "Add a comment (note) to a task or to a project. Provide exactly one of task_id or project_id.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      inputSchema: z.object({
        content: z.string().min(1).describe("Comment text (Markdown supported)."),
        task_id: taskId.optional().describe("Attach the comment to this task."),
        project_id: projectId.optional().describe("Attach the comment to this project."),
      }),
    },
    async (args) => {
      if ((args.task_id === undefined) === (args.project_id === undefined)) {
        throw new Error("Provide exactly one of task_id or project_id.");
      }

      return jsonResult(await client.post<Comment>("/comments", args));
    },
  );

  server.registerTool(
    "todoist_update_comment",
    {
      title: "Update a Todoist comment",
      description: "Replace the text of an existing comment.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({
        comment_id: commentId,
        content: z.string().min(1).describe("New comment text."),
      }),
    },
    async ({ comment_id, content }) =>
      jsonResult(await client.post<Comment>(`/comments/${encodeURIComponent(comment_id)}`, { content })),
  );

  server.registerTool(
    "todoist_delete_comment",
    {
      title: "Delete a Todoist comment",
      description: "Permanently delete a comment. This cannot be undone.",
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      inputSchema: z.object({ comment_id: commentId }),
    },
    async ({ comment_id }) => {
      await client.delete(`/comments/${encodeURIComponent(comment_id)}`);
      return okResult("Comment deleted.", { comment_id });
    },
  );
}
