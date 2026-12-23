// Gold Mine Conquest. Battle results from the in-game record, and who was picked for each group.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozGoldMine = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  let shown = "A"; // Which players show under the battles.

  // The game may keep only the latest battles, so every capture is read and repeats are dropped.
  function battles(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { c.battles.forEach(function (b) { seen[b.at] = seen[b.at] || b; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
  }

  function view(captures, groups, people) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozUI.make;
    const G = root.KozGrid;
    const list = battles(captures);
    if (!list.length) return G.page("goldmine", [root.KozUI.missing(t("mine.missing"))]);
    const wins = list.filter(function (b) { return b.win; }).length;
    const gold = function (ours) { return function (b, v) { return make("span", { class: b.win === ours ? "ahead" : null }, [v.toLocaleString("en-US")]); }; };
    const page = G.page("goldmine", [
      G.line(captures[0].capturedAt, [G.title(t("mine.battles"), t("mine.record", { wins: wins, losses: list.length - wins }))]),
      G.table({
        key: "battles", sort: ["at", -1], rows: list.map(function (b) { return Object.assign({ name: b.opponent.name }, b); }),
        cols: [
          { key: "at", label: t("mine.battle"), name: true, value: function (b) { return b.at; }, cell: function (b) { return root.KozData.formatStamp(b.at, lang, true); } },
          { key: "group", label: t("mine.group"), asc: true, value: function (b) { return b.group; } },
          { key: "opponent", label: t("mine.opponent"), asc: true, value: function (b) { return b.opponent.tag; },
            cell: function (b) { return make("span", {}, ["[" + b.opponent.tag + "] " + b.opponent.name, make("small", { class: "under" }, [t("mine.from", { kingdom: b.opponent.kingdom, group: b.opponent.group })])]); } },
          { key: "win", label: t("mine.result"), value: function (b) { return b.win ? 1 : 0; }, cell: function (b) { return root.KozUI.result(b.win); } },
          { key: "gold", label: t("mine.ourGold"), num: true, value: function (b) { return b.gold; }, cell: gold(true) },
          { key: "theirGold", label: t("mine.theirGold"), num: true, value: function (b) { return b.opponent.gold; }, cell: gold(false) },
          { key: "players", label: t("mine.ourPlayers"), num: true, value: function (b) { return b.players; } },
          { key: "theirPlayers", label: t("mine.theirPlayers"), num: true, value: function (b) { return b.opponent.players; } }
        ]
      })
    ]);
    if (groups) page.append.apply(page, players(list, groups, people));
    return page;
  }

  // Who was picked for the event on file: one table, with a tab for each group joined to its top.
  function players(list, groups, people) {
    const t = root.KozI18n.t;
    const make = root.KozUI.make;
    const G = root.KozGrid;
    const F = root.KozFields;
    const played = groups.battles.map(function (at) { return list.find(function (b) { return b.at === at; }); }).filter(Boolean);
    const TABS = [
      { key: "A", label: t("mine.groupN", { g: "A" }), test: function (m) { return m.group === "A"; } },
      { key: "B", label: t("mine.groupN", { g: "B" }), test: function (m) { return m.group === "B"; } },
      { key: "alt", label: t("mine.alternates"), test: function (m) { return !m.group && !!m.alternate; } },
      { key: "none", label: t("mine.none"), test: function (m) { return !m.group && !m.alternate; } }
    ];
    const box = make("div");
    const turnout = make("small");
    let table = null;

    function build(focus) {
      const now = TABS.find(function (x) { return x.key === shown; });
      const picked = groups.members.filter(now.test);
      const battle = played.find(function (b) { return b.group === shown; });
      turnout.textContent = battle ? t(battle.win ? "mine.turnoutWin" : "mine.turnoutLoss", { when: F.brief(battle.at), played: battle.players, picked: picked.length }) : "";
      const strip = make("div", { class: "ttabs", role: "group", "aria-label": t("boss.players") }, TABS.map(function (x) {
        return make("button", { type: "button", "data-key": x.key, "aria-pressed": String(x === now), onclick: function () { shown = x.key; G.close(); build(true); } }, [x.label, make("small", {}, [String(groups.members.filter(x.test).length)])]);
      }));
      if (table) G.retire(table);
      table = G.table({
        key: "picks-" + shown, under: "battles", tabs: strip, find: true, sort: ["power", -1], pager: shown === "none" ? null : false, empty: t("grid.noData"),
        rows: picked.map(function (m) { return { name: m.name, member: m.name, alternate: m.alternate }; }),
        cols: [F.nameColumn()].concat(shown === "alt" ? [{ key: "alternate", label: t("mine.altFor"), asc: true, value: function (r) { return r.alternate; }, cell: function (r, v) { return t("mine.groupN", { g: v }); },
          filter: ["A", "B"].map(function (g) { return { key: g, label: t("mine.groupN", { g: g }), test: function (r) { return r.alternate === g; } }; }) }] : [], F.columns(["rank", "power", "castle"])),
        notes: [people && picked.some(function (m) { return people.past(m.name); }) ? t("members.notIn") : null]
      });
      box.replaceChildren(table);
      if (focus) box.querySelector('[data-key="' + shown + '"]').focus();
    }
    build();
    const when = played.map(function (b) { return F.brief(b.at); }).join(" " + t("mine.and") + " ");
    return [G.line(groups.capturedAt, [make("h2", {}, [t("mine.playersFor", { when: when }), turnout])]), box];
  }

  return { view: view, battles: battles };
});
