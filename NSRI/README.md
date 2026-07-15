# NeuroLearn — Study with the Science of Memory

NeuroLearn is an interactive study platform that combines research-supported principles from cognitive psychology and learning science — active retrieval, spaced review, corrective feedback, and confidence tracking (metacognition) — into a single focused study workflow.

The study content is built directly from a real science review set (cell organelles, cancer cells, mitosis, human organ systems, microscopes, reflection, and refraction).

## How to run it

This is a **single, self-contained HTML file**. There is no build step, no server, no dependencies, and no internet connection required.

1. Open `NeuroLearn.html`.
2. Double-click it, or drag it into any modern web browser (Chrome, Edge, Safari, Firefox).

That's it. Everything — styles, logic, charts, icons, and demo data — is embedded in the one file. It also works offline and in a private/incognito window.

## Key features

- **Landing page** — a polished public overview with features, the study loop, the science, and interface previews. No login required.
- **Dashboard** — welcome panel, six summary metrics, today's review list, priority breakdown, an accuracy chart, recent activity, rule-based learning insights, and an upcoming-review calendar.
- **Study** — one focused question at a time. The correct answer stays hidden until you submit **and** rate your confidence. Supports multiple-choice and short-answer (with self-marking).
- **Confidence rating** — Low / Medium / High, collected before any feedback is shown, with full keyboard support.
- **Corrective feedback** — your answer, the correct answer, a short explanation, your confidence, an interpretation, the new review priority, the next recommended review, and a plain-language reason.
- **Review Queue** — filter (due, overdue, priority, incorrect, low confidence, possible misconceptions, mastered), sort (priority, due date, weakest first, subject, attempts, recent), multi-select to launch a custom session, and clear empty states.
- **Progress** — overall metrics, an accuracy-vs-confidence 2×2 matrix, accuracy & confidence over time, subject and priority breakdowns, a concept-mastery table, session history, and JSON/CSV export.
- **Research Basis** — plain-language cards on attention & encoding, retrieval practice, spaced learning, corrective feedback, and metacognition, plus a compact sources list.
- **Settings** — session length, default subject, reduced motion, sound effects, auto-explanations, export/import, and confirm-gated reset actions.

## Technology

Intentionally dependency-free for maximum portability:

- Plain HTML, CSS, and vanilla JavaScript in one file
- Hand-built inline SVG charts (no chart library)
- Inline SVG icons (Lucide-style)
- `localStorage` for persistence

No React/Vite build is required to run it. (The single-file design was chosen so it can be opened and shared as one file.)

## How progress is stored

All progress is saved in your browser's `localStorage` under the key `neurolearn_state_v1`. Nothing is uploaded anywhere. Refreshing the page keeps your progress; clearing site data (or using **Settings → Clear local storage**) resets it and reloads the demo data.

## The adaptive review framework

The scheduler is a transparent, rule-based system (no black-box model). Each answer combines **accuracy** and **confidence**:

| Result | Confidence | Interpretation | Priority | Suggested interval |
|---|---|---|---|---|
| Correct | High | Knowledge appears secure | Low | ~7 days |
| Correct | Medium | Moderate knowledge | Medium | 3–4 days |
| Correct | Low | Uncertain / possible guess | Medium-high | ~2 days |
| Incorrect | Low | Recognised uncertainty | High | ~1 day |
| Incorrect | Medium | Weak knowledge | High | ~1 day |
| Incorrect | High | **Possible misconception** | Highest | Today / next session |

Additional rules:

- Repeated incorrect answers keep or raise priority.
- Repeated high-confidence errors stay at **Highest**.
- A correct answer after several errors eases priority **gradually**, not straight to Low.
- Two consecutive correct, high-confidence answers extend the interval (up to ~14 days) and mark the concept **mastered**.
- Overdue items become visibly more urgent.
- Every recommendation is shown with a clear reason, and intervals are described as **recommendations, not exact predictions**.

## Deploying publicly (optional)

Because it is a single static file, it can be hosted anywhere that serves static files, with no configuration:

- **Vercel:** drag the folder onto vercel.com/new, or run `vercel` in this folder. No framework, env vars, or build command needed. (Optionally rename `NeuroLearn.html` to `index.html` so it loads at the root URL.)
- **Netlify Drop:** drag the folder onto app.netlify.com/drop.
- **GitHub Pages:** commit the file to a repo and enable Pages.

The deployed site requires no login, works in incognito, and works on mobile.

## Known limitations

- Progress lives only in the browser it was created in (by design — no backend). Use Export/Import to move it.
- Review timing is an educational recommendation, not a biological prediction, and NeuroLearn makes no medical or diagnostic claims.
- The question bank (~34 items) is a focused demo set drawn from one science review; it is easily extendable in the `QUESTION_BANK` array.
