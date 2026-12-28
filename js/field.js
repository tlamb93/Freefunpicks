/* Field: where each sport's squad lines up, which spots sit next to each other, and the drawing under them.
   Positions are percentages of the field, seen from above. No DOM, so it runs in Node for tests. */
const Field = (() => {
  'use strict';
  const TEAM = { id: 'TEAM', name: 'Team card', team: 1 };
  /* [label, across, down, positions that can play there] */
  const football = { ratio: 1.24, card: 21, spots: [['WR', 13, 14, /^WR$/], ['WR', 38, 14, /^WR$/], ['TE', 62, 14, /^TE$/], ['WR', 87, 14, /^WR$/], ['QB', 50, 56, /^QB$/], ['RB', 24, 84, /^(RB|FB|HB)$/], ['FLEX', 76, 84, /^(?!QB$)/]], next: [[0, 1], [1, 2], [2, 3], [4, 0], [4, 1], [4, 2], [4, 3], [4, 5], [4, 6], [5, 6]] };
  /* The NFL has defenders too, lined up across from the offense. Offense first, so older squads keep their spots. */
  const DL = /^(DE|DT|NT|DL|EDGE)$/, LB = /^(LB|OLB|ILB|MLB)$/, CB = /^(CB|DB)$/, SF = /^(S|FS|SS|DB)$/;
  const nfl = { ratio: 1.98, card: 18.5, spots: [['WR', 11, 57, /^WR$/], ['WR', 37, 57, /^WR$/], ['TE', 63, 57, /^TE$/], ['WR', 89, 57, /^WR$/], ['QB', 50, 74.5, /^QB$/], ['RB', 24, 91, /^(RB|FB|HB)$/], ['FLEX', 76, 91, /^(?!(QB|DE|DT|NT|DL|EDGE|LB|OLB|ILB|MLB|CB|S|FS|SS|DB)$)/],
    ['DL', 17, 40, DL], ['DL', 39, 40, DL], ['DL', 61, 40, DL], ['DL', 83, 40, DL], ['LB', 30, 24.5, LB], ['LB', 50, 24.5, LB], ['LB', 70, 24.5, LB], ['CB', 10.5, 21, CB], ['CB', 89.5, 21, CB], ['S', 35, 8.5, SF], ['S', 65, 8.5, SF]],
    next: football.next.concat([[7, 8], [8, 9], [9, 10], [7, 11], [8, 11], [8, 12], [9, 12], [9, 13], [10, 13], [11, 12], [12, 13], [11, 14], [13, 15], [11, 16], [12, 16], [12, 17], [13, 17], [14, 16], [15, 17], [16, 17]]) };
  const hoops = { ratio: 1.05, card: 21, spots: [['C', 50, 20, /^(C|F)$/], ['F', 14, 40, /^(F|C)$/], ['F', 86, 40, /^(F|C)$/], ['G', 30, 80, /^G$/], ['G', 70, 80, /^G$/]], next: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 3], [2, 4], [3, 4]] };
  const FORM = {
    nfl, cfb: football, nba: hoops, cbb: hoops,
    nhl: { ratio: 1.2, card: 21, spots: [['LW', 16, 16, /^(LW|RW|F)$/], ['C', 50, 16, /^C$/], ['RW', 84, 16, /^(RW|LW|F)$/], ['D', 27, 50, /^D$/], ['D', 73, 50, /^D$/], ['G', 50, 83, /^G$/]], next: [[0, 1], [1, 2], [0, 3], [2, 4], [1, 3], [1, 4], [3, 4], [3, 5], [4, 5]] },
    mlb: { ratio: 1.2, card: 18.5, spots: [['LF', 12, 25, /^(LF|CF|RF|OF)$/], ['CF', 50, 13, /^(LF|CF|RF|OF)$/], ['RF', 88, 25, /^(LF|CF|RF|OF)$/], ['SS', 36, 41, /^(SS|IF)$/], ['2B', 64, 41, /^(2B|IF)$/], ['3B', 13, 59, /^(3B|IF)$/], ['1B', 87, 59, /^(1B|IF)$/], ['C', 50, 86, /^C$/], ['DH', 84, 87, /./]], next: [[0, 1], [1, 2], [0, 5], [2, 6], [1, 3], [1, 4], [3, 4], [3, 5], [4, 6], [5, 7], [6, 7], [7, 8]] },
    soccer: { ratio: 1.42, card: 18.5, spots: [['F', 17, 12, /^F$/], ['F', 50, 11, /^F$/], ['F', 83, 12, /^F$/], ['M', 23, 37, /^M$/], ['M', 50, 39, /^M$/], ['M', 77, 37, /^M$/], ['D', 11, 63, /^D$/], ['D', 37, 65, /^D$/], ['D', 63, 65, /^D$/], ['D', 89, 63, /^D$/], ['G', 50, 89, /^G$/]], next: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [5, 9], [4, 7], [4, 8], [6, 7], [7, 8], [8, 9], [7, 10], [8, 10]] },
  };
  /* The last spot in every squad is on the sideline, for a team card. */
  const spots = sport => FORM[sport].spots.map(([name, x, y, fit]) => ({ name, x, y, fit })).concat(TEAM);
  const fits = (spot, c) => (spot.team ? !!c.team : !c.team && spot.fit.test(c.pos));

  /* Seats cards in order, moving earlier ones between spots they can play when that makes room. */
  function seat(sport, cards) {
    const sp = spots(sport), at = sp.map(() => null);
    const place = (c, seen) => { for (let i = 0; i < sp.length; i++) if (!seen.has(i) && fits(sp[i], c)) { seen.add(i); if (!at[i] || place(at[i], seen)) { at[i] = c; return true; } } return false; };
    for (const c of cards) place(c, new Set());
    return at;
  }
  /* Reads a saved squad. One that already lines up stays as it is; anything else is seated again. */
  function arrange(sport, saved, find) {
    const sp = spots(sport), list = (Array.isArray(saved) ? saved : []).map(k => (k && find(k)) || null);
    if (list.length === sp.length && list.every((c, i) => !c || (fits(sp[i], c) && list.indexOf(c) === i))) return list;
    return seat(sport, [...new Set(list.filter(Boolean))]);
  }

  /* ---------- the drawing: 100 wide, ratio * 100 tall ---------- */
  function turf(sport) {
    const H = FORM[sport].ratio * 100, y = p => (p * H) / 100;
    if (sport === 'nfl') return Array.from({ length: 11 }, (_, i) => { const v = y(1.8 + i * 9.34); return `<path d="M0 ${v}H100"/>${[8, 33, 67, 92].map(x => `<path d="M${x} ${v + 5}v1.6M${x} ${v + 11}v1.6"/>`).join('')}`; }).join('') + `<path class="b" d="M0 ${y(48.5)}H100"/>`;
    if (FORM[sport] === football) return Array.from({ length: 9 }, (_, i) => { const v = y(4 + i * 11.5); return `<path d="M0 ${v}H100"/>${[8, 33, 67, 92].map(x => `<path d="M${x} ${v + 3}v1.6M${x} ${v + 7}v1.6"/>`).join('')}`; }).join('') + `<path class="b" d="M0 ${y(38.5)}H100"/>` + [34, 42, 50, 58, 66].map(x => `<circle class="f" cx="${x}" cy="${y(38.5) + 2.6}" r="2"/>`).join('');
    if (FORM[sport] === hoops) return `<path class="z" d="M34 0h32v${y(40)}H34z"/><path d="M34 0v${y(40)}h32V0M38 ${y(40)}a12 12 0 0 0 24 0M7 0v${y(16)}C7 ${y(74)} 93 ${y(74)} 93 ${y(16)}V0M0 ${H - 0.5}H100M36 ${H}a14 14 0 0 1 28 0M43 4h14"/><circle cx="50" cy="7" r="2.4"/>`;
    if (sport === 'nhl') return `<path class="r" d="M0 ${y(50)}H100"/><path class="u" d="M0 ${y(33)}H100M0 ${y(67)}H100"/><circle class="u" cx="50" cy="${y(50)}" r="13"/><path class="r" d="M0 ${y(94)}H100"/><path class="k" d="M43 ${y(94)}a7 7 0 0 1 14 0z"/>${[[22, 82], [78, 82], [22, 14], [78, 14]].map(([a, b]) => `<circle class="r" cx="${a}" cy="${y(b)}" r="11"/>`).join('')}`;
    if (sport === 'mlb') return `<path class="d" d="M50 ${y(92)}L12 ${y(60)}Q50 ${y(16)} 88 ${y(60)}z"/><path class="g" d="M50 ${y(82)}L25 ${y(60)}L50 ${y(39)}L75 ${y(60)}z"/><path d="M50 ${y(88)}L0 ${y(45)}M50 ${y(88)}L100 ${y(45)}M0 ${y(16)}Q50 ${y(-9)} 100 ${y(16)}"/><circle class="d" cx="50" cy="${y(62)}" r="4.5"/>`;
    return `${[0, 2, 4, 6].map(i => `<path class="z" d="M0 ${y(i * 12.5)}H100V${y(i * 12.5 + 12.5)}H0z"/>`).join('')}<path d="M3 3H97V${H - 3}H3zM3 ${y(50)}H97M24 3v18h52V3M38 3v8h24V3M24 ${H - 3}v-18h52v18M38 ${H - 3}v-8h24v8"/><circle cx="50" cy="${y(50)}" r="13"/>`;
  }
  return { FORM, spots, fits, seat, arrange, turf };
})();
if (typeof module === 'object') module.exports = Field;
