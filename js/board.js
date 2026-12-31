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
    const { E, esc, badge, time, lineText, sgn, say, canEdit, findGame, TODAY, NOW, state, prefs, perPick } = kit, was = {}; let finals = false;
    const day = iso => { const d = new Date(iso), n = Math.round((new Date(E.slate(iso) + 'T12:00:00Z') - new Date(TODAY() + 'T12:00:00Z')) / 864e5); return n === 0 ? '' : n > 0 && n < 7 ? d.toLocaleDateString([], { weekday: 'short' }) + ' ' : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' '; };
    /* How a pick stands: up, dn or ev once there is a score. A live total stays even until it is decided,
       because every over starts out behind and every under starts out ahead. */
    function stands(p, x) {
      if (p.res) return { W: 'up', L: 'dn' }[p.res] || 'ev';
      if (!x.g || x.at === 1 || x.g.hs == null) return '';
      const m = E.by(p, x.g.hs, x.g.as); if (E.isTotal(p) && !x.over) return p.side === 'over' ? (m > 0 ? 'up' : 'ev') : m < 0 ? 'dn' : 'ev'; return { W: 'up', L: 'dn', P: 'ev' }[E.result(p, x.g.hs, x.g.as)];
    }
    /* What a pick needs or how it did, in a word or two. short is for tiles. */
    function word(p, x, short) {
      if (p.res) {
        const by = p.hs == null ? 0 : Math.abs(E.by(p, p.hs, p.as)), end = { W: 'Won', L: 'Lost', P: 'Push', V: 'Void' }[p.res];
        return !by || !/[WL]/.test(p.res) ? end : `${short ? p.res : end} by ${by}`;
      }
      if (x.at === 1 || !x.g || x.g.hs == null) return p.conf > 1 ? E.CONF[p.conf].name : '';
      const m = E.by(p, x.g.hs, x.g.as); if (p.side === 'draw') return x.g.hs === x.g.as ? 'Tied' : 'Not tied';
      if (p.side === 'over') return m > 0 ? 'Hit' : `${Math.floor(-m) + 1} to go`;
      if (p.side === 'under') return m < 0 ? 'Missed' : `${m} left`;
      return !m ? (E.isML(p) ? 'Tied' : 'Even') : short ? (m > 0 ? '▲ ' : '▼ ') + Math.abs(m) : (m > 0 ? 'Up ' : 'Down ') + Math.abs(m);
    }
    const statusOf = x => {
      const { g } = x; if (x.picks.every(q => q.res === 'V')) return 'Called off';
      if (x.over) return (g && g.done && g.detail) || 'Final';
      if (x.at === 0) return g.detail.replace(' - ', ' ');
      if (g && g.state === 'off') return g.detail || 'Postponed';
      return new Date(x.date) <= NOW() ? 'Starting' : day(x.date) + (g && g.tbd ? 'Time TBD' : time(x.date));
    };
    /* Both scores, once there are any, and which one just changed. */
    function scores(x) {
      const { p, g } = x, on = x.at !== 1 && !x.picks.every(q => q.res === 'V'), v = { home: p.res ? p.hs : g && g.hs, away: p.res ? p.as : g && g.as }, out = {};
      for (const s of ['away', 'home']) { const a = v[s], b = v[s === 'home' ? 'away' : 'home'], k = x.id + s, pop = x.at === 0 && was[k] != null && a != null && was[k] !== a; if (a != null) was[k] = a; out[s] = `<b class="ss ${on && a < b ? 'lo' : ''} ${pop ? 'pop' : ''}">${on && a != null ? a : ''}</b>`; }
      return out;
    }
    const ended = x => x.at === 2 && !x.picks.every(q => q.res === 'V');
    const kind = x => ['on', 'pre', 'fin'][x.at], head = x => `${x.at === 0 ? '<i class="lv">Live</i>' : ended(x) ? '<i class="fl-b">Final</i>' : ''}<span class="tm-s">${esc(ended(x) ? statusOf(x).replace(/^(final|ft)\W*/i, '') : statusOf(x))}</span><span class="tv">${esc((prefs().flat && x.at === 0) || E.LEAGUES[x.lg].soccer ? E.LEAGUES[x.lg].name : x.at === 1 && x.g ? x.g.tv : '')}</span>`;
    /* A pick as a row at the foot of a tile, with its price until there is a score. A tap changes it until the game starts. */
    const strip = (q, x) => { const w = word(q, x, 1) || sgn(q.odds), body = `<span>${esc(say(q, 1))}</span><small>${w}</small>`; return canEdit(q) ? `<button class="pc" data-a="edit" data-id="${esc(q.id)}" aria-label="Your pick, ${esc(say(q))}. Change it">${body}</button>` : `<span class="pc ${stands(q, x)}">${body}</span>`; };
    function tile(x) {
      const sc = scores(x), row = s => `<p>${badge(x.p[s])}<span class="ab">${esc(x.p[s].ab)}</span>${sc[s]}</p>`;
      return `<article class="tl ${kind(x)}"><div class="hd">${head(x)}</div>${row('away')}${row('home')}<div class="pks">${x.picks.map(q => strip(q, x)).join('')}</div></article>`;
    }
    /* wide adds the money line column. */
    function game(x, wide) {
      const { p } = x, tot = x.picks.find(E.isTotal), sp = x.picks.find(E.isSpread), ml = x.picks.find(E.isML), ln = { ...((x.g && x.g.ml) || {}), ...Object.fromEntries(Object.entries((ml || p).ln || {}).filter(e => e[1] != null)) }, sc = scores(x);
      const odd = (pick, side, line, odds) => {
        const mine = pick && pick.side === side; if (pick) { line = E.isTotal(pick) || mine ? pick.line : -pick.line || 0; odds = mine ? pick.odds : pick.oppOdds; }
        if (line == null) return '<span class="od">–</span>';
        const body = `${side === 'over' ? 'O ' + line : side === 'under' ? 'U ' + line : lineText(line)}<small>${odds == null ? '' : sgn(odds)}</small>`;
        return !mine ? `<span class="od">${body}</span>` : canEdit(pick) ? `<button class="od my" data-a="edit" data-id="${esc(pick.id)}" aria-label="Your pick, ${esc(say(pick))}. Change it">${body}</button>` : `<span class="od my ${stands(pick, x)}">${body}</span>`;
      };
      const win = s => {
        const mine = ml && ml.side === s, odds = mine ? ml.odds : E.mlOdds(ln, s); if (odds == null) return '<span class="od">–</span>';
        return !mine ? `<span class="od m">${sgn(odds)}</span>` : canEdit(ml) ? `<button class="od m my" data-a="edit" data-id="${esc(ml.id)}" aria-label="Your pick, ${esc(say(ml))}. Change it">${sgn(odds)}</button>` : `<span class="od m my ${stands(ml, x)}">${sgn(odds)}</span>`;
      };
      const row = s => { const h = s === 'home'; return `<div class="br">${badge(p[s])}<span class="ab">${esc(p[s].ab)}</span>${sc[s]}${odd(sp, s, ln.hl == null ? null : h ? ln.hl : -ln.hl || 0, h ? ln.ho : ln.ao)}${odd(tot, h ? 'under' : 'over', ln.t, h ? ln.uo : ln.oo)}${wide ? win(s) : ''}</div>`; };
      const notes = x.picks.map(q => { const r = perPick()[q.id], w = word(q, x), xp = q.res && r && r.xp ? `, +${r.xp} earned` : ''; return w ? `<span>${esc(say(q, 1))} <b class="${stands(q, x)}">${w}</b>${xp}</span>` : ''; }).join('');
      return `<article class="bg ${kind(x)}"><div class="hd">${head(x)}</div>${row('away')}${row('home')}${notes ? `<div class="bf">${notes}</div>` : ''}</article>`;
    }
    function view() {
      const all = games(state().picks, findGame, E.gameOf, d => E.slate(d) === TODAY(), NOW()); if (!all.length) return '';
      all.forEach(x => x.picks.sort((a, b) => 'stm'.indexOf(E.typeOf(a)) - 'stm'.indexOf(E.typeOf(b))));
      const small = !!prefs().compact, shut = prefs().shut || [], flat = all.flatMap(x => x.picks.map(p => [p, x])), n = (at, s) => flat.filter(([p, x]) => (at === 0 ? x.at === 0 && !p.res : !!p.res) && stands(p, x) === s).length;
      const top = [[all.filter(x => x.at === 0).length, 'Live', 'gd'], [n(0, 'up'), 'Winning', 'up'], [n(0, 'dn'), 'Losing', 'dn'], [`${n(2, 'up')}-${n(2, 'dn')}`, 'Finished']];
      /* With "live games on top", those run together in sport order and name their league, since they have no headings.
         Everything else stays under its sport. */
      const pull = !!prefs().flat && !finals, isWide = l => l.some(x => (x.g && x.g.ml) || x.picks.some(q => E.isML(q) || (q.ln && q.ln.mh != null)));
      const full = l => { const w = isWide(l); return `<div class="${w ? 'w3' : ''}"><div class="bc" aria-hidden="true"><span></span><span>Spread</span><span>Total</span>${w ? '<span>Money</span>' : ''}</div>${l.map(x => game(x, w)).join('')}</div>`; };
      const live = pull ? SPORTS.flatMap(([, lgs]) => all.filter(x => x.at === 0 && lgs.includes(x.lg)).sort(order)) : [];
      const lead = !live.length ? '' : small ? `<div class="tls one">${live.map(tile).join('')}</div>` : `<div class="bs one">${full(live)}</div>`;
      const flip = (a, on, name, off) => `<button class="bo" data-a="${a}" role="switch" aria-checked="${on}" ${off ? 'disabled' : ''}><span>${name}</span><i></i></button>`;
      const size = (v, name, path) => `<button data-a="bsize" data-v="${v}" aria-pressed="${small === !!v}" aria-label="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
      return `<div class="sb"><div class="bt">${top.map(t => `<div><b class="${t[0] ? t[2] || '' : 'z'}">${t[0]}</b><span>${t[1]}</span></div>`).join('')}<div class="bv" role="group" aria-label="View">${size('', 'Full view', 'M4 6h16M4 12h16M4 18h16')}${size('1', 'Compact tiles', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z')}</div></div><div class="bos">${flip('bflat', pull, 'Live on top', finals)}${flip('bfin', finals, 'Finals only')}</div>${lead}${finals && !all.some(x => x.at === 2) ? '<p class="nf-m"><b>No finals yet today</b>Games show up here as they finish. Older results are under Settled.</p>' : ''}<div class="bs">${SPORTS.map(([name, lgs]) => {
        const l = all.filter(x => lgs.includes(x.lg) && !live.includes(x) && (!finals || x.at === 2)).sort(order); if (!l.length) return '';
        const c = [0, 1, 2].map(i => l.filter(x => x.at === i).length), open = !shut.includes(name);
        return `<section><h2><button class="sh" id="sh-${name}" data-a="bshut" data-v="${name}" aria-expanded="${open}"><b>${name}</b><span>${[c[0] && `<i>${c[0]} live</i>`, c[1] && c[1] + ' upcoming', c[2] && c[2] + ' final'].filter(Boolean).join(', ')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></h2>${!open ? '' : small ? `<div class="tls">${l.map(tile).join('')}</div>` : full(l)}</section>`;
      }).join('')}</div></div>`;
    }
    /* Finals only is a quick look, so it isn't saved: the full board is back the next time the app opens. */
    return { view, flipFinals: () => { finals = !finals; }, count: () => games(state().picks, findGame, E.gameOf, d => E.slate(d) === TODAY(), NOW()).length };
  };
  return { SPORTS, left, order, games, ui };
})();
if (typeof module === 'object') module.exports = Board;
