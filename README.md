# Insight Bank

A static site for an advertising strategy Insight Bank: research findings, the insights built from them, the projects that used them, and portfolio case studies. Backed by Supabase (Auth plus the `insight_bank` schema).

## Run locally

No build step. Serve this folder with any static server, for example:

```bash
python3 -m http.server 5174 --directory insight-bank
```

Then open http://localhost:5174. To host it, upload this folder as-is to any static host (GitHub Pages, Netlify, Vercel).

## How it works

- `js/supabaseClient.js` creates the Supabase client (publishable key, `insight_bank` schema). supabase-js is loaded from a pinned CDN build.
- `js/app.js` handles sign-in and sign-out, reads the `role` claim from the access token, and only routes to the screens that role can use (`ib_strategist`: all five; `ib_viewer`: Home and Portfolio).
- `js/views/` has one file per screen: Home, Insight Bank, Add/Edit Insight, Dashboard, Portfolio. Strategists can edit or delete an insight from the Edit button on its card.
- Every query names its columns. No table, view or constraint is created or changed.
- `sql/row-level-security.sql` is the row-level security block that goes at the end of the database build script. It recreates the Strategist and Viewer policies every time the schema is rebuilt.

The Supabase key in `js/supabaseClient.js` is the publishable key, which is meant to be public. Access is enforced by the database roles and row-level security policies.
