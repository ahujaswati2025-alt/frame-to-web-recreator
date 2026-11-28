import { describe, expect, it } from "vitest";
import { toLedgerMessages, view } from "@/lib/ledger";
import { linkedMessageFlags, messageDate, messageForFlag } from "@/lib/message-details";

describe("message details from existing ledger rows", () => {
  it("retains authority, decision fields and comma-separated linked flags without private fields", () => {
    const row = toLedgerMessages({ count: 1, rows: [{ "Statement ID": "DL-82", Authority: "Approver", "Decided by": "R. Mehta", "Decided at": "2026-11-22T06:30:00Z", "Flags Table": "recA, recB", record_id: "private", "Test ID": 82 }] }).rows[0];
    expect(row).toMatchObject({ id: "DL-82", authority: "Approver", decidedBy: "R. Mehta", decidedAt: "2026-11-22T06:30:00Z", linkedFlags: ["recA", "recB"] });
    expect(row).not.toHaveProperty("record_id");
    expect(row).not.toHaveProperty("Test ID");
  });
  it("supports array links and missing detail fields", () => {
    const row = toLedgerMessages([{ "Statement ID": "DL-82", "Flags Table": ["recA", "recB", "recA"] }]).rows[0];
    expect(row).toMatchObject({ authority: "", decidedBy: "", decidedAt: "", linkedFlags: ["recA", "recB"] });
  });
  it("matches only loaded linked flags and selects the linked message with matching text", () => {
    const rows = toLedgerMessages([{ "Statement ID": "DL-81", Text: "Other", "Flags Table": "recA" }, { "Statement ID": "DL-82", Text: "Full message", "Flags Table": "recA, missing" }]).rows;
    const flag = view({ id: "recA", fields: { "Statement Text": "Full message", Status: "Rejected", "Decision reason": "Reassign: certified worker" } });
    const message = messageForFlag(rows, flag);
    expect(message?.id).toBe("DL-82");
    if (!message) throw new Error("Expected loaded message");
    expect(linkedMessageFlags(message, [flag])).toEqual([flag]);
    expect(messageForFlag(rows, { ...flag, id: "unlinked" })).toBeUndefined();
  });
  it("formats short dates with missing values as a dash", () => {
    expect(messageDate("2026-11-22T00:00:00Z")).toBe("22 Nov 2026");
    expect(messageDate("")).toBe("–");
  });
});