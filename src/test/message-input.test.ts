import { describe, expect, it, vi, afterEach } from "vitest";
import { actionFromReason, actionBadge, buildMessagePayload, decisionPayload, isFutureInKolkata, kolkataToday, messageSchema, ROLES } from "@/lib/message-input";
import { decide, decisionError, submissionFeedback, submitMessage, toLedgerMessages } from "@/lib/ledger";
import { SUBMIT_URL, DECIDE_URL } from "@/config";

const input = { message: "Please complete the safety training before starting work.", speaker: "Neha", role: "HR and L&D", date: new Date(2026, 10, 22), source: "WhatsApp" };
afterEach(() => vi.restoreAllMocks());

describe("message validation and submission", () => {
  it("requires at least five words", () => {
    expect(messageSchema.safeParse({ ...input, message: "Complete mandatory safety training." }).success).toBe(false);
  });
  it("requires at least twenty characters", () => {
    expect(messageSchema.safeParse({ ...input, message: "a be to it on" }).success).toBe(false);
    expect(messageSchema.safeParse({ ...input, message: "The team can work now" }).success).toBe(true);
  });
  it("rejects jjhfnv and repeated letters", () => {
    for (const message of ["jjhfnv", "jjhfnv zxqvbn qwrty plkjhg zxcvb", "aaaaa bbbbb ccccc ddddd eeeee", "please start work aaaaa today"]) {
      expect(messageSchema.safeParse({ ...input, message }).success).toBe(false);
    }
  });
  it("rejects fewer than three real words", () => {
    expect(messageSchema.safeParse({ ...input, message: "please work jjhfnv zxqvbn plkjhg" }).success).toBe(false);
    expect(messageSchema.safeParse({ ...input, message: "please start work jjhfnv zxqvbn" }).success).toBe(true);
  });
  it("requires a speaker", () => {
    expect(messageSchema.safeParse({ ...input, speaker: " " }).success).toBe(false);
  });
  it("accepts Hindi-English site instructions and the supplied example", () => {
    expect(messageSchema.safeParse({ ...input, message: "Crew B kal se Block A scaffolding start karega, renewal process mein hai.", speaker: "S. Khan", role: "Site Supervisor" }).success).toBe(true);
    expect(messageSchema.safeParse({ ...input, message: "aaj kaam shuru karne se pehle prashikshan poora karo" }).success).toBe(true);
    expect(messageSchema.safeParse({ ...input, message: "आज काम शुरू करने से पहले प्रशिक्षण पूरा करें" }).success).toBe(true);
  });
  it("accepts exactly the requested roles", () => {
    expect(ROLES).toEqual(["Site Supervisor", "Project Manager", "HR and L&D", "Safety Officer", "Contractor", "Worker", "Other"]);
    expect(messageSchema.safeParse({ ...input, role: "Director" }).success).toBe(false);
  });
  it("requires a valid date", () => {
    expect(messageSchema.safeParse({ ...input, date: undefined }).success).toBe(false);
    expect(messageSchema.safeParse({ ...input, date: new Date("invalid") }).success).toBe(false);
  });
  it("builds the exact Source and Paste_in contract with DD Mon YYYY", async () => {
    const payload = { Source: "WhatsApp", Paste_in: "Text: Please complete the safety training before starting work.\nSpeaker: Neha, Role: HR and L&D, Date: 22 Nov 2026" };
    expect(buildMessagePayload(input)).toEqual(payload);
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response('{"statement_id":"DL-82"}'));
    await submitMessage(input);
    expect(fetch).toHaveBeenCalledWith(SUBMIT_URL, expect.objectContaining({ method: "POST", body: JSON.stringify(payload) }));
  });
  it("never sends invalid input", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    await expect(submitMessage({ ...input, message: "jjhfnv" })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("reads errors and never reports their statement IDs as saved", () => {
    expect(submissionFeedback({ error: true, message: "Message is invalid", statement_id: "DL-82" })).toEqual({ errorMessage: "Message is invalid", statementId: "" });
    expect(submissionFeedback({ error: { message: "Invalid date" } }).errorMessage).toBe("Invalid date");
  });
  it("reads statement_id as DL-82 without duplicating the prefix", () => {
    expect(submissionFeedback({ statement_id: "DL-82" }).statementId).toBe("DL-82");
    expect(submissionFeedback([{ json: { statement_id: 82 } }]).statementId).toBe("DL-82");
  });
});

describe("safety-critical decision contract", () => {
  it("reports a workflow refusal when ok is false", () => {
    expect(decisionError({ ok: false, message: "Safety requirement not met" })).toBe("Safety requirement not met");
    expect(decisionError({ ok: true, message: "Saved" })).toBe("");
  });
  it.each([ ["block", "Block – W-31 is certified"], ["reassign", "Reassign to a trained worker – W-31 is certified"], ["reschedule", "Reschedule after training – W-31 is certified"] ] as const)("records %s as Block with its option-prefixed note", async (choice, note) => {
    const payload = decisionPayload(true, choice, "W-31 is certified");
    expect(payload).toEqual({ decision: "Block", note });
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await decide("rec31", payload.decision, payload.note);
    expect(fetch).toHaveBeenCalledWith(DECIDE_URL, expect.objectContaining({ method: "POST", body: JSON.stringify({ flag_id: "rec31", decision: "Block", decided_by: "R. Mehta", note }) }));
  });
  it("rejects an exception for safety-critical flags", () => {
    expect(() => decisionPayload(true, "allow", "Deadline")).toThrow();
  });
  it("preserves ordinary Block and Allow decisions", () => {
    expect(decisionPayload(false, "block", "Wait")).toEqual({ decision: "Rejected", note: "Wait" });
    expect(decisionPayload(false, "allow", "Proceed")).toEqual({ decision: "Approved", note: "Proceed" });
  });
});

describe("saved messages", () => {
  it("reads the ledger reply and keeps the received order", () => {
    const reply = toLedgerMessages({ count: 2, rows: [
      { "Statement ID": "DL-82", Date: "2026-11-22T00:00:00.000Z", Text: "Newest message", Speaker: "S. Khan", Role: "Site Supervisor", Source: "WhatsApp", Status: "Open" },
      { "Statement ID": "DL-81", Date: "2026-11-21T00:00:00.000Z", Text: "Earlier message", Speaker: "Neha", Role: "HR and L&D", Source: "Email", Status: "Closed" },
    ] });
    expect(reply.count).toBe(2);
    expect(reply.rows.map((row) => row.id)).toEqual(["DL-82", "DL-81"]);
    expect(reply.rows[0]).toMatchObject({ speaker: "S. Khan", role: "Site Supervisor", source: "WhatsApp", message: "Newest message", status: "Open" });
  });
});
describe("message date limit", () => {
  it("uses India's calendar day as today", () => {
    expect(kolkataToday(new Date("2026-11-29T18:29:00Z"))).toEqual(new Date(2026, 10, 29));
    expect(kolkataToday(new Date("2026-11-29T18:30:00Z"))).toEqual(new Date(2026, 10, 30));
  });
  it("treats only days after India's today as future", () => {
    const today = new Date(2026, 10, 29);
    expect(isFutureInKolkata(new Date(2026, 10, 30), today)).toBe(true);
    expect(isFutureInKolkata(new Date(2026, 10, 29, 23, 59), today)).toBe(false);
    expect(isFutureInKolkata(new Date(2026, 10, 28), today)).toBe(false);
  });
  it("rejects a future date with the exact message", () => {
    const today = kolkataToday();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const result = messageSchema.safeParse({ ...input, date: tomorrow });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("The message date cannot be in the future.");
  });
  it("accepts today and an earlier date", () => {
    expect(messageSchema.safeParse({ ...input, date: kolkataToday() }).success).toBe(true);
    expect(messageSchema.safeParse({ ...input, date: new Date(2026, 10, 22) }).success).toBe(true);
  });
});
describe("action badge", () => {
  it("reads the action from the reason", () => {
    expect(actionFromReason("Reassign to a trained worker – x")).toBe("Reassigned");
    expect(actionFromReason("Reschedule after training – x")).toBe("Rescheduled");
    expect(actionFromReason("Block – x")).toBe("Blocked");
    expect(actionFromReason("anything")).toBe("Blocked");
  });
});

describe("actionBadge", () => {
  it("uses the status first, then the reason for Rejected", () => {
    expect(actionBadge("Approved", "Reassign x")).toBe("Allowed (old exception)");
    expect(actionBadge("Dismissed", "")).toBe("Dismissed");
    expect(actionBadge("Rejected", "Reassign to a trained worker – x")).toBe("Reassigned");
    expect(actionBadge("Rejected", "Reschedule after training – x")).toBe("Rescheduled");
    expect(actionBadge("Rejected", "Block – x")).toBe("Blocked");
  });
});
