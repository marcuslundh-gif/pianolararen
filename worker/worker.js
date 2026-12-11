// Peacefulpiano låtsök: söker pianotoner på flera sajter samtidigt och lägger på CORS så att appen får läsa dem.
// Källor (i prioritetsordning): noobnotes.net, pianoletternotes.blogspot.com, tuneonmusic.com.
// noobnotes skickas som html (appen tolkar den), övriga tolkas här och skickas som färdig tonsträng i appens format
// ("C4 D4:2 | E4 ..."; :0.5 = kort ton, :2 = lång ton, | = ny fras).
const UA = { "User-Agent": "Mozilla/5.0 (compatible; Peacefulpiano/1.1)", "Accept": "application/json,text/html" };
const CACHE = { cacheTtl: 86400, cacheEverything: true };
const MAX_NOTES = 400;

const decode = s => String(s || "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const words = s => decode(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

async function getJSON(url) { const r = await fetch(url, { headers: UA, cf: CACHE }); if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }
async function getText(url) { const r = await fetch(url, { headers: UA, cf: CACHE }); if (!r.ok) throw new Error(url + " " + r.status); return r.text(); }

// Längd i taktslag utifrån avståndet till nästa ton, relativt det vanligaste avståndet.
function durations(gaps) {
  const g = gaps.filter(x => x > 0).sort((a, b) => a - b);
  const base = g.length ? g[Math.floor(g.length / 2)] : 1;
  return gaps.map(x => { const d = x / base; return d < 0.75 ? 0.5 : d < 1.5 ? 1 : 2; });
}
const fmt = ([n, d]) => d === 1 ? n : n + ":" + d;

/* ---------- noobnotes.net (WordPress) ---------- */
async function noobnotes(q) {
  const posts = await getJSON("https://noobnotes.net/wp-json/wp/v2/posts?per_page=8&_fields=id,title,link,content&search=" + encodeURIComponent(q));
  return posts.map(p => ({ src: "noobnotes.net", title: p.title && p.title.rendered, link: p.link, html: p.content && p.content.rendered }));
}

/* ---------- pianoletternotes.blogspot.com (Blogger) ----------
   Tabulatur: "RH:4|d--d--c-|" där siffran är oktaven, gemen = vit tangent, versal = samma ton med #.
   Raderna i ett block spelas samtidigt; kolumnen är tiden. Melodin = högsta högerhandstonen i varje kolumn. */
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function plnParse(html) {
  const text = decode(String(html).replace(/<br\s*\/?>\r?\n?/gi, "\n").replace(/<\/(p|div)>/gi, "\n").replace(/<[^>]+>/g, ""));
  const phrases = []; let count = 0, block = [];
  const flush = () => {
    if (!block.length) return;
    // Rader utan RH/LH-märkning: släpp basrader (oktav 3 och lägre) när blocket har en melodirad högre upp.
    if (block.some(b => b.o >= 4)) block = block.filter(b => b.rh || b.o >= 4);
    const len = Math.max(...block.map(b => b.s.length)), cols = [];
    for (let i = 0; i < len; i++) {
      let best = -1;
      for (const { o, s } of block) { const ch = s[i]; if (!ch) continue; const p = PC[ch.toLowerCase()]; if (p === undefined) continue;
        const m = o * 12 + p + (ch !== ch.toLowerCase() ? 1 : 0); if (m > best) best = m; }
      if (best >= 0) cols.push([i, best]);
    }
    block = [];
    if (cols.length < 2) return;
    const gaps = cols.map((c, i) => i + 1 < cols.length ? cols[i + 1][0] - c[0] : 0);
    const ds = durations(gaps); ds[ds.length - 1] = 2;
    phrases.push(cols.map(([, m], i) => fmt([NAMES[m % 12] + Math.floor(m / 12), ds[i]])).join(" "));
    count += cols.length;
  };
  for (const ln of text.split("\n")) {
    const m = ln.trim().match(/^(RH\s*:?\s*)?(\d)\s*\|(.*?)\|?\s*$/i);
    if (m) { block.push({ rh: !!m[1], o: +m[2], s: m[3] }); continue; }
    if (/^LH\s*:?\s*\d\s*\|/i.test(ln.trim())) continue;
    flush(); if (count > MAX_NOTES) break;
  }
  flush();
  return { notes: phrases.join(" | "), count };
}
async function pianoletternotes(q) {
  const j = await getJSON("https://pianoletternotes.blogspot.com/feeds/posts/default?alt=json&max-results=6&q=" + encodeURIComponent(q));
  return (j.feed.entry || []).map(e => {
    const t = decode(e.title.$t), [title, from] = t.split(/\s+by\s+/i);
    const link = ((e.link || []).find(l => l.rel === "alternate") || {}).href;
    const nn = plnParse(e.content && e.content.$t);
    return { src: "pianoletternotes", title: title.trim(), from: (from || "").trim(), link, notes: nn.notes, count: nn.count };
  });
}

/* ---------- tuneonmusic.com (låtlista + "Virtual piano keys") ----------
   Datortangenter enligt standardlayouten: 1234567890qwertyuiopasdfghjklzxcvbnm = vita tangenter C2..C7,
   versal/skift = samma tangent med #. En rad = en fras. Rytmen saknas, så alla toner blir lika långa. */
const VP = "1234567890qwertyuiopasdfghjklzxcvbnm", VP_SHIFT = "!@#$%^&*()";
const WHITE = ["C", "D", "E", "F", "G", "A", "B"];
function vpNote(ch) {
  let i = VP.indexOf(ch), sharp = false;
  if (i < 0) { i = VP_SHIFT.indexOf(ch); if (i < 0) { i = VP.indexOf(ch.toLowerCase()); if (i < 0) return null; } sharp = true; }
  const w = WHITE[i % 7], o = 2 + Math.floor(i / 7);
  return w + (sharp ? "#" : "") + o;
}
const midi = n => { const m = n.match(/^([A-G])(#?)(\d)$/); return m[3] * 12 + PC[m[1].toLowerCase()] + (m[2] ? 1 : 0); };
function vpParse(pre) {
  const phrases = []; let count = 0;
  for (const ln of decode(pre).split("\n")) {
    const ns = [];
    for (const tok of ln.trim().split(/\s+/)) {
      if (!tok) continue;
      const chord = tok.match(/^\[(.+)\]$/);
      const chars = chord ? [...chord[1]] : [...tok];
      const notes = chars.map(vpNote).filter(Boolean);
      if (!notes.length) continue;
      if (chord) ns.push(notes.reduce((a, b) => midi(b) > midi(a) ? b : a)); else ns.push(...notes);
    }
    if (ns.length < 2) continue;
    phrases.push(ns.map((n, i) => i === ns.length - 1 ? n + ":2" : n).join(" "));
    count += ns.length; if (count > MAX_NOTES) break;
  }
  return { notes: phrases.join(" | "), count };
}
async function tuneonmusic(q) {
  const qw = words(q); if (!qw.length) return [];
  const idx = await getText("https://tuneonmusic.com/music-sheets/letters/");
  const seen = new Set(), cand = [];
  for (const m of idx.matchAll(/<a href="\/music-sheets\/letters\/([a-z0-9-]+)\/"[^>]*>\s*<span class="lg-name"[^>]*>([^<]+)<\/span>\s*<span class="lg-meta"[^>]*>([^<]*)<\/span>/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]);
    const tw = words(m[2]), hit = qw.filter(w => tw.includes(w)).length;
    if (hit && hit >= Math.ceil(qw.length * 0.6)) cand.push({ slug: m[1], title: decode(m[2]), meta: decode(m[3]), score: hit / Math.max(tw.length, qw.length) });
  }
  cand.sort((a, b) => b.score - a.score);
  return Promise.all(cand.slice(0, 3).map(async c => {
    const link = "https://tuneonmusic.com/music-sheets/letters/" + c.slug + "/";
    const html = await getText(link);
    const m = html.match(/Virtual piano keys \(right hand\)<\/h3>\s*<pre[^>]*>([\s\S]*?)<\/pre>/);
    const nn = m ? vpParse(m[1]) : { notes: "", count: 0 };
    return { src: "tuneonmusic.com", title: c.title, from: c.meta.split("·")[0].trim(), link, notes: nn.notes, count: nn.count };
  }));
}

const SOURCES = [noobnotes, pianoletternotes, tuneonmusic];

/* ---------- Familjens poäng (Cloudflare KV) ----------
   Ett dokument per familjekod: { v, profiles:{id:{name,t}}, del:{id:t}, data:{id:{pts,best,fav,favT,weeks,bestStreak,wk}} }.
   Servern slår ihop det som skickas med det som finns (högsta poäng per låt vinner, veckor slås ihop),
   så två enheter kan spela samtidigt utan att skriva över varandra. Samma sammanslagning finns i appen. */
const maxMap = (a = {}, b = {}) => { const o = { ...a }; for (const k in b) if (!(o[k] >= b[k])) o[k] = b[k]; return o; };
function mergeDoc(a, b) {
  a = a || {}; b = b || {};
  const out = { v: 1, profiles: {}, del: maxMap(a.del, b.del), data: {} };
  for (const src of [a, b]) for (const [id, p] of Object.entries(src.profiles || {})) { const c = out.profiles[id]; if (!c || (p.t || 0) > (c.t || 0)) out.profiles[id] = { name: String(p.name || "").slice(0, 14), t: p.t || 0 }; }
  for (const id of Object.keys(out.profiles)) if (out.del[id] && out.del[id] >= (out.profiles[id].t || 0)) delete out.profiles[id];
  for (const id of Object.keys(out.profiles)) {
    const x = (a.data || {})[id] || {}, y = (b.data || {})[id] || {}, wk = {};
    for (const w of new Set([...Object.keys(x.wk || {}), ...Object.keys(y.wk || {})])) wk[w] = maxMap((x.wk || {})[w], (y.wk || {})[w]);
    const favFrom = (y.favT || 0) > (x.favT || 0) ? y : x;
    out.data[id] = { pts: maxMap(x.pts, y.pts), best: maxMap(x.best, y.best), fav: favFrom.fav || [], favT: favFrom.favT || 0,
      weeks: [...new Set([...(x.weeks || []), ...(y.weeks || [])])].sort((p, q) => p - q).slice(-300),
      bestStreak: Math.max(x.bestStreak || 0, y.bestStreak || 0), wk };
  }
  return out;
}
async function family(req, env, code, json) {
  if (!env.SCORES) return json({ ok: false, error: "no storage" }, 500);
  if (!/^[a-z0-9-]{6,40}$/.test(code)) return json({ ok: false, error: "bad code" }, 400);
  const key = "fam:" + code, stored = await env.SCORES.get(key, "json");
  if (req.method === "GET") return json({ ok: true, doc: stored || mergeDoc() });
  if (req.method !== "POST") return json({ ok: false }, 405);
  const body = await req.text();
  if (body.length > 300000) return json({ ok: false, error: "too big" }, 413);
  let doc; try { doc = JSON.parse(body); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  const merged = mergeDoc(stored, doc);
  await env.SCORES.put(key, JSON.stringify(merged));
  return json({ ok: true, doc: merged });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
    const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const fm = url.pathname.match(/^\/fam\/([^/]+)\/?$/);
    if (fm) return family(req, env, decodeURIComponent(fm[1]).toLowerCase(), json);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (!q) return json({ ok: true, hello: "Peacefulpiano", sources: SOURCES.map(s => s.name) });
    const res = await Promise.allSettled(SOURCES.map(s => s(q)));
    const posts = [], errors = [];
    res.forEach((r, i) => r.status === "fulfilled" ? posts.push(...r.value) : errors.push(SOURCES[i].name + ": " + String(r.reason && r.reason.message || r.reason)));
    if (!posts.length && errors.length === SOURCES.length) return json({ ok: false, errors }, 502);
    // Sortera på hur väl titeln matchar sökordet (stabilt, så källornas ordning gäller vid lika), och släng titlar utan träff.
    const qw = words(q);
    posts.forEach(p => { const tw = words(p.title + " " + (p.from || "")); p.score = qw.length ? qw.filter(w => tw.includes(w)).length / qw.length : 0; });
    const best = Math.max(0, ...posts.map(p => p.score));
    const keep = posts.filter(p => p.score >= Math.min(best, 0.5) && (p.html || p.count >= 8)).sort((a, b) => b.score - a.score);
    return json({ ok: true, posts: keep, errors }, 200, { "Cache-Control": "public, max-age=3600" });
  }
};
