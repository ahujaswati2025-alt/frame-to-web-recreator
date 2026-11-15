import { describe, expect, it } from "vitest";

import { flagResultStatus, readResult, resultForFlag, view, type Flag } from "@/lib/ledger";

const record = (fields: Record<string, unknown>): Flag => ({ id: "rec1", createdTime: "", fields });

describe("result_status decides the result screen", () => {
  it("shows the clash card fields for CLASH", () => {
    const r = readResult({
      result_status: "CLASH",
      clash_type: "DIRECT_CONFLICT",
      summary: "Starts scaffolding before certificates are confirmed",
      reason: "Conflicts with rule R1",
      rule_ids: "R1, R2",
      quotes: '"Start scaffolding today"\n"Confirm certificates first"',
      recommended_next_step: "Wait for certificates",
      safety_critical: true,
      flags: [],
    });

    expect(r.status).toBe("CLASH");
    expect(r.clashType).toBe("DIRECT_CONFLICT");
    expect(r.summary).toBe("Starts scaffolding before certificates are confirmed");
    expect(r.reason).toBe("Conflicts with rule R1");
    expect(r.ruleIds).toBe("R1, R2");
    expect(r.quotes).toEqual(["Start scaffolding today", "Confirm certificates first"]);
    expect(r.recommendedNextStep).toBe("Wait for certificates");
    expect(r.safetyCritical).toBe(true);
  });

  it("reads the status the live webhook sends (status) and flags a CLASH reply as a clash even with no flag rows", () => {
    const r = readResult({ status: "CLASH", flags: [] });
    expect(r.status).toBe("CLASH");
    expect(r.flags).toEqual([]);
  });

  it("reports CLASH_UNVERIFIED with its message, summary and reason", () => {
    const r = readResult({
      status: "CLASH_UNVERIFIED",
      message: "A possible clash was found but its quotes could not be verified.",
      summary: "Maybe reverses an earlier decision",
      reason: "Quotes could not be matched to the ledger",
      safety_critical: true,
      flags: [],
    });

    expect(r.status).toBe("CLASH_UNVERIFIED");
    expect(r.message).toBe("A possible clash was found but its quotes could not be verified.");
    expect(r.summary).toBe("Maybe reverses an earlier decision");
    expect(r.reason).toBe("Quotes could not be matched to the ledger");
    expect(r.safetyCritical).toBe(true);
  });

  it("reports NO_CLASH only when the status says exactly NO_CLASH", () => {
    expect(readResult({ result_status: "NO_CLASH", flags: [] }).status).toBe("NO_CLASH");
    expect(readResult({ status: "no clash", flags: [] }).status).toBe("NO_CLASH");
  });

  it("never treats an empty or unrelated reply as no clash", () => {
    expect(readResult({}).status).toBe("UNKNOWN");
    expect(readResult({ status: "ok" }).status).toBe("UNKNOWN");
    expect(readResult({ no_clash: true, flags: [] }).status).toBe("UNKNOWN");
    expect(readResult({ flags: [] }).status).toBe("UNKNOWN");
    expect(readResult(null).status).toBe("UNKNOWN");
    expect(readResult("").status).toBe("UNKNOWN");
  });

  it("finds the status through n8n wrappers", () => {
    expect(readResult([{ json: { result_status: "NO_CLASH" } }]).status).toBe("NO_CLASH");
    expect(readResult({ json: { result_status: "CLASH_UNVERIFIED" } }).status).toBe("CLASH_UNVERIFIED");
  });

  it("finds clash details nested under a wrapper while the status sits at the top", () => {
    const r = readResult({
      status: "CLASH",
      json: {
        clash_type: "HIDDEN_DEPENDENCY",
        summary: "Nested summary",
        reason: "Nested reason",
        rule_ids: "R9",
        quotes: '"nested quote"',
        recommended_next_step: "Nested next step",
        safety_critical: true,
        flags: [{ id: "rec9", fields: { Status: "Open", "Clash Type": "HIDDEN_DEPENDENCY" } }],
      },
    });

    expect(r.status).toBe("CLASH");
    expect(r.summary).toBe("Nested summary");
    expect(r.reason).toBe("Nested reason");
    expect(r.ruleIds).toBe("R9");
    expect(r.recommendedNextStep).toBe("Nested next step");
    expect(r.quotes).toContain("nested quote");
    expect(r.safetyCritical).toBe(true);
    expect(r.flags.map((f) => f.id)).toEqual(["rec9"]);
  });

  it("reads a row whose Status column holds the result status, and a decision row as a clash", () => {
    expect(flagResultStatus(record({ Status: "CLASH", "Clash Type": "DIRECT_CONFLICT" }))).toBe("CLASH");
    expect(flagResultStatus(record({ Status: "NO_CLASH" }))).toBe("NO_CLASH");
    expect(flagResultStatus(record({ Status: "Open" }))).toBe("CLASH");
  });

  it("treats a row whose Status column holds the result status as awaiting a decision", () => {
    expect(view(record({ Status: "CLASH" })).status).toBe("Open");
    expect(view(record({ Status: "Approved" })).status).toBe("Approved");
  });

  it("reads a stored flag row as a clash, and honours a result status stored on the row", () => {
    expect(flagResultStatus(record({ Status: "Open", "Clash Type": "DIRECT_CONFLICT" }))).toBe("CLASH");
    expect(flagResultStatus(record({ result_status: "NO_CLASH", Status: "Open" }))).toBe("NO_CLASH");
    expect(flagResultStatus(record({ result_status: "CLASH_UNVERIFIED", Status: "Open" }))).toBe("CLASH_UNVERIFIED");
  });

  it("merges the reply into a stored row so summary and next step still show", () => {
    const flag = record({ Status: "Open", "Clash Type": "SILENT_REVERSAL", Reason: "Stored reason", Quotes: '"a quote"' });
    const cached = readResult({
      result_status: "CLASH",
      summary: "Reply summary",
      recommended_next_step: "Reply next step",
      rule_ids: "R3",
    });

    const r = resultForFlag(flag, cached);
    expect(r.status).toBe("CLASH");
    expect(r.summary).toBe("Reply summary");
    expect(r.recommendedNextStep).toBe("Reply next step");
    expect(r.ruleIds).toBe("R3");
    expect(r.reason).toBe("Stored reason");
    expect(r.clashType).toBe("SILENT_REVERSAL");
    expect(r.quotes).toEqual(["a quote"]);
  });

  it("keeps a stored row a clash when the cached reply had no readable status", () => {
    const flag = record({ Status: "Open", "Clash Type": "HIDDEN_DEPENDENCY" });
    const r = resultForFlag(flag, readResult({ flags: [] }));
    expect(r.status).toBe("CLASH");
  });
});
