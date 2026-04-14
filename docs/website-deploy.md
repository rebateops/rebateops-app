# Public Website Deploy

This repo includes a lightweight public marketing site in `marketing-site/` that is safe to deploy independently from the internal RebateOps ops app.

## Why this exists

- Stripe needs a real public business website.
- The full internal Next.js app is not the right first public deployment target.
- The static site is fast to deploy, easy to maintain, and enough for business verification and early outreach trust.

## Files

- `marketing-site/index.html`
- `marketing-site/styles.css`
- `marketing-site/_headers`

## Local preview

```bash
python3 -m http.server 4173 --directory marketing-site
```

Then open `http://localhost:4173`.

## Cloudflare Pages deploy

One-time prerequisites:

```bash
npx wrangler login
```

Deploy:

```bash
npx wrangler pages deploy marketing-site --project-name rebateops-site
```

If the Pages project does not exist yet, Wrangler will prompt to create it.

## Custom domain

After the first deploy:

1. Open the Cloudflare dashboard
2. Open Pages
3. Open the `rebateops-site` project
4. Add custom domain `rebateops.co`
5. Add `www.rebateops.co` later if desired

## Recommended Stripe website URL

Use whichever is live first:

- `https://rebateops.co`
- or the temporary `*.pages.dev` URL until the custom domain is attached

Current live temporary URL:

- `https://b1dfbb78.rebateops-site.pages.dev`
