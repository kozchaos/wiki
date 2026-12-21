// The member table. Rank, castle and last login come from the Member List capture. Power, kills and
// donations come from the Rankings capture, which has exact numbers for everyone. Nothing is edited here.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozMembers = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const RANKS = ["R5", "R4", "R3", "R2", "R1"];
  const state = { q: "", on: {}, sort: "rank", dir: -1 };

  // One row per member on the Member List. Its own power is the fallback for anyone not yet in the rankings.
  function joined(capture, rankings) {
    const rows = {};
    ((rankings && rankings.members) || []).forEach(function (r) { rows[r.name] = r; });
    return capture.members.map(function (m) {
      const r = rows[m.name] || {};
      return { name: m.name, rank: m.rank, castle: m.castle, lastLogin: m.lastLogin, power: r.power == null ? m.power : r.power, kills: r.kills == null ? null : r.kills, donations: r.donations == null ? null : r.donations };
    });
  }

  // Whole days offline when captured: 0 is under a day. null when the login wasn't captured.
  function daysOff(m) {
    const h = root.KozData.hoursSince(m.lastLogin);
    return h == null ? null : Math.floor(h / 24);
  }

  // The lists the dashboard links to, as #/members/<key>.
  const LOW = {
    "offline-1": function (m) { return daysOff(m) === 1; },
    "offline-2": function (m) { return daysOff(m) === 2; },
    "offline-3": function (m) { return daysOff(m) >= 3; },
    "no-donations": function (m) { return m.donations === 0; }
  };

  function short(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }

  // listed: when the Member List was read. The game says "5h ago", which only holds for that moment.
  function columns(t, listed) {
    const exact = function (r, v) { return v == null ? t("members.notCaptured") : v.toLocaleString("en-US"); };
    const abbr = function (r, v) { return v == null ? "–" : short(v); };
    return [
      { key: "name", label: t("allies.name"), name: true, asc: true, value: function (m) { return m.name.toLowerCase(); }, cell: function (m) { return m.name; } },
      { key: "rank", label: t("col.rank"), value: function (m) { return m.rank; }, cell: function (m) { return root.KozUI.badge(m.rank); } },
      { key: "power", label: t("stat.power"), num: true, value: function (m) { return m.power; }, cell: abbr, title: exact,
        sub: function (rows) { return t("members.total", { n: short(rows.reduce(function (s, m) { return s + (m.power || 0); }, 0)) }); } },
      { key: "castle", label: t("stat.castle"), num: true, value: function (m) { return m.castle; } },
      { key: "lastLogin", label: t("members.lastLogin"), num: true, asc: true, sub: function () { return t("members.asOf", { when: root.KozData.formatStamp(listed, root.KozI18n.lang(), true) }); }, value: function (m) { return root.KozData.hoursSince(m.lastLogin); },
        cell: function (m) { return root.KozUI.make("span", { class: daysOff(m) >= 1 ? "away" : null }, [m.lastLogin || "–"]); } },
      { key: "kills", label: t("stat.kills"), num: true, value: function (m) { return m.kills; }, cell: abbr, title: exact },
      { key: "donations", label: t("members.donations"), num: true, value: function (m) { return m.donations; }, cell: function (m, v) { return v == null ? "–" : v.toLocaleString("en-US"); },
        sub: function () { return t("members.donationsReset"); } }
    ];
  }

  function view(capture, rankings, low) {
    const t = root.KozI18n.t;
    const make = root.KozUI.make;
    const page = make("div", {}, [root.KozUI.heading(t("members.title"))]);
    if (!capture || !Array.isArray(capture.members)) {
      page.append(root.KozUI.missing(t("members.missing")));
      return page;
    }
    if (LOW[low]) { state.q = ""; state.on = {}; }
    page.append(root.KozTable.create({
      rows: joined(capture, rankings), cols: columns(t, capture.capturedAt), state: state, search: "member-q",
      nameOf: function (m) { return m.name; },
      tie: function (a, b) { return (b.power || 0) - (a.power || 0) || a.name.localeCompare(b.name); },
      filters: [{ key: "rank", label: t("col.rank"), options: [{ key: "", label: t("members.all") }].concat(RANKS.map(function (r) { return { key: r, label: r, test: function (m) { return m.rank === r; } }; })) }],
      only: LOW[low] ? { label: t("low." + low), test: LOW[low], clear: function () { location.hash = "#/members"; } } : null,
      updated: rankings ? [[t("members.rankData"), rankings.capturedAt], [t("members.listData"), capture.capturedAt]] : [["", capture.capturedAt]]
    }));
    return page;
  }

  return { view: view, joined: joined, columns: columns, daysOff: daysOff, short: short, LOW: LOW };
});
