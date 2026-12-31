/* The Scores tab: every live and finished game, sport by sport, with no odds or picks. app.js passes in its shared helpers. */
const ScoresUI = kit => {
  'use strict';
  const { E, ui, esc, badge, time, plural, cell, fetchCell, draw, drawSoon, TODAY, NOW, dayAdd } = kit;
  const lgs = Object.keys(E.LEAGUES), was = {}, shut = new Set();
  Object.assign(ui, { sday: '', ssp: 'all' });
  const day = () => ui.sday || TODAY(), today = () => day() === TODAY();
  const at = g => (g.state === 'in' ? 0 : g.done ? 2 : 1);
  /* Today also keeps last night's late games up until they end. */
  const days = () => (today() ? [day(), dayAdd(day(), -1)] : [day()]);
  const games = l => days().flatMap((d, i) => (cell(d, l).games || []).filter(g => g.state !== 'off' && (!i || g.state === 'in'))).map(g => ({ g, id: g.id, lg: l, date: g.date, at: at(g) }));

  function tile({ g, lg, at }) {
    const row = s => {
      const v = s === 'home' ? g.hs : g.as, o = s === 'home' ? g.as : g.hs, k = g.id + s, pop = at === 0 && was[k] != null && was[k] !== v, t = g[s]; was[k] = v;
      return `<p>${badge(t)}<span class="ab">${t.rk ? `<i>${t.rk}</i>` : ''}${esc(t.ab)}</span><b class="ss ${v < o ? 'lo' : ''} ${pop ? 'pop' : ''}">${v == null ? '' : v}</b></p>`;
    };
    const st = at === 2 ? g.detail.replace(/^(final|ft)\W*/i, '') : g.detail.replace(' - ', ' ');
    return `<article class="tl sc ${at ? 'fin' : 'on'}" aria-label="${esc(g.away.nm)} ${g.as}, ${esc(g.home.nm)} ${g.hs}, ${esc(g.detail)}"><div class="hd">${at ? '<i class="fl-b">Final</i>' : '<i class="lv">Live</i>'}<span class="tm-s">${esc(st)}</span>${E.LEAGUES[lg].soccer ? `<span class="tv">${esc(E.LEAGUES[lg].name)}</span>` : ''}</div>${row('away')}${row('home')}</article>`;
  }
  function view() {
    const T = TODAY(), label = d => (d === T ? 'Today' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }));
    let h = `<h1>Scores</h1><div class="x-row days" role="group" aria-label="Day">${Array.from({ length: 7 }, (_, i) => dayAdd(T, -i)).map(d => `<button class="day" data-a="sday" data-d="${d}" aria-pressed="${d === day()}">${label(d)}<small>${+d.slice(5, 7)}/${+d.slice(8)}</small></button>`).join('')}</div>`;
    const by = Board.SPORTS.map(([name, l]) => ({ name, all: l.flatMap(games) })), n = (l, a) => l.filter(x => x.at === a).length;
    h += `<div class="x-row lgs" role="group" aria-label="Sport" style="margin-bottom:12px"><button data-a="ssp" data-v="all" aria-pressed="${ui.ssp === 'all'}">All</button>${by.map(s => { const c = s.all.length - n(s.all, 1); return `<button data-a="ssp" data-v="${s.name}" class="${n(s.all, 0) ? 'on' : ''}" aria-pressed="${ui.ssp === s.name}">${s.name}${c ? `<span>${c}</span>` : ''}</button>`; }).join('')}</div>`;
    const pick = by.filter(s => ui.ssp === 'all' || s.name === ui.ssp), all = pick.flatMap(s => s.all), live = n(all, 0), fin = n(all, 2), later = all.filter(x => x.at === 1).sort((a, b) => a.date.localeCompare(b.date));
    const cells = lgs.filter(l => ui.ssp === 'all' || Board.SPORTS.find(s => s[0] === ui.ssp)[1].includes(l)).map(l => [l, cell(day(), l)]), bad = cells.filter(x => x[1].err && !x[1].games), busy = cells.some(x => !x[1].games && !x[1].err);
    const next = later.find(x => new Date(x.date) > NOW() && !x.g.tbd), more = later.length ? `${plural(later.length, 'more game')} ${today() ? 'today' : 'that day'}${next ? `, next at ${time(next.date)}` : ''}.` : '';
    if (live + fin) h += `<div class="sb"><div class="bt s2"><div><b class="${live ? 'gd' : 'z'}">${live}</b><span>Live</span></div><div><b class="${fin ? '' : 'z'}">${fin}</b><span>Final</span></div><div><b class="${later.length ? '' : 'z'}">${later.length}</b><span>Later</span></div></div><div class="bs">${pick.map(({ name, all }) => {
      const l = all.filter(x => x.at !== 1).sort(Board.order); if (!l.length) return '';
      const open = ui.ssp !== 'all' || !shut.has(name), c = [n(l, 0), n(l, 2)];
      return `<section><h2><button class="sh" id="sc-${name}" data-a="sshut" data-v="${name}" aria-expanded="${open}"><b>${name}</b><span>${[c[0] && `<i>${c[0]} live</i>`, c[1] && c[1] + ' final'].filter(Boolean).join(', ')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></h2>${open ? `<div class="tls">${l.map(tile).join('')}</div>` : ''}</section>`;
    }).join('')}</div></div>${more ? `<p class="soft small" style="margin-top:10px">${more}</p>` : ''}`;
    else if (busy) h += '<p class="empty">Loading scores</p>';
    else if (!bad.length) h += `<div class="empty"><b>No scores ${today() ? 'yet today' : 'that day'}</b>${more || 'No games on the schedule.'}${today() ? `<div class="btns" style="justify-content:center"><button class="btn alt" data-a="sday" data-d="${dayAdd(T, -1)}">See yesterday's scores</button></div>` : ''}</div>`;
    if (bad.length) h += `<div class="empty">Couldn't load ${bad.map(x => E.LEAGUES[x[0]].name).join(', ')}. <div class="btns" style="justify-content:center"><button class="btn alt" data-a="sretry">Try again</button></div></div>`;
    return h;
  }
  /* Each league shows up as soon as it answers. fetchCell decides how often to ask: every 15 seconds while a game is on. */
  const load = force => Promise.all(lgs.flatMap(l => days().map(d => fetchCell(d, l, force).then(() => { if (ui.tab === 'scores') drawSoon(); }))));
  const act = {
    sday(d) { ui.sday = d.d === TODAY() ? '' : d.d; draw(); load(); },
    ssp(d) { ui.ssp = d.v; draw(); },
    sshut(d) { if (ui.ssp !== 'all') return; if (!shut.delete(d.v)) shut.add(d.v); draw(); const el = document.getElementById('sc-' + d.v); if (el) el.focus({ preventScroll: true }); },
    sretry() { load(true); },
  };
  return { view, act, load };
};
