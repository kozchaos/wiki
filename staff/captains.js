// Ship Captains, from the in-game Alliance Log: by member or by date. It shows who has been captain; it doesn't plan who is next.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozCaptains = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const members = { q: "", filter: "", sort: "last", dir: -1 };
  const dates = { q: "", sort: "at", dir: -1 };
  let byDate = false;

  // The log may drop old entries, so every capture is read and repeats are dropped.
  function history(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { c.appointments.forEach(function (a) { seen[a.at + a.captain] = a; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
  }

  function turns(list) {
    const by = {};
    list.forEach(function (a) {
      by[a.captain] = by[a.captain] || { name: a.captain, count: 0, last: a.at, by: a.by };
      by[a.captain].count += 1;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.count - a.count || b.last.localeCompare(a.last); });
  }

  // Everyone on the member list, with or without a turn, plus captains who have since left (no rank).
  function roster(list, capture) {
    const rows = {};
    ((capture && capture.members) || []).forEach(function (m) { rows[m.name] = { name: m.name, rank: m.rank, count: 0, last: null, by: null }; });
    turns(list).forEach(function (p) { rows[p.name] = { name: p.name, rank: rows[p.name] ? rows[p.name].rank : null, count: p.count, last: p.last, by: p.by }; });
    return Object.keys(rows).map(function (k) { return rows[k]; });
  }

  function view(captures, capture) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozData.make;
    const page = make("div", { class: "captains" });
    const title = make("div", { class: "title" }, [make("h1", {}, [t("captains.title")])]);
    page.append(title);
    const list = history(captures);
    if (!list.length) {
      page.append(make("p", { class: "err", role: "alert" }, [t("captains.missing")]));
      return page;
    }
    const people = roster(list, capture);
    const rankOf = {};
    people.forEach(function (p) { rankOf[p.name] = p.rank; });
    const when = function (at) { return at ? root.KozData.formatStamp(at, lang, true) : "–"; };
    const rank = function (get) { return { key: "rank", label: t("col.rank"), width: "12%", value: get, cell: function (r, v) { return v ? make("span", { class: "badge " + v.toLowerCase() }, [v]) : "–"; } }; };
    const since = root.KozData.formatStamp(list[list.length - 1].at, lang, true, true);
    const updated = [["", captures[0].capturedAt]];
    const had = function (p) { return p.count > 0; };

    function memberTable() {
      return root.KozTable.create({
        rows: people, state: members, search: "captain-q", nameOf: function (p) { return p.name; }, updated: updated,
        tie: function (a, b) { return String(b.rank || "").localeCompare(String(a.rank || "")) || a.name.localeCompare(b.name); },
        filters: [{ key: "", label: t("members.all") }, { key: "had", label: t("captains.had"), test: had }, { key: "none", label: t("captains.none"), test: function (p) { return !had(p); } }],
        cols: [
          { key: "name", label: t("allies.name"), name: true, asc: true, width: "28%", value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name; } },
          rank(function (p) { return p.rank; }),
          { key: "count", label: t("captains.count"), width: "16%", sub: function () { return t("captains.since", { from: since }); }, value: function (p) { return p.count; } },
          { key: "last", label: t("captains.last"), width: "24%", value: function (p) { return p.last; }, cell: function (p, v) { return when(v); } },
          { key: "by", label: t("captains.by"), width: "20%", asc: true, value: function (p) { return p.by; } }
        ]
      });
    }
    function dateTable() {
      return root.KozTable.create({
        rows: list, state: dates, search: "captain-q", nameOf: function (a) { return a.captain; }, updated: updated,
        tie: function (a, b) { return b.at.localeCompare(a.at); },
        cols: [
          { key: "at", label: t("captains.date"), name: true, width: "28%", value: function (a) { return a.at; }, cell: function (a) { return when(a.at); } },
          { key: "captain", label: t("captains.captain"), width: "30%", asc: true, value: function (a) { return a.captain.toLowerCase(); }, cell: function (a) { return a.captain; } },
          rank(function (a) { return rankOf[a.captain]; }),
          { key: "by", label: t("captains.by"), width: "30%", asc: true, value: function (a) { return a.by; } }
        ]
      });
    }

    let table = null;
    const views = make("div", { class: "chips", role: "group", "aria-label": t("captains.view") });
    title.append(views);
    function draw(focus) {
      views.replaceChildren.apply(views, [["member", false], ["date", true]].map(function (v) {
        return make("button", { type: "button", "data-view": v[0], "aria-pressed": String(byDate === v[1]), onclick: function () { byDate = v[1]; draw('[data-view="' + v[0] + '"]'); } }, [t(v[1] ? "captains.bydate" : "captains.member")]);
      }));
      const next = byDate ? dateTable() : memberTable();
      if (table) table.replaceWith(next);
      else page.append(next);
      table = next;
      if (focus) page.querySelector(focus).focus();
    }
    draw();
    return page;
  }

  return { view: view, history: history, roster: roster, turns: turns };
});
