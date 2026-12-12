# AgentReady Fix Kit

**Every website will need to be readable by agents. Most aren't. This site fixes that — and other agents can call it.**

An open agentic website (Cognizant Open Agentic Web Challenge entry) that audits any
website for AI-agent readiness and **generates the fix files**:

- **Audit** — score 0–100 from llms.txt validity, robots.txt rules for 14 AI crawlers,
  sitemap, homepage title/meta/canonical/H1, JSON-LD types, and agent-manifest /
  network conformance, with prioritised issues and fixes.
- **Fix kit** — draft `llms.txt`, robots AI-crawler snippet, starter
  `agent-manifest.json`, starter `<network>.network.json` skeleton, and a
  hosting/CORS checklist. Copy or download each file.
- **Verifier** — re-checks generated or pasted agent files against the spec minimums.
- **Agent network** — four agents (guide, auditor, fixer, verifier) run in the
  visitor's browser on their own LLM key (BYOK: Otari default, OpenRouter etc.),
  calling the same deterministic tools. The audit itself needs **no API key**.
- **Peer-callable** — other agentic websites can run this network and call the
  shared reads `audit_site_files`, `generate_fix_kit`, `verify_artifacts` through
  the action bridge (`callerOrigins: ["*"]`; pure computations over caller-supplied
  text, nothing fetched or stored).

Honest constraint: browsers can't fetch most sites directly (CORS), so paste mode and
bundled examples are primary; fetch works where the target sends CORS headers
(e.g. other agentic websites). Nothing leaves the browser except optional LLM calls
on the visitor's own key.

## Architecture

Static site, no server, no build step for the page itself:

| File | What |
| --- | --- |
| `index.html` / `styles.css` / `app.js` | Product UI: examples, paste/fetch audit, report, fix-kit downloads, assistant mount |
| `audit.js` | Deterministic audit/generate/verify engine (pure JS, ported from our AI Readiness Apify Actor) |
| `fixtures.js` | Three bundled example sites (bare 31, partial 80, agent-ready 100) |
| `agentready.hocon` | Agent network source (guide/auditor/fixer/verifier) |
| `agentready.network.json` | Resolved network, built by the official `build_network.mjs` — do not hand-edit |
| `agent-manifest.json` | Networks index, BYOK router, actions, peer policy |
| `site-actions.js` | Registers `website_*` actions for the local page |
| `bridge/bridge-actions.js` | Shared reads for peer sites |
| `runtime/` | Official browser runtime, copied unchanged from the agentify-website skill (Apache-2.0, see `runtime/LICENSE.txt`) |
| `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html`, `bridge/agent-manifest.json` | Generated discovery/bridge files — do not hand-edit |
| `tests/audit.test.mjs` | Node tests for the engine and shipped manifest/network |

## Run locally

Node 22+ for tooling; the page itself is plain HTML/CSS/JS.

```shell
# from a clone of https://github.com/cognizant-ai-labs/agentic-web
SKILL=skills/agentify-website
node $SKILL/scripts/build_network.mjs agentready.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
node $SKILL/scripts/serve_site.mjs . --port 8080   # correct CORS headers, unlike python -m http.server
node $SKILL/scripts/check_partner.mjs http://localhost:8080/agentready
```

## Deploy to GitHub Pages ($0)

1. Create a public repo named `agentready-fix-kit` and push this folder's contents to `main`.
2. Repo **Settings → Pages → Build and deployment**: source *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Wait for the Pages URL (`https://<user>.github.io/agentready-fix-kit/`), then verify from another origin:
   `node $SKILL/scripts/check_partner.mjs https://<user>.github.io/agentready-fix-kit/agentready`
   and confirm `agent-manifest.json` / `agentready.network.json` are served with
   `Access-Control-Allow-Origin: *` (github.io does this for public files).
4. If headers ever fail the check, deploy the same folder to Netlify/Vercel free tier —
   `_headers` in this repo already sets the CORS rules there.
5. Keep the site live through judging and one week after (at least 2027-01-25).

## Demo flow (<2 min)

1. Click **Bare site** — score 31, blocked AI crawlers, missing llms.txt (no key needed).
2. Scroll the fix kit — generated llms.txt, robots snippet, starter manifest + network; download one.
3. Verifier panel — generated files pass every check.
4. Ask the assistant (BYOK) "What should a small shop fix first?" — guide delegates to auditor/fixer.
5. Show `agent-manifest.json` — other agents can call this site's audit as a peer.

## Privacy & limits

- Audit/generation run locally; pasted files are never uploaded.
- Assistant messages and page data it reads go to the visitor's chosen LLM provider.
- No accounts, payments, scraping of private data, or editing anyone's website —
  owners review and publish generated files themselves.
- Pasted homepage HTML is scored as HTTPS (stated in the UI).

## Hosted Cloud / Batch API (Apify)

[![Apify](https://img.shields.io/badge/Apify-ttt__823-blue)](https://apify.com/ttt_823)

- [Grok PR Review](https://apify.com/ttt_823/grok-pr-review)
- [AI Readiness & llms.txt Fix Kit](https://apify.com/ttt_823/ai-readiness-llms-fix-kit)
- [Docs to RAG Chunks](https://apify.com/ttt_823/docs-to-rag-chunks)
- [Pricing & Changelog Monitor](https://apify.com/ttt_823/pricing-changelog-monitor)
- [B2B Tech-Stack & Hiring Signals](https://apify.com/ttt_823/b2b-techstack-hiring-signals)
