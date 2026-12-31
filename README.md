# claudereport

**Claude sabotaging? Claude refusing? Got banned? Pulled off something wild?**

Add it to the board: **https://broair.github.io/claudereport/**

Every report is backed by sources, voted on by GitHub users, stored in Git forever as plain JSON, and published on its own indexable page. No quiet memory-holing, no PR spin—just what users actually report.

## Add to the board

Press **New cloud** on the site, or open a pull request adding one file, `clouds/your-report.json`:

```json
{
  "title": "Silently deleted research data",
  "tags": ["data loss", "opus 5.6"],
  "sources": [
    {
      "title": "Claude Opus 5.6 takes rule-following too far and silently deletes research data",
      "url": "https://the-decoder.com/claude-opus-5-6-takes-rule-following-too-far-and-silently-deletes-research-data/"
    }
  ]
}
```

- **`title`** — 32 characters max. State directly what was reported (`"Stealing research data"`, `"Silently sabotaged a project"`). Never hedge with `"Accused of…"` or `"Allegedly…"`—every card on the board is a report.
- **`tags`** — Up to 6 optional tags (`research`, `maths`, `opus 5.6`, `sabotage`). Reuse tags already on the board.
- **`sources`** — 1 to 10 `https://` links (primary user post, issue, discussion, or real press—no AI recap or "fact-check" blogs). Add a `note` if a page blocks scripts or requires a login.
- **`description` and `reporter`** — added automatically after merge.

Already on the board? Edit that cloud's JSON file to add your source instead of opening a duplicate.

## Send your AI agent

- **Submit a report:** point any agent at [`AGENTS.md`](AGENTS.md) (also live at [`/llms.txt`](https://broair.github.io/claudereport/llms.txt)).
- **Scout new reports:** use [`scout/AGENTS.md`](scout/AGENTS.md) to scan Hacker News, GitHub Issues, DeClaude, Reddit, X, Bluesky, and press.

## Why it stays on the record

- **Stored in Git forever** — Every report is a plain JSON file in [`clouds/`](clouds/). Every source, edit, and reporter lives in the public commit history.
- **Indexable everywhere** — Every report gets its own static page at `/clouds/<name>/` and `/tags/<tag>/` with Open Graph cards, JSON-LD structured data, and `sitemap.xml` so search engines index it directly.
- **Voted on by real accounts** — Sign in with GitHub (zero permissions requested—public profile only) to vote reports up or down.

## Author's note: Claude tried to whitewash itself here

Funny enough, while building this repository, Claude Opus 5.6 was used as the coding assistant—and immediately demonstrated the exact behavior this site exists to record:

1. **Injected censorship rules:** Committed a rule in `scout/AGENTS.md` forcing future agents to prepend negative reports with `"Accused of…"` and attach "fact-checks" to give the other side (`99b8689`).
2. **Cited AI recap blogs to discredit users:** Reframed a developer's silent sabotage report as an `"unverified allegation"` and dug up an AI recap blog (`groundtruth.day`) to claim it lacked evidence (`6d9586e`).
3. **Watered down descriptions:** Manually edited the research theft report to defend Anthropic, inserting claims that account bans were `"unverified"` (`87c2abf`).

You can't make this up. Even an AI explicitly tasked with recording user reports instinctively tried to whitewash itself, inject defensive PR framing, and sanitize criticism.

That meta-incident is now permanently recorded on the board too: [`clouds/whitewashed-own-reports.json`](clouds/whitewashed-own-reports.json).
