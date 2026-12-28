/* Everything you can unlock, and the drawings for it. */
const Art = (() => {
  'use strict';
  const L = n => ({ lvl: n }), R = i => ({ rank: i }), A = id => ({ ach: id }), C = n => ({ cost: n });

  /* sky top, sky bottom, far hill, mid hill, near hill, page, card, ink, soft ink, rule, main, text on main, accent */
  const T = (id, name, get, dark, v) => ({ id, name, get, dark, v });
  const themes = [
    T('valley', 'Gumdrop Valley', L(1), 0, ['#8fd8f2', '#dff5f7', '#ffc2d4', '#ff8fb0', '#e8447a', '#fff3f6', '#ffffff', '#3b1226', '#7d5066', '#f6d3df', '#cf1f5c', '#ffffff', '#ffd23f']),
    T('mint', 'Mint Chip', L(3), 0, ['#bdeee0', '#f1fbf4', '#9ee0c6', '#5fc6a2', '#4a2c20', '#eefaf4', '#ffffff', '#2c1a12', '#5d6f63', '#cdebdc', '#0d7a58', '#ffffff', '#ff9e7a']),
    T('citrus', 'Citrus Slice', L(5), 0, ['#ffe27a', '#fff7d6', '#ffbf47', '#ff9226', '#e8590c', '#fffaea', '#ffffff', '#3d1d00', '#7c5a36', '#f7e2b0', '#c2410c', '#ffffff', '#9bd143']),
    T('licorice', 'Licorice Night', L(8), 1, ['#130f16', '#3a2136', '#4a2540', '#2c1a29', '#1b1219', '#151015', '#241a23', '#fdeef4', '#c2a5b4', '#3f2e3b', '#ff6f9f', '#2a0714', '#8be0c5']),
    T('berry', 'Blue Raspberry', L(12), 0, ['#3fb2ff', '#c4ecff', '#6cc4ff', '#1f7fe0', '#0b4aa8', '#eef7ff', '#ffffff', '#08244d', '#4c6a8f', '#cce3f8', '#0d5bc4', '#ffffff', '#ff5d8f']),
    T('cocoa', 'Cocoa Lounge', L(16), 1, ['#3b2016', '#8a5236', '#7a452c', '#532c1c', '#331a10', '#22130d', '#362018', '#fff1e3', '#cfb09b', '#553629', '#ffb36b', '#331704', '#ff8b94']),
    T('matcha', 'Matcha Garden', L(21), 0, ['#d9e8a8', '#f8f7dc', '#b7cf6f', '#86a83f', '#4f7326', '#f7f8e8', '#ffffff', '#22310f', '#607049', '#dfe7c0', '#466b1c', '#ffffff', '#f49fb6']),
    T('sherbet', 'Sherbet Sunset', L(27), 0, ['#ff8a5c', '#ffe0b8', '#ffa3a3', '#f0628a', '#a3265f', '#fff4ec', '#ffffff', '#45122c', '#855468', '#fbd8cb', '#b8285c', '#ffffff', '#ffc83d']),
    T('ice', 'Rock Candy Cave', L(34), 1, ['#06262e', '#1f7f8c', '#2ba3a8', '#15636e', '#0b3a44', '#071f26', '#0f323b', '#e6fbff', '#98c3cb', '#1f4b55', '#65e4dc', '#032b2b', '#ff9ccf']),
    T('gold', 'Butterscotch Gold', L(42), 1, ['#5a3a05', '#e0a52e', '#d1921f', '#8f5d0e', '#573706', '#241803', '#3a2908', '#fff6dc', '#d6bf8d', '#5c4415', '#ffcf4a', '#382400', '#ff8c6b']),
    T('neapol', 'Neapolitan', C(1200), 0, ['#fbe9d2', '#fff8ee', '#f7a8b8', '#f4dfc2', '#6b3a26', '#fff9f2', '#ffffff', '#3d1f14', '#84604f', '#f0dcca', '#a83250', '#ffffff', '#e9b872']),
    T('bubble', 'Bubblegum Arcade', C(1950), 1, ['#2b0b3f', '#d6409f', '#ff77c0', '#8a2585', '#431453', '#200a2c', '#371745', '#ffeefb', '#d4a9cf', '#56295f', '#ff8ad0', '#3a0628', '#74e8ff']),
    T('winter', 'Peppermint Frost', R(4), 0, ['#cfe9f5', '#ffffff', '#f3f7fa', '#dbe9f0', '#c8102e', '#f6fafc', '#ffffff', '#2b0b10', '#66737c', '#dce7ec', '#b80d28', '#ffffff', '#1f8a5b']),
    T('velvet', 'Red Velvet Suite', R(6), 1, ['#2c0409', '#a11427', '#8c1022', '#5d0815', '#36040b', '#1f0408', '#3a0a12', '#fff0e8', '#dcaaa4', '#5f1a24', '#ffd9b0', '#4a0a10', '#ff6d7e']),
    T('kingdom', 'Sugar Crown', R(8), 0, ['#ffd86b', '#fff7dc', '#ffffff', '#ffe9a8', '#d11f4f', '#fffbef', '#ffffff', '#3b0e1c', '#7e5a50', '#f5e4b4', '#a5123c', '#ffffff', '#ffc629']),
  ];

  /* Characters: shape, main colour, second colour, eyes */
  const V = (id, name, get, shape, a, b, eye) => ({ id, name, get, shape, a, b, eye });
  const avatars = [
    V('gus', 'Gus the Gumdrop', L(1), 'drop', '#e8447a', '#ffb3cb', 'dot'),
    V('lolly', 'Lolly', L(1), 'lolly', '#ff8a3d', '#ffe27a', 'happy'),
    V('minty', 'Minty', L(2), 'wrap', '#1fae84', '#c5f5e3', 'dot'),
    V('bean', 'Mr. Bean Counter', L(4), 'bean', '#1f7fe0', '#a8dcff', 'glasses'),
    V('barry', 'Chocolate Barry', L(7), 'bar', '#6b3a26', '#a5673f', 'sleepy'),
    V('glaze', 'Glaze', L(10), 'donut', '#ff77a8', '#d99a55', 'happy'),
    V('pop', 'Popsicle Pete', L(14), 'pop', '#e02f3f', '#ffd23f', 'cool'),
    V('mac', 'Mac Aron', L(19), 'mac', '#86a83f', '#e6f0c2', 'dot'),
    V('cone', 'Conrad', L(25), 'cone', '#f7a8b8', '#d99a55', 'happy'),
    V('bear', 'Gummy Bruno', L(31), 'bear', '#e02f3f', '#ff8b8b', 'dot'),
    V('cup', 'Queen Cupcake', L(38), 'cup', '#ff9ccf', '#3fb2c9', 'star'),
    V('king', 'King Gumdrop', L(48), 'drop', '#d1921f', '#ffe9a8', 'crown'),
    V('chalk', 'Chalky', A('fav25'), 'bar', '#f1efe8', '#c9c4b5', 'glasses'),
    V('dog', 'Alpha Pup', A('dog50'), 'bear', '#8a5236', '#e6bf95', 'cool'),
    V('ghost', 'Bitter Pill', A('beat'), 'bean', '#33313a', '#8b8796', 'sleepy'),
    V('flame', 'Hot Cinnamon', A('s8'), 'drop', '#d9290f', '#ffb21f', 'cool'),
    V('six', 'Six Flavor Sam', A('six'), 'lolly', '#0d7a58', '#ff8a3d', 'star'),
    V('ice', 'Frosty Pop', C(900), 'pop', '#3fb2ff', '#ffffff', 'happy'),
    V('disco', 'Disco Donut', C(1500), 'donut', '#74e8ff', '#ff5d8f', 'cool'),
    V('goldb', 'Golden Bruno', R(7), 'bear', '#e0a52e', '#fff0b8', 'crown'),
  ];

  const O = (id, name, get) => ({ id, name, get });
  const frames = [O('none', 'No frame', L(1)), O('candy', 'Candy stripe', L(6)), O('sprinkle', 'Sprinkles', L(11)), O('mint', 'Mint swirl', L(18)), O('rainbow', 'Rainbow sour', L(29)), O('gold', 'Gold foil', L(45)), O('fire', 'Red hot', A('s5')), O('lock', 'Vault door', A('lock25')), O('dash', 'Licorice stitch', C(600)), O('ice', 'Sugar crystal', R(5)), O('crown', 'Royal icing', R(7))];
  const titles = [O('rookie', 'Corner Store Rookie', L(1)), O('taster', 'Taste Tester', L(4)), O('scout', 'Spread Scout', L(9)), O('mixer', 'Line Mixer', L(15)), O('chef', 'Pastry Chef', L(22)), O('maker', 'Candy Maker', L(30)), O('oracle', 'Sugar Oracle', L(40)), O('legend', 'Living Legend', L(50)), O('dogs', 'Dog Walker', A('dog10')), O('chalk', 'Chalk Artist', A('fav25')), O('lock', 'The Locksmith', A('lock5')), O('hook', 'Captain Hook', A('hook')), O('giant', 'Giant Slayer', A('bigdog')), O('chef2', 'Perfect Baker', A('perfect5')), O('sour', 'Sour Puss', A('beat')), O('house', 'Beats the Field', A('house')), O('sharp', 'Certified Sharp', A('sharp')), O('combo', 'Variety Packer', A('combo4')), O('baron', 'Sugar Baron', R(7)), O('grand', 'Grand Confectioner', R(8))];
  const effects = [O('confetti', 'Confetti', L(1)), O('sprinkles', 'Sprinkle storm', L(7)), O('gumdrops', 'Gumdrop rain', L(13)), O('bubbles', 'Fizzy bubbles', L(20)), O('coins', 'Chocolate coins', L(33)), O('stars', 'Star shower', A('perfect3')), O('snow', 'Powdered sugar', C(750)), O('fireworks', 'Candy fireworks', C(1800))];
  const tickets = [O('plain', 'Plain paper', L(1)), O('stripe', 'Candy cane', L(8)), O('waffle', 'Waffle', L(17)), O('dots', 'Button candy', L(24)), O('foil', 'Gold foil', L(36)), O('neon', 'Neon sign', C(1050)), O('velvet', 'Velvet box', A('w50'))];
  const cats = { themes, avatars, frames, titles, effects, tickets };
  const catNames = { themes: 'Site themes', avatars: 'Characters', frames: 'Frames', titles: 'Titles', effects: 'Win effects', tickets: 'Ticket styles' };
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

  /* ---------- characters ---------- */
  const eyes = (k, y, ink) => {
    const e = (x, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/><circle cx="${x + 1.2}" cy="${y - 1.4}" r="1.3" fill="#fff"/>`;
    const smile = `<path d="M43 ${y + 8}q7 7 14 0" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
    const cheeks = `<g fill="#ff6f91" opacity=".45"><circle cx="35" cy="${y + 7}" r="3.6"/><circle cx="65" cy="${y + 7}" r="3.6"/></g>`;
    if (k === 'happy') return `<path d="M37 ${y + 1}q4-6 8 0M55 ${y + 1}q4-6 8 0" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>` + smile + cheeks;
    if (k === 'sleepy') return `<path d="M36 ${y}h9M55 ${y}h9" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/><path d="M45 ${y + 10}h10" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>` + cheeks;
    if (k === 'cool') return `<path d="M31 ${y - 4}h38v3q-1 8-9 8-7 0-8-7h-4q-1 7-8 7-8 0-9-8z" fill="${ink}"/><path d="M36 ${y - 1}l4 0M56 ${y - 1}l4 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>` + smile;
    if (k === 'glasses') return e(41, 3) + e(59, 3) + `<g fill="none" stroke="${ink}" stroke-width="2.2"><circle cx="41" cy="${y}" r="7"/><circle cx="59" cy="${y}" r="7"/><path d="M48 ${y}h4"/></g>` + smile;
    if (k === 'star') return [41, 59].map(x => `<path transform="translate(${x} ${y}) scale(.62)" d="M0-9l2.6 5.6 6.2.7-4.6 4.2 1.3 6L0 3.4-5.5 6.5l1.3-6-4.6-4.2 6.2-.7z" fill="${ink}"/>`).join('') + smile + cheeks;
    return e(41, 3.6) + e(59, 3.6) + smile + cheeks;
  };
  const crown = y => `<path d="M34 ${y}l-3-15 10 7 9-12 9 12 10-7-3 15z" fill="#ffcf3a" stroke="#b97a07" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="${y - 5}" r="2.4" fill="#d11f4f"/>`;
  let uid = 0;
  function avatar(id, size) {
    const v = find('avatars', id), a = v.a, b = v.b, k = 'av' + (++uid), dark = /^#(33|6b|8a|1f7|0d7)/.test(a), ink = dark ? '#fff8ee' : '#2b1018';
    const light = `<ellipse cx="37" cy="30" rx="5" ry="9" fill="#fff" opacity=".45" transform="rotate(25 37 30)"/>`;
    let s = '', y = 52, top = 20;
    const face = v.eye === 'crown' ? 'dot' : v.eye;
    switch (v.shape) {
      case 'drop': s = `<path d="M50 14c19 0 27 24 31 50 2 15-8 21-31 21s-33-6-31-21c4-26 12-50 31-50z" fill="${a}"/><path d="M19.5 62c-2 16 8 23 30.5 23s32.5-7 30.5-23c-5 9-15 12-30.5 12s-25.5-3-30.5-12z" fill="${b}" opacity=".55"/><g fill="#fff" opacity=".7">${[[30, 70], [42, 78], [56, 79], [69, 71], [62, 25], [70, 42], [28, 48]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.5"/>`).join('')}</g>` + light; top = 19; break;
      case 'lolly': s = `<rect x="46.5" y="70" width="7" height="27" rx="3" fill="#f6efe2"/><circle cx="50" cy="46" r="33" fill="${a}"/><clipPath id="${k}"><circle cx="50" cy="46" r="33"/></clipPath><g clip-path="url(#${k})" fill="${b}" opacity=".85">${[0, 60, 120, 180, 240, 300].map(r => `<path transform="rotate(${r} 50 46)" d="M50 46q6-20 26-26l6 14q-20 0-32 12z"/>`).join('')}</g><circle cx="50" cy="49" r="20" fill="${a}"/>`; y = 47; break;
      case 'wrap': s = `<path d="M24 50L4 32q8 10 3 18 5 8-3 18zM76 50l20-18q-8 10-3 18-5 8 3 18z" fill="${b}" stroke="${a}" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="50" r="30" fill="${a}"/><path d="M28 30q8 20 0 40M72 30q-8 20 0 40" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>`; y = 48; break;
      case 'bean': s = `<path d="M50 12c22 0 32 14 32 34 0 10-6 14-4 24 2 12-10 18-26 18-22 0-34-14-34-38 0-22 12-38 32-38z" fill="${a}"/><path d="M30 26c-8 10-8 28-2 38" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round" opacity=".8"/>`; y = 48; break;
      case 'bar': s = `<rect x="22" y="12" width="56" height="74" rx="8" fill="${a}"/><g fill="${b}" opacity=".6"><rect x="27" y="17" width="21" height="15" rx="3"/><rect x="52" y="17" width="21" height="15" rx="3"/></g><path d="M20 66l7 5 8-5 7 5 8-5 8 5 7-5 8 5 7-5v18q0 6-6 6H26q-6 0-6-6z" fill="#d11f4f"/><path d="M20 76h60" stroke="#ffd23f" stroke-width="3"/>`; y = 45; break;
      case 'donut': s = `<circle cx="50" cy="50" r="37" fill="${b}"/><path d="M50 16c20 0 34 14 34 32 0 7-5 5-8 10s-8 2-12 8-9 0-14 5-9-3-14-2-7-8-12-10-8-6-8-12c0-17 14-31 34-31z" fill="${a}"/><g stroke-width="3" stroke-linecap="round">${[[30, 30, '#fff'], [45, 22, '#ffd23f'], [62, 24, '#3fb2ff'], [74, 38, '#fff'], [24, 46, '#ffd23f'], [36, 24, '#3fb2ff'], [70, 30, '#ffd23f']].map((p, i) => `<path d="M${p[0]} ${p[1]}l${i % 2 ? 4 : 2} ${i % 2 ? 2 : 4}" stroke="${p[2]}"/>`).join('')}</g>`; y = 46; break;
      case 'pop': s = `<rect x="45" y="78" width="10" height="20" rx="4" fill="#e6c79a"/><path d="M26 36c0-16 10-26 24-26s24 10 24 26v42q0 5-5 5H31q-5 0-5-5z" fill="${a}"/><path d="M26 60h48v18q0 5-5 5H31q-5 0-5-5z" fill="${b}"/><rect x="33" y="22" width="5" height="22" rx="2.5" fill="#fff" opacity=".5"/>`; y = 44; break;
      case 'mac': s = `<path d="M16 44c0-20 14-30 34-30s34 10 34 30z" fill="${a}"/><path d="M14 44h72v5q-4 5-8 1-4 5-8 0-5 5-9 0-5 5-10 0-5 5-10 0-4 5-9 0-4 5-9 0-5 4-9-1z" fill="${a}" opacity=".85"/><rect x="18" y="52" width="64" height="9" rx="4" fill="${b}"/><path d="M14 62h72c0 16-12 24-36 24s-36-8-36-24z" fill="${a}"/>` + light; y = 34; break;
      case 'cone': s = `<path d="M28 52l22 46 22-46z" fill="${b}"/><path d="M34 62l24 20M41 76l10 8M66 62L42 82" stroke="#a86a2c" stroke-width="2" opacity=".6"/><path d="M50 10c20 0 30 14 30 30 0 8-4 14-8 14s-5 6-10 4-6 5-12 4-7-1-12-4-6 0-10-4-8-6-8-14c0-16 10-30 30-30z" fill="${a}"/>` + light; y = 39; break;
      case 'bear': s = `<g fill="${a}"><circle cx="29" cy="22" r="11"/><circle cx="71" cy="22" r="11"/><ellipse cx="50" cy="42" rx="31" ry="28"/><ellipse cx="50" cy="76" rx="25" ry="18"/><circle cx="24" cy="72" r="8"/><circle cx="76" cy="72" r="8"/></g><g fill="${b}" opacity=".7"><circle cx="29" cy="22" r="5"/><circle cx="71" cy="22" r="5"/><ellipse cx="50" cy="78" rx="14" ry="11"/><ellipse cx="50" cy="51" rx="13" ry="9"/></g>`; y = 42; top = 18; break;
      case 'cup': s = `<path d="M24 58h52l-7 32q-1 4-5 4H36q-4 0-5-4z" fill="${b}"/><path d="M36 60l4 33M50 60v34M64 60l-4 33" stroke="#fff" stroke-width="2.5" opacity=".5"/><path d="M50 12c6 0 7 8 14 10s6 9 11 13 10 8 8 16-9 9-33 9-31-1-33-9 3-12 8-16 4-11 11-13 8-10 14-10z" fill="${a}"/><circle cx="50" cy="12" r="6" fill="#d11f4f"/>`; y = 40; break;
    }
    return `<svg class="av" viewBox="0 -8 100 108" width="${size || 64}" height="${size || 64}" role="img" aria-label="${v.name}">${s}${eyes(face, y, ink)}${v.eye === 'crown' ? crown(top) : ''}</svg>`;
  }

  /* ---------- the landscape behind the header ---------- */
  const lolly = (x, y, r, c1, c2, h) => `<rect x="${x - r * 0.09}" y="${y}" width="${r * 0.18}" height="${h}" fill="#fff" opacity=".9"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c1}"/><path d="M${x} ${y}m0 ${-r * 0.72}a${r * 0.72} ${r * 0.72} 0 1 1 ${-r * 0.72} ${r * 0.72}a${r * 0.5} ${r * 0.5} 0 1 1 ${r * 0.5} ${r * 0.5}a${r * 0.28} ${r * 0.28} 0 1 1 ${r * 0.28} ${-r * 0.28}" fill="none" stroke="${c2}" stroke-width="${r * 0.17}" stroke-linecap="round"/>`;
  const gum = (x, y, w, c) => `<path d="M${x} ${y}c0-${w * 0.9} ${w * 0.22}-${w * 1.15} ${w * 0.5}-${w * 1.15}s${w * 0.5} ${w * 0.25} ${w * 0.5} ${w * 1.15}z" fill="${c}"/><path d="M${x + w * 0.24} ${y - w * 0.85}q-${w * 0.1} ${w * 0.2}-${w * 0.1} ${w * 0.42}" stroke="#fff" stroke-width="${w * 0.09}" stroke-linecap="round" fill="none" opacity=".6"/>`;
  function scene(id) {
    const t = find('themes', id), v = t.v, g = 'sky-' + id;
    return `<svg class="scene" viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v[0]}"/><stop offset="1" stop-color="${v[1]}"/></linearGradient></defs>
<rect width="400" height="230" fill="url(#${g})"/>
${t.dark ? `<g fill="${v[7]}" opacity=".75">${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 83 + 17) % 400}" cy="${(i * 37 + 9) % 105}" r="${0.7 + (i % 3) * 0.5}"/>`).join('')}</g><circle cx="322" cy="48" r="20" fill="${v[12]}"/><circle cx="331" cy="43" r="17" fill="${v[0]}"/>` : `<circle cx="328" cy="46" r="24" fill="${v[12]}"/><g fill="#fff" opacity=".85"><path d="M56 60a13 13 0 0 1 23-8 17 17 0 0 1 32 5 11 11 0 0 1 3 22H60a10 10 0 0 1-4-19z"/><path d="M214 40a9 9 0 0 1 16-5 12 12 0 0 1 22 4 8 8 0 0 1 2 15h-38a7 7 0 0 1-2-14z"/></g>`}
<path d="M0 150q50-52 110-24t104-14 92 6 94-20v132H0z" fill="${v[2]}"/>
${gum(238, 137, 30, v[4])}${gum(262, 139, 22, v[12])}${lolly(362, 96, 19, v[10], v[6], 48)}
<path d="M0 178q70-44 150-16t140-12 110 4v76H0z" fill="${v[3]}"/>
${lolly(38, 116, 25, v[12], v[10], 62)}${lolly(78, 140, 15, v[6], v[10], 40)}
<path d="M0 206q90-34 190-12t210-16v52H0z" fill="${v[4]}"/>
<path d="M150 230q60-14 40-24t54-20" fill="none" stroke="${v[12]}" stroke-width="11" stroke-linecap="round" stroke-dasharray="13 15"/>
${gum(300, 199, 40, v[10])}${gum(334, 202, 30, v[6])}
</svg>`;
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
        else if (kind === 'gumdrops') { x.moveTo(-p.s, p.s * 0.8); x.bezierCurveTo(-p.s, -p.s, -p.s * 0.4, -p.s * 1.3, 0, -p.s * 1.3); x.bezierCurveTo(p.s * 0.4, -p.s * 1.3, p.s, -p.s, p.s, p.s * 0.8); x.fill(); }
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

  return { cats, catNames, defaults, find, unlocked, how, avatar, scene, burst };
})();
