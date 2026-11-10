import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription,
} from "@/components/ui/alert-dialog";
import { Chip, ClashBadge, ErrorBox, confTone, statusTone } from "@/components/ledger-ui";
import { decide, formatIN, HttpError, view, type Flag } from "@/lib/ledger";

function QuoteText({ q }: { q: string }) {
  return <p className="whitespace-pre-line italic text-foreground">“{q}”</p>;
}

export function FlagCard({ flag, onDecided }: { flag: Flag; onDecided?: () => Promise<unknown> | void }) {
  const f = view(flag);
  return (
    <article className="space-y-5 rounded-2xl bg-card p-5 shadow-soft sm:p-8">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-1 text-xl font-bold text-navy">Clash found</h2>
        <ClashBadge type={f.clashType} />
        {f.flagNo && <Chip tone="grey">Flag #{f.flagNo}</Chip>}
        <Chip tone={statusTone(f.status)}>{f.status}</Chip>
        {f.confidence && <Chip tone={confTone(f.confidence)}>Confidence: {f.confidence}</Chip>}
        {f.created && <span className="text-sm text-muted-foreground sm:ml-auto">{formatIN(f.created)}</span>}
      </div>
      {f.critical && (
        <div className="flex items-center gap-2 rounded-lg bg-danger px-4 py-2 font-bold tracking-wide text-danger-foreground">
          <ShieldAlert className="h-5 w-5" aria-hidden /> SAFETY-CRITICAL
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border-l-4 border-highlight bg-muted/60 p-4">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-navy">New instruction</h3>
          {f.newInstruction ? <QuoteText q={f.newInstruction} /> : <p className="text-sm text-muted-foreground">—</p>}
        </div>
        <div className="rounded-xl border-l-4 border-primary bg-muted/60 p-4">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-navy">Rule / earlier statement</h3>
          <div className="space-y-2">
            {f.others.length ? f.others.map((q, i) => <QuoteText key={i} q={q} />) : <p className="text-sm text-muted-foreground">—</p>}
          </div>
          {f.ruleIds && <p className="mt-2 text-xs text-muted-foreground">Rule IDs: {f.ruleIds}</p>}
        </div>
      </div>
      {f.reason && (
        <div>
          <h3 className="mb-1 font-semibold text-navy">Why this is a clash</h3>
          <p className="whitespace-pre-line text-foreground">{f.reason}</p>
        </div>
      )}
      {f.status === "Open" ? <DecisionPanel id={f.id} onDecided={onDecided} /> : (
        <div className="rounded-xl border border-border p-4">
          <h3 className="mb-2 font-semibold text-navy">Decision</h3>
          <dl className="grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-muted-foreground">Status</dt><dd><Chip tone={statusTone(f.status)}>{f.status}</Chip></dd>
            {f.decidedBy && <><dt className="text-muted-foreground">Decided by</dt><dd>{f.decidedBy}</dd></>}
            {f.decidedOn && <><dt className="text-muted-foreground">Decided on</dt><dd>{formatIN(f.decidedOn)}</dd></>}
            {f.note && <><dt className="text-muted-foreground">Decision note</dt><dd className="whitespace-pre-line">{f.note}</dd></>}
          </dl>
        </div>
      )}
    </article>
  );
}

function DecisionPanel({ id, onDecided }: { id: string; onDecided?: (() => Promise<unknown> | void) | undefined }) {
  const qc = useQueryClient();
  const [by, setBy] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<"Approved" | "Rejected" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<number | string | null>(null);
  const [done, setDone] = useState(false);
  const [last, setLast] = useState<"Approved" | "Rejected" | null>(null);
  const ready = !!by && !!note.trim() && !busy;

  async function send(d: "Approved" | "Rejected") {
    setBusy(true); setErr(null); setLast(d);
    try {
      await decide(id, d, note.trim());
      setDone(true);
      await qc.invalidateQueries({ queryKey: ["flags"] });
      await onDecided?.();
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (done) return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-success/10 p-4 font-semibold text-success">
      <CheckCircle2 className="h-5 w-5" aria-hidden /> Decision recorded
    </p>
  );

  return (
    <div className="space-y-4 rounded-xl border border-border p-4 sm:p-5">
      <h3 className="font-semibold text-navy">Decision</h3>
      <div>
        <label htmlFor={`by-${id}`} className="mb-1 block text-sm font-semibold text-navy">Decided by</label>
        <select id={`by-${id}`} value={by} onChange={(e) => setBy(e.target.value)} className="w-full rounded-lg border border-input bg-card px-3 py-2.5 sm:w-72">
          <option value="">Select…</option>
          <option value="R. Mehta">R. Mehta (Safety Officer)</option>
        </select>
      </div>
      <div>
        <label htmlFor={`note-${id}`} className="mb-1 block text-sm font-semibold text-navy">Reason for decision <span className="text-danger">*</span></label>
        <textarea id={`note-${id}`} rows={3} required value={note} onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-lg border border-input bg-card px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-ring" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button disabled={!ready} onClick={() => setPending("Rejected")}
          className="rounded-xl bg-danger px-6 py-3 text-base font-bold text-danger-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
          Block – follow the rule
        </button>
        <button disabled={!ready} onClick={() => setPending("Approved")}
          className="rounded-lg bg-muted px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-border disabled:cursor-not-allowed disabled:opacity-50">
          Allow as exception
        </button>
        {busy && <span className="text-sm text-muted-foreground">Recording…</span>}
      </div>
      {err !== null && <ErrorBox code={err} onRetry={() => last && send(last)} />}
      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure? This is recorded in the ledger.</AlertDialogTitle>
            <AlertDialogDescription>
              {pending === "Rejected" ? "Block – follow the rule" : "Allow as exception"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const d = pending!; setPending(null); send(d); }}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
