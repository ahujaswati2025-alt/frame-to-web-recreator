<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Result screens

- Keep message input schemas, exact webhook formatting and safety decision payload mapping in a shared browser-safe module so form validation and submission cannot diverge; the external workflow must independently enforce these rules.
- Fetch saved messages separately from flags and normalise their actual ledger fields so the existing clash and decision lists remain unchanged.
- Share a read-only message sheet across Dashboard lists; resolve messages and linked flags from the existing ledger and flags query caches to avoid new detail requests.
- Resolve Dashboard message links from flag statement references against ledger statement IDs or internal record IDs; never display internal record IDs.
- Render list flags through a shared FlagSummary so Recent clashes, Dashboard and message sheets use consistent labels, links and badges without changing decision mappings.

- The card a message-check lands on is chosen by the workflow's result status field only
  (`result_status`, or `status` as the live webhook names it today) — never by whether the
  reply or its lists happen to be empty. Green appears only for an exact `NO_CLASH`.
  Why: an empty reply means "unreadable", not "safe", and a wrong green hides a real clash.

