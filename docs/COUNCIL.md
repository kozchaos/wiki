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

To set it, run `node tools/set-passphrase.cjs` and commit `staff/gate.json`. Only a salt and hash are saved. Changing it signs everyone out. Change it when an officer leaves.

While the council is in preview the passphrase is `council-preview`. **Set a real one before launch.**

## Data files

Each data set has a folder in `staff/data/`, with one file per capture and an `index.json` that lists them:

```
staff/data/members/index.json
staff/data/members/2026-12-13.json
```

- A new capture is a new file. Never overwrite an old one: comparisons read the earlier files.
- Every file needs `capturedAt`. Use a full time with its offset, such as `2026-12-15T22:01:00-07:00`. Use a plain date only when the time wasn't recorded.
- The newest capture is shown, with its date on the page. Every table or report must show a "Last updated" line (`KozData.stamp`).
- `null` means not captured. It is not the same as zero.
- `lastLogin` keeps the game's own text (`Online`, `11m ago`, `5h ago`, `2d ago`). It is relative to `capturedAt`.

The tests check all of this.

## Run it

```
npm ci && npm run build:ui
node tests/regression.cjs
python3 -m http.server
```

Then open `http://localhost:8000/staff/`.
