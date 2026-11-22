import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchLedger, HttpError } from "@/lib/ledger";
import { LEDGER_URL } from "@/config";

export function AllMessages() {
  const query = useQuery({ queryKey: ["ledger-messages"], queryFn: fetchLedger, enabled: Boolean(LEDGER_URL), retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  return (
    <section className="mt-6" aria-label="All messages">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-navy">All messages</h2>
        {LEDGER_URL && <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw aria-hidden /> Refresh messages</Button>}
      </div>
      {!LEDGER_URL ? <p role="status" className="mt-4 rounded-xl bg-muted p-6 text-center font-semibold text-navy">Ledger view coming soon</p> : query.isPending ? <p role="status" className="mt-4 text-muted-foreground">Loading saved messages…</p> : query.isError ? (
        <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4">
          <p className="font-semibold text-danger">Could not load saved messages.</p>
          <p className="mt-1 text-sm text-danger">{query.error instanceof HttpError && query.error.code === 404 ? "The supplied link is not registered for GET requests. A saved-message GET link is needed." : "Please check the saved-message connection and try again."}</p>
          <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button>
        </div>
      ) : !query.data?.length ? <p className="mt-4 rounded-xl bg-muted p-6 text-center font-semibold text-navy">No records found.</p> : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-muted text-navy"><tr>{["ID", "Date", "Speaker", "Role", "Source", "Message", "Status"].map((label) => <th key={label} scope="col" className="px-4 py-3 font-bold">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-border bg-card">
              {query.data.map((row) => <tr key={row.id}>
                <td className="px-4 py-3 font-semibold text-navy">{row.id}</td>
                <td className="px-4 py-3">{row.date || "–"}</td>
                <td className="px-4 py-3">{row.speaker || "–"}</td>
                <td className="px-4 py-3">{row.role || "–"}</td>
                <td className="px-4 py-3">{row.source || "–"}</td>
                <td className="max-w-sm break-words px-4 py-3">{row.message.slice(0, 80)}</td>
                <td className="px-4 py-3">{row.status || "–"}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}