# NeuroLearn — Full-Stack (Node + SQLite)

This is the backend-enabled version of NeuroLearn. A small **Node.js server** stores all study progress in a **SQLite database** and serves the web app. The review scheduling runs **server-side**, and every answer, confidence rating, and setting is saved to the database instead of the browser.

> There is also a standalone single-file version one folder up (`../NeuroLearn.html`) that runs with no server and stores progress in the browser. This folder is the full-stack version.

## Requirements

- **Node.js 22.5 or newer** (uses the built-in `node:sqlite` module).
  Check with `node --version`. If yours is older, install the latest LTS from https://nodejs.org.
- **No `npm install` needed** — there are zero external dependencies.

## Run it

From this folder:

```bash
node server.js
```

or

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

On first launch the server creates `neurolearn.db` and seeds it with the demo questions and realistic sample history. The web app connects to the database automatically (you'll see a "Connected to the database" confirmation), and everything you do from then on is saved server-side.

To use a different port:

```bash
PORT=8080 node server.js
```

## How it works

**Server (`server.js`)** — a dependency-free Node HTTP server that:
- serves the web app from `public/`
- exposes a small JSON REST API
- persists everything to SQLite via Node's built-in `node:sqlite`

**Database (`neurolearn.db`, created on first run)** — three tables:
- `items` — one row per concept (subject, topic, question, current priority, next review, mastery, latest result/confidence)
- `attempts` — one row per answer (item, correct/incorrect, confidence, date, session)
- `settings` — key/value app preferences

**Shared logic (`neuro-core.js`)** — the review engine and question bank, used by the server to compute scheduling and seed the database. It's the single source of truth so the server and the app never disagree.

### REST API

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET`  | `/api/health` | Server health check |
| `GET`  | `/api/state` | All items (with history) + settings |
| `POST` | `/api/attempt` | Record an answer; server computes the new schedule and returns feedback |
| `PUT`  | `/api/settings` | Save preferences |
| `POST` | `/api/reset/progress` | Clear all attempts, keep the questions |
| `POST` | `/api/reset/demo` | Restore the demo questions + sample history |
| `POST` | `/api/import` | Replace everything from an exported JSON file |
| `GET`  | `/api/export` | Download all data as JSON |

The core study loop (`POST /api/attempt`) is **server-authoritative**: the browser sends only the raw answer and confidence, and the server runs the rule-based review engine, writes the attempt, updates the concept, and returns the interpretation, new priority, and next-review recommendation.

### The adaptive review framework

Accuracy × confidence drives a transparent, rule-based schedule (no black-box model):

| Result | Confidence | Priority | Interval |
|---|---|---|---|
| Correct | High | Low | ~7 days |
| Correct | Medium | Medium | 3–4 days |
| Correct | Low | Medium-high | ~2 days |
| Incorrect | Low / Medium | High | ~1 day |
| Incorrect | High | **Highest** (possible misconception) | Today / next session |

Plus: repeated errors raise priority, two confident-correct reviews in a row mark a concept mastered (~14-day interval), and a correct answer after mistakes eases priority gradually rather than all at once. Intervals are recommendations, not exact predictions.

## Offline fallback

`public/index.html` is the same app as the standalone file. If it's ever opened **without** the server (e.g. double-clicked as a file), it detects that the API is unavailable and falls back to browser `localStorage`, so it still works. When served by this server, it always uses the database.

## Resetting / moving data

- **Settings → Reset progress / Reset demo / Clear** run against the database.
- **Export** downloads a JSON snapshot; **Import** restores one.
- To wipe everything manually, stop the server and delete `neurolearn.db`; it will re-seed on next start.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `NEUROLEARN_DB` | `./neurolearn.db` | Path to the SQLite file |

## Notes / limitations

- Single-user by design (no authentication) — intended to run locally.
- `node:sqlite` prints an "experimental feature" warning on startup; it is safe to ignore.
- SQLite needs a normal local filesystem; avoid pointing `NEUROLEARN_DB` at a network/virtual mount.
