# Deploy NeuroLearn online (public link)

This folder is a ready-to-deploy **static** version of NeuroLearn. It's just `index.html` — no server, no build, no database to manage. Every visitor gets their own study progress saved privately in their own browser. This is the best fit for a public "anyone can use it" link.

Pick any one of the options below.

## Option A — Netlify Drop (easiest, ~30 seconds, no account setup)

1. Go to **https://app.netlify.com/drop**
2. Drag this **`neurolearn-web`** folder onto the page.
3. You instantly get a public URL like `https://random-name.netlify.app`. Share it.

## Option B — Vercel via the website (no command line)

1. Put this folder in a GitHub repo (or use Vercel's drag-and-drop import).
2. Go to **https://vercel.com/new**, sign in with GitHub.
3. Import the repo. Framework preset: **Other**. Build command: **none**. Output directory: **leave as root** (`./`).
4. Click **Deploy**. You get a `https://your-project.vercel.app` URL.

## Option C — Vercel via the command line

1. Install once: `npm i -g vercel`
2. In this folder, run: `vercel`
3. Answer the prompts (accept the defaults). It uploads and gives you a preview URL.
4. Run `vercel --prod` to publish the production URL.

No configuration is required — Vercel/Netlify automatically serve `index.html` at the root. The included `vercel.json` just enables clean URLs.

## What about the SQLite backend version?

The `neurolearn-server` version (Node + SQLite) is designed to run on a machine that stays on (your computer, or a host like **Render**, **Railway**, or **Fly.io** that runs a persistent Node process). It does **not** fit Vercel, because Vercel is serverless and its filesystem is temporary — a file-based SQLite database wouldn't persist there. It also uses **one shared database**, so every visitor would see and edit the same progress.

For a public link where each person has their own private progress, the static version in this folder is the correct choice. If you later want a true shared/multi-user backend online, that means swapping SQLite for a hosted database (e.g. Turso/libSQL, Neon, or Supabase) and adding user accounts — ask and I can help with that.
