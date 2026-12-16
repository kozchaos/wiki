// The one table every page uses: search, filters, sorting, last-updated dates and the same panel look.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozTable = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  // Rows that match the search, the chosen filter and the one-off filter from a link, in order.
  function pick(rows, o) {
    const s = o.state;
    const q = (s.q || "").trim().toLowerCase();
    const filter = (o.filters || []).find(function (f) { return f.key === (s.filter || ""); });
    const col = o.cols.find(function (c) { return c.key === s.sort; }) || o.cols[0];
    return rows.filter(function (r) {
      return (!filter || !filter.test || filter.test(r)) && (!o.only || o.only.test(r)) && (!q || String(o.nameOf(r)).toLowerCase().includes(q));
    }).sort(function (a, b) {
      const x = col.value(a);
      const y = col.value(b);
      // Values that were not captured stay at the bottom in both directions.
      if (x == null && y != null) return 1;
      if (y == null && x != null) return -1;
      if (x != null && x !== y) return (typeof x === "string" ? x.localeCompare(y) : x - y) * s.dir;
      return o.tie ? o.tie(a, b) : 0;
    });
  }

  // o.cols: { key, label, value(row), cell(row, value), title(row, value), sub(rows), num, asc, name, width }
  // o: rows, state { q, filter, sort, dir }, nameOf(row), search, filters, only { label, test, clear },
  //    updated [[label, capturedAt]], tools (extra controls), heading (a title on the same line), pinned() rows of cells shown first, tie(a, b)
  function create(o) {
    const t = root.KozI18n.t;
    const make = root.KozData.make;
    const s = o.state;
    const chips = make("div", { class: "chips", role: "group", "aria-label": o.filterLabel || t("table.filter") });
    const head = make("tr");
    const body = make("tbody");
    const wrap = make("div", { class: "tbl" }, [make("table", {}, [make("thead", {}, [head]), body])]);
    const bar = make("div", { class: "bar" });
    const node = make("div", { class: "block" }, [bar, wrap]);

    function cls(c) { return c.name ? "name" : c.num ? "num" : null; }

    function draw(focus) {
      const cols = o.cols;
      if (!cols.some(function (c) { return c.key === s.sort; })) { s.sort = cols[0].key; s.dir = cols[0].asc ? 1 : -1; }
      const shown = pick(o.rows, o);
      chips.replaceChildren.apply(chips, (o.filters || []).map(function (f) {
        const n = f.test ? o.rows.filter(f.test).length : o.rows.length;
        return make("button", { type: "button", "data-filter": f.key, "aria-pressed": String((s.filter || "") === f.key), onclick: function () { s.filter = f.key; draw('[data-filter="' + f.key + '"]'); } },
          [f.label, f.plain ? null : make("small", {}, [String(n)])]);
      }).concat(o.only ? [make("button", { type: "button", class: "only", "aria-pressed": "true", title: t("table.clear"), onclick: o.only.clear }, [o.only.label, make("small", {}, [String(shown.length)]), " ×"])] : []));
      head.replaceChildren.apply(head, cols.map(function (c) {
        const on = s.sort === c.key;
        const sub = c.sub && c.sub(shown);
        return make("th", { scope: "col", class: cls(c), style: c.width ? "width:" + c.width : null, "aria-sort": on ? (s.dir < 0 ? "descending" : "ascending") : "none" }, [
          make("button", { type: "button", "data-sort": c.key, onclick: function () {
            if (on) s.dir *= -1;
            else { s.sort = c.key; s.dir = c.asc ? 1 : -1; }
            draw('[data-sort="' + c.key + '"]');
          } }, [make("span", {}, [c.label, on ? (s.dir < 0 ? " ↓" : " ↑") : ""]), sub ? make("small", {}, [sub]) : null])
        ]);
      }));
      const pinned = (o.pinned ? o.pinned() : []).map(function (cells) {
        return make("tr", { class: "pinned" }, cells.map(function (v, i) { return make(i ? "td" : "th", { scope: i ? null : "row", class: cls(cols[i]) }, [v]); }));
      });
      const rows = shown.map(function (r) {
        return make("tr", {}, cols.map(function (c) {
          const v = c.value(r);
          const inner = c.cell ? c.cell(r, v) : v == null ? "–" : String(v);
          return make(c.name ? "th" : "td", { scope: c.name ? "row" : null, class: ((cls(c) || "") + (v == null ? " none" : "")).trim() || null, title: c.title ? c.title(r, v) : null }, [inner]);
        }));
      });
      body.replaceChildren.apply(body, pinned.concat(rows.length ? rows : [make("tr", {}, [make("td", { class: "none", colspan: cols.length }, [t("table.empty")])])]));
      fit();
      if (focus && node.querySelector(focus)) node.querySelector(focus).focus();
    }

    function fit() {
      wrap.classList.remove("scrolls");
      if (wrap.firstElementChild.offsetWidth > wrap.clientWidth + 1) wrap.classList.add("scrolls");
    }

    if (o.heading) bar.append(o.heading);
    if (o.search) {
      const input = make("input", { id: o.search, type: "search", autocomplete: "off", placeholder: t("members.search"), "aria-label": t("members.search"), oninput: function (e) { s.q = e.target.value; draw(); } });
      input.value = s.q || "";
      bar.append(input);
    }
    if (o.tools) bar.append(o.tools);
    if ((o.filters && o.filters.length) || o.only) bar.append(chips);
    bar.append(root.KozData.updated(o.updated));
    draw();
    new ResizeObserver(fit).observe(node);
    node.redraw = draw;
    return node;
  }

  return { create: create, pick: pick };
});
