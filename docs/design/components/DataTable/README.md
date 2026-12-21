The one table every page uses: search, filters, sorting, the capture date and the same panel look.

- Call `table.create({ rows, cols, state, nameOf, updated })`. Add `search` for a search box, `filters` for dropdowns and `pinned` for rows that stay on top.
- `updated` is required: a list of `[label, capturedAt]`. Use a label only when the columns come from more than one capture.
- A column is `{ key, label, value, cell, num, name, sub, title }`. `value` sorts, `cell` shows. Mark one column `name` and every number `num`.
- Every column sorts. The current one has an `accent` arrow and underline. Missing values stay last both ways.
- Use `sub` for a small total or note under a heading, not a separate line of text.
- Use `info: { label, body }` on a column for a rule that is the same on every row. It puts an "i" beside the heading that opens a short explanation. Don't repeat the rule down a column.
- Use `groups: [{ label, span }]` for a centered title over each group of columns, with `divide` on the first column of every group after the first. Then the columns don't repeat the group's name.
- Use `mark` for a short detail after a heading, such as "Dec 16 (lvl 6)".
- Use `number: { id, label, value }` for a box that keeps rows with one exact number. Empty means everyone.
- Use `sizes: [10, 25, 50]` to open a long table with its first rows. It always says "Showing 10 of 101", and search and filters still cover everyone.
- Use `notes` for the marks in a table, such as a dash or an asterisk. They go under the table, never beside its title.
- Search is for long tables. Leave it off when everything fits on a screen.
