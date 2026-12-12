import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseRobots, robotsDecision, validateLlmsTxt, auditSiteFiles, generateFixKit, verifyArtifacts, checkManifest, checkNetwork } from "../audit.js";
import { FIXTURES } from "../fixtures.js";

test("robots: specific group beats *, longest rule wins", () => {
  const p = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /\nDisallow: /private/\n");
  assert.equal(robotsDecision(p, "GPTBot", "/"), true);
  assert.equal(robotsDecision(p, "GPTBot", "/private/x"), false);
  assert.equal(robotsDecision(p, "ClaudeBot", "/"), false);
  assert.equal(robotsDecision(parseRobots(""), "GPTBot", "/"), null);
});
test("llms.txt validation", () => {
  assert.equal(validateLlmsTxt("# Site\n\n- [Home](https://x.example/)").valid, true);
  assert.equal(validateLlmsTxt("<html>nope</html>").valid, false);
  assert.equal(validateLlmsTxt("").present, false);
});
test("fixture scores are ordered bare < partial < ready", () => {
  const bare = auditSiteFiles(FIXTURES.bare), partial = auditSiteFiles(FIXTURES.partial), ready = auditSiteFiles(FIXTURES.ready);
  assert.ok(bare.score < partial.score, `${bare.score} < ${partial.score}`);
  assert.ok(partial.score < ready.score, `${partial.score} < ${ready.score}`);
  assert.ok(ready.score >= 95, `ready=${ready.score}`);
  assert.equal(bare.aiCrawlers.GPTBot, "blocked");
  assert.equal(ready.aiCrawlers.ClaudeBot, "allowed");
  assert.deepEqual(ready.jsonLdTypes, ["Organization"]);
});
test("generated fix kit passes the verifier", () => {
  const kit = generateFixKit(FIXTURES.bare);
  const v = verifyArtifacts({ agentManifestJson: kit.agentManifestJson, networkJson: kit.networkJson, llmsTxt: kit.llmsTxt });
  assert.equal(v.pass, true, JSON.stringify(v.checks));
  assert.match(kit.robotsSnippet, /User-agent: GPTBot\nAllow: \//);
  assert.match(kit.llmsTxt, /^# Bare Bakery/);
});
test("manifest/network checks catch broken files", () => {
  assert.equal(checkManifest("{oops").valid, false);
  assert.equal(checkManifest('{"networks":[]}').valid, false);
  assert.equal(checkNetwork('{"tools":[{"name":"a","tools":["ghost"]}]}').valid, false);
});
test("shipped manifest + network are conforming", () => {
  const root = new URL("../", import.meta.url);
  const manifest = readFileSync(new URL("agent-manifest.json", root), "utf8");
  const network = readFileSync(new URL("agentready.network.json", root), "utf8");
  assert.equal(checkManifest(manifest).valid, true);
  const n = checkNetwork(network);
  assert.equal(n.valid, true, JSON.stringify(n.problems));
  for (const a of ["agentready_guide", "auditor", "fixer", "verifier"]) assert.ok(n.agents.includes(a), a);
  const m = JSON.parse(manifest);
  assert.equal(m.networks[0].front_man, "agentready_guide");
  assert.deepEqual(m.actions.agentTools, ["audit_site_files", "generate_fix_kit", "verify_artifacts", "get_audit_state"]);
});
test("empty input audits without throwing and scores low", () => {
  const a = auditSiteFiles({});
  assert.ok(a.score < 30);
  assert.ok(a.issues.some(i => i.code === "missing-llms-txt"));
});
