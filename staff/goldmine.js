// Gold Mine Conquest. Battle results from the in-game record, and who was picked for each group.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozGoldMine = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const sort = { sort: "at", dir: -1 };
  const picks = { q: "", on: {}, sort: "group", dir: -1 };

  // The game may keep only the latest battles, so every capture is read and repeats are dropped.
  function battles(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { c.battles.forEach(function (b) { seen[b.at] = seen[b.at] || b; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
  }

  // people: who has left (KozMembership.build).
  function view(captures, groups, people) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozUI.make;
    const when = function (at) { return root.KozData.formatStamp(at, lang, true); };
    const page = make("div", { class: "goldmine" }, [root.KozUI.heading(t("mine.title"))]);
    const list = battles(captures);
    if (!list.length) {
      page.append(root.KozUI.missing(t("mine.missing")));
      return page;
    }
    const wins = list.filter(function (b) { return b.win; }).length;
    const gold = function (ours) { return function (b, v) { return make("span", { class: b.win === ours ? "ahead" : null }, [v.toLocaleString("en-US")]); }; };
    page.append(
      root.KozTable.create({
        heading: make("h2", {}, [t("mine.battles"), make("small", {}, [t("mine.record", { wins: wins, losses: list.length - wins })])]),
        rows: list, state: sort, nameOf: function (b) { return b.opponent.name; }, updated: [["", captures[0].capturedAt]],
        tie: function (a, b) { return b.at.localeCompare(a.at); },
        cols: [
          { key: "at", label: t("mine.battle"), name: true, value: function (b) { return b.at; }, cell: function (b) { return when(b.at); } },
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
    );
    if (!groups) return page;

    const of = function (m) { return m.group || (m.alternate ? "alt" + m.alternate : "none"); };
    const label = { A: t("mine.groupN", { g: "A" }), B: t("mine.groupN", { g: "B" }), altA: t("mine.altN", { g: "A" }), altB: t("mine.altN", { g: "B" }), none: t("mine.none") };
    const order = ["A", "B", "altA", "altB", "none"];
    const played = groups.battles.map(function (at) { return list.find(function (b) { return b.at === at; }); }).filter(Boolean);
    page.append(
      make("h2", {}, [t("mine.event", { when: played.map(function (b) { return root.KozData.formatStamp(b.at, lang, true, true); }).join(" " + t("mine.and") + " ") }),
        make("small", {}, [played.map(function (b) {
          return t(b.win ? "mine.turnoutWin" : "mine.turnoutLoss", { g: b.group, picked: groups.members.filter(function (m) { return m.group === b.group; }).length, played: b.players });
        }).join(" ")])]),
      root.KozTable.create({
        people: people, notes: people ? [function (s) { return s.on && s.on.past ? t("vanguard.left") : t("members.hidden"); }] : null,
        rows: groups.members, state: picks, search: "mine-q", nameOf: function (m) { return m.name; }, updated: [["", groups.capturedAt]],
        tie: function (a, b) { return b.power - a.power; },
        // With no filter the table shows who was picked; everyone else is one choice away.
        filters: [{ key: "group", label: t("mine.group"), options: [{ key: "", label: t("mine.allPicked"), test: function (m) { return of(m) !== "none"; } }].concat(order.map(function (k) { return { key: k, label: label[k], test: function (m) { return of(m) === k; } }; })) }],
        cols: [
          { key: "name", label: t("allies.name"), name: true, asc: true, value: function (m) { return m.name.toLowerCase(); }, cell: function (m) { return m.name + (people && people.past(m.name) ? "*" : ""); } },
          { key: "group", label: t("mine.group"), value: function (m) { return -order.indexOf(of(m)); }, cell: function (m) { return label[of(m)]; } },
          { key: "rank", label: t("col.rank"), value: function (m) { return m.rank; }, cell: function (m) { return root.KozUI.badge(m.rank); } },
          { key: "power", label: t("stat.power"), num: true, value: function (m) { return m.power; }, cell: function (m, v) { return root.KozMembers.short(v); } }
        ]
      })
    );
    return page;
  }

  return { view: view, battles: battles };
});
