// Vanguard Marshal. One capture per event, from the in-game Alliance Rewards mail, which lists everyone who was ranked.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozVanguard = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const DAYS = 14; // What the page opens with: two weeks, counted back from the newest event.
  const MAX = 7; // Damage columns at a time. An event every other day makes seven in two weeks.
  const SHOW = "koz-vanguard-count";
  const order = { on: {}, sort: "run", dir: -1 };
  // picked: the events chosen for the member table, or null for the last two weeks.
  const state = { q: "", on: {}, sort: "", dir: -1, options: false, picked: null };

  // One capture per event, the newest reading of it, with the latest event first.
  function events(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { if (!seen[c.run] || c.capturedAt > seen[c.run].capturedAt) seen[c.run] = c; });
    return Object.keys(seen).sort().reverse().map(function (k) { return seen[k]; });
  }

  function recent(list) {
    if (!list.length) return [];
    const at = function (e) { return Date.parse(e.run + "T00:00:00Z"); };
    return list.filter(function (e) { return at(list[0]) - at(e) < DAYS * 864e5; });
  }

  function total(e) { return e.members.reduce(function (s, m) { return s + m.damage; }, 0); }

  // Everyone on the member list, ranked or not, plus people ranked in these events who have since left (no rank).
  function roster(list, capture) {
    const rows = {};
    const row = function (name, rank) { return rows[name] = rows[name] || { name: name, rank: rank, damage: {}, count: 0 }; };
    ((capture && capture.members) || []).forEach(function (m) { row(m.name, m.rank); });
    list.forEach(function (e) { e.members.forEach(function (m) { const r = row(m.name, null); r.damage[e.run] = m.damage; r.count += 1; }); });
    return Object.keys(rows).map(function (k) { return rows[k]; });
  }

  // As the game writes it: 2.76G is 2,760,000,000.
  function short(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "G";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    return (n / 1e3).toFixed(2) + "K";
  }

  function countShown() {
    try { return localStorage.getItem(SHOW) === "1"; } catch (e) { return false; }
  }

  function view(captures, members) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozUI.make;
    const page = make("div", { class: "vanguard" }, [root.KozUI.heading(t("vanguard.title"))]);
    const list = events(captures);
    if (!list.length) {
      page.append(root.KozUI.missing(t("vanguard.missing")));
      return page;
    }
    const day = function (e) { return root.KozData.formatDay(e.run, lang); };
    const late = recent(list);
    const older = list.length > late.length;
    const read = list.map(function (e) { return e.capturedAt; }).sort().pop();

    page.append(root.KozTable.create({
      heading: make("h2", {}, [t("vanguard.events")]),
      rows: list, state: order, nameOf: day, updated: [["", read]],
      // Older events are one choice away, and the choice only shows once there are some.
      filters: older ? [{ key: "period", label: t("vanguard.period"), options: [
        { key: "", label: t("vanguard.recent"), test: function (e) { return late.includes(e); } }, { key: "all", label: t("members.all") }] }] : [],
      cols: [
        { key: "run", label: t("vanguard.event"), name: true, value: function (e) { return e.run; }, cell: day,
          title: function (e) { return t("vanguard.started", { when: root.KozData.formatStamp(e.startedAt, lang) }); } },
        { key: "difficulty", label: t("vanguard.difficulty"), num: true, value: function (e) { return e.difficulty; } },
        { key: "members", label: t("vanguard.ranked"), num: true, value: function (e) { return e.members.length; } },
        { key: "total", label: t("vanguard.total"), num: true, value: total, cell: function (e, v) { return short(v); },
          info: { label: t("vanguard.total"), body: [make("p", {}, [t("vanguard.totalNote")])] } },
        { key: "top", label: t("vanguard.top"), asc: true, value: function (e) { return e.members[0].name.toLowerCase(); }, cell: function (e) { return e.members[0].name; } },
        { key: "topDamage", label: t("vanguard.topDamage"), num: true, value: function (e) { return e.members[0].damage; }, cell: function (e, v) { return short(v); } },
        { key: "attacks", label: t("vanguard.topAttacks"), num: true, value: function (e) { return e.mvpAttacks; } }
      ]
    }));

    if (!members || !Array.isArray(members.members)) {
      page.append(root.KozUI.missing(t("members.missing")));
      return page;
    }
    const section = make("section");
    page.append(section);
    let table = null;
    let counting = countShown();

    function chosen() {
      const picked = state.picked && list.filter(function (e) { return state.picked.includes(e.run); });
      return picked && picked.length ? picked : late.slice(0, MAX);
    }

    // The optional column, and which events have a column: up to MAX of any age.
    function options(shown) {
      const count = make("input", { id: "show-count", type: "checkbox", onchange: function () {
        counting = count.checked;
        try { localStorage.setItem(SHOW, counting ? "1" : "0"); } catch (e) { /* private mode */ }
        build("#show-count");
      } });
      count.checked = counting;
      const boxes = list.map(function (e) {
        const on = shown.includes(e);
        const box = make("input", { id: "event-" + e.run, type: "checkbox", disabled: (on ? shown.length === 1 : shown.length >= MAX) ? "" : null, onchange: function () {
          state.picked = shown.filter(function (x) { return x !== e; }).concat(on ? [] : e).map(function (x) { return x.run; });
          build("#event-" + e.run);
        } });
        box.checked = on;
        return make("label", { class: "check" }, [box, day(e)]);
      });
      return make("div", { class: "pop", role: "group", "aria-label": t("members.columns"), hidden: "" }, [
        make("label", { class: "check" }, [count, t("vanguard.count")]),
        make("p", {}, [t("vanguard.pick", { n: MAX })]),
        make("div", { class: "picks" }, boxes),
        state.picked ? make("button", { type: "button", class: "ghost", onclick: function () { state.picked = null; build("#show-count"); } }, [t("vanguard.reset")]) : null
      ]);
    }

    function build(focus) {
      const shown = chosen();
      const keys = ["name", "rank"].concat(counting ? "count" : [], shown.map(function (e) { return e.run; }));
      if (!keys.includes(state.sort)) { state.sort = shown[0].run; state.dir = -1; }
      const next = root.KozTable.create({
        heading: make("h2", {}, [t("members.title"), make("small", {}, [t("vanguard.dash")])]),
        rows: roster(shown, members), state: state, search: "vanguard-q", nameOf: function (m) { return m.name; }, updated: [["", read]],
        tie: function (a, b) { return String(b.rank || "").localeCompare(String(a.rank || "")) || a.name.localeCompare(b.name); },
        filters: [{ key: "seen", label: t("vanguard.seen"), options: [{ key: "", label: t("members.all") },
          { key: "yes", label: t("vanguard.once"), test: function (m) { return m.count > 0; } },
          { key: "never", label: t("vanguard.never"), test: function (m) { return m.count === 0; } }] }],
        columns: { panel: options(shown), open: state.options, toggled: function (yes) { state.options = yes; } },
        cols: [
          { key: "name", label: t("allies.name"), name: true, asc: true, value: function (m) { return m.name.toLowerCase(); }, cell: function (m) { return m.name; } },
          { key: "rank", label: t("col.rank"), value: function (m) { return m.rank; }, cell: function (m) { return m.rank ? root.KozUI.badge(m.rank) : "–"; }, title: function (m) { return m.rank ? null : t("vanguard.left"); } }
        ].concat(counting ? [{ key: "count", label: t("vanguard.count"), num: true, value: function (m) { return m.count; }, cell: function (m, v) { return t("vanguard.of", { n: v, all: shown.length }); } }] : [],
          shown.map(function (e) {
            return { key: e.run, label: root.KozData.formatStamp(e.run, lang, true), num: true, sub: function () { return t("vanguard.level", { n: e.difficulty }); },
              value: function (m) { return m.damage[e.run]; }, cell: function (m, v) { return v == null ? "–" : short(v); }, title: function (m, v) { return v == null ? t("vanguard.notRanked") : null; } };
          }))
      });
      if (table) table.replaceWith(next);
      else section.append(next);
      table = next;
      // After the table has reopened its "+ Columns" box, or the focus has nowhere to go.
      if (focus) requestAnimationFrame(function () { const to = page.querySelector(focus); if (to) to.focus(); });
    }
    build();
    return page;
  }

  return { view: view, events: events, recent: recent, roster: roster, total: total, short: short };
});
