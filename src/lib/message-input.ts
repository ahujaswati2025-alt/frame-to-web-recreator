import { z } from "zod";
import { format, startOfDay } from "date-fns";
import words from "./english-words.txt?raw";

// Local common-word dictionary (first20hours/google-10000-english, public domain).
// Site identifiers, names and technical vocabulary may accompany at least three recognised words.
const dictionary = new Set(words.trim().split(/\s+/));
// Common Hindi and Romanised Hindi words let bilingual site instructions pass the same checks.
for (const word of `aaj kal parson ab abhi baad pehle pahle se mein me hai hain tha thi the hoga hogi honge ho gaya gayi gaye ka ki ke ko aur ya nahi nahin na mat haan han ji yeh ye yah woh wo vah is us iska uska iski uski iske uske hum ham hamara hamari aap ap apka apki tum tumhara tumhari unka unki unke sab sabhi koi kuch har ek do teen char chaar paanch das kaam kam shuru start karo kar kare karen karein karega karegi karenge karna karne karke karte karta karti kiya kiye kijiye karlo karle kardo karenge ruk ruko roko rukna band chalu chahiye chahie chahiye bina hone hona hota hoti hote tak tab jab jabtak tabtak kyunki lekin magar agar warna phir fir bhi bahut zyada jyada kam pura poora puri poori pure poore adhura adhoora poora karega lenge lena lene le lo liya liye dena dene de denge diya bhejo bhejna bhej bheje bhejenge bhejna mile mila milne mil gaya jayega jayegi jayenge jao jana jane jaye jaayega aana aaye aayega aayegi aayenge karwa karwana karwaye karwao dekho dekh dekhna dekhen dekhkar check jaanch janch jaancho dhyan dhyaan suraksha surakshit niyam niyamon zaroor zaruri zaroori jaruri zaroorat avashyak prashikshan praman patra pramanpatra navinikaran navi karan mazdoor majdoor karmchari karyakarta team dal samay waqt din raat subah shaam aajkal site jagah upar neeche niche baithak meeting adhikari zimmedari zimmedar anumati manzoori ijazat rok rokna rokne intezar intazaar pratiksha taiyar tayyar yogya prashikshit paas samapt khatam khatam hone saath sath liye wajah wajahse aage piche peeche jaldi der kab kahan kaha kaise kyon kyun kyu kis kiske jisko jiska jiske jo toh to bol bola boli bolna batao batana bataya chal chale chalega chalegi chalenge chalna aayen laga lagao lagana lagne lagega lagegi badal badlo badalna dusra doosra dusri doosri naya naye nayi pakka sahi galat theek thik varna wapas wapasi laut baaki baki karaya karai karayi karaye humko aapko unko inko usko isko hame hume hamein mujhe mera meri mere tumhe tumko sabko aisa aise waise jaisa jaise bilkul turant yahan wahan yaha waha ban bana banao banana banega banegi banenge uthao hatao rakho rakhna rakh li lao layen likho likhna padho padhna suno sunna seekho sikhna seekhna sikhao sikhaya samjho samajhna samjha samjhao
आज कल अब अभी बाद पहले से में है हैं था थी थे होगा होगी होंगे हो गया गई गए का की के को और या नहीं मत हाँ यह वह इस उस हम हमारा हमारी आप आपका आपकी तुम सब सभी कोई कुछ हर एक दो तीन चार पांच काम शुरू करो कर करें करेगा करेगी करेंगे करना करने करके करते किया किए तक तब जब क्योंकि लेकिन अगर फिर भी पूरा पूरी पूरे बिना होना होने चाहिए रुकना रुको रोकना बंद चालू लो लें लिया देना दें दिया भेजो मिले जाएगा जाएगी जाएंगे जाओ आना आए सुरक्षा सुरक्षित नियम नियमों जरूरी प्रशिक्षण प्रमाणपत्र नवीनीकरण मजदूर कर्मचारी समय दिन रात सुबह शाम जगह अधिकारी अनुमति रोक इंतजार तैयार योग्य प्रशिक्षित समाप्त साथ लिए आगे पीछे जल्दी देर कब कहाँ कैसे क्यों सही गलत तुरंत यहाँ वहाँ रखो जाँच जांच` .trim().split(/\s+/)) dictionary.add(word);
const tokens = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)?/gu) ?? [];
export const SOURCES = ["WhatsApp", "Email", "Safety meeting", "Training record"] as const;
export const ROLES = ["Site Supervisor", "Project Manager", "HR and L&D", "Safety Officer", "Contractor", "Worker", "Other"] as const;

// A message can only be dated up to today in India, so the picker's maximum is that day.
const kolkataDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
/** Today's calendar day in India (Asia/Kolkata), as a local date at midnight. */
export function kolkataToday(now: Date = new Date()): Date {
  const parts = kolkataDay.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  return new Date(part("year"), part("month") - 1, part("day"));
}
/** True when the date falls on a calendar day after today in India. */
export function isFutureInKolkata(date: Date, today: Date = kolkataToday()): boolean {
  return startOfDay(date).getTime() > startOfDay(today).getTime();
}

export const messageSchema = z.object({
  message: z.string().trim().min(20, "Message must have at least 20 characters.").max(10000, "Message must be 10,000 characters or fewer.")
    .refine((text) => tokens(text).length >= 5, "Message must have at least 5 words.")
    .refine((text) => !/([a-z])\1{3,}/i.test(text) && new Set(tokens(text).filter((word) => dictionary.has(word))).size >= 3,
      "Enter a meaningful message with at least 3 real words, not random text or repeated letters.")
    .refine((text) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text), "Message contains unsupported characters."),
  speaker: z.string().trim().min(1, "Speaker is required.").max(100, "Speaker must be 100 characters or fewer.")
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]*$/u, "Enter a speaker name without numbers, commas or line breaks."),
  role: z.enum(ROLES, { errorMap: () => ({ message: "Select a role." }) }),
  date: z.date({ required_error: "Date is required.", invalid_type_error: "Select a valid date." })
    .refine((value) => !isFutureInKolkata(value), "The message date cannot be in the future."),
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
  { value: "reassign" as const, label: "Reassign to a trained / certified worker", prefix: "Reassign to a trained worker" },
  { value: "reschedule" as const, label: "Reschedule after the training or renewal is complete", prefix: "Reschedule after training" },
];
export const noteSchema = z.string().trim().min(1, "Reason is required.").max(1000, "Reason must be 1,000 characters or fewer.");
export function decisionPayload(critical: boolean, choice: DecisionChoice, note: string) {
  const reason = noteSchema.parse(note);
  if (critical) {
    const option = SAFETY_OPTIONS.find((item) => item.value === choice);
    if (!option) throw new Error("Safety-critical requirements cannot be allowed as an exception.");
    return { decision: "Block" as const, note: `${option.prefix} – ${reason}` };
  }
  if (choice !== "block" && choice !== "allow") throw new Error("Select Block or Allow as exception.");
  return { decision: choice === "block" ? "Rejected" as const : "Approved" as const, note: reason };
}
/** Action badge for a decided flag, worked out from the start of its reason. */
export function actionFromReason(note: string): "Reassigned" | "Rescheduled" | "Blocked" {
  const t = note.trim();
  if (t.startsWith("Reassign")) return "Reassigned";
  if (t.startsWith("Reschedule")) return "Rescheduled";
  return "Blocked";
}

/** Action badge for a decided flag: the status decides first, the reason only for Rejected. */
export function actionBadge(status: string, note: string): string {
  if (status === "Approved") return "Allowed (old exception)";
  if (status === "Dismissed") return "Dismissed";
  return actionFromReason(note);
}
