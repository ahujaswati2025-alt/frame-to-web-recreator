import { type FlagView, type LedgerMessage } from "@/lib/ledger";

export const messageValue = (value: string) => value.trim() ? value : "–";

export function flagLabel(flagNo: string): string {
  const number = flagNo.trim().replace(/^(?:Flag\s+)?F-/i, "").replace(/^#/, "");
  return number ? `Flag F-${number}` : "Flag –";
}

export function messagesForFlag(rows: LedgerMessage[], flag: FlagView): LedgerMessage[] {
  const messages = flag.messageRefs.flatMap((ref) => {
    const message = rows.find((row) => row.id === ref || (row.recordId && row.recordId === ref));
    return message?.id.trim() ? [message] : [];
  });
  const linked = messages.length ? messages : rows.filter((row) => row.linkedFlags.includes(flag.id) && row.id.trim());
  return [...new Map(linked.map((message) => [message.id, message])).values()];
}

export function newestFlags(flags: FlagView[]): FlagView[] {
  const number = (flag: FlagView) => Number(flag.flagNo.replace(/\D/g, "")) || 0;
  return [...flags].sort((a, b) => number(b) - number(a)).slice(0, 3);
}

export function messageDate(value: string): string {
  if (!value.trim()) return "–";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export function messageForFlag(rows: LedgerMessage[], flag: FlagView): LedgerMessage | undefined {
  const linked = rows.filter((row) => row.linkedFlags.includes(flag.id));
  return linked.find((row) => row.message.trim() === flag.statement.trim()) ?? linked[0];
}

export function linkedMessageFlags(message: LedgerMessage, flags: FlagView[]): FlagView[] {
  return message.linkedFlags.flatMap((id) => {
    const flag = flags.find((flag) => flag.id === id);
    return flag ? [flag] : [];
  });
}