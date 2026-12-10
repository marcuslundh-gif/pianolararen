# Peacefulpiano (tidigare Pianoläraren)

Pianoapp för iPad (liggande) för två barn, 9 och 12 år, som spelar på en Yamaha PSR-E453. Svara på kort, faktabaserad svenska.

## Var allt ligger
- App: `index.html` (en enda fil). Live: https://marcuslundh-gif.github.io/pianolararen/
- Claude-artefakt (ägs av Marcus): https://claude.ai/artifact/ENCiRweHyRG6tYKk9NaRoc (slug 6c3ca415-54f0-46ad-8850-195e525e2727). Publicera om med samma slug och håll den i synk med repot.
- Råtoner: `raw/*.txt` (noobnotes-format: `_`=oktav 2, `.`=3, ingen=4, `^`=5, `*`=6). Filnamnet styr kategorin. Konverteras till SONGS med `raw/conv.py`.
- Låtsöksserver: `worker/` (Cloudflare Worker, proxar noobnotes.net wp-json med CORS). Appen läser adressen från `WEB_URL` (localStorage `pl_weburl`). Ej driftsatt än 2026-12-10.

## Regler
- Kör `node --check` på skriptdelen efter varje ändring. Två trasiga releaser berodde på syntaxfel.
- Testa mikrofonen med syntetiska wav via Chrome fake-audio.
- Ackorden till kompet räknas automatiskt (Krumhansl/Pearson + sluttonbonus). De är inte originalackorden.
- Miss Li: ingen textkälla hittad, så vi väntar på noter från Marcus.
