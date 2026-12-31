# claudereport

What Claude has been up to, as clouds you can vote on.

## Add a cloud

Press **New cloud** on the site, or add one file, `clouds/your-cloud.json`, in a pull request:

```json
{
  "title": "Built a C compiler in Rust",
  "tags": ["coding", "opus 4.6"],
  "sources": [
    {
      "title": "Building a C compiler with a team of parallel Claudes",
      "url": "https://www.anthropic.com/engineering/building-c-compiler"
    }
  ]
}
```

- `title`: 32 characters at most.
- `tags`: up to 6, optional, such as `research`, `maths` or `opus 5.6`.
- `sources`: 1 to 10 links. Add a `note` to a source if its page can't be read by a script.
- `description` and `reporter` are added after the merge: Copilot writes the first, and the second is whoever opened the pull request.

Using an AI agent? Point it at [AGENTS.md](AGENTS.md), also at https://broair.github.io/claudereport/llms.txt. To have it search Hacker News, Reddit, X and others for new reports, use [scout/AGENTS.md](scout/AGENTS.md).

To add a source or a tag, edit the cloud's file. Copilot rewrites the description when the title or sources change.

A pull request fails if its title nearly copies an existing cloud, and gets a warning if it looks like the same report. Add your source to the existing cloud instead.

## How it works

| Part | Where |
| --- | --- |
| Reports | `clouds/*.json`, one file each |
| Site | React, Tailwind and three.js on GitHub Pages |
| Pages for search engines | One per report at `/clouds/<name>/` and per tag at `/tags/<tag>/`, plus `sitemap.xml`, written by `scripts/pages.ts` |
| After a merge | `deploy.yml` adds the reporter and description, then publishes |
| Votes and sign-in | Cloudflare Worker and D1 database in `worker/` |

## Set up

**1. Pages.** In the repo: Settings → Pages → Source → GitHub Actions.

**2. Copilot.** Create a fine-grained token with the "Copilot Requests" permission and save it as the Actions secret `COPILOT_GITHUB_TOKEN`. A repo owned by an organization with Copilot CLI turned on needs no token.

**3. Protected main.** `main` only takes pull requests that pass Check, and other people's need the owner's approval (Settings → Rules). The Deploy workflow saves descriptions past those rules with a deploy key that has write access; its private half is the Actions secret `DEPLOY_KEY`.

**4. Vote API.**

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

**5. Search engines.** Add the site to [Google Search Console](https://search.google.com/search-console) and submit `sitemap.xml`.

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
