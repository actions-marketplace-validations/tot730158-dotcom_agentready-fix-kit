// Deterministic AgentReady audit engine. Pure functions, no network, no API key.
// Ported from our AI Readiness & llms.txt Fix Kit (Python) to browser JavaScript.
export const AI_CRAWLERS = ["GPTBot","ChatGPT-User","OAI-SearchBot","ClaudeBot","Claude-User","anthropic-ai","PerplexityBot","Perplexity-User","Google-Extended","CCBot","Bytespider","Meta-ExternalAgent","Applebot-Extended","cohere-ai"];

export function parseRobots(text=""){
  const groups=[],sitemaps=[];let cur=null;
  for(const raw of String(text).split(/\r?\n/)){
    const line=raw.split("#")[0].trim(); if(!line||!line.includes(":"))continue;
    const i=line.indexOf(":"),field=line.slice(0,i).trim().toLowerCase(),value=line.slice(i+1).trim();
    if(field==="sitemap"){if(value)sitemaps.push(value);}
    else if(field==="user-agent"){if(!cur||cur.rules.length){cur={agents:[],rules:[]};groups.push(cur);}cur.agents.push(value.toLowerCase());}
    else if((field==="allow"||field==="disallow")&&cur&&value)cur.rules.push({allow:field==="allow",path:value});
  }
  return{groups,sitemaps};
}
function ruleMatches(rule,path){
  let p=rule.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\\\*/g,".*");
  if(p.endsWith("\\$"))p=p.slice(0,-2)+"$";
  return new RegExp("^"+p).test(path);
}
export function robotsDecision(parsed,agent,path="/"){
  agent=agent.toLowerCase();
  const g=parsed.groups.find(g=>g.agents.includes(agent))||parsed.groups.find(g=>g.agents.includes("*"));
  if(!g)return null;let best=-1,dec=null;
  for(const r of g.rules)if(ruleMatches(r.path,path)&&(r.path.length>best||(r.path.length===best&&r.allow))){best=r.path.length;dec=r.allow;}
  return dec;
}
export function crawlerStatuses(parsed,present){
  const out={};
  for(const n of AI_CRAWLERS){
    if(!present||!parsed){out[n]="unknown";continue;}
    const d=robotsDecision(parsed,n,"/");
    out[n]=d===null?"unknown":(d?"allowed":"blocked");
  }
  return out;
}
export function validateLlmsTxt(text=""){
  const t=String(text||"");
  if(!t.trim())return{present:false,valid:false,urlCount:0,urls:[],problems:["llms.txt not found (expected at /llms.txt)"]};
  const problems=[];
  if(/^\s*(<!doctype|<html)/i.test(t))problems.push("llms.txt returns HTML instead of Markdown/plain text");
  if(!/^#\s+\S/m.test(t))problems.push("missing H1 title line starting with '# '");
  const urls=[...t.matchAll(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g)].map(m=>m[2]);
  if(!urls.length)problems.push("no Markdown links [title](https://...) found");
  return{present:true,valid:!problems.length,urlCount:urls.length,urls:urls.slice(0,200),problems};
}
export function parseSitemap(text=""){
  const t=String(text||"");
  const locs=[...t.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m=>m[1]);
  return{present:!!locs.length||/<urlset/i.test(t),urlCount:locs.length,urls:locs.slice(0,500),isIndex:/<sitemapindex/i.test(t)};
}
export function parseHomepage(html=""){
  const h=String(html||"");
  const pick=re=>{const m=h.match(re);return m?m[1].trim():"";};
  const meta={};
  for(const m of h.matchAll(/<meta[^>]+>/gi)){
    const tag=m[0],key=(tag.match(/(?:name|property)\s*=\s*"([^"]+)"/i)||[])[1],content=(tag.match(/content\s*=\s*"([^"]*)"/i)||[])[1];
    if(key&&content)meta[key.toLowerCase()]=content.trim();
  }
  const types=[];
  const walk=n=>{if(Array.isArray(n))n.forEach(walk);else if(n&&typeof n==="object"){const t=n["@type"];for(const x of Array.isArray(t)?t:[t])if(typeof x==="string"&&!types.includes(x))types.push(x);Object.values(n).forEach(walk);}};
  for(const m of h.matchAll(/<script[^>]*type\s*=\s*"application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)){
    try{walk(JSON.parse(m[1]));}catch{}
  }
  return{title:pick(/<title[^>]*>([\s\S]*?)<\/title>/i).replace(/\s+/g," ").slice(0,300),
    metaDescription:(meta.description||"").slice(0,500),
    lang:pick(/<html[^>]*lang\s*=\s*"([^"]+)"/i),
    canonical:pick(/<link[^>]*rel\s*=\s*"canonical"[^>]*href\s*=\s*"([^"]+)"/i)||pick(/<link[^>]*href\s*=\s*"([^"]+)"[^>]*rel\s*=\s*"canonical"/i),
    h1Count:(h.match(/<h1[\s>]/gi)||[]).length,jsonLdTypes:types.slice(0,20)};
}
export function checkManifest(text=""){
  const t=String(text||"").trim();
  if(!t)return{present:false,valid:false,problems:["no agent-manifest.json provided"],networks:[]};
  let m;try{m=JSON.parse(t);}catch(e){return{present:true,valid:false,problems:["agent-manifest.json is not valid JSON: "+e.message],networks:[]};}
  const problems=[];
  if(!Array.isArray(m.networks)||!m.networks.length)problems.push("manifest.networks must be a non-empty array");
  for(const n of m.networks||[]){
    if(!n.name)problems.push("a network is missing name");
    if(!n.front_man)problems.push(`network ${n.name||"?"} is missing front_man`);
    if(!n.hocon||!/\.network\.json$/.test(n.hocon))problems.push(`network ${n.name||"?"} hocon must point to a .network.json file`);
  }
  if(!m.llm_router)problems.push("manifest is missing llm_router (BYOK configuration)");
  return{present:true,valid:!problems.length,problems,networks:(m.networks||[]).map(n=>n.name).filter(Boolean)};
}
export function checkNetwork(text=""){
  const t=String(text||"").trim();
  if(!t)return{present:false,valid:false,problems:["no .network.json provided"],agents:[]};
  let n;try{n=JSON.parse(t);}catch(e){return{present:true,valid:false,problems:["network file is not valid JSON: "+e.message],agents:[]};}
  const problems=[],agents=Array.isArray(n.tools)?n.tools:[];
  if(!n.metadata?.description)problems.push("network metadata.description is missing");
  if(!agents.length)problems.push("network tools[] (agent definitions) is empty");
  const names=new Set(agents.map(a=>a.name));
  for(const a of agents){
    if(!a.name)problems.push("an agent is missing name");
    if(a.name&&a.name.startsWith("website_"))continue; // toolbox agents added by the build
    if(!a.function?.description)problems.push(`agent ${a.name||"?"} is missing function.description`);
    if(!a.function?.parameters)problems.push(`agent ${a.name||"?"} is missing function.parameters schema`);
    if(!a.instructions)problems.push(`agent ${a.name||"?"} is missing instructions`);
    for(const tool of a.tools||[])if(!names.has(tool)&&!tool.startsWith("website_")&&!/^https?:\/\//.test(tool))problems.push(`agent ${a.name} references unknown tool ${tool}`);
  }
  return{present:true,valid:!problems.length,problems,agents:[...names].filter(Boolean)};
}

export function auditSiteFiles(input={}){
  const domain=(input.domain||"example.com").replace(/^https?:\/\//,"").split("/")[0]||"example.com";
  const robotsPresent=!!String(input.robotsTxt||"").trim();
  const parsed=robotsPresent?parseRobots(input.robotsTxt):null;
  const aiCrawlers=crawlerStatuses(parsed,robotsPresent);
  const llms=validateLlmsTxt(input.llmsTxt||"");
  const sitemap=parseSitemap(input.sitemapXml||"");
  const page=parseHomepage(input.homepageHtml||"");
  const manifest=checkManifest(input.agentManifestJson||"");
  const network=checkNetwork(input.networkJson||"");
  let score=0;const issues=[];
  const issue=(code,severity,fix)=>issues.push({code,severity,fix});
  if(String(input.homepageHtml||"").trim()){score+=10;score+=5;} // pasted homepage assumed HTTPS; stated in UI
  else issue("no-homepage","medium","Paste your homepage HTML so title, meta and JSON-LD can be checked.");
  if(page.title)score+=4;else issue("missing-title","high","Add a descriptive <title> to the homepage.");
  if(page.metaDescription)score+=4;else issue("missing-meta-description","medium","Add a meta description summarising what the site offers.");
  if(page.lang)score+=2;else issue("missing-lang","low",'Add lang="en" (or your language) to the <html> tag.');
  if(page.canonical)score+=3;else issue("missing-canonical","medium","Add a canonical link tag to the homepage.");
  if(page.h1Count>=1)score+=2;else issue("missing-h1","medium","Add exactly one clear H1 heading to the homepage.");
  if(robotsPresent)score+=10;else issue("missing-robots","medium","Publish /robots.txt (the generated snippet is a starting point).");
  const known=Object.values(aiCrawlers).filter(s=>s!=="unknown");
  if(known.length){
    score+=Math.round(15*known.filter(s=>s==="allowed").length/known.length);
    const blocked=Object.keys(aiCrawlers).filter(n=>aiCrawlers[n]==="blocked");
    if(blocked.length)issue("ai-crawlers-blocked","medium","These AI crawlers are blocked in robots.txt: "+blocked.join(", ")+". Allow the ones you want citing/indexing your content.");
  }else{score+=7;issue("ai-crawler-rules-unstated","low","State explicit AI-crawler rules in robots.txt so your intent is clear.");}
  if(llms.present){score+=8;if(llms.valid)score+=5;else llms.problems.forEach(p=>issue("llms-txt-invalid","medium","Fix llms.txt: "+p+"."));if(llms.urlCount>=1)score+=2;}
  else issue("missing-llms-txt","high","Publish /llms.txt so AI tools can find your key pages; a generated draft is included in the fix kit.");
  if(sitemap.present){score+=7;if(sitemap.urlCount>=1)score+=3;else issue("sitemap-empty","medium","Sitemap exists but lists no URLs.");}
  else issue("missing-sitemap","high","Publish /sitemap.xml and reference it from robots.txt.");
  if(page.jsonLdTypes.length)score+=10;else issue("missing-json-ld","medium","Add JSON-LD structured data (e.g. Organization / WebSite / Article) so AI systems can identify your entity and content types.");
  if(manifest.present&&manifest.valid)score+=6;else if(manifest.present)manifest.problems.forEach(p=>issue("manifest-invalid","medium","Fix agent-manifest.json: "+p+"."));
  else issue("missing-agent-manifest","medium","Publish agent-manifest.json so other agents can discover your agent network; a starter is in the fix kit.");
  if(network.present&&network.valid)score+=4;else if(network.present)network.problems.forEach(p=>issue("network-invalid","medium","Fix your .network.json: "+p+"."));
  const order={high:0,medium:1,low:2};
  issues.sort((a,b)=>order[a.severity]-order[b.severity]);
  return{domain,score:Math.max(0,Math.min(100,score)),aiCrawlers,llmsTxt:{present:llms.present,valid:llms.valid,urlCount:llms.urlCount,problems:llms.problems},
    sitemap:{present:sitemap.present,urlCount:sitemap.urlCount},page,jsonLdTypes:page.jsonLdTypes,
    agentManifest:{present:manifest.present,valid:manifest.valid,networks:manifest.networks,problems:manifest.problems},
    agentNetwork:{present:network.present,valid:network.valid,agents:network.agents,problems:network.problems},
    issues,_sitemapUrls:sitemap.urls};
}

function labelFor(url){try{const p=new URL(url).pathname.replace(/^\/|\/$/g,"");if(!p)return"Homepage";const slug=p.split("/").pop().replace(/\.(html?|php|aspx?)$/i,"");return slug.split(/[-_]+/).filter(Boolean).map(w=>w[0].toUpperCase()+w.slice(1)).join(" ")||"Page";}catch{return"Page";}}
export function generateFixKit(input={},audit=null){
  const a=audit||auditSiteFiles(input);
  const domain=a.domain,page=a.page;
  const urls=[],seen=new Set();
  for(const u of[`https://${domain}/`,...(a._sitemapUrls||[])]){if(u&&!seen.has(u)){seen.add(u);urls.push(u);}if(urls.length>=50)break;}
  const llms=[`# ${page.title||domain}`,""];
  if(page.metaDescription)llms.push(`> ${page.metaDescription}`,"");
  llms.push("## Key pages","",...urls.map(u=>`- [${labelFor(u)}](${u})`),"","## Notes","","- Draft generated by AgentReady Fix Kit. Review titles/descriptions, remove low-value pages, then publish as /llms.txt.","");
  const robots=["# AI crawler rules — review before publishing.","# Allow the AI crawlers you want indexing/citing your content;","# change Allow to Disallow for any you want to opt out.","",
    ...AI_CRAWLERS.flatMap(n=>[`User-agent: ${n}`,"Allow: /",""]),`Sitemap: https://${domain}/sitemap.xml`,""].join("\n");
  const netName=domain.replace(/[^a-z0-9]+/gi,"_").replace(/^_+|_+$/g,"").toLowerCase()||"my_site";
  const manifest={brand:`${page.title||domain} Assistant`,
    networks:[{name:netName,front_man:"site_guide",hocon:`./${netName}.network.json`,
      description:`Ask ${domain} about its pages and services.`,tags:["agentified-website"],
      sample_queries:["What does this site offer?","Which pages should I read first?"]}],
    llm_router:{base_url:"https://api.otari.ai/api/v1",mock:false,byok_router:"https://api.otari.ai/api/v1"},
    allowed_peers:[],peer_policy:{mode:"closed",deny_origins:[],note:"Local agents and page-local actions only."},
    theme:{primary:"#0f766e"},
    deployment:{mode:"static",self_contained_runtime:true,browser_mock:false,direct_byok:true},
    actions:{version:1,module:"./site-actions.js",bridge:"./bridge/action-bridge.html",agentTools:[]}};
  const network={metadata:{description:`Assistant for ${domain}.`,sample_queries:manifest.networks[0].sample_queries},
    llm_config:{model_name:"alibaba/qwen3.8-flash"},max_steps:12,
    commondefs:{replacement_strings:{grounding_rules:"Answer only from this site's published pages and tool results. If you do not know, say so. Never invent prices, times or availability."}},
    tools:[{name:"site_guide",function:{description:`Helps visitors understand what ${domain} offers and find the right page.`,
      parameters:{type:"object",properties:{request:{type:"string",description:"The request in plain language."}},required:["request"]}},
      instructions:`You are the assistant on ${domain}. {grounding_rules} Point visitors to the key pages listed in /llms.txt.`,tools:[]}]};
  const checklist=["Hosting / CORS checklist","1. Publish llms.txt at /llms.txt and the robots snippet merged into /robots.txt.",
    "2. Publish agent-manifest.json and "+netName+".network.json at your site root, over HTTPS.",
    "3. Serve agent-manifest.json, *.network.json and bridge/ with Access-Control-Allow-Origin: * so other agent sites can call you.",
    "4. Do not send X-Frame-Options on bridge/ (peer sites load it in a hidden frame).",
    "5. Add the browser runtime and an assistant section to your page; visitors bring their own LLM key (BYOK).",
    "6. Re-run this audit with the new files pasted in — the verifier should pass every check."].join("\n");
  return{llmsTxt:llms.join("\n"),robotsSnippet:robots,agentManifestJson:JSON.stringify(manifest,null,2)+"\n",
    networkJson:JSON.stringify(network,null,2)+"\n",networkFileName:`${netName}.network.json`,checklist};
}
export function verifyArtifacts(input={}){
  const manifest=checkManifest(input.agentManifestJson||"");
  const network=checkNetwork(input.networkJson||"");
  const llms=validateLlmsTxt(input.llmsTxt||"");
  const checks=[
    {name:"agent-manifest.json present and valid",pass:manifest.present&&manifest.valid,problems:manifest.problems},
    {name:"network .network.json present and valid",pass:network.present&&network.valid,problems:network.problems},
    {name:"llms.txt present and valid",pass:llms.present&&llms.valid,problems:llms.problems}];
  return{pass:checks.every(c=>c.pass),checks};
}
