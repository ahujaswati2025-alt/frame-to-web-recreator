import { z } from "zod";
import { format } from "date-fns";
import words from "./english-words.txt?raw";

// Local common-word dictionary (first20hours/google-10000-english, public domain).
// Site identifiers, names and technical vocabulary may accompany at least three recognised words.
const dictionary = new Set(words.trim().split(/\s+/));
const tokens = (text: string) => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
export const SOURCES = ["WhatsApp", "Email", "Safety meeting", "Training record"] as const;
export const ROLES = ["Site Supervisor", "Project Manager", "HR and L&D", "Safety Officer", "Contractor", "Worker", "Other"] as const;

export const messageSchema = z.object({
  message: z.string().trim().min(20, "Message must have at least 20 characters.").max(10000, "Message must be 10,000 characters or fewer.")
    .refine((text) => tokens(text).length >= 5, "Message must have at least 5 words.")
    .refine((text) => !/([a-z])\1{3,}/i.test(text) && new Set(tokens(text).filter((word) => dictionary.has(word))).size >= 3,
      "Enter a meaningful message with at least 3 real words, not random text or repeated letters.")
    .refine((text) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text), "Message contains unsupported characters."),
  speaker: z.string().trim().min(1, "Speaker is required.").max(100, "Speaker must be 100 characters or fewer.")
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]*$/u, "Enter a speaker name without numbers, commas or line breaks."),
  role: z.enum(ROLES, { errorMap: () => ({ message: "Select a role." }) }),
  date: z.date({ required_error: "Date is required.", invalid_type_error: "Select a valid date." }),
  source: z.enum(SOURCES),
});

export type MessageInput = z.infer<typeof messageSchema>;
export function buildMessagePayload(input: unknown) {
  const value = messageSchema.parse(input);
  return { Source: value.source, Paste_in: `Text: ${value.message}\nSpeaker: ${value.speaker}, Role: ${value.role}, Date: ${format(value.date, "dd MMM yyyy")}` };
}

export type DecisionChoice = "block" | "allow" | "reassign" | "reschedule";
export const SAFETY_OPTIONS = [
  { value: "block" as const, label: "Block – stop until the requirement is met", prefix: "Block" },
  { value: "reassign" as const, label: "Reassign to a trained / certified worker", prefix: "Reassign" },
  { value: "reschedule" as const, label: "Reschedule after the training or renewal is complete", prefix: "Reschedule" },
];
export const noteSchema = z.string().trim().min(1, "Reason is required.").max(1000, "Reason must be 1,000 characters or fewer.");
export function decisionPayload(critical: boolean, choice: DecisionChoice, note: string) {
  const reason = noteSchema.parse(note);
  if (critical) {
    const option = SAFETY_OPTIONS.find((item) => item.value === choice);
    if (!option) throw new Error("Safety-critical requirements cannot be allowed as an exception.");
    return { decision: "Block" as const, note: `${option.prefix}: ${reason}` };
  }
  if (choice !== "block" && choice !== "allow") throw new Error("Select Block or Allow as exception.");
  return { decision: choice === "block" ? "Rejected" as const : "Approved" as const, note: reason };
}