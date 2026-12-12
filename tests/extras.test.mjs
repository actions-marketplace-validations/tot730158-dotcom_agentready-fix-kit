import test from "node:test";
import assert from "node:assert/strict";
import { agentView, makeZip, fixKitZipFiles, crc32 } from "../extras.js";
import { generateFixKit } from "../audit.js";
import { FIXTURES, PRESETS } from "../fixtures.js";
import { readFileSync } from "node:fs";

test("simulator: after score beats before for bare site", () => {
  const kit = generateFixKit(FIXTURES.bare);
  const v = agentView(FIXTURES.bare, null, kit);
  assert.ok(v.afterScore > v.beforeScore, `${v.beforeScore} -> ${v.afterScore}`);
  assert.match(v.before.join("\n"), /llms\.txt: missing/);
  assert.match(v.after.join("\n"), /agent-manifest: yes/);
});
test("zip: valid signatures, crc, entries", () => {
  const kit = generateFixKit(FIXTURES.partial);
  const files = fixKitZipFiles(kit);
  assert.deepEqual(files.slice(0, 3).map(f => f.name), ["llms.txt", "robots.txt", "agent.json"]);
  const zip = makeZip(files);
  const sig = [...zip.slice(0, 4)];
  assert.deepEqual(sig, [0x50, 0x4b, 0x03, 0x04]); // PK..
  const tail = zip.slice(-22);
  assert.equal(tail[0], 0x50); assert.equal(tail[1], 0x4b); // EOCD PK
  assert.equal(tail[10] | (tail[11] << 8), files.length);
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});
test("presets + CTA present", () => {
  assert.deepEqual(Object.keys(PRESETS), ["saas", "ecommerce", "docs"]);
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /Scan Entire Domain \/ Batch 100 Pages on Cloud/);
  assert.match(html, /https:\/\/apify\.com\/ttt_823\/ai-readiness-llms-fix-kit/);
  assert.match(html, /sim-before/); assert.match(html, /zip-btn/);
});
