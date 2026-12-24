# D Meter Worker deployment

The GitHub Actions workflow deploys the Worker only when `cloudflare-worker.js`,
`wrangler.toml`, or the workflow itself changes on `main`. Changes to the PWA
screens and styles do not trigger a Worker deployment.

## One-time GitHub setup

1. In Cloudflare, create an API token with the **Workers Editor** permission,
   scoped to the existing `pwa-dmeter-api` Worker.
2. In the D Meter GitHub repository, open **Settings → Secrets and variables → Actions**.
3. Add a repository secret named `CLOUDFLARE_API_TOKEN` and paste the token value.
4. Push the D Meter files to `main`. GitHub Actions will deploy the Worker when
   a Worker file changes. You can also run **Actions → Deploy D Meter Worker → Run workflow**.

Keep the token in the GitHub secret. Do not add it to `config.js`, `api.js`, or
other files in the repository.
