import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchLedger, type LedgerMessage } from "@/lib/ledger";
import { LEDGER_URL } from "@/config";
import { MessageStatus } from "@/components/message-detail";
import { messageDate, messageValue } from "@/lib/message-details";

const COLUMNS = ["Statement ID", "Date", "Speaker", "Role", "Source", "Text", "Status"];

const orDash = messageValue;

export function AllMessages({ onSelect }: { onSelect: (message: LedgerMessage) => void }) {
  const query = useQuery({ queryKey: ["ledger-messages"], queryFn: fetchLedger, enabled: Boolean(LEDGER_URL), retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  const data = query.data;
  return (
    <section className="mt-6" aria-label="All messages">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-navy">All messages</h2>
        {LEDGER_URL && (
          <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
            <RefreshCw aria-hidden /> Refresh
          </Button>
        )}
      </div>
      {!LEDGER_URL ? (
        <p role="status" className="mt-4 rounded-xl bg-muted p-6 text-center font-semibold text-navy">Ledger view coming soon</p>
      ) : query.isPending ? (
        <p role="status" className="mt-4 text-muted-foreground">Loading messages…</p>
      ) : query.isError ? (
        <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4">
          <p className="font-semibold text-danger">Could not load the ledger right now. Please try Refresh.</p>
          <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Refresh</Button>
        </div>
      ) : !data?.rows.length ? (
        <p className="mt-4 rounded-xl bg-muted p-6 text-center font-semibold text-navy">No messages saved yet.</p>
      ) : (
        <>
          <p className="mt-4 text-sm font-semibold text-navy">Total messages: {data.count}</p>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-muted text-navy">
                <tr>{COLUMNS.map((label) => <th key={label} scope="col" className="px-4 py-3 font-bold">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {data.rows.map((row) => (
                  <tr key={row.id || row.message} tabIndex={0} aria-label={`View message ${orDash(row.id)}`} onClick={() => onSelect(row)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(row); } }} className="cursor-pointer transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline focus-visible:outline-ring">
                    <td className="px-4 py-3 font-semibold text-navy">{orDash(row.id)}</td>
                    <td className="px-4 py-3">{messageDate(row.date)}</td>
                    <td className="px-4 py-3">{orDash(row.speaker)}</td>
                    <td className="px-4 py-3">{orDash(row.role)}</td>
                    <td className="px-4 py-3">{orDash(row.source)}</td>
                    <td className="max-w-sm break-words px-4 py-3">{orDash(row.message)}</td>
                    <td className="px-4 py-3">
                      <MessageStatus status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
