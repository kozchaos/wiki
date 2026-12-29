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

The sign-in form has a hidden user name, "KOZ Council", because browsers save a password under one. Don't change it: officers would get a second saved entry. After a wrong passphrase the form stays, and after the right one it goes and the address is set again, which is how a browser knows what to save.

Only a salt and hash are saved. Changing it signs everyone out. Change it when an officer leaves.

## Pages

`staff/app.js` holds the passphrase screen, the menu and the list of pages. Each page has its own file: `dashboard.js`, `insights.js`, `members.js`, `duel.js`, `goldmine.js`, `vanguard.js`, `worldboss.js`, `captains.js` (with `rotation.js`, which reads the rotation sheet). They are built from `ui.js` (banner, menu, tabs, dropdowns, badges, cards), `grid.js` (the table, its pop-ups, the page's search and the line above a table) and `fields.js` (what is known about each member, as columns any table can show). No page uses `table.js`, the older table, any more; it can be removed. `data.js` loads the data files. Texts are in `i18n.js`, in English, Spanish and Portuguese. There is nothing to build or install.

The menu shows sections, set in `SECTIONS` in `app.js`. Every page starts with its section's pages as tabs, so a new event adds a tab and the menu stays short.

The banner copies the size and layout of the wiki's banner in `template.html`; change them together.

The dashboard (`dashboard.js`) has four sections: Alliance Stats, Insights, Events & Performance and Recurring. Each folds, and the browser remembers it. A part whose data can't be loaded is left out. What it works out:

- Big movers (`notable`): a first time in the top 5, top 3 or 1st, a rank well above their usual, or a first time in a boss's top 100. These are starting rules, not a definition, and each row says its reason.
- Insights (`counts` in `insights.js`): how many members each insight lists, by the marks the Insights page opens with, and only the group to look into. The line above them is the summary's own sentence (`sentence`). `#/insights/vm` opens the page at that list.
- Captain turns: `OFTEN` in `captains.js` is how many turns count as many. "Never scheduled" (`never` in `gaps`) is an R2 or R3 with castle 20 or higher who has had no turn and has no date in the rotation sheet.

Insights (`insights.js`) is worked out from the captures each time it opens, so new data needs no change there. The marks at the top of the file are starting values. What it works out:

- Member participation summary (`lookInto`): low in all three of Duel, Vanguard Marshal and donations, or in two. Low means being in Low Duel days, Missed VMs or the lower group of Donations. Last login is shown and not counted.
- Low Duel days (`lowDuel`): under 2.5M on 3 or more finished days of a week. The page can change the week and both marks.
- Missed VMs (`missed`): 5 or more of the last 10. Someone who joined during those 10 is listed from half of theirs.
- Donations (`donations`): under 60% of the middle member, or 1.5 times and up. It uses the newest reading from day 6 or 7 of a donation week and leaves out anyone who joined after the week opened.
- Duel for their size (`weight`): half or less, or double or more, of the middle score of the 10 members closest in power. Power is the middle of the week's last three readings from Monday to Friday, before soldiers are lost on Saturday.
- Duel week over week (`usual`): Monday to Friday against the member's own average over up to 4 earlier weeks.
- Contributing, never captain (`never`): `gaps` in `captains.js`, in the top half in the Duel and not in Missed VMs.

Apart from Low Duel days, the Duel lists use the newest week with Monday to Friday finished.

It links to lists such as `#/captains/never-scheduled` and `#/insights/duel`. Other addresses that open a filtered list are `#/members/offline-3`, `#/members/offline-2` and `#/duel/no-points-tue`. The rules are `LOW` in `members.js`, `noPoints` in `duel.js` and `gaps` in `captains.js`. `LISTS` in `members.js` names the filter that shows the same people.

Infractions, member profiles and CSV imports were taken out for now. They stored data only in each officer's browser. The last version with them is commit `8c36723`.

## Design

- `staff/tokens.css` holds every color, text size, space, corner and shadow, each with a note on what it is for. `app.css` uses only those names. To change a value, change it there.
- `docs/design/README.md` has the rules: the three levels of controls, layout, color, type, wording, and what was tried and dropped.
- `docs/design/components/` has a guide and a live example for each component. The tests build the design system from them, so one that no longer fits the code fails.
- The tests fail if `app.css` sets its own color, text size or corner, if a value has no note, or if a page makes its own badge, card or tabs.

The "KOZ Council" design system in Daniel's Claude account is built from these files, so Claude Design can use the same colors, type and components. The repo is the master. Don't edit the design system by hand. After a design change here is approved:

1. Run `node tools/build-design-system.cjs <folder> /_blob/<id of the crest in the design system>`.
2. Publish the files it writes to the design system. Its `project/design-system.json` is kept there, and only `lastChange` is updated.

## Data files

Each data set has a folder in `staff/data/`, with one file per capture and an `index.json` that lists them:

```
staff/data/members/index.json
staff/data/members/2026-12-13.json
```

- A new capture is a new file. Never overwrite an old one: comparisons read the earlier files.
- Every file needs `capturedAt`. Use a full time with its offset, such as `2026-12-15T22:01:00-07:00`. Use a plain date only when the time wasn't recorded.
- The newest capture is shown, with its date on the page. Every page and card must show when its data was captured (`KozGrid.line`, or `KozUI.updated` in a card), in the same place on every page.
- `null` means not captured. It is not the same as zero.
- `lastLogin` keeps the game's own text (`Online`, `11m ago`, `5h ago`, `2d ago`). It is relative to `capturedAt`.

The tests check all of this.

### Alliance Duel

`staff/data/duel/` has one file per capture, named `<Monday of the week>_<capture time>.json`.

- The game resets at 5 PM Mountain Time (midnight UTC). A Duel day closes then, and the next one opens.
- `days` marks Monday to Saturday as `final`, `open` or `none`. Only final days count toward averages, tiers and the week's score.
- In a player's `days`, `null` means not in the alliance that day. `0` means in the alliance with no points.
- `total` must equal the sum of the days. Read the weekly ranking last and use it to check every player.
- Only the current week shows in the game.
- The page adds up the week's score from the day totals: Monday is worth 1, Tuesday to Friday 2, Saturday 4 (`WORTH` in `duel.js`). It shows only when every closed day is on file for both alliances.
- The council loads the newest capture of every week when it opens. The week list names each opponent, and tiers run across weeks.

### Other sets

- `rankings`: power, kills and weekly donations from the in-game Rankings page. The member table takes power from here and everything else from `members`, so each field has one source. Donations are a running total that resets Sundays at 5 PM MT; `donationsFinal` is true only when the week had closed.
- `goldmine`: battle results. `at` is the server time the game shows, which is when the battle ends. All captures are merged, because the game may keep only the latest battles.
- `goldmine-points`: one file per battle, named by capture time, with the points of each KOZ player from the results mail. `at` and `group` match the battle in `goldmine`. `highest` is the mail's Battle Status rows, on file and not shown. `picked` and `alternates` are the names set before the battle, from the "participants" mail each group gets the day before (Dec 11 is from `goldmine-groups`); leave both out when they aren't known. The page marks an alternate who played with "(alt)".
- `goldmine-groups`: who was picked for each group before a battle.
- `captains`: Cargo Ship captain appointments from the Alliance Log. All captures are merged.
- `captain-schedule`: the leaders' planned captains, one `{ date, name }` per turn, dates in Mountain Time. It is a plan and not from the game. `sheet.json` is a copy of the rotation sheet (below), shown only when the sheet can't be read. Every build saves a new one with `node tools/save-rotation.cjs _site/staff`; if the sheet can't be read then, the copy in the repo goes out. Run it with `staff` to update the repo's. `2026-12-14.json` is the schedule from before the sheet.
- `vanguard`: one file per Vanguard Marshal run, named `<run date>_<capture time>.json`, with `run` as the Mountain Time date. Read it from the Alliance Rewards mail, which lists everyone ranked; the event's Rewards page stops at 20. The game rounds damage (2.76G is 2,760,000,000). `totalDamage` is the total the Rewards page shows, or `null` when it wasn't captured. `difficulty` and `startedAt` come from the Alliance Log. `mvpAttacks` is the first-place member's attack count, the only one shown. `rewardStage` is the Alliance Reward Stage from the event page, on file since Dec 22 and not shown yet.
- `membership`: when each member joined and who has left, as server days (they start at 5 PM Mountain Time). Join dates come from the days shown under Manage on the Member List, counted back from the server day; exits come from the Alliance Log, which starts Dec 11, 2026. `past` holds people who left, `earlier` the exit of someone who came back, and `null` means not known (`leftBy` is the day someone had left by, when the exit itself is from before the log).
- `world-boss`: one file per World Boss event, named `<event date>_<capture time>.json`, with `run` as the Mountain Time date and `event` as the boss's name. Read it from the event's Rankings, which list only the top 100 players of both kingdoms with exact damage. Keep everyone listed, not only KOZ. `kingdoms` holds each kingdom's total from the event page, rounded by the game, and has one entry when the event had no opponent. The page makes a tab for every boss on file, and events are only compared with others of the same boss.
- A Duel week can have no opponent points (the week of Dec 7 came from a KOZ-only report). The page says so.

### The captain rotation sheet

Officers keep the planned captains in a Google Sheet, so a change needs no release. `staff/rotation.js` reads it when the council opens, and again whenever someone opens the Captain's Log or comes back to it from another tab or window. It reads without a Google sign-in, so the sheet must stay viewable by anyone with the link. Who can edit it is set in the sheet's Share settings.

- The first tab has one row per day: Date (`2026-12-22`), Day, Captain, Check. The dates are filled in ahead, and only Captain is unlocked. Add rows before the dates run out.
- The page needs the headings Date and Captain, and dates in that format. Otherwise it shows the last copy this browser read or the `captain-schedule` copy, whichever is newer, and says when that copy is from. A row whose date is missing, wrong or listed twice is skipped, and the page says how many were.
- A weekend day left empty shows "To be decided". The Duel leader's name is not filled in.
- Any name is accepted. One that isn't on the newest member list gets a note.
- The game's log wins: the sheet is ignored for a day the log has. For days since the log was last read, the sheet's captain shows as not in the log yet, and doesn't count as a turn.
- "Update rotation" above the schedule links to the sheet, and the i beside it explains how to update it. Change its texts (`captains.help...` in `staff/i18n.js`) when the way it works changes.
- The Members tab feeds the dropdown. Update it with each member capture.

### Calculated fields

Keep anything worked out from the data, such as the activity tier, out of the data files. Work it out in the page and say under the table what it is based on. The tier uses each member's last 6 finished Duel days (`fields.js`) and `RULE` in `duel.js`. That rule is a placeholder until KOZ agrees its own.

## Run it

```
node tests/regression.cjs
python3 -m http.server
```

Then open `http://localhost:8000/staff/`.
