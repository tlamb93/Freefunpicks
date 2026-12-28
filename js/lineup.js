/* Daily lineup: five players under a salary cap, scored on their real stats.
   Pure functions only, so it runs in Node for tests. */
const Lineup = (() => {
  'use strict';
  const CAP = 100, SIZE = 5, PER_TEAM = 2;
  /* What a player is expected to score. Averages from only a few games lean toward an ordinary player. */
  const expect = p => (p.avg * p.gp + 18 * 3) / (p.gp + 3);
  /* Salary in millions. Stars cost a little more per point, so an all-star lineup never fits. */
  const salary = p => { const e = Math.max(0, expect(p)); return Math.max(4, Math.round(3 + 0.42 * e + 0.0045 * e * e)); };
  const spent = l => l.reduce((s, p) => s + p.sal, 0);
  /* Two per team, unless so few teams are left to play that five players wouldn't fit. */
  const perTeam = teams => Math.max(PER_TEAM, Math.ceil(SIZE / Math.max(2, teams)));
  /* Lineups are saved by day, "2026-12-28" for any sport and "2026-12-28|nba" for one sport. */
  const dayOf = k => k.slice(0, 10), sportOf = k => k.slice(11) || 'mix', keyOf = (day, sport) => (sport === 'mix' ? day : day + '|' + sport);
  /* Why a player can't go in, or '' when they can. */
  function why(list, p, now, max = PER_TEAM) {
    if (list.some(x => x.id === p.id && x.lg === p.lg)) return 'in';
    if (new Date(p.date) <= now) return 'Started';
    if (list.length >= SIZE) return 'Lineup is full';
    if (list.filter(x => x.lg === p.lg && x.tid === p.tid).length >= max) return `${{ 2: 'Two', 3: 'Three' }[max] || max} per team is the limit`;
    const left = CAP - spent(list) - p.sal, slots = SIZE - list.length - 1;
    if (left < 0) return 'Over the cap';
    return left < slots * 4 ? 'Leaves too little for the rest' : '';
  }
  const total = l => Math.round(l.reduce((s, p) => s + (p.fp || 0), 0) * 10) / 10;
  const TIERS = [{ min: 0, name: 'Played', xp: 10, coins: 10 }, { min: 110, name: 'Bronze', xp: 30, coins: 30 }, { min: 145, name: 'Silver', xp: 60, coins: 60 }, { min: 180, name: 'Gold', xp: 120, coins: 120 }, { min: 220, name: 'Platinum', xp: 200, coins: 220 }, { min: 265, name: 'Diamond', xp: 350, coins: 400 }];
  const tier = pts => TIERS.reduce((a, t, i) => (pts >= t.min ? i : a), 0);
  /* A full lineup is needed to earn anything. */
  /* The one-sport lineups pay half, since there can be several a day. */
  const prize = (t, sport) => (sport === 'mix' ? t : { ...t, xp: Math.round(t.xp / 2), coins: Math.round(t.coins / 2) });
  const pay = (l, sport = 'mix') => (l.length === SIZE ? prize(TIERS[tier(total(l))], sport) : null);
  /* Writes box-score results into a lineup. Returns true when something changed. */
  function apply(l, boxes, now) {
    let moved = false;
    for (const p of l) {
      const b = boxes[p.gid]; if (!b || p.done) continue;
      const s = b.p[p.id], was = JSON.stringify([p.fp, p.line, p.done, p.live]);
      if (b.off) { if (now - new Date(p.date) > 864e5) { p.fp = 0; p.line = 'Game called off'; p.done = true; } }
      else if (b.state !== 'pre') { p.fp = s ? s.fp : 0; p.line = s ? s.line : b.done ? 'Did not play' : 'No stats yet'; p.live = b.done ? '' : b.detail; p.done = b.done; }
      if (JSON.stringify([p.fp, p.line, p.done, p.live]) !== was) moved = true;
    }
    return moved;
  }
  const finished = l => l.length > 0 && l.every(p => p.done);
  function history(lineups) {
    const days = Object.keys(lineups).filter(d => lineups[d].length === SIZE && finished(lineups[d])).sort(), t = days.map(d => ({ day: dayOf(d), key: d, pts: total(lineups[d]) })), by = {};
    for (const d of days) for (const p of lineups[d]) { const x = (by[p.lg + p.id] = by[p.lg + p.id] || { p, n: 0, diff: 0 }); x.n++; x.diff += p.fp - p.avg; }
    return { n: t.length, avg: t.length ? t.reduce((s, x) => s + x.pts, 0) / t.length : null, best: t.slice().sort((a, b) => b.pts - a.pts)[0] || null, days: t.reverse(), stars: Object.values(by).sort((a, b) => b.diff - a.diff) };
  }
  return { perTeam, dayOf, sportOf, keyOf, prize, CAP, SIZE, PER_TEAM, TIERS, expect, salary, spent, why, total, tier, pay, apply, finished, history };
})();
if (typeof module === 'object') module.exports = Lineup;
