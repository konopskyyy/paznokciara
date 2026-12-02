import { isAbortError, TodoistApiError } from "./errors.js";

export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

export interface Page<T> {
  results: T[];
  next_cursor: string | null;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface TodoistClientOptions {
  token: string;
  /** Full API base URL, e.g. https://api.todoist.com/api/v1 */
  baseUrl?: string;
  timeoutMs?: number;
  /** Retries for rate limits and (for GET) transient network/server errors. */
  maxRetries?: number;
  fetch?: FetchLike;
}

const DEFAULT_BASE_URL = "https://api.todoist.com/api/v1";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;

/** Statuses that are safe to retry for every method (the request was not processed). */
const RETRYABLE_EVERY_METHOD = new Set([429]);
/** Statuses retried only for idempotent reads, to avoid creating duplicates. */
const RETRYABLE_GET = new Set([502, 503, 504]);

export class TodoistClient {
  private readonly token: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: FetchLike;

  constructor(options: TodoistClientOptions) {
    if (!options.token) throw new Error("A Todoist API token is required.");

    this.token = options.token;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = Math.max(0, Math.min(options.maxRetries ?? DEFAULT_MAX_RETRIES, 5));
    this.fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  get<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return this.request<T>("GET", path, { query });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, { body });
  }

  delete<T = void>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }

  /** Fetches one page of a cursor-paginated Todoist collection. */
  page<T>(path: string, query?: Record<string, QueryValue>): Promise<Page<T>> {
    return this.get<Page<T>>(path, query);
  }

  private buildUrl(path: string, query?: Record<string, QueryValue>): string {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);

    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") continue;

      if (Array.isArray(value)) {
        if (value.length > 0) url.searchParams.set(key, value.join(","));
        continue;
      }

      url.searchParams.set(key, String(value));
    }

    return url.toString();
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/json",
    };

    let serializedBody: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      serializedBody = JSON.stringify(options.body);
    }

    for (let attempt = 0; ; attempt += 1) {
      let response: Response;

      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          ...(serializedBody === undefined ? {} : { body: serializedBody }),
          signal: this.signalFor(options.signal),
        });
      } catch (error) {
        if (isAbortError(error)) {
          throw new TodoistApiError(
            `Todoist API request timed out after ${this.timeoutMs} ms (${method} ${path}).`,
            0,
          );
        }

        const retryable = method === "GET" && attempt < this.maxRetries;
        if (retryable) {
          await sleep(backoffDelay(attempt));
          continue;
        }

        throw new TodoistApiError(
          `Could not reach the Todoist API (${method} ${path}): ${errorMessage(error)}`,
          0,
        );
      }

      if (response.ok) {
        return (await parseSuccessBody(response)) as T;
      }

      const body = await parseBody(response);
      const retryable =
        attempt < this.maxRetries &&
        (RETRYABLE_EVERY_METHOD.has(response.status) ||
          (method === "GET" && RETRYABLE_GET.has(response.status)));

      if (retryable) {
        await sleep(retryAfterDelay(response, attempt));
        continue;
      }

      throw new TodoistApiError(describeFailure(response.status, body), response.status, body);
    }
  }

  private signalFor(external?: AbortSignal): AbortSignal {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    return external ? AbortSignal.any([external, timeout]) : timeout;
  }
}

async function parseSuccessBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;

  const text = await response.text();
  if (!text) return undefined;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => "");
  if (!text) return undefined;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function describeFailure(status: number, body: unknown): string {
  const detail = extractDetail(body);
  const base = `Todoist API request failed with HTTP ${status}${detail ? `: ${detail}` : "."}`;
  const hint = failureHint(status);
  return hint ? `${base} ${hint}` : base;
}

function extractDetail(body: unknown): string | undefined {
  if (typeof body === "string") return body.trim() || undefined;
  if (!body || typeof body !== "object") return undefined;

  const record = body as Record<string, unknown>;
  const parts: string[] = [];

  for (const key of ["error", "error_tag", "error_code", "message"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) parts.push(value.trim());
  }

  return parts.length > 0 ? [...new Set(parts)].join(": ") : undefined;
}

function failureHint(status: number): string | undefined {
  switch (status) {
    case 400:
      return "Todoist rejected the request; check the parameters.";
    case 401:
      return "Verify that TODOIST_API_TOKEN is valid and has not been revoked.";
    case 403:
      return "The token may not have access to this resource (for example a workspace project).";
    case 404:
      return "The resource does not exist or is not accessible with this token.";
    case 429:
      return "The Todoist rate limit was exceeded; try again later.";
    default:
      if (status >= 500) return "Todoist had a server-side failure; try again later.";
      return undefined;
  }
}

function retryAfterDelay(response: Response, attempt: number): number {
  const header = response.headers.get("retry-after")?.trim();
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 10_000);

    const date = Date.parse(header);
    if (!Number.isNaN(date)) return Math.max(0, Math.min(date - Date.now(), 10_000));
  }

  return backoffDelay(attempt);
}

function backoffDelay(attempt: number): number {
  return Math.min(500 * 2 ** attempt, 4_000);
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.cause instanceof Error ? `${error.message} (${error.cause.message})` : error.message;
  return String(error);
}
