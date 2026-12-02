/**
 * Error raised for failed Todoist API calls. `status` is the HTTP status code,
 * or 0 for transport-level failures (DNS, timeout, connection reset, ...).
 */
export class TodoistApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "TodoistApiError";
    this.status = status;
    this.body = body;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError")) ||
    (typeof error === "object" && error !== null && "name" in error && error.name === "TimeoutError")
  );
}
