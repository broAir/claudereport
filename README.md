# claudereport

What Claude has been up to, as clouds you can vote on.

## Add a cloud

Press **New cloud** on the site, or add `clouds/your-cloud.yml` in a pull request:

```yaml
title: Built a C compiler in Rust # 32 characters at most
sources:
  - title: Building a C compiler with a team of parallel Claudes
    url: https://www.anthropic.com/engineering/building-c-compiler
    note: Optional. Helps when the page can't be read by a script.
```

A pull request fails if its title nearly copies an existing cloud, and gets a warning if it looks like the same report. Add your source to the existing cloud instead.

To add a source, edit the cloud's file. After the merge, Copilot writes the description and the site redeploys.

## How it works

| Part | Where |
| --- | --- |
| Site | React, Tailwind and three.js on GitHub Pages |
| Clouds | `clouds/*.yml`, checked on every pull request |
| Descriptions | `summaries/*.json`, written by Copilot CLI in `deploy.yml` |
| Sign-in and votes | Cloudflare Worker and D1 database in `worker/` |

## Set up

**1. Pages.** In the repo: Settings → Pages → Source → GitHub Actions.

**2. Copilot.** Create a fine-grained token with the "Copilot Requests" permission and save it as the Actions secret `COPILOT_GITHUB_TOKEN`. A repo owned by an organization with Copilot CLI turned on needs no token.

**3. Vote API.**

```bash
npx wrangler d1 create claudereport   # put the id in worker/wrangler.toml
npm run db:remote
npm run deploy:api                    # prints the API address
```

Create a GitHub OAuth app (Settings → Developer settings → OAuth Apps) with the callback `https://<API address>/auth/callback`, then:

```bash
npx wrangler secret put GITHUB_CLIENT_ID --config worker/wrangler.toml
npx wrangler secret put GITHUB_CLIENT_SECRET --config worker/wrangler.toml
npx wrangler secret put SESSION_SECRET --config worker/wrangler.toml   # openssl rand -hex 32
```

Set `SITE_URL` in `worker/wrangler.toml` to the Pages address. In the repo, add the Actions variable `API_URL` with the API address and run Deploy again. Without `API_URL` the site works and voting is hidden.

## Run it locally

```bash
npm install
cp .env.example .env.local
cp worker/.dev.vars.example worker/.dev.vars
npm run db:local
npm run dev:api   # in one terminal
npm run dev       # in another
```

Local sign-in needs its own OAuth app with the callback `http://localhost:8787/auth/callback`.
