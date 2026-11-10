import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2, Shield, Unlock } from "lucide-react";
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
import { decide, fetchFlags, formatIN, HttpError, replyCache, view } from "@/lib/ledger";
import { cn } from "@/lib/utils";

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

type Choice = "block" | "allow";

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
  const [done, setDone] = useState<{ decision: "Approved" | "Rejected"; note: string; at: string } | null>(null);

  const ready = !!choice && !!by && !!note.trim() && !busy;

  async function send(c: Choice) {
    const decision = c === "block" ? ("Rejected" as const) : ("Approved" as const);
    setBusy(true);
    setErr(null);
    try {
      await decide(id, decision, note.trim());
      setDone({ decision, note: note.trim(), at: new Date().toISOString() });
      await qc.invalidateQueries({ queryKey: ["flags"] });
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Shell>
        <div className="mx-auto max-w-lg space-y-6 rounded-3xl bg-card p-8 text-center shadow-soft animate-fade-up">
          <CheckCircle2 className="mx-auto h-20 w-20 text-success animate-pop-in" aria-hidden />
          <h1 className="text-3xl font-extrabold text-navy">Decision recorded</h1>
          <dl className="grid gap-1.5 rounded-2xl bg-muted p-4 text-left text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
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
              onClick={() => navigate({ to: "/" })}
              className="min-h-12 rounded-xl border border-primary px-6 py-3 font-bold text-primary hover:bg-primary/5"
            >
              Check another message
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <StepProgress current={3} />

      {!f ? (
        q.isPending ? (
          <div className="space-y-4 rounded-2xl bg-card p-8 shadow-soft">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="h-24" />
          </div>
        ) : q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="rounded-2xl bg-card p-8 text-center shadow-soft">
            <p className="font-semibold text-navy">This flag was not found in the ledger.</p>
          </div>
        )
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-4 shadow-soft animate-fade-up">
            <ClashBadge type={f.clashType} />
            {f.critical && <Chip tone="red">Safety-critical</Chip>}
            <span className="w-full truncate text-sm italic text-foreground sm:w-auto sm:flex-1">“{f.newInstruction}”</span>
            <Link to="/flags/$id" params={{ id: f.id }} className="text-sm font-semibold text-primary hover:underline">
              See full clash
            </Link>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">What should happen?</h1>

          <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Decision">
            <button
              type="button"
              role="radio"
              aria-checked={choice === "block"}
              onClick={() => setChoice("block")}
              className={cn(
                "relative min-h-12 rounded-2xl border-2 p-5 text-left shadow-soft transition-colors",
                choice === "block" ? "border-danger bg-danger/10" : "border-border bg-card hover:border-danger/50",
              )}
            >
              {f.critical && (
                <span className="absolute right-3 top-3 rounded-full bg-highlight/25 px-2.5 py-0.5 text-xs font-bold text-highlight-ink">
                  Recommended
                </span>
              )}
              <span className="flex items-center gap-2 text-lg font-bold text-danger">
                <Shield className="h-6 w-6" aria-hidden /> Block – follow the rule
              </span>
              <p className="mt-2 text-sm text-muted-foreground">The work waits until the rule is met.</p>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={choice === "allow"}
              onClick={() => setChoice("allow")}
              className={cn(
                "min-h-12 rounded-2xl border-2 p-5 text-left shadow-soft transition-colors",
                choice === "allow" ? "border-muted-foreground bg-muted" : "border-border bg-card hover:border-muted-foreground/50",
              )}
            >
              <span className="flex items-center gap-2 text-lg font-bold text-muted-foreground">
                <Unlock className="h-6 w-6" aria-hidden /> Allow as exception
              </span>
              <p className="mt-2 text-sm text-muted-foreground">The work goes ahead as an exception. You take responsibility.</p>
            </button>
          </div>

          <div className="space-y-5 rounded-2xl bg-card p-5 shadow-soft sm:p-6">
            <div>
              <label htmlFor="by" className="mb-1 block text-base font-semibold text-navy">
                Decided by
              </label>
              <select
                id="by"
                value={by}
                onChange={(e) => setBy(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-input bg-card px-3 py-2.5 sm:w-80"
              >
                <option value="">Select…</option>
                <option value="R. Mehta">R. Mehta (Safety Officer)</option>
              </select>
            </div>
            <div>
              <label htmlFor="note" className="mb-1 block text-base font-semibold text-navy">
                Reason for your decision <span className="text-danger">*</span>
              </label>
              <textarea
                id="note"
                rows={3}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Wait for LOTO training to finish"
                className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <button
              onClick={() => setConfirming(true)}
              disabled={!ready}
              className="min-h-12 w-full rounded-xl bg-primary px-6 py-3.5 text-lg font-bold text-primary-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {busy ? "Recording…" : "Confirm decision"}
            </button>
            {err !== null && <ErrorBox code={err} onRetry={() => choice && send(choice)} />}
          </div>

          <AlertDialog open={confirming} onOpenChange={(o) => !o && setConfirming(false)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>This will be recorded in the ledger and cannot be undone. Confirm?</AlertDialogTitle>
                <AlertDialogDescription>
                  {choice === "block" ? "Block – follow the rule" : "Allow as exception"}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    const c = choice!;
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
