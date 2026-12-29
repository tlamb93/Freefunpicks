/* The Cards screen. app.js passes in its shared helpers. */
const CardsUI = kit => {
  'use strict';
  const { E, ui, esc, badge, dateShort, nice, plural, seg, modal, close, toast, commit, save, draw, drawSoon, cell, fetchCell, TODAY, NOW, dayAdd } = kit;
  const S = () => kit.state(), K = () => S().cards, C = Cards, T = C.TIERS, lgs = Object.keys(E.LEAGUES);
  Object.assign(ui, { cv: 'squad', clg: '', ctier: '', csort: 'ovr', cmore: 0, trade: null });
  const lgName = l => E.LEAGUES[l].name;
  const SPORT = { soccer: 'Soccer' }, spName = s => SPORT[s] || lgName(s), sport = () => K().sport;
  /* seatsOf: one entry per spot on the field, a card or null. squadOf: just the keys in use. */
  const seatsOf = s => Field.arrange(s, K().squads[s], k => K().own[k]), squadOf = s => seatsOf(s).filter(Boolean).map(C.key), squad = () => squadOf(sport());
  const setSeats = (s, at) => { K().squads[s] = at.map(c => (c ? C.key(c) : null)); };
  const spotName = sp => ({ G: { nhl: 'Goalie', soccer: 'Goalkeeper' }[sport()] || 'Guard', D: 'Defense', F: 'Forward', M: 'Midfield', C: { mlb: 'Catcher' }[sport()] || 'Center' }[sp.name] || sp.name);
  const inSport = c => C.poolOf(c.lg) === sport(), mine = () => Object.values(K().own).filter(inSport);
  const best = (a, b) => C.ovr(b, NOW()) - C.ovr(a, NOW()) || a.nm.localeCompare(b.nm);

  /* ---------- live games ---------- */
  /* Today's board, and until 6 AM Eastern last night's, since late games run past midnight. */
  const liveDays = () => [...new Set([TODAY(), E.slate(new Date(NOW() - 6 * 36e5).toISOString())])], live = {};
  const gameNow = c => { for (const d of liveDays()) { const g = (cell(d, c.lg).games || []).find(g => g.state === 'in' && (g.home.id === c.tid || g.away.id === c.tid)); if (g) return g; } return null; };
  /* What a card is doing right now, or null: its game, and its box score once there is one. */
  function now(c) {
    const g = gameNow(c); if (!g) return null;
    const x = !c.team && live[g.id] && live[g.id][c.id], r = x && Players.isDef(c) ? x.def : x;
    return { g, r: r || null, seen: !!live[g.id] };
  }
  const nowOf = c => (S().sample || window.SNAPSHOT ? null : now(c));
  const pill = c => { const n = nowOf(c); return n ? `<span class="lvp">${n.r ? n.r.fp.toFixed(1) : 'Live'}</span>` : ''; };
  const scoreOf = g => `${esc(g.away.ab)} ${g.as}, ${esc(g.home.ab)} ${g.hs}, ${esc(g.detail.replace(' - ', ' '))}`;
  /* Coins a card would earn if its game ended now. */
  function pace(c, n) {
    if (!n.r || new Date(c.at) >= new Date(n.g.date)) return 0;
    const sp = C.poolOf(c.lg), at = seatsOf(sp), on = at.includes(c);
    return C.payout(c, n.r.fp, { hot: C.isHot(c, new Date(n.g.date)), squad: on, boost: on ? C.chemistry(sp, at).boost : 0 }).coins;
  }
  function liveRows() {
    const on = squadOf(sport()), l = S().sample ? [] : mine().map(c => [c, now(c)]).filter(x => x[1]).sort((a, b) => on.includes(C.key(b[0])) - on.includes(C.key(a[0])) || (b[1].r ? b[1].r.fp : -99) - (a[1].r ? a[1].r.fp : -99) || best(a[0], b[0]));
    if (!l.length) return '';
    return `<h2>Playing now</h2><div class="rows two">${l.slice(0, ui.clv ? 200 : 8).map(([c, n]) => { const p = pace(c, n); return `<button class="pl" data-a="copen" data-k="${esc(C.key(c))}" style="width:100%;text-align:left"><span class="n"><b>${esc(c.nm)}</b>${p ? ' <i class="qn">Big game</i>' : ''}<small>${c.team ? 'Team card' : n.r ? esc(n.r.line) : n.seen ? 'No stats yet' : 'Loading stats'}</small><small>${scoreOf(n.g)}${p ? `. Pays ${p} coins if it holds` : ''}</small></span>${n.r ? `<span class="lvn"><b>${n.r.fp.toFixed(1)}</b><small>usually ${c.avg.toFixed(1)}</small></span>` : ''}</button>`; }).join('')}</div>${l.length > 8 && !ui.clv ? '<div class="btns"><button class="btn alt" data-a="clvm">Show all</button></div>' : ''}`;
  }
  function liveLine(c) {
    const n = nowOf(c); if (!n) return ''; const p = pace(c, n);
    return `<div class="lvc"><span class="lvp">Live</span><span class="n"><b>${scoreOf(n.g)}</b>${c.team ? '' : `<small>${n.r ? `${esc(n.r.line)}. ${n.r.fp.toFixed(1)} so far, usually ${c.avg.toFixed(1)}` : n.seen ? 'No stats yet' : 'Loading stats'}</small>`}${p ? `<small>Big game: pays ${p} coins if it holds</small>` : ''}</span></div>`;
  }
  /* Updates what's on screen in place, so photos don't flicker and open menus stay open. */
  const put = (el, h) => { if (el && el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } };
  function paint() {
    document.querySelectorAll('.cd[data-lk]').forEach(el => {
      const c = K().own[el.dataset.lk]; if (!c) return; const h = pill(c), was = el.querySelector('.lvp'); if ((was ? was.outerHTML : '') === h) return;
      if (was) was.remove(); if (h) el.querySelector('.cp').insertAdjacentHTML('afterend', h);
    });
    put(document.querySelector('#clive'), liveRows());
    document.querySelectorAll('.lvd').forEach(el => put(el, K().own[el.dataset.k] ? liveLine(K().own[el.dataset.k]) : ''));
    document.querySelectorAll('[data-a=csport]').forEach(b => b.classList.toggle('on', liveIn(b.dataset.v)));
  }
  const liveIn = sp => !S().sample && Object.values(K().own).some(c => C.poolOf(c.lg) === sp && gameNow(c));
  /* Scores every 15 seconds while Cards is open, and box scores for up to 12 games with your players, squad first. */
  let loading = false;
  async function load() {
    if (loading || S().sample || window.SNAPSHOT) return; loading = true;
    try {
      await Promise.all([...new Set(Object.values(K().own).map(c => c.lg))].flatMap(l => liveDays().map(d => fetchCell(d, l)))); paint();
      const on = squadOf(sport()), want = new Map();
      mine().filter(c => !c.team).sort((a, b) => on.includes(C.key(b)) - on.includes(C.key(a))).forEach(c => { const g = gameNow(c); if (g) want.set(g.id, c.lg); });
      await Promise.all([...want].slice(0, 12).map(([id, lg]) => Players.boxScore(lg, id).then(b => { live[id] = b.p; }, () => {}))); paint();
    } finally { loading = false; }
  }

  /* How far a card moved in the latest daily update. */
  const mv = c => (c.mv ? `<u class="${c.mv.d > 0 ? 'up' : 'dn'}">${c.mv.d > 0 ? '▲' : '▼'}${Math.abs(c.mv.d)}</u>` : '');
  /* What a card can link on: team, division or league, college, country. o.on lists the kinds that are linking now. */
  function links(c, on = []) {
    const nat = C.country(c), flag = Flags.flag(nat), col = C.college(c), g = C.groupShort(c), it = (k, x) => (x ? `<span class="${k}${on.includes(k) ? ' on' : ''}">${x}</span>` : '');
    const college = /^\d+$/.test(c.cid || '') ? badge({ ab: c.cab, c: '555555', logo: `https://a.espncdn.com/i/teamlogos/ncaa/500/${c.cid}.png` }) : `<b>${esc(col.slice(0, 4).toUpperCase())}</b>`;
    return `<span class="lk4${col && nat ? ' n4' : ''}">${it('team', badge(c))}${it('group', g && `<b>${esc(g)}</b>`)}${it('college', col && college)}${it('country', flag ? `<i>${flag}</i>` : nat && `<b>${esc(nat.split(' ').map(w => w[0]).join('').length > 1 ? nat.split(' ').map(w => w[0]).join('') : nat.slice(0, 3).toUpperCase())}</b>`)}</span>`;
  }
  /* One card. The team color sits behind the player; the edge shows the tier. */
  function card(c, o = {}) {
    const hot = C.isHot(c, NOW()), k = C.key(c), tag = o.act ? 'button' : 'div';
    const face = c.img && !window.SNAPSHOT ? `<img class="pf" src="${esc(Players.face(c))}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nf');this.remove()">` : '';
    return `<${tag} data-lk="${esc(k)}" class="cd ${c.tier} ${c.team ? 'team' : ''} ${hot ? 'hot' : ''} ${o.cls || ''}" style="--c:#${/^[0-9a-f]{6}$/i.test(c.c) ? c.c : '555555'}" ${o.act ? `data-a="${o.act}" data-k="${esc(k)}" ${o.attr || ''} aria-label="${esc(c.nm)}, ${C.NAMES[c.tier]}, rated ${C.ovr(c, NOW())}, ${esc([c.ab, C.group(c) && (E.LEAGUES[C.group(c)] ? lgName(C.group(c)) : C.group(c)), C.college(c), Flags.name(C.country(c))].filter(Boolean).join(', '))}${hot ? ', hot' : ''}${nowOf(c) ? ', playing now' : ''}${c.mv ? `, ${c.mv.d > 0 ? 'up' : 'down'} ${Math.abs(c.mv.d)}` : ''}"` : ''}><span class="ct"><b>${C.ovr(c, NOW())}</b><i>${esc(c.pos)}</i>${mv(c)}</span><span class="cp ${face ? '' : 'nf'}">${badge(c)}${face}</span>${pill(c)}<span class="cn">${esc(c.team ? c.nm : c.sh.replace(/^\S+\.\s*/, ''))}</span>${c.team ? `<span class="cl">${c.w}-${c.l} reading them</span>` : links(c, o.on)}${c.n > 1 ? `<em>×${c.n}</em>` : ''}${hot ? '<em class="h">Hot</em>' : ''}</${tag}>`;
  }

  /* ---------- squad ---------- */
  const AUTO = [['rating', 'Best rating', 'Highest rated'], ['chem', 'Best chemistry', 'Most links'], ['both', 'Best overall', 'Most coins']];
  /* The kinds of link each spot has right now. */
  const linking = (ch, n) => Array.from({ length: n }, (_, i) => [...new Set(ch.links.filter(l => l.i === i || l.j === i).flatMap(l => l.kinds))]);
  const kindName = (k, sp) => ({ team: 'teammate', college: 'same-college', country: 'same-country', group: 'same-' + C.groupWord(sp) })[k];
  function field(sp) {
    const F = Field.FORM[sp], spots = Field.spots(sp), at = seatsOf(sp), ch = C.chemistry(sp, at), H = F.ratio * 100, bench = spots.length - 1;
    const top = l => l.kinds[0] || 'no', order = ['no', 'group', 'country', 'college', 'team'];
    const line = l => { const a = spots[l.i], b = spots[l.j]; return `<line class="${top(l)}" x1="${a.x}" y1="${a.y * F.ratio}" x2="${b.x}" y2="${b.y * F.ratio}"/>`; };
    const kinds = linking(ch, spots.length), one = i => (at[i] ? card(at[i], { on: kinds[i], act: 'cspot', attr: `data-i="${i}"` }) : `<button class="cd open" data-a="cspot" data-i="${i}" aria-label="Add a card at ${esc(spotName(spots[i]))}"><b>+</b><span>${esc(spots[i].name)}</span></button>`);
    return `<div class="fd ${sp}" style="--h:${F.ratio};--w:${F.card}%"><svg viewBox="0 0 100 ${H}" aria-hidden="true"><g class="tf">${Field.turf(sp)}</g><g class="ln">${ch.links.filter(l => l.j !== bench).sort((a, b) => order.indexOf(top(a)) - order.indexOf(top(b))).map(line).join('')}</g></svg>${spots.slice(0, bench).map((s, i) => `<div class="sp" style="left:${s.x}%;top:${s.y}%">${one(i)}</div>`).join('')}</div>
<div class="side"><div class="sp">${at[bench] ? one(bench) : `<button class="cd open" data-a="cspot" data-i="${bench}" aria-label="Add a team card"><b>+</b><span>Team</span></button>`}</div><div class="lgd">${C.kindsFor(sp).map(k => `<p><i class="${k}"></i><span><b>${ch.n[k]}</b> ${kindName(k, sp)} ${ch.n[k] === 1 ? 'link' : 'links'}, ${C.LINKS[k]}% each</span></p>`).join('')}</div></div>`;
  }
  function viewSquad() {
    const at = seatsOf(sport()), sq = at.filter(Boolean), ch = C.chemistry(sport(), at), all = mine().length, w = C.waiting(S()), n = w.bronze + w.silver + w.gold, st = C.startersLeft(K(), sport());
    if (!all) return `<div class="empty"><b>No ${spName(sport())} cards yet</b>${st ? `You have ${plural(st, 'free Silver pack')} that will fill every spot on this team.` : n ? `You have ${plural(n, 'pack')} to open in any sport.` : 'Open a pack to start.'} Cards earn coins when their player has a big game.<div class="btns" style="justify-content:center">${st ? '<button class="btn" data-a="cstart">Open a starter pack</button>' : '<button class="btn" data-a="cv" data-v="packs">Go to packs</button>'}</div></div>`;
    let h = `<div class="kp">${[[sq.length ? Math.round(sq.reduce((s, c) => s + C.ovr(c, NOW()), 0) / sq.length) : '–', 'Squad rating'], ['+' + ch.boost + '%', 'Chemistry'], [nice(mine().reduce((s, c) => s + (c.coins || 0), 0)), 'Coins earned']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>${st ? `<div class="banner" style="margin:var(--gap) 0 0"><span>${plural(st, 'free starter pack')} left</span><button data-a="cstart" ${ui.opening ? 'disabled' : ''}>${ui.opening ? 'Opening' : 'Open'}</button></div>` : ''}${field(sport())}
<div class="auto"><h3>Auto lineup</h3><div role="group" aria-label="Auto lineup">${AUTO.map(a => `<button data-a="clineup" data-v="${a[0]}"><b>${a[1]}</b><small>${a[2]}</small></button>`).join('')}</div>${ui.undo && ui.undo.sp === sport() ? '<button class="lk" data-a="cundo">Put my last lineup back</button>' : ''}</div><p class="soft small" style="margin-top:8px">Tap a spot to add, swap or move a card. Squad cards earn double, plus chemistry. A badge with a colored bar is linking now. <button class="lk" data-a="crules">How cards earn</button></p>`;
    h += `<div id="clive">${liveRows()}</div>`;
    const mvs = mine().filter(c => c.mv).sort((a, b) => Math.abs(b.mv.d) - Math.abs(a.mv.d) || best(a, b));
    if (mvs.length) h += `<h2>Rating changes</h2><p class="soft small" style="margin:-6px 0 8px">${mvs.filter(c => c.mv.d > 0).length} up and ${mvs.filter(c => c.mv.d < 0).length} down in the last update.</p><div class="rows two">${mvs.slice(0, ui.cmv ? 200 : 8).map(c => `<button class="pl" data-a="copen" data-k="${esc(C.key(c))}" style="width:100%;text-align:left"><span class="n"><b>${esc(c.nm)}</b><small>${esc(c.pos)}, ${esc(c.ab)}${c.mv.tier ? `. ${C.NAMES[c.mv.tier]} to ${C.NAMES[c.tier]}` : ''}</small></span><span class="soft">${c.ovr - c.mv.d} to ${c.ovr}</span><b class="${c.mv.d > 0 ? 'w' : 'l'}" style="width:42px;text-align:right">${c.mv.d > 0 ? '▲' : '▼'} ${Math.abs(c.mv.d)}</b></button>`).join('')}</div>${mvs.length > 8 && !ui.cmv ? '<div class="btns"><button class="btn alt" data-a="cmv">Show all</button></div>' : ''}`;
    const past = K().log.filter(x => x.lg && C.poolOf(x.lg) === sport()), log = past.slice(0, ui.cmore || 12);
    h += `<h2>Big games</h2>${log.length ? `<div class="rows two">${log.map(x => `<div class="pl"><span class="n"><b>${esc(x.nm)}</b>${x.m ? ' <i class="qn">Hot for a week</i>' : ''}<small>${esc(x.line)}</small><small>${dateShort(x.day + 'T12:00:00')}, ${x.fp.toFixed(1)} against a usual ${x.avg.toFixed(1)}</small></span><b class="w">+${x.coins}</b></div>`).join('')}</div>${past.length > log.length ? '<div class="btns"><button class="btn alt" data-a="cmore">Show more</button></div>' : ''}` : '<div class="card soft">Nothing yet. When one of your players has a big game, the coins show up here.</div>'}`;
    return h;
  }

  /* ---------- packs ---------- */
  function viewPacks() {
    const w = C.waiting(S()), e = C.earnedPacks(S().picks), coins = kit.derived().coins;
    let h = '';
    const tile = (t, act, label, on) => `<div class="pk ${t}"><div class="pt"><b>${C.NAMES[t]}</b><span>${plural(C.PACKS[t].n, 'card')}</span></div><p class="soft small">${C.PACKS[t].sure ? `At least one ${C.NAMES[T[C.PACKS[t].sure]]}${C.PACKS[t].sure < 4 ? ' or better' : ''}` : 'Mostly Bronze'}</p><button class="btn ${on ? '' : 'alt'}" data-a="${act}" data-t="${t}" ${ui.opening || !on ? 'disabled' : ''}>${ui.opening === act + t ? 'Opening' : label}</button></div>`;
    const free = ['gold', 'silver', 'bronze'].filter(t => w[t]);
    h += `<p class="soft" style="margin:4px 0 0">${{ cfb: 'Every pack opened here has CFB players from the SEC, Big Ten, Big 12, ACC, Pac-12 and Notre Dame.', cbb: 'Every pack opened here has CBB players from the SEC, Big Ten, Big 12, ACC and Big East.', soccer: 'Every pack opened here has players from the Premier League, La Liga, Serie A and MLS.' }[sport()] || `Every pack opened here has only ${spName(sport())} players.`}</p>${C.startersLeft(K(), sport()) ? `<div class="card" style="margin:12px 0 0;display:flex;justify-content:space-between;align-items:center;gap:12px"><span><b>${plural(C.startersLeft(K(), sport()), 'free Silver starter pack')}</b><br><span class="soft small">Together they fill every spot on your ${spName(sport())} team.</span></span><button class="btn" data-a="cstart" ${ui.opening ? 'disabled' : ''}>${ui.opening === 'cstart' ? 'Opening' : 'Open'}</button></div>` : ''}<h2 style="margin-top:16px">Earned</h2>${free.length ? `<div class="gg">${free.map(t => tile(t, 'cfree', `Open, ${w[t]} left`, true)).join('')}</div>` : ''}<p class="soft small" style="margin-top:8px">A winning Lock earns a Gold pack and a winning Strong pick earns a Silver. Every third Lean win earns a Bronze, and you need ${e.toNext} more. Use them in any sport.</p>`;
    h += `<h2>Shop</h2><div class="gg">${T.map(t => tile(t, 'cbuy', nice(C.PACKS[t].cost) + ' coins', coins >= C.PACKS[t].cost)).join('')}</div><p class="soft small" style="margin-top:8px">You have ${nice(coins)} coins. Packs only cost coins you earn here, never money. <button class="lk" data-a="codds">See the odds</button></p>`;
    return h;
  }

  /* ---------- collection ---------- */
  function viewAll() {
    const own = mine(); if (!own.length) return viewSquad();
    const list = own.filter(c => (!ui.clg || c.lg === ui.clg || c.cf === ui.clg) && (!ui.ctier || (ui.ctier === 'hot' ? C.isHot(c, NOW()) : ui.ctier === 'team' ? c.team : c.tier === ui.ctier && !c.team))).sort({ ovr: best, new: (a, b) => b.at.localeCompare(a.at) || best(a, b), coins: (a, b) => (b.coins || 0) - (a.coins || 0) || best(a, b) }[ui.csort]), show = list.slice(0, ui.cmore || 60);
    const sel = (id, name, cur, l) => `<select id="${id}" aria-label="${name}">${l.map(x => `<option value="${x[0]}" ${x[0] === cur ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>`, have = [...new Set(own.map(c => (sport() === 'soccer' ? c.lg : c.cf)).filter(Boolean))].sort(), kind = sport() === 'soccer' ? 'Leagues' : 'Conferences';
    return `<div class="filters" style="margin:0 0 10px">${have.length > 1 ? sel('clg', kind, ui.clg, [['', sport() === 'soccer' ? kind : 'Conf.'], ...have.map(l => [l, sport() === 'soccer' ? lgName(l) : l])]) : ''}${sel('ctier', 'Tier', ui.ctier, [['', 'All tiers'], ...T.slice().reverse().map(t => [t, C.NAMES[t]]), ['team', 'Team cards'], ['hot', 'Hot']])}${sel('csort', 'Sort', ui.csort, [['ovr', 'Best'], ['new', 'Newest'], ['coins', 'Top earners']])}</div>
<div class="banner" style="margin:0 0 12px"><span>${plural(own.reduce((s, c) => s + c.n, 0), 'card')}, ${plural(own.filter(c => !c.team).length, 'player')}</span><button data-a="ctrade">Trade in</button></div>${show.length ? `<div class="cg">${show.map(c => card(c, { act: 'copen' })).join('')}</div>` : '<p class="empty">No cards match.</p>'}${list.length > show.length ? '<div class="btns"><button class="btn alt" data-a="cmore">Show more</button></div>' : ''}`;
  }
  function view() {
    let h = '<h1>Cards</h1>';
    if (S().sample) return h + kit.sampleBar() + '<div class="empty"><b>Cards are off in the sample season</b>Exit it to open packs.</div>';
    if (window.SNAPSHOT) return h + '<div class="empty">Cards need the live site.</div>';
    const w = C.waiting(S()), n = w.bronze + w.silver + w.gold + C.startersLeft(K(), sport());
    const count = {}; Object.values(K().own).forEach(c => { count[C.poolOf(c.lg)] = (count[C.poolOf(c.lg)] || 0) + c.n; });
    h += `<div class="x-row lgs" role="group" aria-label="Sport" style="margin-bottom:12px">${Object.keys(C.POOLS).map(x => `<button data-a="csport" data-v="${x}" class="${liveIn(x) ? 'on' : ''}" aria-pressed="${x === sport()}">${spName(x)}${count[x] ? `<span>${count[x]}</span>` : ''}</button>`).join('')}</div>`;
    return h + seg('cv', ui.cv, [['squad', 'Squad'], ['packs', 'Packs' + (n ? ' ' + n : '')], ['all', 'Collection']]) + { squad: viewSquad, packs: viewPacks, all: viewAll }[ui.cv]();
  }

  /* ---------- opening ---------- */
  /* Loads a sport's players, rated within their own league. */
  async function pool(sp) {
    const got = (await Promise.all(C.POOLS[sp].map(l => Players.league(l).catch(() => [])))).map(l => l.filter(p => p.avg > 0)).filter(l => l.length >= 60);
    if (!got.length) return null;
    const rated = got.map(l => { C.sync(K().own, l); return C.rate(l, Lineup.expect); });
    return Object.fromEntries(T.map(t => [t, rated.flatMap(r => r[t])]));
  }
  async function open(type, free) {
    if (ui.opening) return; ui.opening = (free ? 'cfree' : 'cbuy') + type; draw(); const s = S(), sp = sport();
    const p = await pool(sp);
    if (S() !== s || !p) ui.opening = false;
    if (S() !== s) return draw();
    if (!p) { draw(); return toast(`Couldn't load ${spName(sp)} players. Try again.`); }
    /* Check again: the coins or the pack may have gone while the players loaded. */
    const got = p && (await withBio(C.draw(type, p, Math.random))); ui.opening = false;
    if (S() !== s || (free ? !C.waiting(s)[type] : kit.derived().coins < C.PACKS[type].cost)) return draw();
    const at = new Date().toISOString();
    if (free) K().opened[type] = (K().opened[type] || 0) + 1; else K().spent += C.PACKS[type].cost;
    const fresh = got.map(x => C.add(K().own, x, at)); commit(); reveal(`${spName(sp)} ${C.PACKS[type].name}`, got, fresh);
  }
  /* Free packs, once per sport. The cards go straight onto the field, so the team ends up complete. */
  async function starter() {
    const s = S(), sp = sport(); if (ui.opening || !C.startersLeft(K(), sp)) return;
    ui.opening = 'cstart'; close(); draw();
    const p = await pool(sp), no = K().starters[sp] || 0, got = p && S() === s ? await withBio(C.drawStarter(sp, no, p, K().own, Math.random)) : null; ui.opening = false;
    if (S() !== s) return draw();
    if (!got || !got.length) { draw(); return toast(`Couldn't load ${spName(sp)} players. Try again.`); }
    const at = new Date().toISOString(); K().starters[sp] = no + 1;
    const fresh = got.map(x => C.add(K().own, x, at)); setSeats(sp, Field.seat(sp, seatsOf(sp).filter(Boolean).concat(got.map(x => K().own[C.key(x)])))); ui.cv = 'squad'; commit();
    reveal(`${spName(sp)} starter pack ${no + 1} of ${C.starterCount(sp)}`, got, fresh, C.startersLeft(K(), sp) ? '<button class="btn alt" data-a="cstart">Open the next one</button>' : '');
  }
  /* Looks up college and country for chemistry. A pack still opens if this fails; it is tried again later. */
  async function withBio(list) {
    await Promise.all(list.map(p => Players.bio(p.lg, p.tid).then(b => { Object.assign(p, b[p.id] || { col: '', cid: '', cab: '', nat: '' }, { bio: 2 }); }, () => {})));
    return list;
  }
  async function fillBios(s) {
    const need = Object.values(s.cards.own).filter(c => !c.team && !(c.bio >= 2)), teams = [...new Set(need.map(c => c.lg + ':' + c.tid))].slice(0, 40);
    for (let i = 0; i < teams.length; i += 4) await withBio(need.filter(c => teams.slice(i, i + 4).includes(c.lg + ':' + c.tid)));
    if (teams.length && S() === s) commit();
  }
  function reveal(title, got, fresh, more = '') {
    modal(`<h2>${esc(title)}</h2><p class="soft small">Tap a card to turn it over.</p><div class="cg rv">${got.map((p, i) => `<button class="fl" data-a="cflip" aria-label="Turn over card ${i + 1}"><span class="bk ${p.tier}"></span>${card({ ...p, n: 1, coins: 0, mv: null })}<span class="nw">${fresh[i] ? 'New' : 'Extra copy'}</span></button>`).join('')}</div><div class="btns"><button class="btn" data-a="cshow">Turn over all</button>${more}<button class="btn alt" data-a="close">Done</button></div>`);
    ui.best = got[got.length - 1].tier;
  }
  const flip = b => { b.classList.add('up'); const c = b.querySelector('.cd'); b.setAttribute('aria-label', c.innerText.replace(/\s+/g, ' ')); if (c.classList.contains('icon') || c.classList.contains('elite')) setTimeout(kit.burst, 250); };

  /* ---------- trade-ins ---------- */
  function tradeSheet() {
    const t = ui.trade, sp = C.spare(K().own, squad(), t.tier, sport()), list = sp.extra.concat(sp.rest), used = {}, next = T[T.indexOf(t.tier) + 1], need = {};
    t.keys.forEach(k => { used[k] = (used[k] || 0) + 1; }); list.forEach(k => { need[k] = (need[k] || 0) + 1; });
    const ks = Object.keys(need).slice(0, 80);
    modal(`<h2>Trade ${C.TRADE} ${C.NAMES[t.tier]} ${spName(sport())} cards for one ${C.NAMES[next]}</h2><p class="soft small">Extra copies come first. Squad cards stay put.</p><div style="height:10px"></div>${seg('ctt', t.tier, T.slice(0, 4).map(x => [x, C.NAMES[x]]))}${ks.length ? `<div class="cg">${ks.map(k => card({ ...K().own[k], n: need[k] }, { act: 'cpick', cls: used[k] ? 'sel' : '', attr: `aria-pressed="${!!used[k]}"` }) ).join('')}</div>` : `<p class="empty">No spare ${C.NAMES[t.tier]} cards.</p>`}<div class="mult" style="bottom:0"><span>${t.keys.length} of ${C.TRADE} chosen</span><span><button class="chip" style="color:var(--ink)" data-a="cauto" ${list.length < C.TRADE ? 'disabled' : ''}>Fill</button> <button class="btn" data-a="cswap" ${C.tradeOk(K().own, squad(), t.keys) && !ui.opening ? '' : 'disabled'}>Trade</button></span></div>`);
  }
  const redraw = () => { const s = document.querySelector('.sheet'), y = s ? s.scrollTop : 0; tradeSheet(); document.querySelector('.sheet').scrollTop = y; };

  /* The squad after a card goes into spot i. A card already on the field trades places; null if the other can't play there. */
  function moved(sp, at, i, c) {
    const t = at.slice(), from = t.indexOf(c);
    if (from >= 0) { if (t[i] && !Field.fits(Field.spots(sp)[from], t[i])) return null; t[from] = t[i]; }
    t[i] = c; return t;
  }
  const act = {
    clvm() { ui.clv = 1; paint(); },
    cmv() { ui.cmv = 1; draw(); },
    cstart() { starter(); },
    csport(d) { K().sport = d.v; ui.clg = ''; ui.cmore = ui.cmv = ui.clv = 0; save(); draw(); load(); },
    cv(d) { ui.cv = d.v; ui.cmore = 0; draw(); scrollTo(0, 0); },
    cmore() { ui.cmore = (ui.cmore || (ui.cv === 'all' ? 60 : 12)) + 60; draw(); },
    cfree(d) { open(d.t, true); }, cbuy(d) { open(d.t, false); },
    cshow() { document.querySelectorAll('.fl:not(.up)').forEach((b, i) => setTimeout(() => flip(b), i * 220)); },
    copen(d) {
      const c = K().own[d.k]; if (!c) return; const on = squadOf(C.poolOf(c.lg)).includes(d.k), hot = C.isHot(c, NOW());
      modal(`<h2>${esc(c.nm)}</h2><div class="lvd" data-k="${esc(d.k)}">${liveLine(c)}</div><div class="cbig">${card({ ...c, n: 1 })}<div class="rows">${[['Tier', c.team ? 'Team card' : C.NAMES[c.tier]], c.cf ? ['Conference', c.cf] : ['League', lgName(c.lg)], c.team ? ['Your record', `${c.w}-${c.l}`] : ['Usual score', c.avg.toFixed(1)], C.group(c) && C.groupWord(sport()) === 'division' ? ['Division', C.group(c)] : null, c.col && C.college(c) ? ['College', c.col] : null, c.nat ? ['Country', Flags.name(c.nat)] : null, c.team ? null : ['Last change', c.mv ? (c.mv.d > 0 ? '▲ ' : '▼ ') + Math.abs(c.mv.d) : 'None'], c.team ? null : ['When you got it', c.first || c.ovr], c.team ? null : ['Copies', c.n], c.team ? null : ['Coins earned', nice(c.coins || 0)], ['Since', dateShort(c.at)]].filter(Boolean).map(x => `<div><span class="soft">${x[0]}</span><b>${esc(x[1])}</b></div>`).join('')}</div></div>${hot ? `<p class="small" style="margin-top:10px">Hot until ${dateShort(c.hot)}: rated ${C.HOT_UP} higher and earning 50% more.</p>` : ''}${c.team ? `<p class="small" style="margin-top:10px">You read this team well. On the sideline it links as a teammate to all of its players.</p>` : ''}<div class="btns"><button class="btn" data-a="csq" data-k="${esc(d.k)}">${on ? 'Take out of squad' : 'Put in squad'}</button>${on ? `<button class="btn alt" data-a="cswapin" data-i="${seatsOf(sport()).findIndex(x => x && C.key(x) === d.k)}">Swap or move</button>` : ''}</div>`);
    },
    csq(d) {
      const c = K().own[d.k], sp = C.poolOf(c.lg), at = seatsOf(sp), i = at.indexOf(c);
      if (i >= 0) { at[i] = null; setSeats(sp, at); close(); return commit(); }
      const open = Field.spots(sp).findIndex((s, j) => !at[j] && Field.fits(s, c)); let next = null;
      if (open >= 0) { at[open] = c; next = at; } else { const t = Field.seat(sp, at.filter(Boolean).concat(c)); if (t.filter(Boolean).length > at.filter(Boolean).length) next = t; }
      if (!next) { const j = Field.spots(sp).findIndex(s => Field.fits(s, c)); return toast(j < 0 ? `No spot for a ${c.pos} in this squad` : `Every spot for ${c.team ? 'a team card' : /^[AFHMLRS]/.test(c.pos) && !/^(F|M|LB|RB)$/.test(c.pos) ? 'an ' + c.pos : 'a ' + c.pos} is taken. Tap one on the field to swap.`); }
      setSeats(sp, next); close(); commit(); toast('Added to your squad');
    },
    cspot(d) { const c = seatsOf(sport())[+d.i]; if (c) act.copen({ k: C.key(c) }); else act.cswapin(d); },
    /* Everyone who can play a spot, with what each would do to chemistry. */
    cswapin(d) {
      const sp = sport(), i = +d.i, spot = Field.spots(sp)[i], at = seatsOf(sp), here = at[i], was = C.chemistry(sp, at).boost;
      const list = mine().filter(c => c !== here && Field.fits(spot, c) && moved(sp, at, i, c)).map(c => { const ch = C.chemistry(sp, moved(sp, at, i, c)); return [c, ch.boost - was, at.includes(c), linking(ch, at.length)[i]]; }).sort((a, b) => b[1] - a[1] || best(a[0], b[0])).slice(0, 60);
      modal(`<h2>${esc(spot.team ? 'Team card' : spotName(spot))}</h2><p class="soft small" style="margin-bottom:12px">${list.length ? 'Best chemistry first, then rating. Colored bars show what would link here.' : ''}</p>${list.length ? `<div class="cg">${list.map(([c, up, on, kinds]) => `<div>${card(c, { on: kinds, act: 'cput', attr: `data-i="${i}"` })}<p class="small ${up > 0 ? 'w' : up < 0 ? 'l' : 'soft'}" style="text-align:center;margin-top:3px">${up > 0 ? '+' + up + '%' : up < 0 ? '−' + -up + '%' : 'No change'}${on ? ', move' : ''}</p></div>`).join('')}</div>` : `<p class="empty">${spot.team ? 'Get 62% of your picks right in a team\'s games, over at least eight, to unlock its card.' : 'You don\'t have another card that can play here yet.'}</p>`}`);
    },
    cput(d) { const sp = sport(), t = moved(sp, seatsOf(sp), +d.i, K().own[d.k]); if (t) { setSeats(sp, t); commit(); } close(); },
    clineup(d) {
      const sp = sport(), was = seatsOf(sp), at = C.auto(sp, mine(), d.v, NOW()), on = at.filter(Boolean); if (!on.length) return;
      const now = `Rated ${Math.round(on.reduce((s, c) => s + C.ovr(c, NOW()), 0) / on.length)}, chemistry +${C.chemistry(sp, at).boost}%`;
      if (at.every((c, i) => c === was[i])) return toast(`You already have this one. ${now}`);
      ui.undo = { sp, keys: was.map(c => c && C.key(c)) }; setSeats(sp, at); commit(); toast(`${AUTO.find(a => a[0] === d.v)[1]}: ${now}`);
    },
    cundo() { const u = ui.undo; ui.undo = null; if (!u || u.sp !== sport()) return draw(); setSeats(u.sp, Field.arrange(u.sp, u.keys, k => K().own[k])); commit(); },
    ctrade() { const n = T.slice(0, 4).find(t => { const s = C.spare(K().own, squad(), t, sport()); return s.extra.length + s.rest.length >= C.TRADE; }); ui.trade = { tier: n || 'bronze', keys: [] }; tradeSheet(); },
    ctt(d) { ui.trade = { tier: d.v, keys: [] }; tradeSheet(); },
    cpick(d) {
      const t = ui.trade, n = t.keys.filter(k => k === d.k).length, sp = C.spare(K().own, squad(), t.tier, sport()), max = sp.extra.concat(sp.rest).filter(k => k === d.k).length;
      if (n < max && t.keys.length < C.TRADE) t.keys.push(d.k); else if (n) t.keys = t.keys.filter(k => k !== d.k); redraw();
    },
    cauto() { const t = ui.trade, sp = C.spare(K().own, squad(), t.tier, sport()); t.keys = sp.extra.concat(sp.rest).slice(0, C.TRADE); tradeSheet(); },
    async cswap() {
      const t = ui.trade, s = S(), keys = t.keys.slice(); if (ui.opening || !C.tradeOk(K().own, squad(), keys)) return;
      const sp = C.poolOf(K().own[keys[0]].lg); ui.opening = true; redraw();
      const p = await pool(sp); ui.opening = false;
      if (S() !== s || !C.tradeOk(K().own, squad(), keys)) return close();
      if (!p) { redraw(); return toast("Couldn't load players. Your cards are safe."); }
      const next = T[T.indexOf(t.tier) + 1], x = p[next][Math.floor(Math.random() * p[next].length)];
      await withBio([x]); if (S() !== s || !C.tradeOk(K().own, squad(), keys)) return close();
      C.take(K().own, keys); const fresh = C.add(K().own, x, new Date().toISOString()); ui.trade = null; commit(); reveal('Trade-in', [x], [fresh]);
    },
    codds() { modal(`<h2>Pack odds</h2><p class="soft small">Chance for each card. One card in most packs is guaranteed at the level shown in the shop.</p><div style="overflow-x:auto;margin-top:12px"><table class="tb"><tr><th>Pack</th>${T.map(t => `<th>${C.NAMES[t]}</th>`).join('')}</tr>${T.map(p => `<tr><td><b>${C.NAMES[p]}</b></td>${C.PACKS[p].odds.map(o => `<td>${o ? o + '%' : '–'}</td>`).join('')}</tr>`).join('')}</table></div>`); },
    crules() { modal(`<h2>How cards earn</h2><p>A card pays when its player has a big game: at least 25 points and 30% better than their usual score, on the same scoring the lineup uses. Any score of 65 counts too. Doubling their usual score, with at least 45, is a monster game. That pays twice as much and makes the card hot for a week, with a rating ${C.HOT_UP} higher and 50% more coins.</p>${sport() === 'nfl' ? `<p style="margin-top:10px">Defense: ${Players.RULES.def}. Scores are then scaled to match the offense, and defenders are rated against others at their position.</p>` : ''}<p style="margin-top:10px">Best overall picks the lineup that would earn the most coins from big games, using each card's tier and your chemistry together.</p><div class="rows ladder" style="margin:14px 0">${T.slice().reverse().map(t => `<div><span>${C.NAMES[t]}</span><span>${C.payout({ tier: t, avg: 20 }, 30, {}).coins} coins, ${C.payout({ tier: t, avg: 20 }, 30, { squad: 1, boost: 0 }).coins} in your squad</span></div>`).join('')}</div><p>The badges at the bottom of a card show what it can link on: team, division, conference or league, college, and country. Chemistry runs along the lines on the field, between players next to each other. ${C.kindsFor(sport()).map(k => `A ${kindName(k, sport())} link adds ${C.LINKS[k]}%.`).join(' ')} One line can carry more than one link, and the total tops out at 100%.${['nhl', 'soccer'].includes(sport()) ? '' : ' Two Americans do not count as a same-country link here, because most of these players are American.'}</p><p style="margin-top:10px">Ratings update once a day from the latest stats, and a card can move up or down a tier. Nothing changes in the off-season.</p><p style="margin-top:10px">Only games that start after you got the card count. Get 62% of your picks right in a team's games, over at least eight, and you unlock a special card for that team.</p>`); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('.fl'); if (b && !b.classList.contains('up')) flip(b); });
  act.cflip = () => {};

  /* ---------- results ---------- */
  let busy = false, last = 0;
  /* Looks at finished games from the past week and pays every card whose player went off. */
  async function settle() {
    if (busy || S().sample || window.SNAPSHOT) return;
    unlockTeams();
    const s = S(), k = s.cards, own = Object.values(k.own).filter(c => !c.team);
    if (!own.length || Date.now() - last < 300000) return;
    busy = true; last = Date.now();
    try {
      await fillBios(s); if (S() !== s) return;
      const today = TODAY(), from = dayAdd(today, -7), jobs = [], paid = []; let moved = false;
      for (const x of Object.keys(k.days)) if (x.split('|')[1] < from) delete k.days[x];
      for (const g in k.played) if (k.played[g] < from) delete k.played[g];
      for (const lg of new Set(own.map(c => c.lg))) {
        const mine = own.filter(c => c.lg === lg), first = mine.map(c => E.slate(c.at)).sort()[0];
        for (let d = first > from ? first : from; d <= today; d = dayAdd(d, 1)) if (!k.days[lg + '|' + d]) jobs.push([lg, d, mine]);
      }
      for (const [lg, d, mine] of jobs) {
        await fetchCell(d, lg); if (S() !== s) return;
        const games = cell(d, lg).games; if (!games) continue;
        const due = games.filter(g => g.done && !k.played[g.id]).map(g => [g, mine.filter(c => (c.tid === g.home.id || c.tid === g.away.id) && new Date(c.at) < new Date(g.date))]).filter(x => x[1].length);
        let ok = true;
        for (let i = 0; i < due.length; i += 4) await Promise.all(due.slice(i, i + 4).map(async ([g, cs]) => {
          try {
            const b = await Players.boxScore(lg, g.id); if (S() !== s) return; if (!b.done) { ok = false; return; }
            k.played[g.id] = d; moved = true;
            for (const c of cs) {
              const x = b.p[c.id], r = x && Players.isDef(c) ? x.def : x, key = C.key(c); if (!r || !k.own[key]) continue;
              const sp = C.poolOf(c.lg), at = seatsOf(sp), on = at.includes(c), pay = C.payout(c, r.fp, { hot: C.isHot(c, new Date(g.date)), squad: on, boost: on ? C.chemistry(sp, at).boost : 0 });
              if (!pay.coins) continue;
              c.coins = (c.coins || 0) + pay.coins; k.earned += pay.coins; if (pay.monster) c.hot = new Date(+new Date(g.date) + C.HOT_DAYS * 864e5).toISOString();
              k.log.unshift({ day: d, lg, nm: c.nm, line: r.line, fp: r.fp, avg: c.avg, coins: pay.coins, m: pay.monster ? 1 : 0 }); paid.push([c, pay]);
            }
          } catch (e) { ok = false; }
        }));
        if (S() !== s) return;
        if (ok && d < today && games.every(g => g.done || g.state === 'off')) { k.days[lg + '|' + d] = 1; moved = true; }
      }
      if (paid.length) { k.log.sort((a, b) => b.day.localeCompare(a.day)); k.log = k.log.slice(0, 200); const sum = paid.reduce((a, x) => a + x[1].coins, 0); toast(paid.length === 1 ? `${paid[0][0].nm} had a big game. +${sum} coins` : `${paid.length} of your cards had big games. +${sum} coins`); }
      if (moved) commit();
    } finally { busy = false; }
  }
  /* Once a day per league, starting with the sport on screen. The day turns over at 6 AM Eastern, after the late games. */
  let rating = false, tried = 0;
  async function rerate() {
    if (rating || S().sample || window.SNAPSHOT || Date.now() - tried < 300000) return;
    const s = S(), day = E.slate(new Date(Date.now() - 6 * 36e5).toISOString()), need = [...new Set(Object.values(s.cards.own).filter(c => !c.team).map(c => c.lg))].filter(l => s.cards.rated[l] !== day).sort((a, b) => (C.poolOf(b) === sport()) - (C.poolOf(a) === sport()));
    if (!need.length) return; rating = true; tried = Date.now(); let up = 0, down = 0;
    try {
      for (const lg of need) {
        let list; try { list = await Players.league(lg); } catch (e) { continue; }
        if (S() !== s) return; if (!list.whole) continue;
        list = list.filter(p => p.avg > 0); C.sync(s.cards.own, list);
        const m = C.rerate(s.cards.own, lg, list, Lineup.expect, day); s.cards.rated[lg] = day;
        if (m) { up += m.filter(c => c.mv.d > 0).length; down += m.filter(c => c.mv.d < 0).length; } commit();
      }
      if (up || down) toast(`Ratings updated: ${up} up, ${down} down`);
    } finally { rating = false; }
  }
  /* Special cards for teams you read well. Once earned, they stay and keep up with the record. */
  function unlockTeams() {
    const k = K(); let got = null, moved = false;
    for (const t of C.teamCards(E.teams(S().picks))) {
      const key = C.key(t), was = k.own[key];
      if (!was) { k.own[key] = { ...t, n: 1, at: new Date().toISOString(), coins: 0 }; got = t; moved = true; }
      else if (was.w !== t.w || was.l !== t.l) { Object.assign(was, { w: t.w, l: t.l, ovr: Math.max(was.ovr, t.ovr) }); moved = true; }
    }
    if (moved) commit(); if (got) toast(`New team card: ${got.nm}`);
  }
  const ready = () => { if (S().sample || window.SNAPSHOT) return 0; const w = C.waiting(S()); return w.bronze + w.silver + w.gold + Object.keys(C.POOLS).reduce((s, x) => s + C.startersLeft(K(), x), 0); };
  return { view, act, load, settle: () => settle().then(rerate), ready };
};
