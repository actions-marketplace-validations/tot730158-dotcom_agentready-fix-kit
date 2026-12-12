// Bundled example sites so the demo always works (browser CORS blocks most live fetches).
export const FIXTURES = {
  bare: {
    label: "Bare site — invisible to agents",
    domain: "bare-bakery.example",
    robotsTxt: "User-agent: *\nDisallow: /admin/\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /\n",
    llmsTxt: "",
    sitemapXml: "",
    homepageHtml: "<html><head><title>Bare Bakery</title></head><body><h1>Bare Bakery</h1><p>Fresh bread daily.</p></body></html>",
    agentManifestJson: "", networkJson: "",
  },
  partial: {
    label: "Partial — some signals, no agent files",
    domain: "partial-studio.example",
    robotsTxt: "User-agent: *\nAllow: /\n\nSitemap: https://partial-studio.example/sitemap.xml\n",
    llmsTxt: "# Partial Studio\n\n> A design studio for small brands.\n\n## Key pages\n\n- [Homepage](https://partial-studio.example/)\n- [Work](https://partial-studio.example/work)\n",
    sitemapXml: '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://partial-studio.example/</loc></url><url><loc>https://partial-studio.example/work</loc></url><url><loc>https://partial-studio.example/contact</loc></url></urlset>',
    homepageHtml: '<html lang="en"><head><title>Partial Studio — Design for small brands</title><meta name="description" content="A design studio helping small brands look credible online."><link rel="canonical" href="https://partial-studio.example/"></head><body><h1>Design for small brands</h1></body></html>',
    agentManifestJson: "", networkJson: "",
  },
  ready: {
    label: "Agent-ready — full marks target",
    domain: "ready-shop.example",
    robotsTxt: ["GPTBot","ChatGPT-User","OAI-SearchBot","ClaudeBot","Claude-User","anthropic-ai","PerplexityBot","Perplexity-User","Google-Extended","CCBot","Bytespider","Meta-ExternalAgent","Applebot-Extended","cohere-ai"]
      .map(n=>`User-agent: ${n}\nAllow: /\n`).join("\n") + "\nSitemap: https://ready-shop.example/sitemap.xml\n",
    llmsTxt: "# Ready Shop\n\n> A small shop selling trail gear, readable by humans and agents.\n\n## Key pages\n\n- [Homepage](https://ready-shop.example/)\n- [Products](https://ready-shop.example/products)\n- [Shipping](https://ready-shop.example/shipping)\n",
    sitemapXml: '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://ready-shop.example/</loc></url><url><loc>https://ready-shop.example/products</loc></url><url><loc>https://ready-shop.example/shipping</loc></url></urlset>',
    homepageHtml: '<html lang="en"><head><title>Ready Shop — Trail gear</title><meta name="description" content="Trail gear for weekend hikers, with clear prices and shipping."><link rel="canonical" href="https://ready-shop.example/"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Ready Shop"}</script></head><body><h1>Trail gear, clearly priced</h1></body></html>',
    agentManifestJson: JSON.stringify({brand:"Ready Shop Assistant",networks:[{name:"ready_shop",front_man:"shop_guide",hocon:"./ready_shop.network.json",description:"Ask Ready Shop about products and shipping.",sample_queries:["What do you sell?"]}],llm_router:{base_url:"https://api.otari.ai/api/v1",byok_router:"https://api.otari.ai/api/v1"},allowed_peers:[],peer_policy:{mode:"closed"}},null,2),
    networkJson: JSON.stringify({metadata:{description:"Assistant for Ready Shop."},llm_config:{model_name:"alibaba/qwen3.8-flash"},max_steps:12,tools:[{name:"shop_guide",function:{description:"Helps visitors find products and shipping info.",parameters:{type:"object",properties:{request:{type:"string"}},required:["request"]}},instructions:"Answer only from Ready Shop's published pages. If you do not know, say so.",tools:[]}]},null,2),
  },
  enterprise: {
    label: "Real-World Enterprise Sample — large multi-section site",
    domain: "enterprise.example",
    robotsTxt: "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /checkout/\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: https://enterprise.example/sitemap.xml\n",
    llmsTxt: "# Enterprise Example\n\n> Global enterprise platform: products, support, developers and trust centre.\n\n## Key pages\n\n- [Products](https://enterprise.example/products)\n- [Pricing](https://enterprise.example/pricing)\n- [Developers](https://enterprise.example/developers)\n- [Support](https://enterprise.example/support)\n- [Trust](https://enterprise.example/trust)\n",
    sitemapXml: '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://enterprise.example/</loc></url><url><loc>https://enterprise.example/products</loc></url><url><loc>https://enterprise.example/pricing</loc></url><url><loc>https://enterprise.example/developers</loc></url><url><loc>https://enterprise.example/support</loc></url><url><loc>https://enterprise.example/trust</loc></url><url><loc>https://enterprise.example/about</loc></url><url><loc>https://enterprise.example/careers</loc></url></urlset>',
    homepageHtml: '<html lang="en"><head><title>Enterprise Example — Global Platform</title><meta name="description" content="Enterprise platform for products, developers, support and trust."><link rel="canonical" href="https://enterprise.example/"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Enterprise Example"}</script></head><body><h1>Enterprise platform</h1></body></html>',
    agentManifestJson: "", networkJson: "",
  },
};

// Demo presets: synthetic SaaS-style sites (labelled demo data, not live fetches).
const preset = (domain, name, desc, pages, robots, llms) => ({
  label: `${name} (demo preset)`, domain,
  robotsTxt: robots, llmsTxt: llms,
  sitemapXml: `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p => `<url><loc>https://${domain}${p}</loc></url>`).join("")}</urlset>`,
  homepageHtml: `<html lang="en"><head><title>${name}</title><meta name="description" content="${desc}"><link rel="canonical" href="https://${domain}/"></head><body><h1>${name}</h1><p>${desc}</p></body></html>`,
  agentManifestJson: "", networkJson: "",
});
export const PRESETS = {
  saas: preset("clouddesk.example", "CloudDesk SaaS", "Helpdesk software for small teams.",
    ["/", "/pricing", "/docs", "/api"],
    "User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://clouddesk.example/sitemap.xml\n", ""),
  ecommerce: preset("trailstore.example", "TrailStore", "Outdoor gear with clear shipping prices.",
    ["/", "/products", "/shipping", "/returns"],
    "User-agent: *\nAllow: /\n",
    "# TrailStore\n\n> Outdoor gear.\n\n## Key pages\n\n- [Products](https://trailstore.example/products)\n"),
  docs: preset("devdocs.example", "DevDocs API", "API documentation for developers.",
    ["/", "/guides", "/reference", "/changelog"],
    "User-agent: *\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: https://devdocs.example/sitemap.xml\n",
    "# DevDocs API\n\n> API docs.\n\n## Key pages\n\n- [Guides](https://devdocs.example/guides)\n- [Reference](https://devdocs.example/reference)\n"),
};
