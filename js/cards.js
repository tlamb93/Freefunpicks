/* Cards: ratings, packs, squad chemistry, earnings and trade-ins.
   Pure functions only, so it runs in Node for tests. */
if (typeof module === 'object') { global.Field = require('./field.js'); global.Flags = require('./flags.js'); }
const Cards = (() => {
  'use strict';
  const TIERS = ['bronze', 'silver', 'gold', 'elite', 'icon'], NAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', elite: 'Elite', icon: 'Icon' };
  const FLOOR = { icon: 93, elite: 88, gold: 82, silver: 73, bronze: 60 };
  const TRADE = 5, HOT_DAYS = 7, HOT_UP = 4;
  /* odds = chance per card in percent, bronze to icon. sure = one card is at least this tier. */
  const PACKS = {
    bronze: { name: 'Bronze pack', cost: 100, n: 3, odds: [70, 25, 4.5, 0.5, 0] },
    silver: { name: 'Silver pack', cost: 250, n: 3, odds: [35, 46, 15.5, 3, 0.5], sure: 1 },
    gold: { name: 'Gold pack', cost: 650, n: 4, odds: [10, 45, 35, 8.5, 1.5], sure: 2 },
    elite: { name: 'Elite pack', cost: 1600, n: 4, odds: [0, 27, 50, 18, 5], sure: 3 },
    icon: { name: 'Icon pack', cost: 4000, n: 4, odds: [0, 0, 55, 35, 10], sure: 4 },
  };
  /* Each sport is its own pool, with its own cards, squad and trade-ins. */
  const POOLS = { nfl: ['nfl'], cfb: ['cfb'], nba: ['nba'], cbb: ['cbb'], nhl: ['nhl'], mlb: ['mlb'], soccer: ['epl', 'laliga', 'seriea', 'mls'] };
  const poolOf = lg => (POOLS[lg] ? lg : 'soccer');
  const blank = () => ({ sport: 'nfl', own: {}, squads: {}, spent: 0, earned: 0, opened: {}, played: {}, days: {}, log: [], starters: {}, rated: {} });

  /* Rating by where a player stands in their league: first is 99, tenth about 93, hundredth about 83. */
  const rating = rank => Math.max(60, Math.round(99 - 2.2 * Math.log(1 + rank) - rank * 0.06));
  const tierOf = ovr => TIERS.slice().reverse().find(t => ovr >= FLOOR[t]) || 'bronze';
  const key = p => p.lg + ':' + p.id;
  /* A league's players sorted into tiers. expect = steadied average, so three good games don't make an Icon. */
  /* NFL defenders are ranked at their own position, then the three positions take turns, so linemen aren't
     buried under tackle totals and the best defenders rate as high as the best on offense. */
  const unit = p => (p.lg !== 'nfl' ? '' : /^(DE|DT|NT|DL|EDGE)$/.test(p.pos) ? 'DL' : /^(LB|OLB|ILB|MLB)$/.test(p.pos) ? 'LB' : /^(CB|S|FS|SS|DB)$/.test(p.pos) ? 'DB' : '');
  function ranked(list, expect) {
    const def = ['LB', 'DL', 'DB'].map(u => list.filter(p => unit(p) === u)); if (!def.some(l => l.length)) return line(list, expect);
    return line(list.filter(p => !unit(p)), expect).concat(def.flatMap((l, g) => line(l, expect, i => i * 3 + g)));
  }
  const line = (list, expect, at = i => i) => list.map(p => [expect(p), p]).sort((a, b) => b[0] - a[0]).map(([, p], i) => { const ovr = rating(at(i)); return { ...p, ovr, tier: tierOf(ovr) }; });
  function rate(list, expect) {
    const out = { bronze: [], silver: [], gold: [], elite: [], icon: [] };
    const n = { D: 0, O: 0 }; ranked(list, expect).forEach(p => { if (n[unit(p) ? 'D' : 'O']++ < 420) out[p.tier].push(p); });
    return out;
  }
  /* Brings owned cards up to date with a freshly loaded pool: trades, averages and conferences. */
  function sync(own, list) {
    for (const p of list) { const c = own[key(p)]; if (c) Object.assign(c, { tid: p.tid, ab: p.ab, c: p.c, logo: p.logo, avg: p.avg }, p.cf ? { cf: p.cf } : {}); }
  }
  /* Enough games played for ratings to mean something. False in the off-season and the first days of a new one. */
  function ripe(lg, list) {
    const gp = list.map(p => p.gp).sort((a, b) => b - a).slice(0, 100);
    return list.length >= 100 && gp[50] >= (lg === 'nfl' || lg === 'cfb' ? 2 : 5);
  }
  /* The daily update: owned cards move to their player's current rating and tier, up or down. Anyone missing
     from the list keeps their card as it is. Hot cards get their boost on top, in ovr(). Returns what moved. */
  function rerate(own, lg, list, expect, day) {
    if (!ripe(lg, list)) return null;
    const now = new Map(ranked(list, expect).map(p => [key(p), p])), moved = [];
    for (const k in own) {
      const c = own[k], p = now.get(k); if (c.lg !== lg || c.team) continue;
      if (c.first == null) c.first = c.ovr;
      delete c.mv; if (!p || p.ovr === c.ovr) continue;
      c.mv = { d: p.ovr - c.ovr, day, tier: p.tier === c.tier ? '' : c.tier }; c.ovr = p.ovr; c.tier = p.tier; moved.push(c);
    }
    return moved;
  }
  /* Lines saved squads up by position. The first version kept one squad for all sports; those cards go to their own sport. */
  function squadsFrom(saved, own) {
    const out = {}, lists = Array.isArray(saved.squad) ? {} : { ...(saved.squads || {}) };
    if (Array.isArray(saved.squad)) for (const k of saved.squad) if (own[k]) (lists[poolOf(own[k].lg)] = lists[poolOf(own[k].lg)] || []).push(k);
    for (const s in lists) if (POOLS[s]) out[s] = Field.arrange(s, lists[s], k => own[k] && poolOf(own[k].lg) === s && own[k]).map(c => (c ? key(c) : null));
    return out;
  }
  function roll(odds, rng, from = 0) {
    const o = odds.map((x, i) => (i < from ? 0 : x)), sum = o.reduce((a, b) => a + b, 0); let x = rng() * sum;
    for (let i = 0; i < o.length; i++) { if (o[i] && x < o[i]) return i; x -= o[i]; }
    return o.reduce((a, v, i) => (v ? i : a), from);
  }
  /* Draws a pack. No player appears twice in the same pack, and the best card comes last. */
  function draw(type, pool, rng) {
    const P = PACKS[type], got = [];
    for (let i = 0; i < P.n; i++) {
      let t = roll(P.odds, rng, i === P.n - 1 && P.sure ? P.sure : 0), left = [];
      if (i === P.n - 1 && P.sure && got.some(p => TIERS.indexOf(p.tier) >= P.sure)) t = roll(P.odds, rng);
      for (; t >= 0 && !(left = pool[TIERS[t]].filter(p => !got.includes(p))).length; t--);
      if (left.length) got.push(left[Math.floor(rng() * left.length)]);
    }
    return got.sort((a, b) => a.ovr - b.ovr);
  }
  /* Puts a drawn player in the collection. Returns true when it is a new card. */
  function add(own, p, at) {
    const k = key(p), c = own[k];
    if (c) { c.n++; return false; }
    const { id, lg, nm, sh, pos, tid, ab, c: color, logo, img, avg, ovr, tier, cf, col, cid, cab, nat, bio } = p;
    own[k] = { id, lg, nm, sh, pos, tid, ab, c: color, logo, img, avg, ovr, tier, first: ovr, n: 1, at, coins: 0, ...(cf ? { cf } : {}), ...(bio ? { col, cid, cab, nat, bio } : {}) };
    return true;
  }

  /* ---------- packs from picks: worked out from the record, so they can't drift ---------- */
  function earnedPacks(picks) {
    const w = picks.filter(p => p.res === 'W' && !(p.mk === 'm' && p.odds < -300)), lean = w.filter(p => p.conf === 1).length;
    return { bronze: Math.floor(lean / 3), silver: w.filter(p => p.conf === 2).length + 1, gold: w.filter(p => p.conf === 3).length, toNext: 3 - (lean % 3) };
  }
  function waiting(state) {
    const e = earnedPacks(state.picks), o = state.cards.opened;
    return Object.fromEntries(['bronze', 'silver', 'gold'].map(t => [t, Math.max(0, e[t] - (o[t] || 0))]));
  }

  /* ---------- squad ---------- */
  const isHot = (c, now) => !!c.hot && new Date(c.hot) > now;
  const ovr = (c, now) => Math.min(99, c.ovr + (isHot(c, now) ? HOT_UP : 0));
  const mates = (a, b) => a.lg === b.lg && a.tid === b.tid;
  /* Divisions in the pro leagues, by ESPN team id. */
  const DIVISIONS = {
    nfl: { 'AFC East': '2 20 15 17', 'AFC North': '33 4 23 5', 'AFC South': '30 34 11 10', 'AFC West': '7 13 24 12', 'NFC East': '6 21 19 28', 'NFC North': '3 8 16 9', 'NFC South': '29 27 18 1', 'NFC West': '25 22 26 14' },
    nba: { Atlantic: '17 28 18 20 2', Central: '15 4 11 5 8', Southeast: '27 30 19 1 14', Northwest: '26 22 25 7 16', Pacific: '23 12 21 9 13', Southwest: '3 6 29 10 24' },
    nhl: { Atlantic: '14 26 10 20 2 1 5 21', Metropolitan: '7 11 12 13 23 29 15 16', Central: '30 17 27 9 19 28 129764 4', Pacific: '6 37 18 25 124292 8 3 22' },
    mlb: { 'AL East': '10 2 1 14 30', 'AL Central': '4 5 9 6 7', 'AL West': '18 13 12 11 3', 'NL East': '22 15 28 20 21', 'NL Central': '16 23 24 17 8', 'NL West': '25 19 29 26 27' },
  };
  const DIV = {}; for (const l in DIVISIONS) { DIV[l] = {}; for (const d in DIVISIONS[l]) DIVISIONS[l][d].split(' ').forEach(t => { DIV[l][t] = d; }); }
  /* What a card shares with others besides its team: division, conference in college, or league in soccer. */
  const group = c => (DIV[c.lg] ? DIV[c.lg][c.tid] : poolOf(c.lg) === 'soccer' ? c.lg : c.cf) || '';
  const groupWord = sport => (DIV[sport] ? 'division' : sport === 'soccer' ? 'league' : 'conference');
  /* Being American is too common to mean much outside hockey and soccer, so there it doesn't link. */
  const country = c => (c.nat === 'USA' && !['nhl', 'soccer'].includes(poolOf(c.lg)) ? '' : c.nat || '');
  const college = c => (c.lg === 'nfl' || c.lg === 'nba' ? c.col || '' : '');
  /* The division, conference or league, short enough for a badge. */
  const SHORT = { Atlantic: 'ATL', Central: 'CEN', Southeast: 'SE', Northwest: 'NW', Pacific: 'PAC', Southwest: 'SW', Metropolitan: 'MET', 'Big Ten': 'B1G', 'Big 12': 'B12', 'Pac-12': 'P12', 'Big East': 'BE', 'Notre Dame': 'ND', epl: 'EPL', seriea: 'SA', laliga: 'LL', mls: 'MLS' };
  const groupShort = c => { const g = group(c); return SHORT[g] || g.replace(/^([AN]F?C?L?) (.).*$/, (m, a, b) => a + b); };
  const LINKS = { team: 20, college: 10, country: 5, group: 5 };
  /* Everything two neighbors share. Teammates always share a division, so that part isn't counted twice. */
  function shared(a, b) {
    if (!a || !b || a.team || b.team) return a && b && mates(a, b) ? ['team'] : [];
    const same = f => !!f(a) && f(a) === f(b);
    return [mates(a, b) ? 'team' : '', same(college) ? 'college' : '', same(c => Flags.of(country(c)) || country(c)) ? 'country' : '', !mates(a, b) && same(group) ? 'group' : ''].filter(Boolean);
  }
  /* Cards link along the lines between neighboring spots, and one line can carry several links. The team card
     on the sideline links to every one of its players. Up to 100%. */
  function chemistry(sport, at) {
    const team = at.length - 1, links = Field.FORM[sport].next.map(([i, j]) => ({ i, j, kinds: shared(at[i], at[j]) })), n = { team: 0, college: 0, country: 0, group: 0 };
    if (at[team]) at.slice(0, team).forEach((c, i) => { if (c && mates(c, at[team])) links.push({ i, j: team, kinds: ['team'] }); });
    for (const l of links) for (const k of l.kinds) n[k]++;
    return { links, n, boost: Math.min(100, Object.keys(n).reduce((s, k) => s + n[k] * LINKS[k], 0)) };
  }
  /* Which kinds of link a sport can have. */
  const kindsFor = sport => ['team', ...(sport === 'nfl' || sport === 'nba' ? ['college'] : []), 'country', 'group'];

  /* ---------- auto lineup ---------- */
  /* Fills a squad for one of three goals: 'rating', 'chem', or 'both', which is the most coins from a round of big
     games (what the cards pay at their tiers, times chemistry). Climbs from many starting squads and keeps the best. */
  function auto(sport, cards, goal, now) {
    const sp = Field.spots(sport), last = sp.length - 1, next = sp.map(() => []), ids = new Map(), num = s => { if (!s) return 0; if (!ids.has(s)) ids.set(s, ids.size + 1); return ids.get(s); };
    for (const [i, j] of Field.FORM[sport].next) { next[i].push(j); next[j].push(i); }
    for (let i = 0; i < last; i++) { next[i].push(last); next[last].push(i); }
    const x = cards.map(c => ({ c, r: ovr(c, now), pay: c.team ? 0 : BASE[c.tier] * (isHot(c, now) ? 1.5 : 1), t: num(c.lg + '|' + c.tid), g: c.team ? 0 : num('g|' + group(c)) * !!group(c), col: c.team ? 0 : num(college(c) && 'c|' + college(c)), nat: c.team ? 0 : num(country(c) && 'n|' + (Flags.of(country(c)) || country(c))) })).sort((a, b) => b.r - a.r || key(a.c).localeCompare(key(b.c)));
    const can = sp.map(s => x.filter(a => Field.fits(s, a.c))), pair = (a, b) => (!a || !b ? 0 : (a.t === b.t ? LINKS.team : a.g && a.g === b.g ? LINKS.group : 0) + (a.col && a.col === b.col ? LINKS.college : 0) + (a.nat && a.nat === b.nat ? LINKS.country : 0));
    const at = (cur, i) => next[i].reduce((s, j) => s + pair(cur[i], cur[j]), 0);
    const worth = (n, r, pay, link) => { const ch = Math.min(100, link); return n * 1e7 + (goal === 'rating' ? r * 1000 + ch : goal === 'chem' ? ch * 1e4 + r : pay * (100 + ch) + r / 10); };
    const sum = cur => { let n = 0, r = 0, pay = 0, link = 0; cur.forEach((a, i) => { if (a) { n++; r += a.r; pay += a.pay; link += at(cur, i); } }); return [n, r, pay, link / 2]; };
    function climb(cur) {
      let [n, r, pay, link] = sum(cur), score = worth(n, r, pay, link);
      for (let go = true; go;) {
        go = false;
        for (let i = 0; i <= last; i++) {
          const old = cur[i], spot = new Map(cur.map((a, j) => [a, j])); let top = null;
          for (const a of can[i]) {
            const j = spot.has(a) ? spot.get(a) : -1; if (a === old) continue;
            /* A card already in the squad trades places, when the other one can play there. */
            if (j >= 0 && old && !Field.fits(sp[j], old.c)) continue;
            const before = at(cur, i) + (j >= 0 ? at(cur, j) - (next[i].includes(j) ? pair(old, a) : 0) : 0);
            cur[i] = a; if (j >= 0) cur[j] = old;
            const l = link - before + at(cur, i) + (j >= 0 ? at(cur, j) - (next[i].includes(j) ? pair(old, a) : 0) : 0);
            const add = j < 0, v = [n + (add && !old ? 1 : 0), r + (add ? a.r - (old ? old.r : 0) : 0), pay + (add ? a.pay - (old ? old.pay : 0) : 0), l], w = worth(...v);
            cur[i] = old; if (j >= 0) cur[j] = a;
            if (w > score + 1e-6 && (!top || w > top.w)) top = { w, a, j, v };
          }
          if (top) { cur[i] = top.a; if (top.j >= 0) cur[top.j] = old; [n, r, pay, link] = top.v; score = top.w; go = true; }
        }
      }
      return { cur, score };
    }
    const of = new Map(x.map(a => [a.c, a])), seat = l => Field.seat(sport, l.map(a => a.c)).map(c => (c ? of.get(c) : null));
    /* Starting squads: the best rated, then one built around each big group of cards that link. */
    const sets = {}; for (const a of x) for (const k of ['t', 'g', 'col', 'nat']) if (a[k]) (sets[k + a[k]] = sets[k + a[k]] || []).push(a);
    const starts = [x].concat(Object.values(sets).filter(l => l.length > 1).sort((a, b) => b.length - a.length).slice(0, 24).map(l => [...l, ...x.filter(a => !l.includes(a))]));
    let best = null; const keep = s => { if (!best || s.score > best.score + 1e-6) best = { cur: s.cur.slice(), score: s.score }; };
    for (const s of starts) keep(climb(seat(s)));
    /* Then shake the best one and climb again. Seeded, so the same cards always give the same squad. */
    let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    for (let t = 0; t < 60; t++) {
      const cur = best.cur.slice();
      for (let k = 0; k < 3 + (t % 3); k++) { const i = rnd(sp.length), l = can[i]; if (!l.length) continue; const a = l[rnd(l.length)]; if (!cur.includes(a)) cur[i] = a; }
      keep(climb(cur));
    }
    return best.cur.map(a => (a ? a.c : null));
  }

  /* ---------- starter packs: free Silver packs that together fill every spot ---------- */
  /* NFL defense starts on a fresh pack, so anyone who opened the first three gets the defenders in the rest. */
  const starterSpots = sport => { const sp = Field.spots(sport).slice(0, -1); return sport === 'nfl' ? [...sp.slice(0, 7), null, null, ...sp.slice(7)] : sp; };
  const starterCount = sport => Math.ceil(starterSpots(sport).length / PACKS.silver.n);
  const startersLeft = (cards, sport) => Math.max(0, starterCount(sport) - (cards.starters[sport] || 0));
  function drawStarter(sport, no, pool, own, rng) {
    const P = PACKS.silver, sp = starterSpots(sport).slice(no * P.n, no * P.n + P.n), got = [];
    for (let i = 0; i < P.n; i++) {
      const ok = p => !got.includes(p) && !own[key(p)] && (!sp[i] || Field.fits(sp[i], p)), have = got.some(p => p.tier !== 'bronze');
      let t = roll(P.odds, rng, i === P.n - 1 && !have ? P.sure : 0);
      /* If nobody at that tier plays the spot, try the tiers around it, the lower ones first. */
      const tries = [t, t - 1, t + 1, t - 2, t + 2, t - 3, t + 3, t - 4, t + 4].filter(x => TIERS[x]);
      for (const x of tries) { const l = pool[TIERS[x]].filter(ok); if (l.length) { got.push(l[Math.floor(rng() * l.length)]); break; } }
    }
    return got.sort((a, b) => a.ovr - b.ovr);
  }

  /* ---------- earning ---------- */
  const BASE = { bronze: 8, silver: 12, gold: 18, elite: 28, icon: 45 };
  /* What a card makes from one game. Squad cards earn double, plus chemistry. */
  function payout(c, fp, o) {
    const big = fp >= 25 && fp >= c.avg * 1.3 || fp >= 65, monster = fp >= 45 && fp >= c.avg * 2 || fp >= 90;
    if (!big && !monster) return { coins: 0, big: false, monster: false };
    return { coins: Math.round(BASE[c.tier] * (monster ? 2 : 1) * (o.hot ? 1.5 : 1) * (o.squad ? 2 * (1 + o.boost / 100) : 1)), big: true, monster };
  }

  /* Swaps five cards of one tier for one of the next. keys may repeat for extra copies. */
  function tradeOk(own, squad, keys) {
    if (keys.length !== TRADE) return false;
    const use = {}; keys.forEach(k => { use[k] = (use[k] || 0) + 1; });
    const tier = own[keys[0]] && own[keys[0]].tier, sport = tier && poolOf(own[keys[0]].lg);
    return !!tier && tier !== 'icon' && Object.keys(use).every(k => { const c = own[k]; return c && !c.team && c.tier === tier && poolOf(c.lg) === sport && use[k] <= c.n - (squad.includes(k) ? 1 : 0); });
  }
  /* Copies that can go: extras first, then the lowest rated cards outside the squad. */
  function spare(own, squad, tier, sport) {
    const extra = [], rest = [];
    for (const k in own) { const c = own[k]; if (c.team || c.tier !== tier || poolOf(c.lg) !== sport) continue; for (let i = 1; i < c.n; i++) extra.push(k); if (!squad.includes(k)) rest.push(k); }
    const by = (a, b) => own[a].ovr - own[b].ovr || own[a].nm.localeCompare(own[b].nm);
    return { extra: extra.sort(by), rest: rest.sort(by) };
  }
  function take(own, keys) { for (const k of keys) if (--own[k].n < 1) delete own[k]; }

  /* A team you read well: 8 or more decided picks in its games, and 62% right. */
  const teamCards = teams => teams.filter(t => t.rec.d >= 8 && t.rec.pct >= 0.62).map(t => ({ id: 't' + t.id, lg: t.lg, nm: t.nm, sh: t.nm, pos: 'Team', tid: String(t.id), ab: t.ab, c: t.c, logo: t.logo, img: false, avg: 0, ovr: Math.min(99, Math.round(84 + t.rec.z * 3.5 + t.rec.d / 10)), tier: 'icon', team: 1, w: t.rec.w, l: t.rec.l }));
  return { TIERS, NAMES, PACKS, TRADE, HOT_DAYS, HOT_UP, POOLS, poolOf, sync, ripe, rerate, squadsFrom, blank, rating, tierOf, key, rate, roll, draw, add, earnedPacks, waiting, isHot, ovr, group, groupWord, groupShort, country, college, LINKS, kindsFor, starterCount, startersLeft, drawStarter, chemistry, auto, unit, payout, tradeOk, spare, take, teamCards };
})();
if (typeof module === 'object') module.exports = Cards;
