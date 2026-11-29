import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isFutureInKolkata, kolkataToday, messageSchema, ROLES, SOURCES } from "@/lib/message-input";
import { ClashBadge, Chip, ErrorBox, ResultCard, Shell, StepProgress } from "@/components/ledger-ui";
import { fetchFlags, fetchLedger, HttpError, readResult, replyCache, resultCache, submissionFeedback, submitMessage, view, type Result, type LedgerMessage } from "@/lib/ledger";
import { cn } from "@/lib/utils";
import { LEDGER_URL } from "@/config";
import { newestFlags } from "@/lib/message-details";
import { FlagSummary } from "@/components/flag-summary";
import { MessageDetail } from "@/components/message-detail";

export const Route = createFileRoute("/check")({
  head: () => ({
    meta: [
      { title: "Check a message — The Decision Ledger" },
      { name: "description", content: "Paste a site instruction and check it against earlier instructions and the safety rules." },
      { property: "og:title", content: "Check a message — The Decision Ledger" },
      { property: "og:description", content: "Paste a site instruction and check it for clashes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PasteIn,
});

const EXAMPLE = "Crew B kal se Block A scaffolding start karega, renewal process mein hai.";

const short = (s: string) => (s.length > 40 ? s.slice(0, 40) + "…" : s);

function RecentClashes() {
  const navigate = useNavigate();
  const [selectedMessage, setSelectedMessage] = useState<LedgerMessage | null>(null);
  const ledger = useQuery({ queryKey: ["ledger-messages"], queryFn: fetchLedger, enabled: Boolean(LEDGER_URL), retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false, retry: 1 });
  const flags = (q.data ?? []).map(view);
  const latest = newestFlags(flags);

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-lg font-bold text-navy">Recent clashes</h2>
      {latest.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{q.isPending ? "Loading…" : "No flags in the ledger yet."}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {latest.map((f) => (
            <li key={f.id} tabIndex={0} aria-label={`Open flag F-${f.flagNo}`} onClick={() => void navigate({ to: "/flags/$id", params: { id: f.id } })} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); void navigate({ to: "/flags/$id", params: { id: f.id } }); } }} className="cursor-pointer rounded-lg border border-border p-3 transition-colors hover:bg-muted/60 focus-visible:outline focus-visible:outline-ring">
              <FlagSummary flag={f} rows={ledger.data?.rows ?? []} onSelect={setSelectedMessage} linkTitle />
            </li>
          ))}
        </ul>
      )}
      <Link to="/dashboard" className="mt-4 inline-block text-sm font-semibold text-navy underline">
        Open the dashboard
      </Link>
      <MessageDetail message={selectedMessage} flags={flags} rows={ledger.data?.rows ?? []} onSelect={setSelectedMessage} onClose={() => setSelectedMessage(null)} />
    </div>
  );
}

function PasteIn() {
  const navigate = useNavigate();
  const [source, setSource] = useState<string>("WhatsApp");
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [role, setRole] = useState("");
  const [date, setDate] = useState<Date>();
  const [dateOpen, setDateOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [feedback, setFeedback] = useState({ errorMessage: "", statementId: "" });
  useEffect(() => { setDate(kolkataToday()); }, []);
  const today = kolkataToday();
  const futureDate = date ? isFutureInKolkata(date, today) : false;
  const validation = messageSchema.safeParse({ message: text, speaker, role, date, source });
  const errors = attempted && !validation.success ? validation.error.flatten().fieldErrors : {};
  const fieldError = (name: keyof typeof errors) => errors[name]?.[0] ? <p id={`${name}-error`} role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[name]?.[0]}</p> : null;
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<number | string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [many, setMany] = useState<Result | null>(null);

  async function submit() {
    setAttempted(true);
    if (!validation.success || loading) return;
    setLoading(true);
    setErr(null);
    setResult(null);
    setMany(null);
    setFeedback({ errorMessage: "", statementId: "" });
    try {
      const reply = await submitMessage(validation.data);
      const saved = submissionFeedback(reply);
      setFeedback(saved);
      if (saved.errorMessage) return;
      const r = readResult(reply);
      r.flags.forEach((flag) => { replyCache.set(flag.id, flag); resultCache.set(flag.id, r); });
      if (!saved.statementId && r.status === "CLASH" && r.flags.length === 1 && r.flags[0]) {
        const f = r.flags[0];
        replyCache.set(f.id, f);
        resultCache.set(f.id, r);
        navigate({ to: "/flags/$id", params: { id: f.id } });
        return;
      }
      if (r.status === "CLASH" && r.flags.length > 1) {
        r.flags.forEach((f) => {
          replyCache.set(f.id, f);
          resultCache.set(f.id, r);
        });
        setMany(r);
        return;
      }
      setResult(r);
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <StepProgress current={1} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft animate-fade-up sm:p-8">
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">Paste a site message</h1>
          <p className="mt-2 text-muted-foreground">We'll check it against earlier instructions and the safety rules.</p>

          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>

          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-bold text-navy">Where did this message come from?</legend>
            <div className="flex flex-wrap gap-2.5">
              {SOURCES.map((s) => (
                <Button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  aria-pressed={source === s}
                  className={cn(
                    "min-h-11 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors",
                    source === s ? "border-navy bg-navy text-navy-foreground" : "border-border bg-card text-navy hover:border-navy/50",
                  )}
                >
                  {s}
                </Button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <label htmlFor="paste" className="mb-1 block text-sm font-bold text-navy">
              Message (required)
            </label>
            <textarea
              id="paste"
              rows={5}
              required
              maxLength={10000}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "message-error" : undefined}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter the site instruction…"
              className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
            />
            {fieldError("message")}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="speaker" className="mb-1 block text-sm font-bold text-navy">Speaker (required)</label>
              <input id="speaker" required maxLength={100} value={speaker} onChange={(event) => setSpeaker(event.target.value)} aria-invalid={Boolean(errors.speaker)} aria-describedby={errors.speaker ? "speaker-error" : undefined} className="min-h-12 w-full rounded-xl border border-input bg-card px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring" />
              {fieldError("speaker")}
            </div>
            <div>
              <label htmlFor="role" className="mb-1 block text-sm font-bold text-navy">Role (required)</label>
              <select id="role" required value={role} onChange={(event) => setRole(event.target.value)} aria-invalid={Boolean(errors.role)} aria-describedby={errors.role ? "role-error" : undefined} className="min-h-12 w-full rounded-xl border border-input bg-card px-3 py-3">
                <option value="">Select a role…</option>
                {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              {fieldError("role")}
            </div>
            <div>
              <label htmlFor="message-date" className="mb-1 block text-sm font-bold text-navy">Date (required)</label>
              <Popover open={dateOpen} onOpenChange={setDateOpen}>
                <PopoverTrigger asChild>
                  <Button id="message-date" type="button" variant="outline" aria-invalid={Boolean(errors.date) || futureDate} aria-describedby={errors.date || futureDate ? "date-error" : undefined} className="min-h-12 w-full justify-start rounded-xl font-normal">
                    <CalendarIcon aria-hidden /> {date ? format(date, "dd MMM yyyy") : "Select a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={(value) => { setDate(value); setDateOpen(false); }} disabled={{ after: today }} endMonth={today} className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
              {futureDate ? <p id="date-error" role="alert" className="mt-1 text-sm font-semibold text-danger">The message date cannot be in the future.</p> : fieldError("date")}
            </div>
          </div>

          <div className="mt-4 text-sm">
            <Button
              type="button"
              onClick={() => {
                setText(EXAMPLE);
                setSource("WhatsApp");
                setSpeaker("S. Khan");
                setRole("Site Supervisor");
                setDate(today);
              }}
              className="mt-3 min-h-11 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-navy hover:border-navy/50"
            >
              Use example
            </Button>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Button
              type="submit"
              disabled={loading || futureDate}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Check for clashes <ArrowRight className="h-5 w-5" aria-hidden />
            </Button>
            <p className="text-sm text-muted-foreground">Takes under a minute. Nothing is ever overwritten.</p>
          </div>
          </form>

          {feedback.errorMessage && <div role="alert" className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4 text-danger"><p className="font-bold">Invalid input – not saved</p><p className="mt-1 text-sm">{feedback.errorMessage}</p></div>}
          {feedback.statementId && <p role="status" className="mt-5 font-semibold text-navy">Saved to the ledger as {feedback.statementId}</p>}

          {loading && (
            <div role="status" className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/50 p-8 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
              <p className="font-medium text-navy">Checking against the ledger and safety rules… this can take up to a minute.</p>
            </div>
          )}

          {err !== null && (
            <div className="mt-5">
              <ErrorBox code={err} onRetry={submit} />
            </div>
          )}

          {result && <ResultCard result={result} pastedText={result.statement || text} className="mt-5" />}
        </div>

        <aside className="space-y-5">
          <RecentClashes />
          <div className="rounded-2xl bg-quote p-5">
            <h2 className="font-bold text-highlight-ink">How this works</h2>
            <p className="mt-2 text-sm text-foreground">The AI only points out clashes and quotes the exact lines. A person always decides.</p>
          </div>
        </aside>
      </div>

      {many && (
        <div className="mt-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-navy">Several clashes were found</h2>
          <ul className="space-y-3">
            {many.flags.map((flag) => {
              const f = view(flag);
              return (
                <li key={f.id} className="animate-fade-up">
                  <Link
                    to="/flags/$id"
                    params={{ id: f.id }}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-border border-l-4 border-l-danger bg-card p-4 shadow-soft hover:shadow-lift"
                  >
                    <ClashBadge type={f.clashType} />
                    {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
                    <span className="w-full text-sm italic text-foreground sm:w-auto sm:flex-1">“{short(f.newInstruction)}”</span>
                    <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      Open <ArrowRight className="h-4 w-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Shell>
  );
}
