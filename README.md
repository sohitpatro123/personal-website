# Sohit Patro’s portfolio

- Open [http://127.0.0.1:4321/](http://127.0.0.1:4321/) to view the website.
- Paste `SohitUpdateSiteUnlock` into the website’s search box to open the local update interface.

## Run locally

Install Node.js 22 or newer, then run these commands from the project folder:

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4321
```

In a second terminal, start the update interface:

```sh
npm run edit
```

The [update interface](http://127.0.0.1:4322/) is available while the editor is running. Save and publish updates the portfolio data, rebuilds the local preview, and pushes the portfolio JSON to GitHub on `origin/main`. Vercel deploys from the connected GitHub branch. The editor uses your existing Git credentials and reports local build and GitHub publishing failures separately. Use Publish saved changes to retry from the saved data. Keep unrelated commits synchronized separately. The rebuild prompt includes the current portfolio content.

## Development and deployment

- Use `npm run dev` for Astro’s development server with live reload.
- Use `npm run check` for the Astro and TypeScript checks.
- Use `npm run build` to generate the static site in `dist/`. Deploy that directory to your static host to make the site available online.

## Visitor analytics

Production includes the official Vercel Web Analytics Astro component. Enable Web Analytics in the Vercel project dashboard to see page views there. The local editor uses a separate Redis data store.

The local editor shows visits and distinct IP addresses across all recorded history. IP-based counts are approximate. Shared connections can group visitors, and changing IP addresses can count the same person more than once. Location comes from Vercel’s IP geolocation headers. Charts show visits by device, operating system, browser, country, state or region, and city. Device and browser fields are unknown for older records. For an intentional Codex review on the production site, append `?analytics_review=codex` to the page URL. Enable Exclude Codex visits to omit those tagged visits from the editor totals, charts, and history. Untagged visits stay unmarked. The filter applies to the editor analytics.

Connect a private Upstash Redis database to the Vercel project for Production. The Vercel Marketplace integration injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`. The collector also supports the standard Upstash pair `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Redeploy after connecting the database. For the local editor, put either pair in an untracked `.env.local` file and restart `npm run edit`. A Redis read-only REST token can be used locally in the token variable. Use a dedicated analytics database. The collector ignores preview deployments and respects the browser’s Do Not Track and Global Privacy Control headers. New records have no automatic expiration. The first recorded visit on the updated deployment imports any records still available under the prior storage format.
