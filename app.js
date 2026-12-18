import { auditSiteFiles, generateFixKit, verifyArtifacts } from "./audit.js";
import { FIXTURES, PRESETS } from "./fixtures.js";
import { agentView, makeZip, fixKitZipFiles } from "./extras.js";

export const App = {
  state: { input: null, audit: null, fixKit: null, verify: null, version: 0 },
  page: {
    async getState() {
      // The agent runtime runs site actions in a Web Worker with its own App
      // instance (Workers have no localStorage). The page persists each audit
      // to IndexedDB, which Workers can read, so agents see what the visitor
      // sees on the page (e.g. after clicking a sample).
      try {
        let saved = null;
        try {
          const raw = localStorage.getItem("agentready-state");
          if (raw) saved = JSON.parse(raw);
        } catch {}
        if (!saved && typeof indexedDB !== "undefined") {
          saved = await new Promise(resolve => {
            const open = indexedDB.open("agentready", 1);
            open.onupgradeneeded = () => open.result.createObjectStore("kv");
            open.onerror = () => resolve(null);
            open.onsuccess = () => {
              try {
                const req = open.result.transaction("kv").objectStore("kv").get("state");
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
              } catch { resolve(null); }
            };
            setTimeout(() => resolve(null), 800);
          });
        }
        if (saved && saved.version > App.state.version) {
          App.state.input = saved.input; App.state.audit = saved.audit;
          App.state.fixKit = saved.fixKit; App.state.verify = saved.verify;
          App.state.version = saved.version;
        }
      } catch {}
      const s = App.state;
      return { version: s.version, hasAudit: !!s.audit,
        domain: s.audit?.domain || null, score: s.audit?.score ?? null,
        issues: s.audit?.issues || [], aiCrawlers: s.audit?.aiCrawlers || {},
        fixKitReady: !!s.fixKit, verifyPass: s.verify?.pass ?? null };
    },
    audit(input) {
      const audit = auditSiteFiles(input || {});
      App.state.input = input; App.state.audit = audit;
      App.state.fixKit = generateFixKit(input, audit);
      App.state.verify = verifyArtifacts({ agentManifestJson: App.state.fixKit.agentManifestJson,
        networkJson: App.state.fixKit.networkJson, llmsTxt: App.state.fixKit.llmsTxt });
      App.state.version++;
      try {
        const snapshot = {
          version: App.state.version, input: App.state.input,
          audit: App.state.audit, fixKit: App.state.fixKit, verify: App.state.verify };
        try { localStorage.setItem("agentready-state", JSON.stringify(snapshot)); } catch {}
        if (typeof indexedDB !== "undefined") {
          const open = indexedDB.open("agentready", 1);
          open.onupgradeneeded = () => open.result.createObjectStore("kv");
          open.onsuccess = () => {
            try { open.result.transaction("kv", "readwrite").objectStore("kv").put(snapshot, "state"); } catch {}
          };
        }
      } catch {}
      if (typeof document !== "undefined") render();
      const { _sitemapUrls, ...pub } = audit;
      return { ok: true, ...pub, fixKit: App.state.fixKit, verifyGenerated: App.state.verify };
    },
    generate(input) {
      const kit = generateFixKit(input || App.state.input || {});
      App.state.fixKit = kit; App.state.version++;
      return { ok: true, ...kit };
    },
    verify(input) { return { ok: true, ...verifyArtifacts(input || {}) }; },
  },
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const FIELDS = [["domain","Domain"],["robotsTxt","robots.txt"],["llmsTxt","llms.txt"],["sitemapXml","sitemap.xml"],["homepageHtml","Homepage HTML"],["agentManifestJson","agent-manifest.json"],["networkJson","<network>.network.json"]];

function readInput() {
  const input = {};
  for (const [key] of FIELDS) input[key] = $("#f-" + key).value;
  return input;
}
function fillInput(fx) {
  for (const [key] of FIELDS) $("#f-" + key).value = fx[key] || "";
}
let activeTab = "llmsTxt";
function render() {
  const { audit, fixKit, verify } = App.state;
  if (!audit) return;
  $("#results").hidden = false;
  const ring = $("#score-ring");
  ring.style.setProperty("--p", audit.score);
  $("#score-num").textContent = audit.score;
  $("#score-domain").textContent = audit.domain;
  $("#score-verdict").textContent = audit.score >= 85 ? "Agent-ready. Other agents can find, read and call this site."
    : audit.score >= 55 ? "Partly readable. The fix kit below closes the gaps."
    : "Mostly invisible to agents. Start with the high-severity fixes.";
  $("#issues").innerHTML = audit.issues.length
    ? audit.issues.map(i => `<li class="issue ${i.severity}"><span class="sev">${i.severity}</span><span>${esc(i.fix)}</span></li>`).join("")
    : `<li class="issue ok"><span class="sev">ok</span><span>No issues found. This site is ready for agents.</span></li>`;
  const sim = agentView(App.state.input || {}, audit, fixKit);
  $("#sim-before").innerHTML = sim.before.map(l => `<li>${esc(l)}</li>`).join("");
  $("#sim-after").innerHTML = (sim.after || []).map(l => `<li>${esc(l)}</li>`).join("");
  $("#crawlers").innerHTML = Object.entries(audit.aiCrawlers)
    .map(([n, s]) => `<span class="chip ${s}" title="${s}">${esc(n)} · ${s}</span>`).join("");
  const tabs = [["llmsTxt","llms.txt"],["robotsSnippet","robots snippet"],["agentManifestJson","agent-manifest.json"],["networkJson",fixKit.networkFileName],["checklist","Hosting checklist"]];
  $("#kit-tabs").innerHTML = tabs.map(([k, label]) =>
    `<button class="tab ${k===activeTab?"active":""}" data-tab="${k}">${esc(label)}</button>`).join("");
  $("#kit-body").textContent = fixKit[activeTab];
  $("#kit-filename").textContent = tabs.find(([k]) => k === activeTab)[1];
  document.querySelectorAll(".tab").forEach(b => b.onclick = () => { activeTab = b.dataset.tab; render(); });
  $("#verify").innerHTML = `<h3>Verifier — generated files re-checked</h3>` + verify.checks.map(c =>
    `<p class="check ${c.pass?"pass":"fail"}">${c.pass?"✓":"✗"} ${esc(c.name)}${c.problems.length?` <span class="muted">(${esc(c.problems.join("; "))})</span>`:""}</p>`).join("");
  $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
}

if (typeof document !== "undefined") {
  document.querySelectorAll("[data-fixture]").forEach(b => b.onclick = () => {
    const fx = FIXTURES[b.dataset.fixture];
    fillInput(fx); App.page.audit({ ...fx });
  });
  document.querySelectorAll("[data-preset]").forEach(b => b.onclick = () => {
    const fx = PRESETS[b.dataset.preset]; fillInput(fx); App.page.audit({ ...fx });
  });
  $("#zip-btn").onclick = () => {
    if (!App.state.fixKit) return;
    const blob = new Blob([makeZip(fixKitZipFiles(App.state.fixKit))], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(App.state.audit?.domain || "site").replace(/[^a-z0-9.-]+/gi, "-")}-agentready-fix-kit.zip`;
    a.click(); URL.revokeObjectURL(a.href);
  };
  $("#audit-btn").onclick = () => App.page.audit(readInput());
  $("#fetch-btn").onclick = async () => {
    const domain = $("#f-domain").value.trim().replace(/^https?:\/\//, "").split("/")[0];
    const note = $("#fetch-note");
    if (!domain) { note.textContent = "Enter a domain first."; return; }
    note.textContent = "Trying to fetch public files…";
    const grab = async path => { try { const r = await fetch(`https://${domain}${path}`); return r.ok ? await r.text() : ""; } catch { return null; } };
    const [robots, llms, sitemap, home, manifest] = await Promise.all(
      ["/robots.txt","/llms.txt","/sitemap.xml","/","/agent-manifest.json"].map(grab));
    if ([robots, llms, sitemap, home].every(v => v === null)) {
      note.textContent = `Browser CORS blocked fetching ${domain} directly (most sites send no CORS header). Paste its public files below instead — the audit runs locally either way.`;
      return;
    }
    fillInput({ domain, robotsTxt: robots||"", llmsTxt: llms||"", sitemapXml: sitemap||"", homepageHtml: home||"", agentManifestJson: manifest||"", networkJson: "" });
    note.textContent = "Fetched what CORS allowed. Review, then audit.";
    App.page.audit(readInput());
  };
  $("#copy-btn").onclick = async () => { await navigator.clipboard.writeText($("#kit-body").textContent); $("#copy-btn").textContent = "Copied"; setTimeout(() => $("#copy-btn").textContent = "Copy", 1500); };
  $("#download-btn").onclick = () => {
    const blob = new Blob([$("#kit-body").textContent], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = $("#kit-filename").textContent.replace(/\s+/g, "-").toLowerCase();
    a.click(); URL.revokeObjectURL(a.href);
  };
  // Demo on load: audit the partial fixture so judges see a report immediately.
  fillInput(FIXTURES.partial);
  App.page.audit({ ...FIXTURES.partial });
}
