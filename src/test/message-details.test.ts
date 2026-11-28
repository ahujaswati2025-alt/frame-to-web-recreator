import { describe, expect, it } from "vitest";
import { toLedgerMessages, view } from "@/lib/ledger";
import { linkedMessageFlags, messageDate, messageForFlag, messagesForFlag, newestFlags } from "@/lib/message-details";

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
  it("resolves flag record IDs to DL statement IDs in the flag reference order", () => {
    const rows = toLedgerMessages([{ "Statement ID": "DL-97", record_id: "rec97" }, { "Statement ID": "DL-89", record_id: "rec89" }]).rows;
    const flag = view({ id: "flag116", fields: { "Flag ID": 116, Statements: ["rec89", "rec97", "rec89"] } });
    expect(messagesForFlag(rows, flag).map((row) => row.id)).toEqual(["DL-89", "DL-97"]);
  });
  it("resolves Statement IDs supplied directly by the flag webhook", () => {
    const rows = toLedgerMessages([{ "Statement ID": "DL-89" }, { "Statement ID": "DL-97" }]).rows;
    const flag = view({ id: "flag116", fields: { "Statement IDs": "DL-89, DL-97" } });
    expect(messagesForFlag(rows, flag).map((row) => row.id)).toEqual(["DL-89", "DL-97"]);
  });
  it("returns no messages for missing or unmatched flag references", () => {
    const rows = toLedgerMessages([{ "Statement ID": "DL-89" }]).rows;
    expect(messagesForFlag(rows, view({ id: "flag116", fields: {} }))).toEqual([]);
    expect(messagesForFlag(rows, view({ id: "flag116", fields: { Statements: ["missing"] } }))).toEqual([]);
  });
  it("uses ledger links when flag references cannot be resolved", () => {
    const rows = toLedgerMessages([{ "Statement ID": "DL-89", "Flags Table": "flag116" }]).rows;
    expect(messagesForFlag(rows, view({ id: "flag116", fields: {} })).map((row) => row.id)).toEqual(["DL-89"]);
  });
  it("shows exactly the three highest flag numbers newest first without mutating loaded data", () => {
    const flags = [89, 115, 9, 116, 112].map((number) => view({ id: `flag${number}`, fields: { "Flag ID": number } }));
    expect(newestFlags(flags).map((flag) => flag.flagNo)).toEqual(["116", "115", "112"]);
    expect(flags.map((flag) => flag.flagNo)).toEqual(["89", "115", "9", "116", "112"]);
  });
});