/* Everything you can unlock, and the drawings for it. */
const Art = (() => {
  'use strict';
  const L = n => ({ lvl: n }), R = i => ({ rank: i }), A = id => ({ ach: id }), C = n => ({ cost: n });

  /* page, card, ink, soft ink, rule, main, text on main, accent. The first theme follows the phone's light or dark setting. */
  const T = (id, name, get, dark, v, night) => ({ id, name, get, dark, v, night });
  const themes = [
    T('valley', 'Studio', L(1), 0, ['#f5f5f3', '#ffffff', '#121413', '#5c615f', '#e2e3df', '#2346e0', '#ffffff', '#f2b705'], ['#0f1011', '#191a1c', '#f3f3f1', '#a3a6a6', '#2d2f31', '#8ea2ff', '#0c1236', '#f2c744']),
    T('mint', 'Court Green', L(3), 0, ['#f3f6f3', '#ffffff', '#10201a', '#566660', '#dde6e0', '#0b6b4b', '#ffffff', '#e0912f']),
    T('citrus', 'Clay', L(5), 0, ['#f7f3ef', '#ffffff', '#241710', '#6e5c51', '#eadfd6', '#b3471d', '#ffffff', '#2f7d73']),
    T('licorice', 'Blackout', L(8), 1, ['#000000', '#121212', '#ffffff', '#a6a6a6', '#2a2a2a', '#ffffff', '#000000', '#c9f04d']),
    T('berry', 'Baltic', L(12), 0, ['#f1f5f9', '#ffffff', '#0c1c2c', '#53677a', '#dae3eb', '#0a5c94', '#ffffff', '#e8663c']),
    T('cocoa', 'Walnut', L(16), 1, ['#17120f', '#231c17', '#f7efe8', '#b9a798', '#3a3029', '#e0a878', '#2a1708', '#8fc1b5']),
    T('matcha', 'Fairway', L(21), 0, ['#f5f6ee', '#ffffff', '#1b2110', '#606850', '#e2e5d3', '#4a6414', '#ffffff', '#c9732e']),
    T('sherbet', 'Coral', L(27), 0, ['#fbf4f2', '#ffffff', '#2a1512', '#75605c', '#efdfdb', '#c2403a', '#ffffff', '#27647b']),
    T('ice', 'Harbor', L(34), 1, ['#0a1618', '#122326', '#eaf6f6', '#94b0b3', '#22383c', '#5fd0cb', '#032624', '#f0a66e']),
    T('gold', 'Brass', L(42), 1, ['#14120b', '#201d13', '#f8f3e3', '#b5ab8e', '#373223', '#dcb95a', '#2a2004', '#8bb0e0']),
    T('neapol', 'Newsprint', C(1200), 0, ['#f0eee8', '#faf9f5', '#161513', '#605d56', '#dbd8ce', '#161513', '#faf9f5', '#b3261e']),
    T('bubble', 'Orchid', C(1950), 1, ['#161016', '#221923', '#f8eff7', '#b8a3b6', '#3a2c3b', '#e59ad8', '#3a0c33', '#9bd6c0']),
    T('winter', 'Ice Rink', R(4), 0, ['#f4f8fa', '#ffffff', '#101a22', '#566670', '#dce6eb', '#b51f2e', '#ffffff', '#1f6fb2']),
    T('velvet', 'Oxblood', R(6), 1, ['#170b0d', '#251316', '#fbeeec', '#c0a09f', '#402327', '#f0938d', '#3b0a0d', '#e3c178']),
    T('kingdom', 'Platinum', R(8), 0, ['#ececed', '#fbfbfb', '#18191b', '#5d6064', '#d5d6d9', '#3b3e44', '#ffffff', '#9a7b2f']),
  ];
  const look = t => { const n = t.night && matchMedia('(prefers-color-scheme: dark)').matches; return { dark: t.dark || n ? 1 : 0, v: n ? t.night : t.v }; };

  /* Emblems: two colours and a pattern */
  const V = (id, name, get, a, b, d) => ({ id, name, get, a, b, d });
  const P = (d, w) => `<path d="${d}" fill="none" stroke="B" stroke-width="${w}"/>`, F = d => `<path d="${d}" fill="B"/>`;
  const avatars = [
    V('gus', 'Split', L(1), '#2346e0', '#dfe5ff', F('M0 100L100 0V100z')),
    V('lolly', 'Rings', L(1), '#15803d', '#d6f2df', P('M50 14a36 36 0 1 0 .1 0M50 34a16 16 0 1 0 .1 0', 9)),
    V('minty', 'Stripe', L(2), '#0f172a', '#e2e8f0', P('M20-10V110M50-10V110M80-10V110', 12)),
    V('bean', 'Quarter', L(4), '#b45309', '#fde9c8', F('M50 0H100V50H50zM0 50H50V100H0z')),
    V('barry', 'Bars', L(7), '#334155', '#f8fafc', F('M22 54h14v24H22zM43 38h14v40H43zM64 22h14v56H64z')),
    V('glaze', 'Orbit', L(10), '#0e7490', '#cff4fb', P('M50 22a28 28 0 1 0 .1 0', 7) + F('M78 40a10 10 0 1 0 .1 0z')),
    V('pop', 'Chevron', L(14), '#be123c', '#ffe1e7', P('M18 42L50 20 82 42M18 64L50 42 82 64M18 86L50 64 82 86', 9)),
    V('mac', 'Horizon', L(19), '#1e3a5f', '#f7c873', F('M22 56a28 28 0 0 1 56 0zM0 64H100V70H0zM0 77H100V82H0z')),
    V('cone', 'Wedge', L(25), '#6d28d9', '#ece3ff', F('M50 50L50 0A50 50 0 0 1 93 75z')),
    V('bear', 'Hex', L(31), '#111827', '#f59e0b', P('M50 18L78 34V66L50 82 22 66V34z', 8) + F('M50 38L60 44V56L50 62 40 56V44z')),
    V('cup', 'Prism', L(38), '#0f766e', '#ccfbf1', P('M50 20L82 76H18zM50 20V76', 7)),
    V('king', 'Apex', L(48), '#1c1917', '#e7c873', F('M50 16L84 80H64L50 52 36 80H16z')),
    V('chalk', 'Grid', A('fav25'), '#e5e7eb', '#1f2937', P('M34 0V100M66 0V100M0 34H100M0 66H100', 6)),
    V('dog', 'Bolt', A('dog50'), '#1d4ed8', '#fde047', F('M58 12L26 56H48L42 88 74 44H52z')),
    V('ghost', 'Eclipse', A('beat'), '#0a0a0a', '#f5f5f5', F('M50 16a34 34 0 1 0 34 34 28 28 0 1 1-34-34z')),
    V('flame', 'Ember', A('s8'), '#7f1d1d', '#fb923c', F('M52 12c4 18 24 24 24 46a26 26 0 0 1-52 0c0-12 8-18 12-26 2 8 6 10 10 10 4-10 2-20 6-30z')),
    V('six', 'Six', A('six'), '#14532d', '#d9f99d', F([0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3; return `M${(50 + 27 * Math.sin(a) - 9).toFixed(1)} ${(50 - 27 * Math.cos(a)).toFixed(1)}a9 9 0 1 0 18 0a9 9 0 1 0-18 0z`; }).join(''))),
    V('ice', 'Facet', C(900), '#155e75', '#a5f3fc', P('M50 16L80 42 50 86 20 42zM20 42H80M50 16L38 42 50 86 62 42z', 5)),
    V('disco', 'Pulse', C(1500), '#18181b', '#4ade80', P('M4 52H30L40 28 54 74 64 52H96', 7)),
    V('goldb', 'Crest', R(7), '#8a6a1f', '#fff3cf', P('M50 16L78 26V50C78 68 64 78 50 86 36 78 22 68 22 50V26z', 7) + F('M50 34L64 48 50 62 36 48z')),
  ];

  const O = (id, name, get) => ({ id, name, get });
  const frames = [O('none', 'No frame', L(1)), O('candy', 'Thin line', L(6)), O('sprinkle', 'Double line', L(11)), O('mint', 'Dashes', L(18)), O('rainbow', 'Spectrum', L(29)), O('gold', 'Gold', L(45)), O('fire', 'Heat', A('s5')), O('lock', 'Segments', A('lock25')), O('dash', 'Dots', C(600)), O('ice', 'Chrome', R(5)), O('crown', 'Laurel', R(7))];
  const titles = [O('rookie', 'Rookie', L(1)), O('taster', 'Prospect', L(4)), O('scout', 'Spread Scout', L(9)), O('mixer', 'Line Reader', L(15)), O('chef', 'Handicapper', L(22)), O('maker', 'Market Maker', L(30)), O('oracle', 'Oracle', L(40)), O('legend', 'Living Legend', L(50)), O('dogs', 'Dog Backer', A('dog10')), O('chalk', 'Chalk Player', A('fav25')), O('lock', 'The Locksmith', A('lock5')), O('hook', 'Captain Hook', A('hook')), O('giant', 'Giant Slayer', A('bigdog')), O('chef2', 'Flawless', A('perfect5')), O('sour', 'Tough Luck', A('beat')), O('house', 'Field Beater', A('house')), O('sharp', 'Certified Sharp', A('sharp')), O('combo', 'Combo Artist', A('combo4')), O('baron', 'Master Picker', R(7)), O('grand', 'Hall of Famer', R(8))];
  const effects = [O('confetti', 'Confetti', L(1)), O('sprinkles', 'Streamers', L(7)), O('gumdrops', 'Discs', L(13)), O('bubbles', 'Rise', L(20)), O('coins', 'Coin shower', L(33)), O('stars', 'Stars', A('perfect3')), O('snow', 'Dust', C(750)), O('fireworks', 'Fireworks', C(1800))];
  const tickets = [O('plain', 'Clean', L(1)), O('stripe', 'Side line', L(8)), O('waffle', 'Pinstripe', L(17)), O('dots', 'Dotted', L(24)), O('foil', 'Gold edge', L(36)), O('neon', 'Outline', C(1050)), O('velvet', 'Two tone', A('w50'))];
  const cats = { themes, avatars, frames, titles, effects, tickets };
  const catNames = { themes: 'Themes', avatars: 'Emblems', frames: 'Frames', titles: 'Titles', effects: 'Win effects', tickets: 'Card styles' };
  const defaults = { themes: 'valley', avatars: 'gus', frames: 'none', titles: 'rookie', effects: 'confetti', tickets: 'plain' };
  const find = (cat, id) => cats[cat].find(x => x.id === id) || cats[cat][0];

  function unlocked(item, cat, r, ach, state) {
    const g = item.get;
    if (g.lvl) return r.level >= g.lvl;
    if (g.rank != null) return r.peakRank >= g.rank;
    if (g.ach) return !!(ach.find(a => a.id === g.ach) || {}).done;
    return (state.owned || []).includes(cat + ':' + item.id);
  }
  function how(item) {
    const g = item.get;
    return g.lvl ? 'Level ' + g.lvl : g.rank != null ? 'Reach ' + Engine.RANKS[g.rank].name : g.ach ? (Engine.ACHIEVEMENTS.find(a => a.id === g.ach) || {}).how : g.cost + ' coins';
  }

  function avatar(id, size) {
    const v = find('avatars', id);
    return `<svg class="av" viewBox="0 0 100 100" width="${size || 40}" height="${size || 40}" role="img" aria-label="${v.name} emblem"><rect width="100" height="100" fill="${v.a}"/>${v.d.replace(/"B"/g, `"${v.b}"`)}</svg>`;
  }

  /* ---------- win effects ---------- */
  function burst(kind, colors) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'fx'; document.body.appendChild(cv);
    const W = (cv.width = innerWidth), H = (cv.height = innerHeight), x = cv.getContext('2d'), R = Math.random, P = [];
    const n = kind === 'fireworks' ? 150 : 110;
    for (let i = 0; i < n; i++) {
      const c = colors[i % colors.length];
      if (kind === 'fireworks') { const b = i % 5, a = R() * 6.28, s = 2 + R() * 5; P.push({ x: W * (0.15 + 0.175 * b), y: H * (0.22 + 0.1 * (b % 3)), vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.06, s: 3 + R() * 3, c, d: b * 14 }); }
      else if (kind === 'bubbles') P.push({ x: R() * W, y: H + R() * H * 0.5, vx: R() - 0.5, vy: -3 - R() * 4, g: 0, s: 5 + R() * 14, c, d: 0 });
      else P.push({ x: R() * W, y: -R() * H * 0.7, vx: (R() - 0.5) * 2, vy: kind === 'snow' ? 1.5 + R() * 2 : 3 + R() * 4, g: kind === 'snow' ? 0 : 0.05, s: 5 + R() * (kind === 'gumdrops' || kind === 'coins' ? 13 : 6), c, r: R() * 6, vr: (R() - 0.5) * 0.25, d: 0 });
    }
    let f = 0;
    (function step() {
      x.clearRect(0, 0, W, H); f++; x.globalAlpha = f > 130 ? Math.max(0, 1 - (f - 130) / 40) : 1;
      for (const p of P) {
        if (f < p.d) continue;
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.r = (p.r || 0) + (p.vr || 0);
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.beginPath();
        if (kind === 'sprinkles') { x.roundRect(-p.s, -2.5, p.s * 2, 5, 2.5); x.fill(); }
        else if (kind === 'gumdrops') { x.arc(0, 0, p.s * 0.6, 0, 7); x.fill(); }
        else if (kind === 'bubbles') { x.strokeStyle = p.c; x.lineWidth = 2; x.arc(0, 0, p.s, 0, 7); x.stroke(); }
        else if (kind === 'coins') { x.scale(Math.abs(Math.cos(p.r * 2)) + 0.1, 1); x.fillStyle = '#e0a52e'; x.arc(0, 0, p.s, 0, 7); x.fill(); x.strokeStyle = '#fff0b8'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, p.s * 0.65, 0, 7); x.stroke(); }
        else if (kind === 'stars') { for (let k = 0; k < 10; k++) { const q = k % 2 ? p.s * 0.45 : p.s, a = k * Math.PI / 5; x.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } x.fill(); }
        else if (kind === 'snow') { x.fillStyle = '#fff'; x.shadowColor = '#9bb'; x.shadowBlur = 2; x.arc(0, 0, p.s / 2.5, 0, 7); x.fill(); }
        else if (kind === 'fireworks') { x.arc(0, 0, p.s, 0, 7); x.fill(); }
        else { x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); }
        x.restore();
      }
      if (f < 170) requestAnimationFrame(step); else cv.remove();
    })();
  }

  return { cats, catNames, defaults, find, unlocked, how, look, avatar, burst };
})();
