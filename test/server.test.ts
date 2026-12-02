import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { createTodoistServer } from "../src/server.js";
import { TodoistClient } from "../src/todoist/client.js";
import { startMockApi, type MockApi } from "./helpers.js";

const task = {
  id: "t1",
  content: "Buy milk",
  description: "",
  project_id: "p1",
  section_id: null,
  parent_id: null,
  labels: ["errands"],
  priority: 1,
  due: null,
  deadline: null,
  duration: null,
};

describe("todoist MCP server", () => {
  let api: MockApi;
  let client: Client;
  let server: ReturnType<typeof createTodoistServer>;
  let readOnlyClient: Client;
  let readOnlyServer: ReturnType<typeof createTodoistServer>;

  before(async () => {
    api = await startMockApi((request) => {
      const path = request.url.pathname;

      if (path === "/api/v1/tasks" && request.method === "GET") {
        return { body: { results: [task], next_cursor: "next-page" } };
      }

      if (path === "/api/v1/tasks" && request.method === "POST") {
        return { body: { ...task, ...(request.body as object) } };
      }

      if (path === "/api/v1/user") {
        return { body: { id: "u1", email: "user@example.com" } };
      }

      return { status: 404, body: { error: "Not found" } };
    });

    const todoist = new TodoistClient({
      token: "test-token",
      baseUrl: `${api.origin}/api/v1`,
    });

    server = createTodoistServer({ client: todoist });
    client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

    readOnlyServer = createTodoistServer({ client: todoist, readOnly: true });
    readOnlyClient = new Client({ name: "test-client-ro", version: "1.0.0" });
    const [roClientTransport, roServerTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      readOnlyClient.connect(roClientTransport),
      readOnlyServer.connect(roServerTransport),
    ]);
  });

  after(async () => {
    await client.close();
    await server.close();
    await readOnlyClient.close();
    await readOnlyServer.close();
    await api.close();
  });

  it("exposes read and write tools", async () => {
    const { tools } = await client.listTools();
    const names = tools.map((tool) => tool.name);

    assert.ok(names.includes("todoist_list_tasks"));
    assert.ok(names.includes("todoist_create_task"));
    assert.ok(names.includes("todoist_delete_task"));
    assert.ok(names.includes("todoist_get_user"));
  });

  it("hides write tools in read-only mode", async () => {
    const { tools } = await readOnlyClient.listTools();
    const names = tools.map((tool) => tool.name);

    assert.ok(names.includes("todoist_list_tasks"));
    assert.ok(names.includes("todoist_filter_tasks"));
    assert.ok(!names.includes("todoist_create_task"));
    assert.ok(!names.includes("todoist_delete_task"));
    assert.ok(!names.includes("todoist_delete_project"));
  });

  it("calls list_tasks against the Todoist API", async () => {
    const result = await client.callTool({
      name: "todoist_list_tasks",
      arguments: { project_id: "p1", limit: 1 },
    });

    assert.equal(result.isError, undefined);
    const page = JSON.parse(textContent(result));
    assert.deepEqual(page, { results: [task], next_cursor: "next-page" });

    const request = api.requests.at(-1);
    assert.ok(request);
    assert.equal(request.url.searchParams.get("project_id"), "p1");
    assert.equal(request.url.searchParams.get("limit"), "1");
  });

  it("passes create_task arguments as the JSON body", async () => {
    const result = await client.callTool({
      name: "todoist_create_task",
      arguments: { content: "Buy milk", project_id: "p1", priority: 1, labels: ["errands"] },
    });

    assert.equal(result.isError, undefined);
    const created = JSON.parse(textContent(result));
    assert.equal(created.content, "Buy milk");

    const request = api.requests.at(-1);
    assert.ok(request);
    assert.equal(request.method, "POST");
    assert.deepEqual(request.body, {
      content: "Buy milk",
      project_id: "p1",
      priority: 1,
      labels: ["errands"],
    });
  });

  it("returns tool errors for invalid argument combinations", async () => {
    const result = await client.callTool({
      name: "todoist_create_comment",
      arguments: { content: "Hello" },
    });

    assert.equal(result.isError, true);
    assert.match(textContent(result), /exactly one of task_id or project_id/);
  });
});

function textContent(result: { content: unknown }): string {
  const blocks = result.content;
  assert.ok(Array.isArray(blocks));

  for (const block of blocks) {
    if (
      typeof block === "object" &&
      block !== null &&
      "type" in block &&
      block.type === "text" &&
      "text" in block &&
      typeof block.text === "string"
    ) {
      return block.text;
    }
  }

  throw new Error("Tool result had no text content.");
}
