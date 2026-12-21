# Sohit Patro’s portfolio

- Open the [local website](http://127.0.0.1:4321/) after starting the preview.
- Open the [local update interface](http://127.0.0.1:4322/) after starting the editor, or paste `SohitUpdateSiteUnlock` into the local website’s search box.

## Run locally on Windows

1. Install Node.js 22 or newer if needed. Open the `personal-website` folder in File Explorer. Click the address bar, type `powershell`, and press Enter. PowerShell opens in that folder. If PowerShell is already open, run `Set-Location -LiteralPath 'C:\path\to\personal-website'` with your actual folder path. Run `Get-Location` to confirm the folder.
2. Run these commands to build and start the preview. Run `npm.cmd ci` during first-time setup or after the dependency lockfile changes.

   ```powershell
   npm.cmd ci
   npm.cmd run build
   npm.cmd run preview -- --host 127.0.0.1 --port 4321 --strictPort
   ```

3. Keep that window open and visit the [local website](http://127.0.0.1:4321/). To start the editor, open a second PowerShell window in the same project folder and run:

   ```powershell
   npm.cmd run edit
   ```

4. Open the [update interface](http://127.0.0.1:4322/), or paste `SohitUpdateSiteUnlock` into the search box on the local website. The direct editor link only needs the editor process running.

The localhost URLs work while their respective processes are running. Processes started in a ChatGPT or Codex tool session can stop when that session closes. Start them in your own PowerShell windows and leave those windows open to keep using the site and editor after closing ChatGPT. Press Ctrl+C in either window to stop its server.

Save and publish updates the portfolio data, rebuilds the local preview, and pushes the portfolio JSON to GitHub on `origin/main`. Vercel deploys from the connected GitHub branch. The editor uses your existing Git credentials and reports local build and GitHub publishing failures separately. Use Publish saved changes to retry from the saved data. Keep unrelated commits synchronized separately. The rebuild prompt includes the current portfolio content.

## Development and deployment

- Use `npm run dev` for Astro’s development server with live reload.
- Use `npm run check` for the Astro and TypeScript checks.
- Use `npm run build` to generate the static site in `dist/`. Deploy that directory to your static host to make the site available online.

## Visitor analytics

Production includes the official Vercel Web Analytics Astro component. Enable Web Analytics in the Vercel project dashboard to see page views there. The local editor uses a separate Redis data store.

The local editor shows visits and distinct IP addresses across all recorded history. IP-based counts are approximate. Shared connections can group visitors, and changing IP addresses can count the same person more than once. Location comes from Vercel’s IP geolocation headers. Charts show visits by device, operating system, browser, country, state or region, and city. Device and browser fields are unknown for older records. For an intentional Codex review on the production site, append `?analytics_review=codex` to the page URL. Enable Exclude Codex visits to omit those tagged visits from the editor totals, charts, and history. Untagged visits stay unmarked. The filter applies to the editor analytics.

Connect a private Upstash Redis database to the Vercel project for Production. The Vercel Marketplace integration injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`. The collector also supports the standard Upstash pair `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Redeploy after connecting the database. For the local editor, put either pair in an untracked `.env.local` file and restart `npm run edit`. A Redis read-only REST token can be used locally in the token variable. Use a dedicated analytics database. The collector ignores preview deployments and respects the browser’s Do Not Track and Global Privacy Control headers. New records have no automatic expiration. The first recorded visit on the updated deployment imports any records still available under the prior storage format.

## Start the website
1. Open PowerShell from the Windows Start menu.
2. Paste these commands:

   ```powershell
   Set-Location -LiteralPath 'C:\Users\sohit\OneDrive\Desktop\personal-website'
   npm.cmd run build
   npm.cmd run preview -- --host 127.0.0.1 --port 4321 --strictPort
   ```

4. Leave PowerShell open and visit the local website (http://127.0.0.1:4321/). On a fresh checkout, run npm.cmd ci before the build.
## Open the update interface
Open a second PowerShell window and run:

   ```powershell
   Set-Location -LiteralPath 'C:\Users\sohit\OneDrive\Desktop\personal-website'
   npm.cmd run edit
   ```

Then open the update interface (http://127.0.0.1:4322/) directly, or paste SohitUpdateSiteUnlock into the local website’s search box. The direct link works with just the editor running.
