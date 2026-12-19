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

The [update interface](http://127.0.0.1:4322/) is available while the editor is running. Saving there updates the portfolio data and rebuilds the preview. Its rebuild prompt includes the current portfolio content.

## Development and deployment

- Use `npm run dev` for Astro’s development server with live reload.
- Use `npm run check` for the Astro and TypeScript checks.
- Use `npm run build` to generate the static site in `dist/`. Deploy that directory to your static host to make the site available online.
