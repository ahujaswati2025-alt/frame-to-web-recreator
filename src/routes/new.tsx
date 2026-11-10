import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorBox, Shell } from "@/components/ledger-ui";
import { FlagCard } from "@/components/flag-card";
import { HttpError, isNoClash, replyCache, submitMessage, toFlags, type Flag } from "@/lib/ledger";

export const Route = createFileRoute("/new")({
  head: () => ({
    meta: [
      { title: "New message — The Decision Ledger" },
      { name: "description", content: "Paste a site instruction and check it against earlier statements and safety rules." },
      { property: "og:title", content: "New message — The Decision Ledger" },
      { property: "og:description", content: "Paste a site instruction and check it for clashes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewMessage,
});

const SOURCES = ["WhatsApp", "Email", "Safety meeting", "Training record"];
const EXAMPLE = `Text: Crew C ko live panel ka kaam aaj se start karne do. LOTO training baad mein complete kar lenge.
Speaker: Neha, Role: HR/L&D, Date: 24 Oct 2026`;

function NewMessage() {
  const navigate = useNavigate();
  const [source, setSource] = useState<string>("WhatsApp");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<number | string | null>(null);
  const [noClash, setNoClash] = useState(false);
  const [many, setMany] = useState<Flag[] | null>(null);

  async function submit() {
    setLoading(true); setErr(null); setNoClash(false); setMany(null);
    try {
      const data = await submitMessage(source, text);
      const flags = toFlags(data);
      if (flags.length === 0 || isNoClash(data)) {
        setNoClash(true);
      } else if (flags.length === 1 && flags[0]) {
        replyCache.set(flags[0]!.id, flags[0]!);
        navigate({ to: "/flags/$id", params: { id: flags[0]!.id } });
      } else {
        flags.forEach((f) => replyCache.set(f.id, f));
        setMany(flags);
      }
    } catch (e) {
      setErr(e instanceof HttpError ? e.code : "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <h1 className="text-3xl font-bold text-navy">New message</h1>
      <div className="mt-6 space-y-5 rounded-2xl bg-card p-5 shadow-soft sm:p-8">
        <div>
          <label htmlFor="source" className="mb-1 block text-sm font-semibold text-navy">Source</label>
          <select id="source" value={source} onChange={(e) => setSource(e.target.value)}
            className="w-full rounded-lg border border-input bg-card px-3 py-2.5 sm:w-64">
            {SOURCES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="paste" className="mb-1 block text-sm font-semibold text-navy">Paste the message</label>
          <textarea id="paste" rows={8} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Text: ... Speaker: ..., Role: ..., Date: ..."
            className="w-full rounded-lg border border-input bg-card px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="mt-1 text-right text-xs text-muted-foreground">{text.length} characters</p>
        </div>
        <div className="rounded-lg bg-muted p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-navy">How to paste your message</h2>
            <button type="button" onClick={() => { setText(EXAMPLE); setSource("WhatsApp"); }}
              className="rounded-md border border-primary px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/5">Use example</button>
          </div>
          <p className="mt-2 font-medium">Format:</p>
          <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">{"Text: <the message>\nSpeaker: <name>, Role: <role>, Date: <DD Mon YYYY>"}</pre>
          <p className="mt-2 font-medium">Example:</p>
          <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">{EXAMPLE}</pre>
        </div>
        <button onClick={submit} disabled={!text.trim() || loading}
          className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-soft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
          Submit for Conflict Analysis
        </button>
        {loading && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
            Checking against the ledger and safety rules… this can take up to a minute.
          </p>
        )}
        {err !== null && <ErrorBox code={err} onRetry={submit} />}
        {noClash && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 p-4 font-semibold text-success">
            <CheckCircle2 className="h-5 w-5" aria-hidden /> No clash found. The message was saved to the ledger.
          </div>
        )}
      </div>
      {many && <div className="mt-8 space-y-6">{many.map((f) => <FlagCard key={f.id} flag={f} />)}</div>}
    </Shell>
  );
}
