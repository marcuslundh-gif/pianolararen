# Peacefulpiano (tidigare Pianoläraren)

Pianoapp för iPad (liggande) för två barn, 9 och 12 år, som spelar på en Yamaha PSR-E453. Svara på kort, faktabaserad svenska.

## Var allt ligger
- App: `index.html` (en enda fil). Live: https://marcuslundh-gif.github.io/pianolararen/
- Claude-artefakt (ägs av Marcus): https://claude.ai/artifact/ENCiRweHyRG6tYKk9NaRoc (slug 6c3ca415-54f0-46ad-8850-195e525e2727). Publicera om med samma slug och håll den i synk med repot.
- Råtoner: `raw/*.txt` (noobnotes-format: `_`=oktav 2, `.`=3, ingen=4, `^`=5, `*`=6). Filnamnet styr kategorin. Konverteras till SONGS med `raw/conv.py`.
- Låtsöksserver: `worker/` (Cloudflare Worker med CORS). Söker samtidigt på noobnotes.net (html, tolkas i appen), pianoletternotes.blogspot.com (Blogger-flöde, RH-tabulatur, versal = höjd med #) och tuneonmusic.com (låtlista + "Virtual piano keys"); de två sista tolkas i servern till appens tonformat. Träffarna sorteras efter titelmatchning och sedan tonkvalitet (`noteQuality` i appen: rytm, hopp, omfång, längd, enkel före svår); bästa får stjärna. Ny källa = ny funktion i `SOURCES`. Driftsatt 2026-12-10 på https://peacefulpiano-sok.peacefulpiano.workers.dev (Cloudflare-konto 5a61569a59a700526ae8e593130b7fe9, `npx wrangler deploy` i `worker/`). Adressen är standard för `WEB_URL` i appen; localStorage `pl_weburl` kan skriva över den.

- Profiler och poäng (2026-12-11): ett familjedokument i localStorage `pl_fam` som synkas till workern `POST/GET /fam/<familjekod>` (Cloudflare KV `SCORES`, id f0d7ebdec0cc4983830f6602018265c8, nyckel `fam:<kod>`). Standardkod `lundh-318479ac524c`, kan bytas i inställningarna (`pl_famcode`). Vald spelare per enhet: `pl_prof`. Sammanslagning (`mergeDoc`, samma i app och worker): högsta poäng/stjärnor per låt vinner, veckor slås ihop, borttagna spelare via `del`. Topplista: denna vecka (`wk[vecka]`, bästa per låt), genom tiderna (summa bästa per låt, topp 8) och tidigare veckors vinnare. ⓘ-knappen öppnar "Så får du bra poäng". Poäng per låt = (10 × rätt på första försöket + 100 × stjärnor) × tempo (50–150 %). Safari, hemskärmsappen och Claude-artefakten har separat localStorage, därför serverlagringen. Automatiskt tempo: 2 missar i en fras sänker 10 % (max 30 % under valt tempo), fras utan miss höjer tillbaka.

## Regler
- Kör `node --check` på skriptdelen efter varje ändring. Två trasiga releaser berodde på syntaxfel.
- Testa mikrofonen med syntetiska wav via Chrome fake-audio.
- Ackorden till kompet räknas automatiskt (Krumhansl/Pearson + sluttonbonus). De är inte originalackorden.
- Miss Li: ingen textkälla hittad, så vi väntar på noter från Marcus.
