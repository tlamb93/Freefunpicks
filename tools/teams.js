/* Rebuilds js/teams.js: names, colors and logos for every team in the card pools.
   ESPN's team list can't be read by a browser on another site, so it ships with the app.
   Run once a season, for new clubs and conference moves: node tools/teams.js */
const fs = require('fs'), path = require('path'), Engine = require('../js/engine.js');
const POWER = { cfb: [1, 4, 5, 8, 9, 18], cbb: [2, 4, 7, 8, 23] }, HOST = 'https://site.api.espn.com/apis/';
const json = async u => { const r = await fetch(HOST + u); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); };
(async () => {
  const out = {};
  for (const lg in Engine.LEAGUES) {
    const p = Engine.LEAGUES[lg].path, d = await json(`site/v2/sports/${p}/teams?limit=1000`); let list = d.sports[0].leagues[0].teams.map(x => x.team);
    if (POWER[lg]) { const ids = new Set(); for (const c of POWER[lg]) (await json(`common/v3/sports/${p}/statistics/byathlete?isqualified=false&limit=300&conference=${c}`)).athletes.forEach(a => ids.add(String(a.athlete.teamId))); list = list.filter(t => ids.has(String(t.id))); }
    out[lg] = Object.fromEntries(list.map(t => [t.id, [t.abbreviation, /^[0-9a-f]{6}$/i.test(t.color || '') ? t.color : '555555', (((t.logos || [])[0] || {}).href || '').replace('https://a.espncdn.com/i/teamlogos/', '')]]));
    console.log(lg, list.length);
  }
  fs.writeFileSync(path.join(__dirname, '../js/teams.js'), `/* Built by tools/teams.js. id: [short name, color, logo] */\nconst Teams = ${JSON.stringify(out).replace(/("(?:\w+)":\{"\d)/g, '\n$1')};\nif (typeof module === 'object') module.exports = Teams;\n`);
})().catch(e => { console.error(e.message); process.exit(1); });
