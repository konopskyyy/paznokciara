import type { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

export function jsonResult(data: unknown): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function okResult(message: string, data: Record<string, unknown> = {}): CallToolResult {
  return jsonResult({ ok: true, message, ...data });
}

export const idSchema = (resource: string) =>
  z.string().min(1).describe(`Todoist ${resource} ID (opaque string).`);

export const cursorSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Opaque pagination cursor taken from a previous response's next_cursor. Omit it to fetch the first page.",
  );

export const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Maximum number of items in this page (1-200). Todoist defaults to 50.");

export const colorSchema = z
  .string()
  .optional()
  .describe(
    'Todoist color name, e.g. "berry_red", "blue", "olive_green", "charcoal", or a numeric color ID.',
  );

export const viewStyleSchema = z.enum(["list", "board", "calendar", "table"]).optional();

/** Fields shared by create/update task tools. */
export const dueFields = {
  due_string: z
    .string()
    .min(1)
    .optional()
    .describe('Natural-language due date, e.g. "tomorrow at 9am", "every Monday", "next week".'),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
    .optional()
    .describe("Due date in YYYY-MM-DD format (no time)."),
  due_datetime: z
    .string()
    .optional()
    .describe('Due date and time in RFC 3339 format, e.g. "2026-12-03T09:00:00Z".'),
  due_lang: z
    .string()
    .min(2)
    .optional()
    .describe('Language code used to parse due_string, e.g. "en" or "pl".'),
};

export const prioritySchema = z
  .number()
  .int()
  .min(1)
  .max(4)
  .optional()
  .describe("Priority from 1 (highest, p1) to 4 (lowest, p4). Todoist's API treats 1 as highest.");

export const deadlineSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .nullable()
  .optional()
  .describe("Deadline in YYYY-MM-DD format. Pass null to clear an existing deadline.");
