import { DECIDE_URL, FLAGS_URL, SUBMIT_URL } from "@/config";

export type Flag = {
  id: string;
  createdTime?: string;
  fields: Record<string, unknown>;
};

export class HttpError extends Error {
  code: number | string;
  constructor(code: number | string, message: string) {
    super(message);
    this.code = code;
  }
}

const HEADERS = {
  "Content-Type": "application/json",
};

async function request(url: string, init: RequestInit = {}, timeoutMs = 30000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, headers: HEADERS, signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) throw new HttpError(res.status, text);
    if (!text.trim()) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if ((e as Error).name === "AbortError") throw new HttpError("Timeout", "Request timed out");
    throw new HttpError("Network", (e as Error).message);
  } finally {
    clearTimeout(t);
  }
}

export function hintFor(code: number | string): string {
  if (code === "Timeout") return "The workflow took too long to reply. Please try again.";
  if (code === "Network") return "Could not reach the workflow. Check that it is running and online.";
  if (code === 404) return "The workflow link was not found. Check that the n8n workflow is active.";
  if (typeof code === "number" && code >= 500) return "The workflow hit an error while processing.";
  if (typeof code === "number" && code >= 400) return "The request was not accepted by the workflow.";
  return "Something went wrong. Please try again.";
}

function isRecord(x: unknown): x is Flag {
  return !!x && typeof x === "object" && typeof (x as Flag).id === "string" && typeof (x as Flag).fields === "object";
}

/** Normalise a reply: list of records, single record, or wrapper. */
export function toFlags(data: unknown): Flag[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data.flatMap((d) => (isRecord(d) ? [d] : d && typeof d === "object" && "json" in d ? toFlags((d as { json: unknown }).json) : []));
  }
  if (isRecord(data)) return [data];
  if (typeof data === "object" && Array.isArray((data as { records?: unknown }).records)) {
    return toFlags((data as { records: unknown }).records);
  }
  return [];
}

export function isNoClash(data: unknown): boolean {
  if (data == null || data === "") return true;
  if (Array.isArray(data) && data.length === 0) return true;
  return JSON.stringify(data).includes('"no_clash":true');
}

export async function submitMessage(source: string, text: string) {
  return request(SUBMIT_URL, { method: "POST", body: JSON.stringify({ Source: source, Paste_in: text }) }, 90000);
}

export async function fetchFlags(): Promise<Flag[]> {
  return toFlags(await request(FLAGS_URL, { method: "GET" }));
}

export async function decide(flagId: string, decision: "Approved" | "Rejected", note: string) {
  return request(DECIDE_URL, {
    method: "POST",
    body: JSON.stringify({ flag_id: flagId, decision, decided_by: "R. Mehta", note }),
  });
}

// ---- field helpers ----
export const str = (v: unknown): string =>
  v == null ? "" : Array.isArray(v) ? v.map(String).join("\n") : String(v);

export function splitQuotes(q: unknown): string[] {
  const s = str(q);
  if (!s) return [];
  const m = s.match(/"([^"]*)"/g);
  if (m && m.length) return m.map((x) => x.slice(1, -1)).filter((x) => x.trim());
  return s.split(/\n+/).map((x) => x.trim()).filter(Boolean);
}

export const CLASH_LABELS: Record<string, string> = {
  DIRECT_CONFLICT: "Direct conflict",
  SILENT_REVERSAL: "Silent reversal",
  HIDDEN_DEPENDENCY: "Hidden dependency",
};
export const clashLabel = (t: unknown) => CLASH_LABELS[str(t)] ?? str(t);

export function formatIN(iso: unknown): string {
  const s = str(iso);
  if (!s) return "";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toUpperCase();
  return `${date}, ${time}`;
}

export function view(f: Flag) {
  const x = f.fields;
  const quotes = splitQuotes(x["Quotes"]);
  const statement = str(x["Statement Text"]);
  return {
    id: f.id,
    created: f.createdTime ?? "",
    status: str(x["Status"]) || "Open",
    flagNo: str(x["Flag ID"]),
    confidence: str(x["Confidence"]).toLowerCase(),
    critical: x["Safety-critical"] === true || str(x["Safety-critical"]).toLowerCase() === "true",
    clashType: str(x["Clash Type"]),
    reason: str(x["Reason"]),
    quotes,
    statement,
    newInstruction: statement || quotes[0] || "",
    others: quotes.filter((qt) => qt !== (statement || quotes[0])),
    ruleIds: str(x["Rule IDs"]),
    decidedBy: str(x["Decided by"]),
    decidedOn: str(x["Decided on"]),
    note: str(x["Decision note"]),
    rawQuotes: str(x["Quotes"]),
  };
}
export type FlagView = ReturnType<typeof view>;

// Keeps the latest submit reply so the detail page can show it immediately.
export const replyCache = new Map<string, Flag>();
