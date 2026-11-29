# v3 · Cloud upload for the study (participants' own devices → /v3/report)

Date: 2026-11-29 · Branch: `feat/v3-fact-spine` · Scope: `/v3` only (`src/map/` untouched)

## Decided with Tyler

- Participants use the public site on their own devices. With their consent, their v3 sessions upload automatically.
- **Identity: a name they type themselves, not necessarily their real one** (a nickname). Two people may pick the same name, so every map also gets a random id; the report lists "name · date".
- **Researchers (Tyler, 林育靖) log in with one shared password** on `/v3/report`. The password lives only as a Cloudflare Worker secret.
- **"No thanks" still works**: the map stays in their browser only. They can opt in later or withdraw at any time; withdrawing deletes what was uploaded from that browser.
- Consent text in **English only** (same as the UI).

## Participant side (`/v3`, not in the demo)

First visit shows a **modal** consent card before the chat (Tyler, 2026-11-29): it cannot be closed by clicking outside or Esc, and **a nickname must be typed before either button works** (the nickname also labels their maps in the history list, so it is asked either way):

> **Taking part in the Thought Map study**
> This is a research prototype. If you agree, what you write here and the map you build are sent to the research team (Tyler Lin, 林育靖) so we can study how the AI helps. Your AI key is never sent. Use a nickname: it does not have to be your real name. Only the research team can read it, with a password. You can stop sharing at any time from the corner badge; stopping deletes what was shared from this browser.
> [ nickname ] [Agree and start] [No thanks, keep it on this device]

After that, a small corner badge: "Sharing as {name}" (or "Not shared"). Clicking it opens: stop sharing (deletes) / start sharing.

Upload: about 2 s after the map changes, the whole saved map (`State`, the same JSON as localStorage `thought-map-v3`) is sent with the name. Each map has its own random id (`sid`, new on "New map").

### New map and history (Tyler, 2026-11-29)

- A **New map** button is always in the top bar once there is anything to start over from.
- A **history icon at the bottom left** opens a list of this browser's earlier maps (newest first: first line of the chat, date, number of rounds). Clicking one opens it as the current map; the map you were on goes into the list. "New map" also files the current map into the list. Up to 30 maps are kept (localStorage `thought-map-v3-history`).
- In the demo the Demo tag sits to the right of the history icon.

## Backend (`worker/`, Cloudflare Worker + D1)

Table `sessions(id TEXT PRIMARY KEY, name TEXT, state TEXT, created INTEGER, updated INTEGER)`.

| Route | Who | Does |
| --- | --- | --- |
| `PUT /sessions/:id` `{name, state}` | participant (knows the random id) | insert or replace; body ≤ 1 MB, id 16–64 chars `[a-z0-9-]` |
| `DELETE /sessions/:id` | participant | remove |
| `GET /sessions` | researcher (`Authorization: Bearer <password>`) | `{id, name, created, updated}` list, newest first |
| `GET /sessions/:id` | researcher | full state |

CORS: `https://tyler25-blip.github.io` and `http://localhost:*`. Password compared in constant time. The participant can write only to ids they generated (128-bit random), and can't read anything back.

## Report side (`/v3/report`)

Header gets a "Cloud" password field. Once connected, the picker lists every cloud session as "name · date" under "Study participants"; picking one loads its state. Password kept in `sessionStorage` only.

## Deploy

Local first (`wrangler dev`, local D1, a test password in `worker/.dev.vars`, gitignored). Deploying needs Tyler: `wrangler login` in his browser, his go-ahead to create the D1 database and Worker, and he types the password himself (`wrangler secret put RESEARCH_PASSWORD`). The Worker URL then goes into `src/v3/cloud.ts`.

## Done when

Consent → chat → the session shows up in `/v3/report` under its name after entering the password (locally, then on the deployed Worker); "stop sharing" removes it; demo never uploads; build, lint (0 errors), all checks pass; `git diff --stat main -- src/map` empty.
