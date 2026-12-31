# Free Fun Picks

Live at https://tlamb93.github.io/Freefunpicks/

A pick'em game against the spread, the over/under and the money line for the NFL, college football, NBA, college basketball, NHL, MLB, Premier League, Serie A, La Liga and MLS. Points, levels, ranks and unlockable themes, plus a daily salary-cap lineup and a card collection. No money.

- Plain HTML, CSS and JavaScript. No build step, no server, no accounts.
- Lines and scores load in the browser from ESPN's public scoreboard feed.
- Picks are saved in the browser (`localStorage`), with a one-tap backup file and restore on the Me tab.
- Points and coins from picks are replayed from your settled picks, so they always match the record.

| File | What it does |
| --- | --- |
| `js/engine.js` | Grading, points, ranks, quests, stats and the insight finder. No DOM, so it runs in Node. |
| `js/data.js` | Reads games, spreads and scores |
| `js/art.js` | Themes, emblems, frames, titles, effects and card styles |
| `js/players.js` | Player season stats, box scores and the shared fantasy scoring |
| `js/teams.js` | Team colors and logos for cards. Rebuild each season with `node tools/teams.js` |
| `js/lineup.js`, `js/lineup-ui.js` | Daily lineup: rules, then screen |
| `js/board.js` | The scoreboard of picks |
| `js/scores.js` | The Scores tab: every live and finished game |
| `js/flags.js` | Country names to flags, for card badges |
| `js/cards.js`, `js/cards-ui.js` | Cards: packs, squad, chemistry, earnings and trade-ins, then screen |
| `js/field.js` | Where each sport's squad lines up, and the field drawings |
| `js/app.js` | The other screens |
| `js/sample.js` | A made-up season for exploring the stats |

Run the tests with `node --test tests/*.test.js`. To run the app, serve this folder with any static server.
