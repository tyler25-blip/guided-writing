# Thought Map v3: clinic look, fact spine, side comments, three-day check-in — design

Date: 2026-11-29 · Branch: `feat/v3-fact-spine` · Scope: `/map` only.
Design source: Figma "Thought-Map-Design", frame `310:4587` (file `gOyP1yjBR6fme0R6a9GuCB`), plus two reference images
(a light health app with a blue sky gradient; a `#1A73E8` glass swatch at 11% / 57% / 100% opacity).

Feel: professional, clean, trustworthy — a calm clinic, not a night sky.

**v2 is kept, v3 stands on its own.** The current dark road map stays exactly as it is at `/map` (tagged `v2-dark-road`).
v3 is a separate copy at `/v3` (code in `src/v3/`, its own localStorage key `thought-map-v3`), starting from the same
demo story (the dinner nobody invited them to) and the same chat; only the look and the map change. Nothing in
`src/map/` is edited. Which one the public site opens on is decided when v3 is done.

Three parts, built in this order (each one its own plan → PR): **1. look + fact spine** (the ground the other two stand
on), **2. side comments**, **3. three-day check-in**.

## Decisions

| Question | Decision |
| --- | --- |
| Theme | Light only. Dark mode and the dark tokens are removed from `/map`. |
| Map structure | Facts (A, "What happened") form one fixed horizontal line through the middle, in the order they happened. Every other card grows above or below it. |
| Above or below | Thought / Felt cards alternate above / below in the order they were made, to keep the map balanced (designer's choice); each sits over the fact it hangs from. Another way cards always fan out below (Figma); Next steps sit in a column at the right end. |
| Loops | No ring. A loop is a thought/feeling that leads back to a later fact; it is drawn as a curved line between the cards (still detected by `loops()` in `graph.ts`). |
| Road | Removed: no thick gradient road, no current, no entry/exit. Lines are thin dark-blue curves with a small arrowhead (Figma). |
| "Blue cards" | Thought (B) and Felt (C): both are blue-gradient glass cards in Figma. |
| Side-comment personas | Good friend, Philosopher, Scientist (see part 2). |
| Side-comment output | One draft card (DE or Next step), marked "Side comment · <persona>"; it joins the map only when the person keeps it. |
| Check-in trigger | When the person reopens the site ≥ 3 days after making a Next step, plus an optional calendar reminder (`.ics`). No backend. |
| Check-in answer | Becomes a new fact card at the end of the spine: the map keeps growing. |

## Part 1 — clinic look and fact spine

### Look (Figma `310:4587`)
- Background: sky gradient, `#1A73E8`-family blue at the top fading to white at the bottom (reference image 1).
- All cards: frosted glass (white at low opacity + `backdrop-filter: blur`), white 2px border, large radius (~20px),
  a small pill tag at the bottom left with the card's label. Text dark (`#0A0908`-ish), never on pure blue.
- Per kind (tag text in Figma):
  - **What happened** (fact): plain pale glass, no colour band, wider and lower than the rest. Tag "WHAT HAPPENED".
  - **Thought** (B) and **Felt** (C): blue gradient band rising from the bottom edge. Tags "Thought" / "Felt".
  - **Another way** (DE): warm amber band at the bottom. Tag "Another way".
  - **Next step**: green band at the bottom. Tag "Next step".
- Exact colours, blur, radius and type are read from Figma with `get_design_context` at implementation time and become
  tokens on `.tm` in `src/map/map.css`; the card SVG files in `src/map/cards/` are replaced by CSS.
- Card size follows the text: fixed padding, radius and border; width grows with the text up to a max (fact ≈ 1.4× the
  others), height follows the wrapped lines. No fixed card size (`CARD_W` / `estH` in `place.ts` become per-card).
- Chat phase, dialogs, composer, panel and buttons are restyled to the same light glass language (slim buttons stay).

### Layout (replaces the ring and escape column in `flow.ts`) — revised 2026-11-29 after the designer's review
The facts sit in one row through the middle in story time (`at`, 1 = earliest; else the order said), joined by straight
arrows between neighbours (a line that says the same is drawn once, as that arrow). Every other card sits in the column of
the fact it hangs from: thoughts and feelings above it, stacked in chain order so fact → thought → feeling reads bottom to
top; Another way below it, side by side, branching from the fact's bottom edge; a Next step below that (in its fact's
column, not at the right end: the line stays short). The loop's cards sit on one circle that rests on the loop's fact and
bulges above the spine, and its lines are arcs of that circle (with no fact on the loop the circle floats above its fact;
with two or more, no circle). Every other line takes the first simple shape that crosses no card, ends that share a card
edge are spread along it, all lines are 1.5 wide with one size of arrowhead whose tip lands on the card edge, and the loop
differs by colour only. During the guided walk the question box is docked (bottom, or right when choosing where to break
the circle) and the view leaves room for it, so it never covers a card.

### Guided walk (`walk.ts`)
- Facts first (revised 2026-11-29): the walk brings out every fact along the spine in story time, then the thoughts and
  feelings (confirming each line), then the rest of the circle, then closing it, where to break it, and the summary.
- "Where to break it": the person picks a line in the loop (as today); "see it another way" adds a DE under that
  thought's fact, "do something different" adds a Next step under its fact. The ring-flip, road-exit and summary
  light walk go away; Summary fits the whole map and opens the sheet (a simple fade is enough).
- **Tell 林育靖 before merging:** v3 replaces his layout (`flow.ts`) and ring with the spine (his v2 code is not touched).

### Checks
- New `spine.check.ts` (replacing `flow.check.ts` in v3): facts in one row in story order; B/C above in their fact's column, DE below;
  Next step below its fact; the loop's cards on one circle and its lines arcs of it; no card overlaps another; no line's sampled points inside a card.
- `walk.check.ts`: facts first in story time, then the rest; both break choices.
- In `src/v3/` the ring/road code and its checks (`flow.ts`, `road.ts`, `Road.tsx`) are removed; `src/map/` keeps them.

## Part 2 — side comments (邊欄評論)

- A button on the map, "Ask for a side comment". Steps, in one small sheet:
  1. Pick a persona:
     - **Good friend** — warm, on your side; names what is hard, then offers a gentler reading.
     - **Philosopher** — Socratic; questions the "always / never / must" inside the thought.
     - **Scientist** — a calm detective; looks at the evidence and at other explanations.
  2. Pick one blue card (Thought or Felt) and one fact on the map (click them; the sheet shows both).
  3. "Comment".
- The AI returns one card: kind DE (another way to see it) or NEXT (a small step), its text (under 30 words, the persona's
  voice), and one plain-language line naming the trap it noticed — e.g. "turning one time into always". Plain words
  only: the existing `NEVER` rule (no clinical labels, no "catastrophizing") still holds.
- The card appears as a **draft** next to the chosen thought: same look as its kind plus a "Side comment · Philosopher"
  tag and a dashed border. Keep → it becomes a normal card (tag stays, so it is always clear these words were not the
  person's). Discard → it disappears. Card data gains `src: 'side'` and `persona`.
- AI: new route `comment` in `src/map/brain.ts` (works on the local server and with the person's own key), one system
  prompt per persona, JSON schema `{kind, text, trap}`, checked by `mapchecks.ts` (no advice words, length). On failure:
  a short "Couldn't comment right now" message, nothing added.
- Demo (`/map?demo`): a scripted comment per persona for the demo cards; the explanation panel says what happened.

### As built (2026-11-29)

- Button **Side comment** in the top bar, on the map only, never during the guided walk or in the risk state, and only when
  the map has at least one fact and one blue card. It also works after the summary (the map is otherwise read-only then).
- Sheet, docked at the bottom like the walk's question box; the map is fitted into the room above it, so it never covers a card.
  Step 1 title **Invite a side comment**, line "A second voice on your map. It is always marked, and stays a draft until you
  keep it." and the three personas with their blurbs (`src/v3/side.ts` `PERSONAS`, wording as in the list above).
  Step 2 "Tap a blue card and a fact on the map." with two slots, *Thought or feeling* and *What happened*; only facts and
  blue cards can be tapped (the others fade to 40 %), tapping again clears a slot. **Comment** → *Thinking…*; on failure
  "Couldn't comment right now." and **Try again**. × closes, Back returns to the personas.
- Draft card: placed in the first free spot next to the thought (below, right, left, above, stepping outward, 24 px clear of
  every card); dashed blue border, a pill tag **Side comment · <persona>** on its top edge, the text, then a muted line
  **Noticed: <trap>**, then **Keep** / **Discard**. The line from the thought waits (dashed) until Keep. Kept cards keep the
  tag and the Noticed line; their kind button is locked.
- Data: `src: 'side'`, `side: { persona, on, fact, trap, draft? }` (`draft` dropped on Keep). The route lives in
  `src/v3/brain.ts` (`comment`), not `src/map/`; the local server answers it at `/api/v3/`.
- Summary: kept side comments get their own section **Side comments**, each line starting with the persona's name; drafts
  never appear in the summary, and side cards are not counted as "the other way you found" or "your next step".

## Part 3 — three-day check-in ("Did it happen?", after Mezame)

- Every Next step card records when it was made (`t` already exists) and gets **Add to calendar**: downloads a `.ics`
  with one event three days later, 19:00 local time, title "Did it happen? — <step>", link to the site.
- On opening `/map`, if a saved map (localStorage `thought-map-v2`, migrated in place) has a Next step made ≥ 3 days ago
  with no answer, a calm sheet opens first: the step's text and **Yes / Partly / Not yet**, plus an optional line
  "What happened?".
- The answer becomes a new fact card at the right end of the spine ("I texted her on Thursday — partly"), linked from
  the Next step card; the person can then keep writing around it. "Not yet" offers to move the step three days on.
- Asked at most once per step per day; "Later" closes the sheet.
- Demo menu: "Pretend 3 days passed" opens the sheet with the demo's Next step.
- Only on this browser: the map lives in localStorage, so the check-in shows where the map was made. Said in one line on
  the sheet.

### As built (2026-11-29)

- Lives at `/v3` (localStorage `thought-map-v3`), logic in `src/v3/checkin.ts`. Every Next step card gets
  `check: { due }` = made + 3 days (older saved maps get one on load). Side-comment drafts are never asked about.
- **Add to calendar** shows on a Next step card while it is selected, and beside each step under "Your next step" in the
  summary. It downloads `did-it-happen.ics` (one event, 19:00–19:15 floating local time on the due day, lines folded at
  75 octets) and says "Reminder saved for <weekday> 7 pm" for two seconds.
- The sheet (centred white glass, the map dimmed and blurred behind it): small label **Three days ago you planned**, the
  step on a green band, **Did it happen?**, buttons **Yes / Partly / Not yet**, footer "Only on this browser — your map is
  saved here, not online." with **Later**.
  - Yes / Partly → "What happened?" (placeholder "e.g. I asked him in the morning, and…") → **Add to my map**. Their words
    become a fact at the right end of the spine, the step links to it, the map is laid out again with the cards' real
    heights and fitted. Empty note → "Did it: “<step>” — yes".
  - Not yet → "That’s okay. Want me to ask again in three days?" → **Ask again in 3 days** (due moves three days on) or
    **Let it go** (answered as not-yet, never asked again).
  - Later → closes; the step was already marked as asked today.
- Demo: **Pretend 3 days passed** in the Demo menu (only once the map has a Next step) makes every step due and opens the
  sheet; the note is prefilled with the story's real ending (`DEMO_OUTCOME`): "I asked him first thing. He said it’s been a
  hard year, but he wants to keep me long term, and he’s giving me a raise."

## Out of scope
Dark mode, the road and its motions, email / push reminders, accounts or sync, more than three personas, the
"spread out the collected DE / Next cards" idea.

## Acceptance
- `npm run build`, `npm run lint`, and every `src/**/*.check.ts` pass.
- `/map?demo` in a browser, start to summary: light clinic look matching Figma `310:4587`; facts in one middle row;
  other cards alternate above / below; DE fans out below its fact; Next steps on the right; no ring, no road.
- Side comment: each persona produces a tagged draft card from a chosen Thought/Felt + fact; keep and discard both work.
- Check-in: "Pretend 3 days passed" shows the sheet; an answer adds a fact at the end of the spine; the `.ics` opens in
  Calendar with the right date.
