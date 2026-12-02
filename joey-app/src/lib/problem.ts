export const offlineMessage = "You seem to be offline. Check your connection and try again.";
export const unreachableMessage = "We couldn’t connect just now. Check your connection and try again.";

/** Our own errors. Anything the browser or a library raises is replaced, never shown. */
const ownErrors = new Set(["Error", "DuplicateSignupEmail"]);

/** The words to show for a failure. */
export function problemMessage(reason: unknown, fallback = "Something went wrong. Please try again.") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return offlineMessage;
  if (!(reason instanceof Error)) return fallback;
  if (reason.name === "TimeoutError") return "That took too long. Please try again.";
  if (reason.name === "TypeError" && /fetch|network|load failed/i.test(reason.message)) return unreachableMessage;
  return ownErrors.has(reason.name) && reason.message ? reason.message : fallback;
}

/** Reads a JSON reply. Host error pages and malformed replies become `fallback`. */
export async function readReply<T>(response: Response, fallback: string): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  const data = body && typeof body === "object" ? (body as { error?: unknown }) : null;
  if (response.ok && data) return data as T;
  throw new Error(data && typeof data.error === "string" && data.error ? data.error : fallback);
}

type ServiceFailure = { message?: string; code?: string; status?: number; name?: string } | null | undefined;

/** Turns a database or sign-in failure into something a person can read. Details go to the log. */
export function serviceError(failure: ServiceFailure, fallback = "We couldn’t do that just now. Please try again.") {
  // Messages written for people: our own database rules, and sign-in problems such as a wrong password.
  if (failure?.code === "P0001" && failure.message) return new Error(failure.message);
  if (failure?.name?.startsWith("Auth") && failure.status && failure.status >= 400 && failure.status < 500 && failure.message)
    return new Error(failure.message);
  console.error("Request failed.", failure);
  if (failure?.code === "42501") return new Error("You don’t have permission to do that.");
  return new Error(fallback);
}
