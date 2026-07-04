# Request Triage — Prototype

## The problem
5 incoming requests. 2 staff available. 3 appointment slots left today. Someone (or something) has to decide, fast: who gets handled first, what can be closed out without a human, and what happens to everyone else.

## What this is
A working decision screen (`index.html`) backed by a rule-based scoring engine (`engine.js`) that reads today's requests (`requests.js`) and, for each one, answers:

1. **Priority** — a 0–100 score ranks every request.
2. **Routing** — `AI Resolves` / `Assign to Staff` / `Escalate — Senior Staff`.
3. **Next action** — a concrete instruction, including what happens if capacity runs out.
4. **Suggested response** — a ready-to-send draft, tailored to the situation.
5. **Why** — the specific signals that produced the score and routing, shown per request.

Open `index.html` (served locally) to use it. A checkbox toggles a 6th "edge case" request on top of the 5 baseline ones.

## How the engine decides

**Scoring** (`scoreRequest` in `engine.js`) — additive weights on signals that actually cost the business money or reputation if ignored:
- +40 public review / reputational risk
- +25 angry sentiment
- +20 VIP customer
- +15 urgency explicitly stated by the customer
- +10 new customer (first impression, no lost history yet)

These weights are a business policy, not a hidden model — they're editable constants at the top of `engine.js`.

**Routing** (`decideRouting`):
- **AI Resolves** — only when the request is simple, not angry, no reputational risk, *and not a VIP*. (A VIP always gets a human, even for an easy question — automating them risks the relationship for no real time savings.)
- **Escalate — Senior Staff** — reputational risk, or anger + explicit urgency together. These bypass the normal queue entirely rather than waiting their turn.
- **Assign to Staff** — everything else (e.g., VIP routine ask, new customer inquiry).

**Capacity** (`applyCapacity`) — this is the automated workflow plus the edge-case handling:
- Ranks all requests by score, then walks down the list allocating the 2 staff slots and 3 appointment slots in priority order.
- Anything needing a human beyond the 2 available gets marked `QUEUED` with an explicit deferred action, instead of silently waiting.
- Anything needing an appointment beyond the 3 slots gets `NO SLOT TODAY` with an instruction to offer an alternative.
- `AI Resolves` requests consume **zero** staff or appointment capacity — they're handled in parallel, which is the whole point of automating them.

## The automated workflow (requirement #1)
The **simple pricing question** (Ahmed S.) is fully automated end-to-end: scored, routed to `ai_resolve`, given a ready-to-send drafted reply, and marked resolved — with no staff time consumed and no manager review step. This is the one category safe enough today to run without a human in the loop.

## The edge case (requirement #2)
Toggle "Include edge case" to add a 6th request: **a VIP customer who is also furious and explicitly threatening a public review**, on a day where capacity is already tight. This stresses the engine in two ways:
- **Signal collision**: VIP + angry + urgency + reputational risk all fire on one ticket. The engine doesn't need a special case for this — the additive score (100) and the "escalate if review-risk or angry+urgent" rule naturally push it to #1, ahead of every other request.
- **Capacity crunch**: this request also claims the last of the 3 appointment slots, which pushes a *different* request (Layla, VIP) into a queued state without an appointment slot conflict, demonstrating that the system degrades gracefully (explicit "queued" / "no slot" states) rather than failing silently or overbooking.

## Working decision screen (requirement #3)
`index.html` — one card per request, sorted by rank, showing score, decision badge, capacity/appointment status, next action, drafted response, and the reasoning list. Live capacity counters at the top. No build step — open the HTML file directly or serve the folder.

## Files
- `requests.js` — mock incoming requests + the edge case + today's capacity (2 staff, 3 slots).
- `engine.js` — scoring, routing, response drafting, capacity allocation. This is the part to swap out or extend.
- `index.html` — the decision screen UI.

## Future enhancements (toward more automation / production-readiness)

1. **Real AI classification** — replace the rule-based `scoreRequest`/`decideRouting` with a Claude API call that reads the raw customer message, classifies intent/sentiment/urgency itself, and returns structured output (score, category, draft reply). The current engine's interface (`request in → {score, decision, action, response, reasons} out`) is already shaped so the swap wouldn't touch the UI.
2. **Learning from overrides** — log every time a staff member overrides the engine's routing or edits its drafted response, and use that as feedback to tune weights (or fine-tune a model) over time.
3. **Live integrations** — pull requests directly from the actual channels (email, WhatsApp, booking widget) instead of a static mock file, and push `ai_resolve` replies + staff assignments straight into the real inbox/CRM/calendar via API instead of just displaying them.
4. **Real capacity data** — read actual staff availability and calendar slots from the scheduling system instead of hardcoded numbers, and re-run triage continuously as new requests arrive rather than as a one-time batch.
5. **Confidence + human-in-the-loop threshold** — for `ai_resolve`, add a confidence score; below a threshold, downgrade to `assign_staff` with the AI draft pre-filled for a human to approve, rather than auto-sending.
6. **Notifications** — auto-alert a manager (Slack/SMS) the moment something is scored into `escalate_senior`, instead of relying on someone opening this screen.
7. **Audit trail** — persist every decision and its reasoning to a database so "why did we handle it this way" is answerable weeks later, not just in the moment.
