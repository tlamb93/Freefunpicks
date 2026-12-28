/* Cards: ratings, packs, squad chemistry, earnings and trade-ins.
   Pure functions only, so it runs in Node for tests. */
const Cards = (() => {
  'use strict';
  const TIERS = ['bronze', 'silver', 'gold', 'elite', 'icon'], NAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', elite: 'Elite', icon: 'Icon' };
  const FLOOR = { icon: 93, elite: 88, gold: 82, silver: 73, bronze: 60 };
  const SQUAD = 6, TRADE = 5, HOT_DAYS = 7, HOT_UP = 4;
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
  const blank = () => ({ sport: 'nfl', own: {}, squads: {}, spent: 0, earned: 0, opened: {}, played: {}, days: {}, log: [] });

  /* Rating by where a player stands in their league: first is 99, tenth about 93, hundredth about 83. */
  const rating = rank => Math.max(60, Math.round(99 - 2.2 * Math.log(1 + rank) - rank * 0.06));
  const tierOf = ovr => TIERS.slice().reverse().find(t => ovr >= FLOOR[t]) || 'bronze';
  const key = p => p.lg + ':' + p.id;
  /* A league's players sorted into tiers. expect = steadied average, so three good games don't make an Icon. */
  function rate(list, expect) {
    const out = { bronze: [], silver: [], gold: [], elite: [], icon: [] };
    list.map(p => [expect(p), p]).sort((a, b) => b[0] - a[0]).slice(0, 420).forEach(([, p], i) => { const ovr = rating(i), tier = tierOf(ovr); out[tier].push({ ...p, ovr, tier }); });
    return out;
  }
  /* Brings owned cards up to date with a freshly loaded pool: trades, averages and conferences. */
  function sync(own, list) {
    for (const p of list) { const c = own[key(p)]; if (c) Object.assign(c, { tid: p.tid, ab: p.ab, c: p.c, logo: p.logo, avg: p.avg }, p.cf ? { cf: p.cf } : {}); }
  }
  /* Tidies a saved squad. Squads used to mix sports; those cards move to their own sport's squad. */
  function squadsFrom(saved, own) {
    const out = {}, all = Array.isArray(saved.squad) ? saved.squad : Object.values(saved.squads || {}).flat();
    for (const k of new Set(all)) if (own[k]) { const l = (out[poolOf(own[k].lg)] = out[poolOf(own[k].lg)] || []); if (l.length < SQUAD) l.push(k); }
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
    if (c) { c.n++; if (p.ovr > c.ovr) { c.ovr = p.ovr; c.tier = p.tier; } return false; }
    const { id, lg, nm, sh, pos, tid, ab, c: color, logo, img, avg, ovr, tier, cf } = p;
    own[k] = { id, lg, nm, sh, pos, tid, ab, c: color, logo, img, avg, ovr, tier, n: 1, at, coins: 0, ...(cf ? { cf } : {}) };
    return true;
  }

  /* ---------- packs from picks: worked out from the record, so they can't drift ---------- */
  function earnedPacks(picks) {
    const w = picks.filter(p => p.res === 'W'), lean = w.filter(p => p.conf === 1).length;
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
  /* Teammates link for 20%. A shared conference in college, or a shared league in soccer, is worth 5%. Up to 100%. */
  const near = (a, b) => a.lg === b.lg && (poolOf(a.lg) === 'soccer' || (!!a.cf && a.cf === b.cf));
  function chemistry(cards) {
    let team = 0, league = 0;
    for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) if (mates(cards[i], cards[j])) team++; else if (near(cards[i], cards[j])) league++;
    return { team, league, boost: Math.min(100, team * 20 + league * 5) };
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
  return { TIERS, NAMES, PACKS, SQUAD, TRADE, HOT_DAYS, HOT_UP, POOLS, poolOf, sync, squadsFrom, blank, rating, tierOf, key, rate, roll, draw, add, earnedPacks, waiting, isHot, ovr, chemistry, payout, tradeOk, spare, take, teamCards };
})();
if (typeof module === 'object') module.exports = Cards;
