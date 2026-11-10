import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardPaste, Quote, UserCheck } from "lucide-react";
import { Counter, ErrorBox, Shell } from "@/components/ledger-ui";
import { fetchFlags, HttpError, view } from "@/lib/ledger";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Decision Ledger — AI proposes. People decide." },
      { name: "description", content: "Catch clashes between site instructions and safety rules before work starts." },
      { property: "og:title", content: "The Decision Ledger" },
      { property: "og:description", content: "Catch clashes between site instructions and safety rules before work starts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const q = useQuery({ queryKey: ["flags"], queryFn: fetchFlags });
  const flags = q.data?.map(view);
  const open = flags?.filter((f) => f.status === "Open");
  const steps = [
    { icon: ClipboardPaste, t: "Paste a site message" },
    { icon: Quote, t: "AI finds clashes with exact quotes" },
    { icon: UserCheck, t: "The safety officer decides" },
  ];
  return (
    <Shell>
      <section className="py-6 text-center sm:py-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-navy sm:text-5xl">The Decision Ledger</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Catch clashes between site instructions and safety rules before work starts.
        </p>
        <p className="mt-3 inline-block rounded-full bg-highlight/20 px-4 py-1 text-sm font-semibold text-highlight-ink">
          AI proposes. People decide.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/new" className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-soft hover:opacity-90">
            Check a new message
          </Link>
          <Link to="/dashboard" className="rounded-xl border border-primary px-6 py-3 font-semibold text-primary hover:bg-primary/5">
            Open dashboard
          </Link>
        </div>
      </section>

      <ol className="mt-6 grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.t} className="flex items-center gap-4 rounded-xl bg-card p-5 shadow-soft">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <s.icon className="h-6 w-6" aria-hidden />
            </span>
            <span><span className="block text-xs font-bold text-highlight-ink">Step {i + 1}</span><span className="font-semibold text-navy">{s.t}</span></span>
          </li>
        ))}
      </ol>

      <section className="mt-10" aria-label="Live counters">
        {q.isError ? (
          <ErrorBox code={(q.error as HttpError).code ?? "Error"} onRetry={() => q.refetch()} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Counter label="Open clashes" value={open ? open.length : null} />
            <Counter label="Safety-critical open" value={open ? open.filter((f) => f.critical).length : null} tone="text-danger" />
            <Counter label="Decided" value={flags ? flags.filter((f) => f.status === "Approved" || f.status === "Rejected").length : null} tone="text-success" />
          </div>
        )}
      </section>
    </Shell>
  );
}
