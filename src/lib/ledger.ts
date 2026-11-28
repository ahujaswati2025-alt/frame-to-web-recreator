import { DECIDE_URL, FLAGS_URL, LEDGER_URL, SUBMIT_URL } from "@/config";
import { buildMessagePayload, noteSchema } from "@/lib/message-input";
import { z } from "zod";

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

// ---- result status ----
// The screen a message-check lands on is decided by the workflow's result status only.
// Nothing here ever infers a result from a payload being empty or full.

export type ResultStatus = "CLASH" | "CLASH_UNVERIFIED" | "NO_CLASH" | "UNKNOWN";

/** The result-status field. `result_status` is the contract; `status` is the same field
 *  under the name the live webhook replies with today. */
const STATUS_KEYS = ["result_status", "resultStatus", "Result status", "Result Status", "status", "Status"];

/** Same field, but safe to read from a stored flag record's `fields`: the ledger's own
 *  `Status` column holds the decision (Open / Approved / Rejected), not the result. */
const RECORD_STATUS_KEYS = ["result_status", "resultStatus", "Result status", "Result Status"];

const WRAPPERS = ["json", "output", "result", "data", "body"];

const TRUTHY = new Set(["true", "yes", "y", "1", "✅", "x"]);

export function normalizeStatus(v: unknown): ResultStatus {
  const s = str(v).trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (s === "CLASH" || s === "CLASH_UNVERIFIED" || s === "NO_CLASH") return s;
  return "UNKNOWN";
}

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    const v = obj[k];
    if (v != null && v !== "") return v;
  }
  const lower = new Map<string, string>();
  for (const k of Object.keys(obj)) lower.set(k.toLowerCase(), k);
  for (const k of keys) {
    const m = lower.get(k.toLowerCase());
    if (m) {
      const v = obj[m];
      if (v != null && v !== "") return v;
    }
  }
  return undefined;
}

function pickFrom(sources: Record<string, unknown>[], keys: string[]): unknown {
  for (const s of sources) {
    const v = pick(s, keys);
    if (v !== undefined) return v;
  }
  return undefined;
}

/** Find the object that carries the result status, looking through n8n wrappers only.
 *  A flag record's `fields` are never searched, so the ledger's decision `Status` column
 *  can never be mistaken for a result status. */
function findResultPayload(data: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 4) return null;
  if (Array.isArray(data)) {
    for (const d of data) {
      const p = findResultPayload(d, depth + 1);
      if (p) return p;
    }
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  if (pick(obj, STATUS_KEYS) !== undefined) return obj;
  for (const k of WRAPPERS) {
    if (k in obj) {
      const p = findResultPayload(obj[k], depth + 1);
      if (p) return p;
    }
  }
  return null;
}

/** Every plain object in the reply, outermost first, so detail fields can sit anywhere
 *  in it. Reading these never decides the status — only the result status does. */
function collectObjects(data: unknown, out: Record<string, unknown>[] = [], depth = 0): Record<string, unknown>[] {
  if (depth > 5) return out;
  if (Array.isArray(data)) {
    for (const d of data) collectObjects(d, out, depth + 1);
    return out;
  }
  if (!data || typeof data !== "object") return out;
  const obj = data as Record<string, unknown>;
  out.push(obj);
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object") collectObjects(v, out, depth + 1);
  }
  return out;
}

/** Flag rows anywhere in the reply: a top-level list, a `records`/`flags` wrapper, or a
 *  single record. */
function collectFlags(objects: Record<string, unknown>[], data: unknown): Flag[] {
  const found = new Map<string, Flag>();
  const add = (arr: Flag[]) => arr.forEach((f) => found.set(f.id, f));
  add(toFlags(data));
  for (const o of objects) {
    const v = pick(o, ["flags", "Flags", "flag", "records", "record"]);
    if (v !== undefined) add(toFlags(v));
    if (isRecord(o)) add([o]);
  }
  return [...found.values()];
}

export type Result = {
  status: ResultStatus;
  clashType: string;
  summary: string;
  reason: string;
  ruleIds: string;
  quotes: string[];
  recommendedNextStep: string;
  safetyCritical: boolean;
  message: string;
  statement: string;
  flags: Flag[];
};

/** Read a check-a-message reply. The status decides the screen; everything else is detail. */
export function readResult(data: unknown): Result {
  const objects = collectObjects(data);
  const payload = findResultPayload(data);
  const flags = collectFlags(objects, data);
  const sources = [...(payload ? [payload] : []), ...objects];
  const status: ResultStatus = payload
    ? normalizeStatus(pick(payload, STATUS_KEYS))
    : flags[0]
      ? flagResultStatus(flags[0])
      : "UNKNOWN";
  const safety = pickFrom(sources, ["safety_critical", "safetyCritical", "Safety-critical", "Safety critical", "Safety-critical?"]);
  return {
    status,
    clashType: str(pickFrom(sources, ["clash_type", "clashType", "Clash Type"])),
    summary: str(pickFrom(sources, ["summary", "Summary"])),
    reason: str(pickFrom(sources, ["reason", "Reason"])),
    ruleIds: str(pickFrom(sources, ["rule_ids", "ruleIds", "Rule IDs", "Rule ID"])),
    quotes: splitQuotes(pickFrom(sources, ["quotes", "Quotes"])),
    recommendedNextStep: str(
      pickFrom(sources, ["recommended_next_step", "recommendedNextStep", "Recommended next step", "Recommended Next Step"]),
    ),
    safetyCritical: TRUTHY.has(str(safety).trim().toLowerCase()),
    message: str(pickFrom(sources, ["message", "Message"])),
    statement: str(pickFrom(sources, ["statement", "statement_text", "Statement Text"])),
    flags,
  };
}

/** A row in the flags table exists because the workflow raised it as a clash, so it reads
 *  as CLASH unless the row itself carries a result status. The ledger's `Status` column
 *  holds either a decision (Open / Approved / Rejected) or, for newer rows, the result
 *  status itself — only the latter is read as a result. */
export function flagResultStatus(f: Flag): ResultStatus {
  const explicit = pick(f.fields, RECORD_STATUS_KEYS);
  if (explicit !== undefined) return normalizeStatus(explicit);
  const inStatusColumn = normalizeStatus(pick(f.fields, ["Status", "status"]));
  return inStatusColumn === "UNKNOWN" ? "CLASH" : inStatusColumn;
}

/** Merge a stored flag row with the reply that raised it, so the result screen can show
 *  fields the ledger does not store (summary, recommended next step, rule ids). */
export function resultForFlag(flag: Flag, cached?: Result): Result {
  const fields = flag.fields;
  const first = (a: string, b: string) => (a.trim() ? a : b);
  const status = cached && cached.status !== "UNKNOWN" ? cached.status : flagResultStatus(flag);
  return {
    status,
    clashType: first(cached?.clashType ?? "", str(pick(fields, ["clash_type", "clashType", "Clash Type"]))),
    summary: first(cached?.summary ?? "", str(pick(fields, ["summary", "Summary"]))),
    reason: first(cached?.reason ?? "", str(pick(fields, ["reason", "Reason"]))),
    ruleIds: first(cached?.ruleIds ?? "", str(pick(fields, ["rule_ids", "ruleIds", "Rule IDs", "Rule ID"]))),
    quotes: cached?.quotes?.length ? cached.quotes : splitQuotes(pick(fields, ["quotes", "Quotes"])),
    recommendedNextStep: first(
      cached?.recommendedNextStep ?? "",
      str(pick(fields, ["recommended_next_step", "recommendedNextStep", "Recommended next step", "Recommended Next Step"])),
    ),
    safetyCritical: cached?.safetyCritical ?? TRUTHY.has(str(pick(fields, ["safety_critical", "Safety-critical", "Safety critical"])).trim().toLowerCase()),
    message: first(cached?.message ?? "", str(pick(fields, ["message", "Message"]))),
    statement: first(cached?.statement ?? "", str(pick(fields, ["statement", "statement_text", "Statement Text"]))),
    flags: [flag],
  };
}

export async function submitMessage(input: unknown) {
  const payload = buildMessagePayload(input);
  return request(SUBMIT_URL, { method: "POST", body: JSON.stringify(payload) }, 90000);
}

export function submissionFeedback(data: unknown) {
  const objects = collectObjects(data);
  const error = objects.find((object) => Object.hasOwn(object, "error"));
  const detail = error?.["error"];
  const errorMessage = error ? str(error["message"] || (detail && typeof detail === "object" ? (detail as Record<string, unknown>)["message"] : detail)) || "The workflow could not save this message." : "";
  const id = pickFrom(objects, ["statement_id"]);
  const rawId = typeof id === "string" || typeof id === "number" ? String(id).trim().slice(0, 100) : "";
  return { errorMessage, statementId: error ? "" : rawId ? rawId.startsWith("DL-") ? rawId : `DL-${rawId}` : "" };
}

export function decisionError(data: unknown): string {
  const failed = collectObjects(data).find((object) => object["ok"] === false);
  return failed ? str(failed["message"]) || "The workflow did not record this decision." : "";
}

export type LedgerMessage = { id: string; recordId: string; date: string; speaker: string; role: string; source: string; message: string; status: string; authority: string; decidedBy: string; decidedAt: string; linkedFlags: string[] };
export type LedgerReply = { count: number; rows: LedgerMessage[] };

function toLedgerRow(data: unknown): LedgerMessage | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const fields = row["fields"] && typeof row["fields"] === "object" ? (row["fields"] as Record<string, unknown>) : row;
  const id = pick(fields, ["Statement ID", "statement_id", "id"]);
  const message = pick(fields, ["Text", "message", "statement_text", "Statement Text"]);
  if (id === undefined && message === undefined) return null;
  return {
    id: str(id),
    recordId: str(row["record_id"] ?? fields["record_id"]),
    message: str(message),
    date: str(pick(fields, ["Date", "date"])),
    speaker: str(pick(fields, ["Speaker", "speaker"])),
    role: str(pick(fields, ["Role", "role"])),
    source: str(pick(fields, ["Source", "source"])),
    status: str(pick(fields, ["Status", "status"])),
    authority: str(pick(fields, ["Authority"])),
    decidedBy: str(pick(fields, ["Decided by"])),
    decidedAt: str(pick(fields, ["Decided at"])),
    linkedFlags: [...new Set(str(pick(fields, ["Flags Table"])).split(/[,\n]+/).map((id) => id.trim()).filter(Boolean))],
  };
}

/** Read the ledger reply ({ count, rows }). Rows keep the exact order received. */
export function toLedgerMessages(data: unknown): LedgerReply {
  const toRows = (list: unknown[]): LedgerMessage[] =>
    list.flatMap((d) => {
      const row = toLedgerRow(d);
      return row ? [row] : [];
    });
  if (Array.isArray(data)) {
    const rows = toRows(data);
    return { count: rows.length, rows };
  }
  if (!data || typeof data !== "object") return { count: 0, rows: [] };
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj["rows"])) {
    const rows = toRows(obj["rows"]);
    const count = typeof obj["count"] === "number" ? obj["count"] : rows.length;
    return { count, rows };
  }
  for (const key of ["records", "messages", "ledger", "data", "json"]) {
    if (obj[key] && typeof obj[key] === "object") return toLedgerMessages(obj[key]);
  }
  const single = toLedgerRow(obj);
  return single ? { count: 1, rows: [single] } : { count: 0, rows: [] };
}

export async function fetchLedger(): Promise<LedgerReply> {
  if (!LEDGER_URL) throw new HttpError("Configuration", "The saved-message connection is not configured yet.");
  return toLedgerMessages(await request(LEDGER_URL, { method: "GET" }));
}

export async function fetchFlags(): Promise<Flag[]> {
  return toFlags(await request(FLAGS_URL, { method: "GET" }));
}

export async function decide(flagId: string, decision: "Approved" | "Rejected" | "Block", note: string) {
  z.string().trim().min(1).max(200).parse(flagId);
  z.enum(["Approved", "Rejected", "Block"]).parse(decision);
  const validatedNote = noteSchema.max(1020).parse(note);
  return request(DECIDE_URL, {
    method: "POST",
    body: JSON.stringify({ flag_id: flagId, decision, decided_by: "R. Mehta", note: validatedNote }),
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
  const statusColumn = str(x["Status"]);
  // A row whose Status column still holds the result status has no decision yet.
  const decided = normalizeStatus(statusColumn) === "UNKNOWN" ? statusColumn : "Open";
  return {
    id: f.id,
    created: f.createdTime ?? "",
    status: decided || "Open",
    flagNo: str(x["Flag ID"]),
    messageRefs: [...new Set(str(pick(x, ["Statement IDs", "Statement ID", "statement_ids", "Statements", "Messages"])).split(/[,\n]+/).map((id) => id.trim()).filter(Boolean))],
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
    note: str(x["Decision reason"] ?? x["Decision note"]),
    rawQuotes: str(x["Quotes"]),
  };
}
export type FlagView = ReturnType<typeof view>;

// Keeps the latest submit reply so the detail page can show it immediately.
export const replyCache = new Map<string, Flag>();
// Keeps the result of the latest submit reply, keyed by flag id, for the same reason.
export const resultCache = new Map<string, Result>();
