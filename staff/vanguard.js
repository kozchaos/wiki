// Vanguard Marshal. One capture per event, from the in-game Alliance Rewards mail, which lists everyone who was ranked.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozVanguard = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const DAYS = 14; // What the page opens with: two weeks, counted back from the newest event.
  const MAX = 7; // Damage columns at a time. An event every other day makes seven in two weeks.
  const order = { on: {}, sort: "run", dir: -1 };
  // picked: the events chosen for the member table, or null for the last two weeks.
  const state = { q: "", on: {}, number: "", sort: "", dir: -1, options: false, picked: null };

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

  // Everyone on the member list, plus people in any event who have since left (no rank). count is every event a
  // member was ever in, so it never depends on which events the table shows.
  function roster(list, capture) {
    const rows = {};
    const row = function (name, rank) { return rows[name] = rows[name] || { name: name, rank: rank, damage: {}, count: 0 }; };
    ((capture && capture.members) || []).forEach(function (m) { row(m.name, m.rank); });
    list.forEach(function (e) { e.members.forEach(function (m) { const r = row(m.name, null); r.damage[e.run] = m.damage; r.count += 1; }); });
    return Object.keys(rows).map(function (k) { return rows[k]; });
  }

  // What a member did in an event: the damage, 0 when they were a member and had no score, or null when they weren't one.
  // Someone with an unknown join date counts as a member from the first event they were in.
  function score(m, e, list, people) {
    if (m.damage[e.run] != null) return m.damage[e.run];
    if (!people) return null;
    const was = people.at(m.name, root.KozMembership.serverDay(e.startedAt));
    const scored = function (test) { return list.some(function (x) { return m.damage[x.run] != null && test(x.run); }); };
    // Someone who left on an unknown date only counts up to the last event they were in.
    const until = !people.past(m.name) || people.left(m.name) || scored(function (run) { return run > e.run; });
    return was || (was === null && until && scored(function (run) { return run < e.run; })) ? 0 : null;
  }

  // Whether an empty cell means "not in the alliance then". When the file can't tell, the cell stays a dash.
  function away(m, e, people) { return !!people && people.at(m.name, root.KozMembership.serverDay(e.startedAt)) === false; }

  // As the game writes it: 2.76G is 2,760,000,000.
  function short(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "G";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    return (n / 1e3).toFixed(2) + "K";
  }

  // Which optional columns are on, remembered in this browser.
  const SHOW = "koz-vanguard-columns";
  function optional() {
    try { return Object.assign({ count: true, rank: false }, JSON.parse(localStorage.getItem(SHOW) || "{}")); } catch (e) { return { count: true, rank: false }; }
  }

  function view(captures, members, membership) {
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
      heading: make("h2", {}, [t("vanguard.summary"), make("small", {}, [t("vanguard.all", { n: list.length })])]),
      rows: list, state: order, nameOf: day, updated: [["", read]],
      // Older events are one choice away, and the choice only shows once there are some.
      filters: older ? [{ key: "period", label: t("vanguard.period"), options: [
        { key: "", label: t("vanguard.recent"), test: function (e) { return late.includes(e); } }, { key: "all", label: t("members.all") }] }] : [],
      groups: [{ label: t("vanguard.totals"), span: 4 }, { label: t("vanguard.mvp"), span: 3 }],
      cols: [
        { key: "run", label: t("vanguard.event"), name: true, value: function (e) { return e.run; }, cell: day,
          title: function (e) { return t("vanguard.started", { when: root.KozData.formatStamp(e.startedAt, lang) }); } },
        { key: "level", label: t("vanguard.level"), num: true, value: function (e) { return e.difficulty; } },
        { key: "members", label: t("members.title"), num: true, value: function (e) { return e.members.length; } },
        { key: "total", label: t("vanguard.damage"), num: true, value: total, cell: function (e, v) { return short(v); },
          info: { label: t("vanguard.damage"), body: [make("p", {}, [t("vanguard.rounded")])] } },
        // The game's MVP is whoever did the most damage, so it is always first place.
        { key: "mvp", label: t("allies.name"), asc: true, divide: true, value: function (e) { return e.members[0].name.toLowerCase(); }, cell: function (e) { return e.members[0].name; } },
        { key: "mvpDamage", label: t("vanguard.damage"), num: true, value: function (e) { return e.members[0].damage; }, cell: function (e, v) { return short(v); } },
        { key: "mvpAttacks", label: t("vanguard.attacks"), num: true, value: function (e) { return e.mvpAttacks; } }
      ]
    }));

    if (!members || !Array.isArray(members.members)) {
      page.append(root.KozUI.missing(t("members.missing")));
      return page;
    }
    const section = make("section", {}, [make("h2", {}, [t("vanguard.records")])]);
    page.append(section);
    const people = roster(list, members);
    const gone = function (m) { return membership ? membership.past(m.name) : !m.rank; };
    const on = optional();
    let table = null;

    function chosen() {
      const picked = state.picked && list.filter(function (e) { return state.picked.includes(e.run); });
      return picked && picked.length ? picked : late.slice(0, MAX);
    }

    // A checkbox for an optional column.
    function toggle(key, label) {
      const box = make("input", { id: "show-" + key, type: "checkbox", onchange: function () {
        on[key] = box.checked;
        if (key === "count") state.number = "";
        try { localStorage.setItem(SHOW, JSON.stringify(on)); } catch (e) { /* private mode */ }
        build("#show-" + key);
      } });
      box.checked = on[key];
      return make("label", { class: "check" }, [box, label]);
    }

    // The optional columns, and which events have a column: up to MAX of any age.
    function options(shown) {
      const boxes = list.map(function (e) {
        const has = shown.includes(e);
        const box = make("input", { id: "event-" + e.run, type: "checkbox", disabled: (has ? shown.length === 1 : shown.length >= MAX) ? "" : null, onchange: function () {
          state.picked = shown.filter(function (x) { return x !== e; }).concat(has ? [] : e).map(function (x) { return x.run; });
          build("#event-" + e.run);
        } });
        box.checked = has;
        return make("label", { class: "check" }, [box, day(e)]);
      });
      return make("div", { class: "pop", role: "group", "aria-label": t("members.columns"), hidden: "" }, [
        toggle("count", t("vanguard.count")), toggle("rank", t("col.rank")),
        make("p", {}, [t("vanguard.pick", { n: MAX })]),
        make("div", { class: "picks" }, boxes),
        state.picked ? make("button", { type: "button", class: "ghost", onclick: function () { state.picked = null; build("#show-count"); } }, [t("vanguard.reset")]) : null
      ]);
    }

    function build(focus) {
      const shown = chosen();
      const cols = [{ key: "name", label: t("allies.name"), name: true, asc: true, value: function (m) { return m.name.toLowerCase(); }, cell: function (m) { return m.name + (gone(m) ? "*" : ""); } }].concat(
        on.rank ? { key: "rank", label: t("col.rank"), value: function (m) { return m.rank; }, cell: function (m) { return m.rank ? root.KozUI.badge(m.rank) : ""; } } : [],
        on.count ? { key: "count", label: t("vanguard.count"), num: true, value: function (m) { return m.count; } } : [],
        shown.map(function (e) {
          return { key: e.run, label: root.KozData.formatStamp(e.run, lang, true), mark: t("vanguard.lvl", { n: e.difficulty }), num: true,
            value: function (m) { return score(m, e, list, membership); }, cell: function (m, v) { return v == null ? (away(m, e, membership) ? "*" : "–") : v === 0 ? make("span", { class: "none" }, ["0"]) : short(v); } };
        }));
      if (!cols.some(function (c) { return c.key === state.sort; })) { state.sort = shown[0].run; state.dir = -1; }
      const next = root.KozTable.create({
        rows: people, state: state, search: "vanguard-q", nameOf: function (m) { return m.name; }, updated: [["", read]], cols: cols, sizes: [10, 25, 50],
        tie: function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); },
        number: on.count ? { id: "event-count", label: t("vanguard.count"), value: function (m) { return m.count; } } : null,
        people: membership,
        notes: membership ? [t("members.notIn")] : [],
        columns: { panel: options(shown), open: state.options, toggled: function (yes) { state.options = yes; } }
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

  return { view: view, events: events, recent: recent, roster: roster, score: score, total: total, short: short };
});
