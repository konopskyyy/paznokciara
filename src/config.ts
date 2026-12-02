import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface AppConfig {
  token: string;
  baseUrl: string;
  timeoutMs: number;
  readOnly: boolean;
}

const DEFAULT_BASE_URL = "https://api.todoist.com/api/v1";
const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Reads and validates configuration from environment variables.
 * The token can come from TODOIST_API_TOKEN (or TODOIST_TOKEN) or from a file:
 * TODOIST_API_TOKEN_FILE, or ~/.config/todoist-mcp/token by default.
 * Throws a human-readable error when no token can be found or a value is invalid.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const token = (env.TODOIST_API_TOKEN ?? env.TODOIST_TOKEN ?? "").trim() || readTokenFile(env);

  if (!token) {
    throw new Error(
      `No Todoist API token found. Set TODOIST_API_TOKEN, or save the token in ${defaultTokenPath(env)} (chmod 600). Create a token in Todoist: Settings -> Integrations -> Developer -> API token.`,
    );
  }

  const baseUrl = normalizeBaseUrl(env.TODOIST_API_BASE_URL);
  const timeoutMs = parsePositiveInt(env.TODOIST_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "TODOIST_TIMEOUT_MS");
  const readOnly = parseBoolean(env.TODOIST_READ_ONLY);

  return { token, baseUrl, timeoutMs, readOnly };
}

/** Path used when TODOIST_API_TOKEN_FILE is not set. */
export function defaultTokenPath(env: NodeJS.ProcessEnv = process.env): string {
  const configHome = (env.XDG_CONFIG_HOME ?? "").trim() || join(env.HOME?.trim() || homedir(), ".config");
  return join(configHome, "todoist-mcp", "token");
}

function readTokenFile(env: NodeJS.ProcessEnv): string | undefined {
  const explicit = (env.TODOIST_API_TOKEN_FILE ?? "").trim();
  const path = explicit || defaultTokenPath(env);

  try {
    return readFileSync(path, "utf8").trim() || undefined;
  } catch (error) {
    if (explicit) {
      throw new Error(
        `Could not read TODOIST_API_TOKEN_FILE at ${path}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    return undefined;
  }
}

function normalizeBaseUrl(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return DEFAULT_BASE_URL;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`TODOIST_API_BASE_URL is not a valid URL: ${value}`);
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("TODOIST_API_BASE_URL must use http or https.");
  }

  return url.toString().replace(/\/+$/, "");
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  const value = (raw ?? "").trim();
  if (!value) return fallback;

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer (milliseconds).`);
  }
  return parsed;
}

function parseBoolean(raw: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes((raw ?? "").trim().toLowerCase());
}
