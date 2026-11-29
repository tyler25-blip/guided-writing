# v3 · AI report (how the AI read the chat, round by round)

Date: 2026-11-29 · Branch: `feat/v3-fact-spine` · Scope: `/v3` only (`src/map/` untouched)

## Who and where (decided with Tyler)

- **For researchers / designers**, not for the person. Plain words, but it may say "it heard this as A (what happened)" and show the AI's guess at the core.
- **Its own page: `/v3/report`** (like `/map/admin` for v2). Opens in a new tab, reads the v3 map saved in this browser (`thought-map-v3`) and updates live while the chat goes on.
- Links to it: the Demo menu ("AI report ↗") and the AI key panel ("Open the AI report ↗"). Nothing new in the chat itself.
- **Pick whose chat to look at**: a session picker at the top. Sources now: "This browser (live)" and any number of exported JSON files (Open JSON…, several at once; each shows as its own entry, named by file and start time). "Export JSON" saves the shown session.
- Later (separate task, decided 2026-11-29): participants use the public site on their own devices and sessions upload to a cloud backend automatically; the picker then also lists cloud sessions behind a researcher login. The picker is built as a list of `{ id, label, state }` so a cloud source only adds entries.

## What the report shows

1. **Top line**: in which round the AI offered the map (first `propose: true`), and why (that round's `asked_because` + which of A/B/C were in by then). If it never offered: "Not offered yet".
2. **One block per round** (a round = the person's message(s) + the AI reply after it):
   - their message (a naming message shows as "put a word to it: dread");
   - **Heard**: what the AI picked out of their latest message, as tagged chips — A what happened, B what they tell themselves, C what they feel (DE / Next step too when it hears those);
   - **Why this question**: `asked_because`;
   - **Its guess at the core** (`core`), how they're stuck (`stuck`), what would help next (`help`);
   - **Collected so far**: A B C DE, named, invitations to see it another way (`deAsked`);
   - the AI's reply, and a marker on the round where it offered the map (and "they chose to keep talking" when declined).
   - Rounds without notes (program stub, no key, safety reply) say so instead.
3. **How the chat became cards** (latest `cards` log entry): each card with its kind and `why`, then what was skipped or dropped and why.

## Data changes

- `src/v3/brain.ts` reply notes get two private fields (rule B8 explains them; never in the chat):
  - `heard: { kind: 'A'|'B'|'C'|'DE'|'NEXT', text: string }[]` — short quotes from THEIR LATEST message;
  - `asked_because: string` — one plain sentence: which missing piece the question tries to fill, or why it invites a word / offers the map.
- `Notes` in `src/v3/MapApp.tsx` gets the same two fields (optional, older saves lack them).
- `src/v3/demo.ts`: every script step gets `think: { asked, core, stuck, help }`; `demoNotes(i, names?)` builds full notes (heard = that step's scripted cards; collected = cumulative), so `/v3?demo` fills the report without a key. Scripted replies carry these notes.

## Units

- `src/v3/report.ts` — pure: `rounds(state)` and `offeredAt(rounds)`; tested by `report.check.ts`.
- `src/v3/Report.tsx` + `report.css` — the page (clinic light look, same tokens as `map.css`).
- `src/main.tsx` — route `/v3/report` before `/v3`.

## Done when

`/v3?demo` played through shows every round with heard / why / core and the offer at round 8; a real-key chat shows the same from the model; build, lint (0 errors) and all `src/v3/*.check.ts` + `src/map/*.check.ts` pass; `git diff --stat main -- src/map` is empty.
