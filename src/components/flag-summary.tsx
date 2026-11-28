import { Link } from "@tanstack/react-router";
import { Chip } from "@/components/ledger-ui";
import { FlagMessageLinks } from "@/components/flag-message-links";
import { type FlagView, type LedgerMessage } from "@/lib/ledger";
import { flagLabel } from "@/lib/message-details";
import { actionBadge } from "@/lib/message-input";

const STATUS_STYLES: Record<string, string> = {
  Open: "bg-navy/10 text-navy",
  Approved: "bg-success/12 text-success",
  Rejected: "bg-danger/10 text-danger",
  Dismissed: "bg-muted text-muted-foreground",
};

export function FlagSummary({ flag, rows, onSelect, linkTitle = false }: { flag: FlagView; rows: LedgerMessage[]; onSelect: (message: LedgerMessage) => void; linkTitle?: boolean }) {
  const text = flag.newInstruction.length > 60 ? `${flag.newInstruction.slice(0, 60)}…` : flag.newInstruction || "–";
  return <div className="min-w-0">
    <h4 className="text-sm font-bold text-navy">
      {linkTitle ? <Link to="/flags/$id" params={{ id: flag.id }} className="hover:underline" onClick={(event) => event.stopPropagation()}>{flagLabel(flag.flagNo)}</Link> : flagLabel(flag.flagNo)}
    </h4>
    <p className="mt-1 break-words text-sm text-foreground">{text}</p>
    <FlagMessageLinks flag={flag} rows={rows} onSelect={onSelect} />
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[flag.status] ?? "bg-muted text-muted-foreground"}`}>{flag.status}</span>
      <Chip tone="teal">Action: {actionBadge(flag.status, flag.note)}</Chip>
    </div>
  </div>;
}