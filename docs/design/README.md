One design system for the KOZ Chaos wiki and the KOZ Council. They are one website: guides for everyone, and an officer area for the R4s and R5 of [KOZ] Chaos in Top Lords that shows member, event and captain data. Both use the values in `staff/tokens.css`, the same frame (banner, sidebar, page tabs) and the same tables. The wiki's own styles are in `template.html`.

## Principles

1. **Content comes first.** Text and tables stand out, and everything around them is quiet.
2. **Say how old the data is.** Every table and card shows when its data was captured, in the same place each time.
3. **Show what level a control is.** Main menu, page tabs and filters never share a look.
4. **Nothing jumps.** Title, controls and table start at the same height on every page.
5. **Color means something.** Purple is for where you are and what you chose. Gold asks for a look. Green and red are only for winning and losing.

## Controls come in three levels

| Level | Use it for | Look | Component |
| --- | --- | --- | --- |
| 1. Main menu | Sections of one area, wiki or council | Sidebar on `panel`, in the title font. The current item has a `tint` fill and an `accent` bar at its left | MainMenu |
| 2. Tabs | Pages of one section | The first row of every page, on a 3px `head` line. The current tab is bold, in `accent` on a `tint` fill | Tabs |
| 3. Table controls | Changing what one table shows | Small outlined controls on the line above the table | Filter, Switch |

- The menu shows one area at a time. The way to the other area is on the banner's language line: "R4/5 Sign In" on the wiki, "Wiki" in the council.
- Menu items, tabs and list items turn `soft` purple under the pointer.
- A new event is a tab on Events, not a menu item. The menu stays short.
- Use a Filter for a choice from a list. Its label names it, such as "Rank: All", so more filters can sit side by side.
- Use a Switch when there are two or three short choices and people flip between them, such as two views of the same page. It must not look like page tabs.
- A table with a row per member has one Filters button after its other filters. Its box holds what few people need often: when members joined, and past members, who are left out until asked for. The button says how many are in use.
- An open list or box fits in the window: it opens above its button when there is more room there, and a longer one scrolls inside itself. The page behind it stays still.
- Never use pills or filled buttons for navigation, and never the browser's own `select`, which brings its own colors.
- Things few people need go behind "+ Columns" in the table header, off by default.

## Layout

- Every page starts with its section's tabs, even when there is only one. The page title is there for screen readers only.
- Council pages are up to 1200px wide (`width-page`). On the wiki, tabs, text, callouts and images share one 920px edge (`width-text`).
- Dates sit at the right end of the controls line and never past the table's edge. In a card, they sit at the bottom.
- The name column is as wide as its longest name. The others are equal, as wide as the widest of them needs. A table is never stretched to fill the page. One that is too wide scrolls sideways.
- A table heading stays on one line and always has room for the sort arrow, so sorting and searching never move a column.
- Everything in a table is left-aligned, headings and numbers included.
- A past-week picker is a quiet Filter beside the date, because past weeks are rarely opened.
- The name column comes first and stays in view when a table scrolls sideways.
- The wiki is read mostly on phones, the council mostly on desktop. On a phone the sidebar becomes a Menu button, cards stack, tables scroll inside their own box and text drops one step.
- Instructions for a table go in `KozUI.guide`, inside `.beside` with the table: at its side on computers, level with the table's header, folded up above it below 1100px. Keep them to a few short points. The link to act on comes first.

## Color

- Text is `ink` on any ground. Dates, notes and labels are `mute`.
- Pages sit on `bg`. Tables and dashboard cards share one look: rows on `table`, alternate rows on `stripe`, lines in `rule`, and a header on `head` with a 2px `accent` line under it, so it stays a header whatever row comes first.
- `brand` is the same in light and dark. Use it for the banner and the main button, with `on-brand` text. For purple text and lines on a page, use `accent`, which changes with the theme.
- `tint` marks a chosen control, a pinned row and the row under the pointer. `soft` fills callouts, which have an `accent` edge.
- `gold-bg` with `gold-ink` marks a value worth a look. Use it sparingly, or it stops working.
- `good` and `bad` always come with the word or the number they describe, never color alone.
- Dark mode uses soft text on near-black, not white on black. Never put pure white text on a page.

## Type

- Cinzel (`font-title`) is for the banner, the sidebar menu and guide headings only. Source Sans 3 (`font-text`) is for everything else, tabs and table titles included.
- Use only the sizes in `staff/tokens.css`. Don't add sizes between them.
- Computers use the smaller set: 14.5px text and tables, 14px controls, 12px notes. At 860px wide and under, phones and tablets use the larger set (17, 16 and 14).
- Numbers use equal-width digits.

## Space, corners and shadows

- Space comes in 4, 8, 12, 16, 24 and 40. Table and card rows use `space-row`.
- Corners: 6 for small things inside a control, 8 for controls, 12 for panels, and a pill for badges only.
- Only open lists and pop-up boxes have a shadow. Cards and tables have a `rule` border instead.

## Focus and touch

- The focus ring is 3px, `accent` on a page and `gold` on the banner and menu. Never remove it.
- Everything works from the keyboard. Escape closes an open list or box and returns to its button.
- On phones and tablets, buttons and tabs are at least 44px high and table controls 38px. On a computer, where a mouse is used, they are 38px and 32px.

## Words and numbers

- Plain, short labels: "Low activity", "Days offline", "No turn yet". Sentence case, no exclamation marks and no emoji.
- Give dates and times, never "today" or "2 days ago". Where the game itself says "5h ago", the column says as of when.
- Say when data is partial: "Wed (partial)", "resets Sun 5 PM MT".
- Power is in millions with one decimal, 38.0M. Duel points have two, 12.05M. The exact number shows on hover.
- A dash means no value was captured. It is not zero. If it means something else, the note under the table says so.
- An asterisk means not in the alliance: beside a name, they have left; in an event's or day's column, they weren't in it then. The note under the table is always the same. Never use an X.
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
- **Columns each shrunk to their own contents.** The table looked broken on a wide screen.
- **Tables stretched to the page.** The gaps made rows hard to follow.
- **Numbers on the right edge of wide columns.** Names on the left and numbers on the right looked unbalanced.
- **A page title above or beside the tabs.** It repeated the menu or the tab.
- **A dark purple sidebar.** Banner, sidebar and page in three strong colors looked choppy.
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
