import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { TodoistClient } from "../src/todoist/client.js";
import { TodoistApiError } from "../src/todoist/errors.js";
import { startMockApi, type MockApi, type MockHandler } from "./helpers.js";

describe("TodoistClient", () => {
  let api: MockApi;
  let handler: MockHandler;

  before(async () => {
    api = await startMockApi((request) => handler(request));
  });

  after(async () => {
    await api.close();
  });

  function makeClient(maxRetries = 0): TodoistClient {
    return new TodoistClient({
      token: "test-token",
      baseUrl: `${api.origin}/api/v1`,
      maxRetries,
    });
  }

  it("sends the bearer token and serializes query parameters", async () => {
    handler = () => ({
      body: { results: [{ id: "1" }], next_cursor: null },
    });

    const page = await makeClient().page<{ id: string }>("/tasks", {
      project_id: "p1",
      ids: ["a", "b"],
      limit: 10,
      unused: undefined,
      empty: "",
    });

    assert.deepEqual(page, { results: [{ id: "1" }], next_cursor: null });

    const request = api.requests.at(-1);
    assert.ok(request);
    assert.equal(request.method, "GET");
    assert.equal(request.url.pathname, "/api/v1/tasks");
    assert.equal(request.url.searchParams.get("project_id"), "p1");
    assert.equal(request.url.searchParams.get("ids"), "a,b");
    assert.equal(request.url.searchParams.get("limit"), "10");
    assert.equal(request.url.searchParams.has("unused"), false);
    assert.equal(request.url.searchParams.has("empty"), false);
    assert.equal(request.headers.authorization, "Bearer test-token");
    assert.equal(request.headers.accept, "application/json");
  });

  it("posts JSON bodies", async () => {
    handler = () => ({ status: 200, body: { id: "42", content: "Buy milk" } });

    const task = await makeClient().post<{ id: string; content: string }>("/tasks", {
      content: "Buy milk",
      priority: 1,
    });

    assert.equal(task.id, "42");

    const request = api.requests.at(-1);
    assert.ok(request);
    assert.equal(request.method, "POST");
    assert.equal(request.headers["content-type"], "application/json");
    assert.deepEqual(request.body, { content: "Buy milk", priority: 1 });
  });

  it("returns undefined for 204 responses", async () => {
    handler = () => ({ status: 204 });

    const result = await makeClient().delete("/tasks/t1");
    assert.equal(result, undefined);
  });

  it("turns error responses into descriptive TodoistApiError instances", async () => {
    handler = () => ({ status: 401, body: { error: "Invalid token" } });

    await assert.rejects(() => makeClient().get("/user"), (error: unknown) => {
      assert.ok(error instanceof TodoistApiError);
      assert.equal(error.status, 401);
      assert.match(error.message, /HTTP 401/);
      assert.match(error.message, /Invalid token/);
      assert.match(error.message, /TODOIST_API_TOKEN/);
      return true;
    });
  });

  it("retries rate-limited requests", async () => {
    let calls = 0;
    handler = () => {
      calls += 1;
      if (calls === 1) {
        return { status: 429, body: { error: "Too many requests" }, headers: { "retry-after": "0" } };
      }
      return { body: { results: [], next_cursor: null } };
    };

    const page = await makeClient(2).page("/tasks");
    assert.deepEqual(page, { results: [], next_cursor: null });
    assert.equal(calls, 2);
  });
});
