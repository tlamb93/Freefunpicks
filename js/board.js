/* The scoreboard on the Picks tab: every game with a pick, by sport, with the odds from before the game.
   time and order are plain functions, so they run in Node for tests. */
const Board = (() => {
  'use strict';
  const SPORTS = [['NFL', ['nfl']], ['CFB', ['cfb']], ['NBA', ['nba']], ['CBB', ['cbb']], ['NHL', ['nhl']], ['MLB', ['mlb']], ['Soccer', ['epl', 'seriea', 'laliga', 'mls']]];
  /* [periods, minutes in each] for clocks that count down. */
  const CLOCK = { nfl: [4, 15], cfb: [4, 15], nba: [4, 12], cbb: [2, 20], nhl: [3, 20] };
  /* How much of a live game is left. Seconds, or half innings in baseball: only compared inside one sport.
     Overtime counts as less than a second, so it always comes first. */
  function left(g) {
    const per = g.per || 1, clock = Math.max(0, g.clock || 0), c = CLOCK[g.lg];
    if (c) return per > c[0] ? clock / 1e5 : (c[0] - per) * c[1] * 60 + Math.min(clock, c[1] * 60);
    if (g.lg === 'mlb') { const half = /^bot/i.test(g.detail) ? 2 : /^mid/i.test(g.detail) ? 1 : /^end/i.test(g.detail) ? 3 : 0; return per > 9 ? 0.5 - half / 10 : Math.max(0.6, 18 - 2 * (per - 1) - Math.min(half, 2)); }
    return Math.max(per === 1 ? 2700 : 0, 5400 - clock);
  }
  /* Live first with the least time left on top, then by start time, then finals with the latest first. */
  const order = (a, b) => a.at - b.at || (a.at === 0 ? left(a.g) - left(b.g) : a.at === 1 ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || a.id.localeCompare(b.id);

  /* One entry per game. An open pick stays up; a settled one stays until the day is over, or 8 hours after it began. */
  function games(picks, find, gameOf, isToday, now) {
    const by = new Map();
    for (const p of picks) {
      if (p.res && !isToday(p.date) && now - new Date(p.date) > 8 * 36e5) continue;
      const id = gameOf(p), x = by.get(id) || { id, lg: p.lg, date: p.date, p, picks: [] }; x.picks.push(p); by.set(id, x);
    }
    return [...by.values()].map(x => {
      const g = find(x.id), over = x.picks.every(p => p.res) || !!(g && g.done);
      return { ...x, g, over, at: over ? 2 : g && g.state === 'in' ? 0 : 1 };
    });
  }

  const ui = kit => {
    const { E, esc, badge, time, lineText, sgn, say, verdict, canEdit, findGame, TODAY, NOW, winXp, state, prefs, perPick } = kit, was = {};
    const day = iso => { const d = new Date(iso), n = Math.round((new Date(E.slate(iso) + 'T12:00:00Z') - new Date(TODAY() + 'T12:00:00Z')) / 864e5); return n === 0 ? '' : n > 0 && n < 7 ? d.toLocaleDateString([], { weekday: 'short' }) + ' ' : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' '; };
    /* How a pick stands: up, dn or ev once there is a score. A live total stays even until it is decided,
       because every over starts out behind and every under starts out ahead. */
    function stands(p, x) {
      if (p.res) return { W: 'up', L: 'dn' }[p.res] || 'ev';
      if (!x.g || x.at === 1 || x.g.hs == null) return '';
      const m = E.margin(p.side, p.line, x.g.hs, x.g.as); if (E.isTotal(p) && !x.over) return p.side === 'over' ? (m > 0 ? 'up' : 'ev') : m < 0 ? 'dn' : 'ev'; return m > 0 ? 'up' : m < 0 ? 'dn' : 'ev';
    }
    function game(x, small) {
      const { p, g } = x, tot = x.picks.find(E.isTotal), sp = x.picks.find(q => !E.isTotal(q)), ln = p.ln || {}, L = E.LEAGUES[x.lg]; x.picks.sort((a, b) => E.isTotal(a) - E.isTotal(b));
      const live = x.at === 0, started = live || x.over, hs = p.res ? p.hs : g && g.hs, as = p.res ? p.as : g && g.as, off = x.picks.every(q => q.res === 'V');
      const odd = (pick, side, line, odds) => {
        const mine = pick && pick.side === side; if (pick) { line = E.isTotal(pick) || mine ? pick.line : -pick.line || 0; odds = mine ? pick.odds : pick.oppOdds; }
        if (line == null) return '<span class="od na">–</span>';
        const t = side === 'over' ? 'O ' + line : side === 'under' ? 'U ' + line : lineText(line), body = `${t}<small>${odds == null ? '' : sgn(odds)}</small>`;
        return !mine ? `<span class="od">${body}</span>` : canEdit(pick) ? `<button class="od my" data-a="edit" data-id="${esc(pick.id)}" aria-label="Your pick, ${esc(say(pick))}. Change it">${body}</button>` : `<span class="od my ${stands(pick, x)}">${body}</span>`;
      };
      const row = s => {
        const h = s === 'home', t = p[s], a = h ? hs : as, b = h ? as : hs, k = x.id + s, pop = live && was[k] != null && a != null && was[k] !== a; if (a != null) was[k] = a;
        return `<div class="br">${badge(t)}<span class="ab">${esc(t.ab)}</span>${odd(sp, s, ln.hl == null ? null : h ? ln.hl : -ln.hl || 0, h ? ln.ho : ln.ao)}${odd(tot, h ? 'under' : 'over', ln.t, h ? ln.uo : ln.oo)}<b class="ss ${started && a < b ? 'lo' : ''} ${pop ? 'pop' : ''}">${started && !off && a != null ? a : ''}</b></div>`;
      };
      const status = off ? 'Called off' : x.over ? (g && g.done && g.detail) || 'Final' : live ? g.detail : g && g.state === 'off' ? g.detail || 'Postponed' : new Date(x.date) <= NOW() ? 'Starting' : day(x.date) + (g && g.tbd ? 'Time TBD' : time(x.date));
      const foot = q => { const r = perPick()[q.id]; return `<p><span>${esc(say(q, 1))}</span><i>${E.CONF[q.conf].name}</i><b class="${stands(q, x)}">${q.res || started ? verdict(q, g).replace(/<[^>]+>/g, '') : ''}${q.res ? (r && r.xp ? ` +${r.xp}` : '') : started ? '' : `+${winXp(q.odds, q.conf)}`}</b></p>`; };
      if (small) {
        const t = s => { const h = s === 'home', a = h ? hs : as, b = h ? as : hs; return `<p class="${started && a < b ? 'lo' : ''}">${badge(p[s])}<span>${esc(p[s].ab)}</span><b>${started && !off && a != null ? a : ''}</b></p>`; };
        const chip = q => { const c = stands(q, x), end = q.res || (live && g.hs != null) ? verdict(q, g).replace(/<[^>]+>/g, '') : E.CONF[q.conf].name, body = `<span>${esc(say(q, 1))}</span><small>${end}</small>`; return canEdit(q) ? `<button class="ck" data-a="edit" data-id="${esc(q.id)}" aria-label="Your pick, ${esc(say(q))}. Change it">${body}</button>` : `<span class="ck ${c}">${body}</span>`; };
        return `<article class="bg sm ${live ? 'on' : x.over ? 'fin' : ''}"><div class="st">${live ? '<i class="lv">Live</i>' : ''}<span>${esc(status)}</span>${L.soccer ? `<span>${L.name}</span>` : ''}</div><div class="tt">${t('away')}${t('home')}</div><div class="cks">${x.picks.map(chip).join('')}</div></article>`;
      }
      return `<article class="bg ${live ? 'on' : x.over ? 'fin' : ''}"><div class="bh"><span class="${live ? 'now' : ''}">${live ? '<i class="lv">Live</i>' : ''}${esc(status)}</span><span>${esc([L.soccer ? L.name : '', !started && g ? g.tv : ''].filter(Boolean).join(', '))}</span></div>${row('away')}${row('home')}<div class="bf">${x.picks.map(foot).join('')}</div></article>`;
    }
    function view() {
      const all = games(state().picks, findGame, E.gameOf, d => E.slate(d) === TODAY(), NOW()); if (!all.length) return '';
      const small = !!prefs().compact, shut = prefs().shut || [], flat = all.flatMap(x => x.picks.map(p => [p, x])), n = (at, s) => flat.filter(([p, x]) => (at === 0 ? x.at === 0 && !p.res : !!p.res) && stands(p, x) === s).length;
      const top = [[all.filter(x => x.at === 0).length, 'Live games'], [n(0, 'up'), 'Winning now', 'up'], [n(0, 'dn'), 'Losing now', 'dn'], [`${n(2, 'up')}-${n(2, 'dn')}`, 'Finished']];
      return `<div class="sb"><div class="bt">${top.map(t => `<div><b class="${t[0] ? t[2] || '' : ''}">${t[0]}</b><span>${t[1]}</span></div>`).join('')}</div><div class="bv" role="group" aria-label="Scoreboard size"><button data-a="bsize" data-v="" aria-pressed="${!small}">Full</button><button data-a="bsize" data-v="1" aria-pressed="${small}">Compact</button></div><div class="bs">${SPORTS.map(([name, lgs]) => {
        const l = all.filter(x => lgs.includes(x.lg)).sort(order); if (!l.length) return '';
        const c = [0, 1, 2].map(i => l.filter(x => x.at === i).length);
        const open = !shut.includes(name);
        return `<section class="${open ? '' : 'shut'}"><h2><button class="sh" id="sh-${name}" data-a="bshut" data-v="${name}" aria-expanded="${open}"><b>${name}</b>${c[0] ? `<i class="lv">${c[0]} live</i>` : ''}<span>${[c[1] && c[1] + ' to come', c[2] && c[2] + ' final'].filter(Boolean).join(', ')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></h2>${!open ? '' : (small ? '' : '<div class="bc" aria-hidden="true"><span></span><span>Spread</span><span>Total</span><span>Score</span></div>') + l.map(x => game(x, small)).join('')}</section>`;
      }).join('')}</div></div>`;
    }
    return { view, count: () => games(state().picks, findGame, E.gameOf, d => E.slate(d) === TODAY(), NOW()).length };
  };
  return { left, order, games, ui };
})();
if (typeof module === 'object') module.exports = Board;
