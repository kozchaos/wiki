The KOZ Council is a leadership site for the R4s and R5 of [KOZ] Chaos in Top Lords. It shows member, event and captain data so leaders can decide together. It should feel like the wiki's sibling: the same banner and crest, with warmer, quieter pages made for reading tables.

## Principles

1. **Tables come first.** Give them the full page width and keep everything around them quiet.
2. **Say how old the data is.** Every table and card shows when its data was captured, in the same place each time.
3. **Show what level a control is.** Main menu, page tabs and filters never share a look.
4. **Nothing jumps.** Title, controls and table start at the same height on every page.
5. **Color means something.** Purple is for where you are and what you chose. Gold asks for a look. Green and red are only for winning and losing.

## Controls come in three levels

| Level | Use it for | Look | Component |
| --- | --- | --- | --- |
| 1. Main menu | Sections of the site | Solid `menu` bar under the banner, `menu-on` fill and a `gold` bar on the current item | MainMenu |
| 2. Tabs | Pages or views of one section | Plain text beside the page title, underlined in `accent` when current | Tabs |
| 3. Table controls | Changing what one table shows | Small outlined controls on the line above the table | Filter, Switch |

- A new event is a tab on Events, not a menu item. The menu stays short.
- Use a Filter for a choice from a list. Its label names it, such as "Rank: All", so more filters can sit side by side.
- Use a Switch when there are two or three short choices and people flip between them.
- Never use pills or filled buttons for navigation, and never the browser's own `select`, which brings its own colors.
- Things few people need go behind "+ Columns" in the table header, off by default.

## Layout

- A page is always the same four things from the top: title with any tabs, table controls, table, then further sections.
- Pages run up to 1720px wide with `gutter` at the sides. The banner and menu use the same gutter, so edges line up.
- Dates sit at the right end of the controls line and never past the table's edge. In a card, they sit at the bottom.
- The name column is as wide as its longest name. The others are equal, as wide as the widest of them needs. A table is never stretched to fill the page.
- A past-week picker is a quiet Filter beside the date, because past weeks are rarely opened.
- The name column comes first and stays in view when a table scrolls sideways.
- Desktop is the main use. On a phone, cards stack, tables scroll inside their own box and text drops one step.

## Color

- Text is `ink` on any ground. Dates, notes and labels are `mute`.
- Pages sit on `bg`. Tables and dashboard cards share one look: rows on `table`, alternate rows on `stripe`, lines in `rule`, and a header on `head` with a 2px `accent` line under it, so it stays a header whatever row comes first.
- `brand` is the same in light and dark. Use it for the banner and the main button, with `on-brand` text. For purple text and lines on a page, use `accent`, which changes with the theme.
- `tint` marks a chosen control, a pinned row and the row under the pointer.
- `gold-bg` with `gold-ink` marks a value worth a look. Use it sparingly, or it stops working.
- `good` and `bad` always come with the word or the number they describe, never color alone.
- Dark mode uses soft text on near-black, not white on black. Never put pure white text on a page.

## Type

- Cinzel (`font-title`) is for the banner and headings only. Source Sans 3 (`font-text`) is for everything else.
- There are six sizes and the banner title: 14, 16, 17, 18, 22 and 32. Don't add sizes between them.
- Numbers line up: right-aligned, equal-width digits.

## Space, corners and shadows

- Space comes in 4, 8, 12, 16, 24 and 40.
- Corners: 6 for small things inside a control, 8 for controls, 12 for panels, and a pill for badges only.
- Only open lists and pop-up boxes have a shadow. Cards and tables have a `rule` border instead.

## Focus and touch

- The focus ring is 3px, `accent` on a page and `gold` on the banner and menu. Never remove it.
- Everything works from the keyboard. Escape closes an open list or box and returns to its button.
- Buttons and tabs are at least 44px high. Table controls are 38px because they are mostly used with a mouse.

## Words and numbers

- Plain, short labels: "Low activity", "Days offline", "No turn yet". Sentence case, no exclamation marks and no emoji.
- Give dates and times, never "today" or "2 days ago". Where the game itself says "5h ago", the column says as of when.
- Say when data is partial: "Wed (partial)", "resets Sun 5 PM MT".
- Power is in millions with one decimal, 38.0M. Duel points have two, 12.05M. The exact number shows on hover.
- A dash means no value was captured. It is not zero. If it means something else, the note under the table says so.
- Table controls start at the left edge of the table. A title goes on its own line above them.
- A count of what a member did never changes with the columns on screen.
- WIN and LOSS are the only words in capitals.
- Every text exists in English, Spanish and Portuguese. Leave room, since Spanish runs longer.

## The crest

- Use the crest file as it is, on the purple banner. Don't recolor, crop or redraw it.
- There is no icon set. The interface uses words, with an "i" for an explanation, a globe for languages, a chevron on lists and an arrow on the sorted column.

## Tried and dropped

- **One button style for every control.** Everything had the same weight, so nothing stood out.
- **Browser dropdowns.** They showed the browser's blue.
- **Gold as a bright yellow.** It fought with the purple.
- **Columns shrunk to their contents.** The table looked broken on a wide screen.
- **A count of who is online.** It was wrong moments after it was captured.
- **A column that says the same thing every week.** The rule went behind an info icon on the heading.
- **WIN and LOSS in pills.** Colored capitals are enough.

## Building a page

Components are plain JavaScript functions that return a page element. In the code they are in `staff/ui.js` and `staff/table.js`. In the design system's bundle they are `KozCouncil.ui` and `KozCouncil.table`.

```js
const page = KozUI.make("div", {}, [KozUI.heading("Members")]);
page.append(KozTable.create({
  rows: members,
  state: { q: "", on: {}, sort: "power", dir: -1 },
  search: "member-q",
  nameOf: m => m.name,
  updated: [["", capture.capturedAt]],
  cols: [
    { key: "name", label: "Name", name: true, asc: true, value: m => m.name },
    { key: "power", label: "Power", num: true, value: m => m.power }
  ]
}));
```

Before making something new, check whether a component here already does it. If a design needs a value that isn't a token, ask first instead of adding one.
