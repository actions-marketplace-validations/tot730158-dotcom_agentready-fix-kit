// Shared reads for peer agent sites. All three are pure deterministic
// computations over caller-supplied text — no page state, no private data —
// so any site may call them ("*" callerOrigins, per the entry plan).
import { auditSiteFiles, generateFixKit, verifyArtifacts } from "../audit.js";

const FILE_PROPS = {
  domain: { type: "string", maxLength: 253 },
  robotsTxt: { type: "string", maxLength: 200000 },
  llmsTxt: { type: "string", maxLength: 200000 },
  sitemapXml: { type: "string", maxLength: 500000 },
  homepageHtml: { type: "string", maxLength: 500000 },
  agentManifestJson: { type: "string", maxLength: 200000 },
  networkJson: { type: "string", maxLength: 500000 },
};
const schema = props => ({ type: "object", additionalProperties: false, properties: props });

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      name: "audit_site_files",
      description: "Audit a website's public files for AI-agent readiness: score, AI-crawler robots status, llms.txt/sitemap/JSON-LD/manifest checks, issues with fixes, plus a generated fix kit. Pass the site's file contents as text.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: schema(FILE_PROPS),
      execute: args => {
        const audit = auditSiteFiles(args || {});
        const { _sitemapUrls, ...pub } = audit;
        return { ok: true, ...pub, fixKit: generateFixKit(args || {}, audit) };
      },
    });
    actions.register({
      name: "generate_fix_kit",
      description: "Generate starter fix files for a site: draft llms.txt, robots snippet, agent-manifest.json, network skeleton, hosting checklist.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: schema(FILE_PROPS),
      execute: args => ({ ok: true, ...generateFixKit(args || {}) }),
    });
    actions.register({
      name: "verify_artifacts",
      description: "Verify agent-manifest.json, network JSON and llms.txt against open agentic web spec minimums. Returns pass/fail per check.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: schema({ agentManifestJson: FILE_PROPS.agentManifestJson, networkJson: FILE_PROPS.networkJson, llmsTxt: FILE_PROPS.llmsTxt }),
      execute: args => ({ ok: true, ...verifyArtifacts(args || {}) }),
    });
    actions.register({
      name: "get_audit_state",
      description: "Describe this site's audit capability. Bridge calls are stateless, so this returns capability info, not a visitor's page state.",
      effect: "read", availability: "bridge", callerOrigins: ["*"],
      inputSchema: schema({}),
      execute: () => ({ ok: true, stateless: true, tools: ["audit_site_files", "generate_fix_kit", "verify_artifacts"],
        note: "Pass a site's public file contents to audit_site_files; nothing is fetched or stored." }),
    });
  }
}
export const registerActions = BridgeActions.registerActions;
