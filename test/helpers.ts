import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface RecordedRequest {
  method: string;
  url: URL;
  headers: IncomingMessage["headers"];
  body: unknown;
}

export interface MockResponse {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type MockHandler = (request: RecordedRequest) => MockResponse | Promise<MockResponse>;

export interface MockApi {
  origin: string;
  requests: RecordedRequest[];
  close: () => Promise<void>;
}

/** Starts a tiny HTTP server that records requests and replies with mocked JSON. */
export async function startMockApi(handler: MockHandler): Promise<MockApi> {
  const requests: RecordedRequest[] = [];

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);

    const raw = Buffer.concat(chunks).toString("utf8");
    const recorded: RecordedRequest = {
      method: req.method ?? "GET",
      url: new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`),
      headers: req.headers,
      body: raw ? JSON.parse(raw) : undefined,
    };
    requests.push(recorded);

    try {
      const response = await handler(recorded);
      writeJson(res, response);
    } catch (error) {
      writeJson(res, { status: 500, body: { error: String(error) } });
    }
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Mock server did not bind to a TCP port.");
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

function writeJson(res: ServerResponse, response: MockResponse): void {
  if (res.writableEnded) return;

  if (response.body === undefined) {
    res.writeHead(response.status ?? 204, response.headers ?? {});
    res.end();
    return;
  }

  res.writeHead(response.status ?? 200, {
    "content-type": "application/json",
    ...(response.headers ?? {}),
  });
  res.end(JSON.stringify(response.body));
}
