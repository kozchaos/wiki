Level 3: a dropdown that names itself and shows the current choice, such as "Rank: All".

- Inside a table, add an entry to the table's `filters` and it makes one for you, with counts. The first option is everyone.
- On its own, call `ui.dropdown({ id, label, value, options, pick })`. Options are `{ key, label, count }`.
- It turns `tint` and `accent` while it is narrowing the table, so people can see why rows are missing.
- A choice few people need often goes in the FiltersBox, not in one more dropdown.
- Works with arrow keys, Enter and Escape.
