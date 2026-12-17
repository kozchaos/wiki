# The council

A site for the R4s and R5, in `staff/`. It started as a copy of the council in `wagnermsc2014-ux/wiki` (commit 3ef6f87). That site is separate and keeps its own login.

## Branch

Council work goes on the `council` branch, cut from `dev`. It does not merge into `dev` until these are ready, because `dev` is what ships next:

1. Member table
2. Alliance Duel
3. Ship Captain Rotation
4. Updates to the existing pages (remove empty sections, take out infractions)

The content rules in `CONTRIBUTING.md` (no names, rankings or member data) are for the wiki pages in `pages/`. They don't apply to `staff/`.

## Passphrase

One shared passphrase opens the council. It keeps casual visitors out and is not security: the repo is public, so anyone can read the data files.

To set it:

1. Open `tools/set-passphrase.html` in a browser. It works from the file, with nothing installed.
2. Type the new passphrase twice and copy the result.
3. Paste it over everything in `staff/gate.json` and commit that file.

Only a salt and hash are saved. Changing it signs everyone out. Change it when an officer leaves.

## Pages

`staff/app.js` holds the passphrase screen, the menu and the list of pages. Each page has its own file: `dashboard.js`, `members.js`, `duel.js`, `goldmine.js`, `captains.js`. `table.js` is the one table they all use: search, filters, sorting, and the line above it with the date. `data.js` loads the data files. Texts are in `i18n.js`, in English, Spanish and Portuguese. There is nothing to build or install.

The menu shows sections, set in `SECTIONS` in `app.js`. A section with more than one page shows them as tabs beside its title, so a new event adds a tab and the menu stays short.

Controls come in three levels, and each level has its own look. Keep them apart:

1. **Main menu**: the solid purple bar under the banner (`app.js`).
2. **Tabs**: underlined text beside the section title, for its pages or views (`KozData.tabs`).
3. **Table controls**: small outlined buttons above the table. A filter is a dropdown that names itself, such as "Rank: All" (`KozData.dropdown`), so another filter is one more entry in the table's `filters` list. A choice between two or three is a small switch (`KozData.switcher`).

Every page starts with the same two rows, title then table controls, so nothing jumps between pages. Optional columns are added from "+ Columns" at the right end of the table header. Use our own dropdown, not the browser's `select`, which shows its own colors.

The banner copies the size and layout of the wiki's banner in `template.html`; change them together.

The low activity counts on the dashboard link to lists such as `#/members/offline-2` and `#/duel/no-points-tue`. The rules are `LOW` in `members.js` and `noPoints` in `duel.js`.

Infractions, member profiles and CSV imports were taken out for now. They stored data only in each officer's browser. The last version with them is commit `8c36723`.

## Data files

Each data set has a folder in `staff/data/`, with one file per capture and an `index.json` that lists them:

```
staff/data/members/index.json
staff/data/members/2026-12-13.json
```

- A new capture is a new file. Never overwrite an old one: comparisons read the earlier files.
- Every file needs `capturedAt`. Use a full time with its offset, such as `2026-12-15T22:01:00-07:00`. Use a plain date only when the time wasn't recorded.
- The newest capture is shown, with its date on the page. Every table and card must show when its data was updated (`KozData.updated`), in the same place on every page.
- `null` means not captured. It is not the same as zero.
- `lastLogin` keeps the game's own text (`Online`, `11m ago`, `5h ago`, `2d ago`). It is relative to `capturedAt`.

The tests check all of this.

### Alliance Duel

`staff/data/duel/` has one file per capture, named `<Monday of the week>_<capture time>.json`.

- The game resets at 5 PM Mountain Time (midnight UTC). A Duel day closes then, and the next one opens.
- `days` marks Monday to Saturday as `final`, `open` or `none`. Only final days count toward averages, and toward tiers unless the reader says otherwise.
- In a player's `days`, `null` means not in the alliance that day. `0` means in the alliance with no points.
- `total` must equal the sum of the days. Read the weekly ranking last and use it to check every player.
- Only the current week shows in the game.

### Other sets

- `rankings`: power, kills and weekly donations from the in-game Rankings page. The member table takes power from here and everything else from `members`, so each field has one source. Donations are a running total that resets Sundays at 5 PM MT; `donationsFinal` is true only when the week had closed.
- `goldmine`: battle results. `at` is the server time the game shows, which is when the battle ends. All captures are merged, because the game may keep only the latest battles.
- `goldmine-groups`: who was picked for each group before a battle.
- `captains`: Cargo Ship captain appointments from the Alliance Log. All captures are merged.
- `vanguard`: one file per Vanguard Marshal run, named `<run date>_<capture time>.json`, with `run` as the Mountain Time date. Read it from the Alliance Rewards mail, which lists everyone ranked; the event's Rewards page stops at 20. The game rounds damage (2.76G is 2,760,000,000). `totalDamage` is the total the Rewards page shows, or `null` when it wasn't captured. `difficulty` and `startedAt` come from the Alliance Log. `mvpAttacks` is the first-place member's attack count, the only one shown.
- A Duel week can have no opponent points (the week of Dec 7 came from a KOZ-only report). The page says so.

### Calculated fields

Keep anything worked out from the data, such as the activity tier, out of the data files. Work it out in the page, show the rule next to the result, and let the reader change it where that helps. The starting tier rule in `staff/duel.js` came from REAP and is not agreed for KOZ.

## Run it

```
node tests/regression.cjs
python3 -m http.server
```

Then open `http://localhost:8000/staff/`.
