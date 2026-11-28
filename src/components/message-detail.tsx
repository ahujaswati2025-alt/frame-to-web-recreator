import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { type FlagView, type LedgerMessage, clashLabel, formatIN } from "@/lib/ledger";
import { actionBadge } from "@/lib/message-input";
import { flagLabel, linkedMessageFlags, messageDate, messageValue } from "@/lib/message-details";

const STATUS_STYLES: Record<string, string> = {
  open: "bg-navy/10 text-navy",
  superseded: "bg-muted text-muted-foreground",
  closed: "bg-danger/10 text-danger",
};

export function MessageStatus({ status }: { status: string }) {
  return status.trim() ? <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLES[status.trim().toLowerCase()] ?? "bg-muted text-muted-foreground"}`}>{status}</span> : <>–</>;
}

export function MessageDetail({ message, flags, onClose }: { message: LedgerMessage | null; flags: FlagView[]; onClose: () => void }) {
  const linked = message ? linkedMessageFlags(message, flags) : [];
  return (
    <Sheet open={Boolean(message)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto bg-card p-6 sm:w-full sm:max-w-lg [&>button]:h-10 [&>button]:w-10 [&>button]:flex [&>button]:items-center [&>button]:justify-center">
        {message && <>
          <SheetHeader className="border-b border-border pb-5 pr-12 text-left">
            <p className="text-sm font-semibold text-muted-foreground">Statement ID</p>
            <SheetTitle className="break-words font-display text-3xl font-bold text-navy">{messageValue(message.id)}</SheetTitle>
            <div><MessageStatus status={message.status} /></div>
          </SheetHeader>
          <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-5 text-sm">
            {[
              ["Date", messageDate(message.date)], ["Speaker", message.speaker],
              ["Role", message.role], ["Authority", message.authority], ["Source", message.source],
              ...(message.decidedBy.trim() ? [["Decided by", message.decidedBy]] : []),
              ["Last updated", formatIN(message.decidedAt)],
            ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="font-semibold text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-foreground">{messageValue(value ?? "")}</dd></div>)}
          </dl>
          <section className="mt-6">
            <h3 className="text-sm font-semibold text-muted-foreground">Full message text</h3>
            <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-muted p-4 leading-relaxed">{messageValue(message.message)}</p>
          </section>
          <section className="mt-6 border-t border-border pt-5">
            <h3 className="font-display text-lg font-bold text-navy">Linked flags</h3>
            <p className="mt-1 text-sm text-muted-foreground">{message.linkedFlags.length ? `Linked to ${message.linkedFlags.length} flag(s)` : "–"}</p>
            <ul className="mt-4 space-y-4">
              {linked.map((flag) => <li key={flag.id} className="rounded-lg border border-border p-4">
                <h4 className="mb-3 font-semibold text-navy">{flagLabel(flag.flagNo)}</h4>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {[["Clash type", clashLabel(flag.clashType)], ["Rule ID", flag.ruleIds], ["Status", flag.status], ["Action", flag.status === "Open" || flag.status === "Pending" ? "–" : actionBadge(flag.status, flag.note)]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-line break-words font-semibold">{messageValue(value ?? "")}</dd></div>)}
                </dl>
                <Button asChild className="mt-4" onClick={onClose}><Link to="/flags/$id/decide" params={{ id: flag.id }}>Open flag <ArrowRight aria-hidden /></Link></Button>
              </li>)}
            </ul>
          </section>
        </>}
      </SheetContent>
    </Sheet>
  );
}