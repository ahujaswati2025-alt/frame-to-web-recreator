import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Chip, ClashBadge, ErrorBox, Shell, Skeleton, StepProgress } from "@/components/ledger-ui";
import { decide, decisionError, fetchFlags, formatIN, HttpError, replyCache, view } from "@/lib/ledger";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { decisionPayload, noteSchema, SAFETY_OPTIONS, type DecisionChoice } from "@/lib/message-input";

export const Route = createFileRoute("/flags/$id_/decide")({
  head: () => ({
    meta: [
      { title: "Make a decision — The Decision Ledger" },
      { name: "description", content: "Decide what should happen with a flagged clash." },
      { property: "og:title", content: "Make a decision — The Decision Ledger" },
      { property: "og:description", content: "Decide what should happen with a flagged clash." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Decision,
});

type Choice = DecisionChoice;

const short = (s: string) => (s.length > 60 ? s.slice(0, 60) + "…" : s);

function Decision() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags, staleTime: Infinity, refetchOnWindowFocus: false });
  const flag = q.data?.find((fl) => fl.id === id) ?? replyCache.get(id);
  const f = flag ? view(flag) : null;

  const [choice, setChoice] = useState<Choice | null>(null);
  const [by, setBy] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<number | string | null>(null);
  const [replyError, setReplyError] = useState("");
  const [done, setDone] = useState<{ decision: "Approved" | "Rejected" | "Block"; note: string; at: string } | null>(null);

  const selectedChoice = f?.critical ? choice === "reassign" || choice === "reschedule" ? choice : "block" : choice === "block" || choice === "allow" ? choice : null;
  const reason = noteSchema.safeParse(note);
  const ready = !!selectedChoice && !!by && reason.success && !busy;

  async function send(c: Choice) {
    if (!f || !by || busy || !reason.success) return;
    setBusy(true);
    setErr(null);
    setReplyError("");
    try {
      const payload = decisionPayload(f.critical, c, note);
      const reply = await decide(id, payload.decision, payload.note);
      const errorMessage = decisionError(reply);
      if (errorMessage) { setReplyError(errorMessage); return; }
      setDone({ ...payload, at: new Date().toISOString() });
      await qc.invalidateQueries({ queryKey: ["flags"] });
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Shell userLabel="R. Mehta · Safety Officer">
        <StepProgress current={3} />
        <div className="mx-auto max-w-lg space-y-6 rounded-2xl border border-border bg-card p-8 text-center shadow-soft animate-fade-up">
          <CheckCircle2 className="mx-auto h-20 w-20 text-success animate-pop-in" aria-hidden />
          <h1 className="font-display text-3xl font-bold text-navy">Decision recorded</h1>
          <dl className="grid gap-1.5 rounded-xl bg-muted p-4 text-left text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-muted-foreground">Decision</dt>
            <dd>
              <Chip tone={done.decision === "Approved" ? "green" : "red"}>
                {done.decision === "Approved" ? "Allowed as exception" : "Blocked – follow the rule"}
              </Chip>
            </dd>
            <dt className="text-muted-foreground">Decided by</dt>
            <dd>R. Mehta</dd>
            <dt className="text-muted-foreground">Date and time</dt>
            <dd>{formatIN(done.at)}</dd>
            <dt className="text-muted-foreground">Reason</dt>
            <dd className="whitespace-pre-line">{done.note}</dd>
          </dl>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              onClick={() => navigate({ to: "/dashboard" })}
              className="min-h-12 rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground shadow-soft hover:opacity-90"
            >
              Go to dashboard
            </button>
            <button
              onClick={() => navigate({ to: "/check" })}
              className="min-h-12 rounded-xl border border-border bg-card px-6 py-3 font-bold text-navy hover:border-navy/50"
            >
              Check another message
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell userLabel="R. Mehta · Safety Officer">
      <StepProgress current={3} />

      {!f ? (
        q.isPending ? (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-8 shadow-soft">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="h-24" />
          </div>
        ) : q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
            <p className="font-semibold text-navy">This flag was not found in the ledger.</p>
          </div>
        )
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-4 shadow-soft animate-fade-up">
            <ClashBadge type={f.clashType} />
            {f.critical && <Chip tone="red">Safety-critical</Chip>}
            <span className="w-full truncate text-sm italic text-foreground sm:w-auto sm:flex-1">"{short(f.newInstruction)}"</span>
            <Link to="/flags/$id" params={{ id: f.id }} className="text-sm font-semibold text-navy underline">
              See full clash
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-8">
              <h1 className="font-display text-3xl font-bold tracking-tight text-navy">What should happen?</h1>

              {f.critical && <p className="mt-5 rounded-xl bg-quote p-4 text-sm font-semibold text-highlight-ink">Safety-critical requirements cannot be bypassed by exception – not for deadlines, cost, urgency or managerial approval.</p>}
              <div className={cn("mt-5 grid gap-4", !f.critical && "sm:grid-cols-2")} role="radiogroup" aria-label="Decision">
                {f.critical ? SAFETY_OPTIONS.map((option) => (
                  <Button key={option.value} type="button" variant="outline" role="radio" aria-checked={selectedChoice === option.value} onClick={() => setChoice(option.value)} className={cn("h-auto min-h-12 justify-start whitespace-normal rounded-2xl border-2 p-5 text-left text-lg font-bold text-danger", selectedChoice === option.value ? "border-danger bg-danger/8" : "border-border bg-card hover:border-danger/50")}>
                    {option.label}
                  </Button>
                )) : <>
                <Button
                  type="button"
                  role="radio"
                  aria-checked={selectedChoice === "block"}
                  onClick={() => setChoice("block")}
                  className={cn(
                    "relative h-auto min-h-12 flex-col items-start whitespace-normal rounded-2xl border-2 bg-card p-5 text-left transition-colors",
                    selectedChoice === "block" ? "border-danger bg-danger/8" : "border-border bg-card hover:border-danger/50",
                  )}
                >
                  <span className="flex flex-wrap items-center gap-2 text-lg font-bold text-danger">
                    Block – follow the rule
                    {f.critical && (
                      <span className="rounded-full bg-danger px-2.5 py-0.5 text-xs font-bold text-danger-foreground">Recommended</span>
                    )}
                  </span>
                  <p className="mt-2 text-sm text-muted-foreground">The work waits until the rule is met.</p>
                </Button>
                <Button
                  type="button"
                  role="radio"
                  aria-checked={selectedChoice === "allow"}
                  onClick={() => setChoice("allow")}
                  className={cn(
                    "h-auto min-h-12 flex-col items-start whitespace-normal rounded-2xl border-2 bg-card p-5 text-left transition-colors",
                    selectedChoice === "allow" ? "border-navy bg-muted" : "border-border bg-card hover:border-navy/40",
                  )}
                >
                  <span className="text-lg font-bold text-navy">Allow as exception</span>
                  <p className="mt-2 text-sm text-muted-foreground">The work goes ahead as an exception. You take responsibility.</p>
                </Button>
                </>}
              </div>

              <div className="mt-6">
                <label htmlFor="by" className="mb-1 block text-sm font-bold text-navy">
                  Decided by
                </label>
                <select
                  id="by"
                  value={by}
                  onChange={(e) => setBy(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-card px-3 py-2.5"
                >
                  <option value="">Select…</option>
                  <option value="R. Mehta">R. Mehta (Safety Officer)</option>
                </select>
              </div>

              <div className="mt-5">
                <label htmlFor="note" className="mb-1 block text-sm font-bold text-navy">
                  Reason for your decision
                </label>
                <textarea
                  id="note"
                  rows={3}
                  required
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Wait for LOTO training to finish"
                  className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
                />
                {!reason.success && note.length > 0 && <p role="alert" className="mt-1 text-sm text-danger">{reason.error.issues[0]?.message}</p>}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => setConfirming(true)}
                  disabled={!ready}
                  className="min-h-12 rounded-xl bg-danger px-6 py-3 text-base font-bold text-danger-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Recording…" : "Confirm decision"}
                </button>
                <p className="text-sm text-muted-foreground">Saved with your name and time. Nothing is overwritten.</p>
              </div>
              {err !== null && (
                <div className="mt-4">
                  <ErrorBox code={err} onRetry={() => selectedChoice && send(selectedChoice)} />
                </div>
              )}
              {replyError && <p role="alert" className="mt-4 text-sm font-semibold text-danger">{replyError}</p>}
            </div>

            <aside>
              <div className="rounded-2xl bg-quote p-5">
                <h2 className="font-bold text-highlight-ink">People decide</h2>
                <p className="mt-2 text-sm text-foreground">
                  Only R. Mehta can decide a safety-critical clash. The AI never approves or rejects.
                </p>
              </div>
            </aside>
          </div>

          <AlertDialog open={confirming} onOpenChange={(o) => !o && setConfirming(false)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>This will be recorded in the ledger and cannot be undone. Confirm?</AlertDialogTitle>
                <AlertDialogDescription>
                  {f.critical ? SAFETY_OPTIONS.find((option) => option.value === selectedChoice)?.label : selectedChoice === "block" ? "Block – follow the rule" : "Allow as exception"}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    const c = selectedChoice;
                    if (!c) return;
                    setConfirming(false);
                    send(c);
                  }}
                >
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </Shell>
  );
}
