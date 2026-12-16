The one table every page uses: search, filters, sorting, the capture date and the same panel look.

- Call `table.create({ rows, cols, state, nameOf, updated })`. Add `search` for a search box, `filters` for dropdowns and `pinned` for rows that stay on top.
- `updated` is required: a list of `[label, capturedAt]`. Use a label only when the columns come from more than one capture.
- A column is `{ key, label, value, cell, num, name, sub, title }`. `value` sorts, `cell` shows. Mark one column `name` and every number `num`.
- Every column sorts. The current one has an `accent` arrow and underline. Missing values stay last both ways.
- Use `sub` for a small total or note under a heading, not a separate line of text.
- Use `info: { label, body }` on a column for a rule that is the same on every row. It puts an "i" beside the heading that opens a short explanation. Don't repeat the rule down a column.
- Search is for long tables. Leave it off when everything fits on a screen.
