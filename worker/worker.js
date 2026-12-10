// Peacefulpiano låtsök: hämtar sökträffar från noobnotes.net och lägger på CORS så att appen får läsa dem.
export default {
  async fetch(req) {
    const url = new URL(req.url);
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (!q) return new Response(JSON.stringify({ ok: true, hello: "Peacefulpiano" }), { headers: { ...cors, "Content-Type": "application/json" } });
    const api = "https://noobnotes.net/wp-json/wp/v2/posts?per_page=8&_fields=id,title,link,content&search=" + encodeURIComponent(q);
    const r = await fetch(api, { headers: { "User-Agent": "Peacefulpiano/1.0", "Accept": "application/json" }, cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!r.ok) return new Response(JSON.stringify({ ok: false, status: r.status }), { status: 502, headers: { ...cors, "Content-Type": "application/json" } });
    const posts = await r.json();
    const out = posts.map(p => ({ title: p.title && p.title.rendered, link: p.link, html: p.content && p.content.rendered }));
    return new Response(JSON.stringify({ ok: true, posts: out }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
  }
};
