// Registers AgentReady's deterministic operations with the agent runtime.
// All actions are reads: they compute locally and change nothing external.
import { App } from "./app.js";

const FILE_PROPS = {
  domain: { type: "string", maxLength: 253, description: "Site domain, e.g. example.com." },
  robotsTxt: { type: "string", maxLength: 200000, description: "Pasted robots.txt contents." },
  llmsTxt: { type: "string", maxLength: 200000, description: "Pasted llms.txt contents." },
  sitemapXml: { type: "string", maxLength: 500000, description: "Pasted sitemap.xml contents." },
  homepageHtml: { type: "string", maxLength: 500000, description: "Pasted homepage HTML." },
  agentManifestJson: { type: "string", maxLength: 200000, description: "Pasted agent-manifest.json contents." },
  networkJson: { type: "string", maxLength: 500000, description: "Pasted .network.json contents." },
};
const schema = props => ({ type: "object", additionalProperties: false, properties: props });

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "audit_site_files",
      description: "Audit a website's public files for AI-agent readiness. Pass whatever the visitor pasted (robotsTxt, llmsTxt, sitemapXml, homepageHtml, agentManifestJson, networkJson, domain). Returns score 0-100, per-crawler robots status, issues with fixes, the generated fix kit, and verification of the generated files. Deterministic, no API key needed. Call before explaining any score.",
      effect: "read", inputSchema: schema(FILE_PROPS),
      execute: args => App.page.audit(args || {}),
    });
    actions.register({
      name: "generate_fix_kit",
      description: "Generate fix files for a site: draft llms.txt, robots AI-crawler snippet, starter agent-manifest.json, starter network skeleton, hosting/CORS checklist. Pass the same pasted files as the audit, or nothing to reuse the current page audit. Generates text only; publishes nothing.",
      effect: "read", inputSchema: schema(FILE_PROPS),
      execute: args => App.page.generate(args && Object.keys(args).length ? args : undefined),
    });
    actions.register({
      name: "verify_artifacts",
      description: "Verify agent files against open agentic web spec minimums: agent-manifest.json fields, network JSON agent schema, llms.txt format. Pass agentManifestJson, networkJson and/or llmsTxt contents. Returns pass/fail per check with exact problems.",
      effect: "read",
      inputSchema: schema({ agentManifestJson: FILE_PROPS.agentManifestJson, networkJson: FILE_PROPS.networkJson, llmsTxt: FILE_PROPS.llmsTxt }),
      execute: args => App.page.verify(args || {}),
    });
    actions.register({
      name: "get_audit_state",
      description: "Read the current page state: whether an audit has run, its domain, score, issues, crawler statuses, and whether the fix kit and verifier are ready. Call before asking the visitor to paste files again.",
      effect: "read", inputSchema: schema({}),
      execute: () => App.page.getState(),
    });
  }
}
export const registerActions = SiteActions.registerActions;
