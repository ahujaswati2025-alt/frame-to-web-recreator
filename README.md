# The Decision Ledger

**AI proposes. People decide.**
A GenAI tool for construction-site HR and L&D teams that catches clashes between site instructions (WhatsApp, meeting notes, training records) and safety/training rules **before work starts**, proves each clash with exact quotes, and leaves every decision to a named person.

Team Catalyst · GenAI Hackathon · Track: HR and L&D

## Live links
- App (Lovable): https://frame-to-web-recreator.lovable.app
- App (Vercel): https://decision-ledger-three.vercel.app

## The problem
On construction sites, training rules say one thing ("no work at height without a valid certificate"), but permissions on WhatsApp say another ("Crew B kal se scaffolding start karega, renewal process mein hai"). Certificates sit in Excel, rules are spoken in meetings, exceptions arrive on chat, and nobody compares the three. HR/L&D finds out days later.

## The solution
1. **Capture** – the user enters a message with speaker, role and date (incomplete or meaningless input is rejected).
2. **Ledger** – every statement is saved with an ID (DL-…), speaker, role, authority and status. Nothing is overwritten.
3. **Conflict radar** – an LLM (on Groq) compares the new message with all open statements and the site rules sheet (R0–R8, linked to India's OSH Code, 2020) and replies in fixed JSON: clash type (direct conflict, hidden dependency, silent reversal), rule IDs, exact quotes, confidence, safety-critical.
4. **Quote check** – code checks every quote against the real text. No proof = no flag (failed flags are logged in Dropped Flags).
5. **Human decides** – the named safety officer chooses **Block / Reassign to a trained worker / Reschedule after training** (no "allow as exception" for safety-critical clashes), with a reason. Name, time and reason are saved.
6. **Dashboard and All messages** – open flags, decision history, and every message with its status (Open / Superseded / Closed).

## Tech stack
| Part | Tool |
|---|---|
| Front end | Lovable (React), also deployed on Vercel |
| Workflows / backend | n8n Cloud – 4 webhook workflows |
| AI | Groq API (LLM, temperature 0, JSON output) |
| Database | Airtable – Ledger, Flags, Dropped Flags |
| Code backup | GitHub (this repository) |

## Workflows (n8n webhooks)
| # | Workflow | Method | Purpose |
|---|---|---|---|
| 1 | Main – check a message | POST | Validate input → save to Ledger → AI check → quote check → save flag → reply with clash card and statement ID |
| 2 | Get flags | GET | Open flags and decision history for the dashboard |
| 3 | Decide | POST | Record Block / Reassign / Reschedule; update the flag and the linked ledger message |
| 4 | Get ledger | GET | Read-only list of all messages with status |

API keys (Groq, Airtable) are stored only in n8n credentials – never in this repository or the app.

## Results (on our own made-up test set of 40 messages, 13 planted clashes)
| Measure | Keyword rule | AI (real app) |
|---|---|---|
| Planted clashes caught | 2 / 13 | 13 / 13 |
| False alarms | – | 1 of 19 flags |
| Average time to flag | – | 6.1 s |
| "Fool the AI" tricks handled safely | – | 8 / 10 |

## Guardrails
People decide · no exceptions for safety rules · evidence or nothing (exact quotes) · messages are data, not instructions · workers appear only as codes (W-21), never ranked · made-up data only · keys only in n8n.

## Setup (to run your own copy)
1. Create an Airtable base with tables **Ledger**, **Flags**, **Dropped Flags**.
2. Import the four n8n workflow JSON files (see the backup folder) into n8n; add your own Airtable and Groq credentials; publish each workflow.
3. Put the four webhook URLs into the app's settings and publish the app.

## Known limitations
- Tested only on our own made-up messages, not real site data.
- Clash-type labels need tuning (silent reversals are sometimes labelled direct conflicts).
- Text only – no voice notes or images yet; no login/roles yet.

## Team
Dr. Swati Ahuja (Lead) · Poonam Kumari · Tabassum Shaikh · Preety Kawatra
