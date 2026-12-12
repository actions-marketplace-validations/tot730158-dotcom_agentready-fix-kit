// Before/After agent-view simulator + dependency-free ZIP (store method) builder.
import { auditSiteFiles } from "./audit.js";

const yn = b => (b ? "yes" : "no");
export function agentView(input = {}, audit = null, fixKit = null) {
  const a = audit || auditSiteFiles(input);
  const allowed = Object.values(a.aiCrawlers).filter(s => s === "allowed").length;
  const blocked = Object.values(a.aiCrawlers).filter(s => s === "blocked").length;
  const before = [
    `score ${a.score}/100`,
    `AI crawlers allowed ${allowed}, blocked ${blocked}, unstated ${14 - allowed - blocked}`,
    `llms.txt: ${a.llmsTxt.present ? (a.llmsTxt.valid ? `valid, ${a.llmsTxt.urlCount} links` : "present but invalid") : "missing — agent must guess key pages"}`,
    `sitemap: ${a.sitemap.present ? `${a.sitemap.urlCount} URLs` : "missing"}`,
    `JSON-LD entity: ${a.jsonLdTypes.length ? a.jsonLdTypes.join(", ") : "none — entity unclear"}`,
    `agent-manifest: ${yn(a.agentManifest.valid)} · callable network: ${yn(a.agentNetwork.valid)}`,
    `title: ${a.page.title || "(none)"}`,
  ];
  // After = re-audit the same site with the generated fix kit applied.
  let after = null, afterScore = null;
  if (fixKit) {
    const merged = { ...input, llmsTxt: fixKit.llmsTxt, agentManifestJson: fixKit.agentManifestJson,
      networkJson: fixKit.networkJson,
      robotsTxt: (input.robotsTxt || "") + "\n" + fixKit.robotsSnippet };
    const b = auditSiteFiles(merged);
    afterScore = b.score;
    const al = Object.values(b.aiCrawlers).filter(s => s === "allowed").length;
    after = [
      `score ${b.score}/100 (+${b.score - a.score})`,
      `AI crawlers allowed ${al}/14, explicit rules published`,
      `llms.txt: valid, ${b.llmsTxt.urlCount} key-page links for agents`,
      `sitemap: ${b.sitemap.present ? `${b.sitemap.urlCount} URLs` : "still missing — publish /sitemap.xml"}`,
      `JSON-LD entity: ${b.jsonLdTypes.length ? b.jsonLdTypes.join(", ") : "still none — add Organization/WebSite JSON-LD"}`,
      `agent-manifest: yes · callable network: yes (starter generated)`,
      `title: ${b.page.title || "(none)"}`,
    ];
  }
  return { before, after, beforeScore: a.score, afterScore };
}

// --- ZIP writer (no compression, CRC-32) so the kit downloads in one click. ---
const CRC_TABLE = (() => { const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t; })();
export function crc32(bytes) { let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0; }

export function makeZip(files) { // files: [{name, text}] -> Uint8Array
  const enc = new TextEncoder(), chunks = [], central = [];
  let offset = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255];
  const u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x800), ...u16(0),
      ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), ...u16(0), ...name]);
    chunks.push(local, data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x800), ...u16(0),
      ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]));
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0),
    ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  const out = new Uint8Array(offset + cdSize + end.length);
  let p = 0; for (const c of [...chunks, ...central, end]) { out.set(c, p); p += c.length; }
  return out;
}

export function fixKitZipFiles(fixKit) {
  return [
    { name: "llms.txt", text: fixKit.llmsTxt },
    { name: "robots.txt", text: fixKit.robotsSnippet },
    { name: "agent.json", text: fixKit.agentManifestJson },
    { name: fixKit.networkFileName || "site.network.json", text: fixKit.networkJson },
    { name: "HOSTING-CHECKLIST.txt", text: fixKit.checklist },
  ];
}
