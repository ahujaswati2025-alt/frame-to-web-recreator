import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ErrorBox, Shell, Skeleton } from "@/components/ledger-ui";
import { FlagCard } from "@/components/flag-card";
import { fetchFlags, HttpError, replyCache } from "@/lib/ledger";

export const Route = createFileRoute("/flags/$id")({
  head: () => ({
    meta: [
      { title: "Clash detail — The Decision Ledger" },
      { name: "description", content: "Review a flagged clash with exact quotes and record a decision." },
      { property: "og:title", content: "Clash detail — The Decision Ledger" },
      { property: "og:description", content: "Review a flagged clash and record a decision." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags });
  const flag = q.data?.find((f) => f.id === id) ?? replyCache.get(id);

  return (
    <Shell>
      <Link to="/dashboard" className="text-sm font-medium text-primary hover:underline">← Back to dashboard</Link>
      <div className="mt-4">
        {flag ? (
          <FlagCard key={`${flag.id}-${String(flag.fields["Status"])}`} flag={flag} onDecided={() => q.refetch()} />
        ) : q.isPending ? (
          <div className="space-y-4 rounded-2xl bg-card p-8 shadow-soft">
            <Skeleton className="h-7 w-1/3" /><Skeleton className="h-24" /><Skeleton className="h-16" />
          </div>
        ) : q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="rounded-2xl bg-card p-8 text-center shadow-soft">
            <p className="font-semibold text-navy">This flag was not found in the ledger.</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
