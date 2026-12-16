// Gold Mine Conquest. Battle results from the in-game record, and who was picked for each group.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozGoldMine = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const state = { group: "" };

  // The game may keep only the latest battles, so every capture is read and repeats are dropped.
  function battles(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { c.battles.forEach(function (b) { seen[b.at] = seen[b.at] || b; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
  }

  function view(captures, groups) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozData.make;
    const num = function (n) { return n.toLocaleString("en-US"); };
    const page = make("div", { class: "members goldmine" }, [make("h1", {}, [t("mine.title")])]);
    const list = battles(captures);
    if (!list.length) {
      page.append(make("p", { class: "err", role: "alert" }, [t("mine.missing")]));
      return page;
    }
    const wins = list.filter(function (b) { return b.win; }).length;
    const ahead = function (text, on) { return on ? make("b", { class: "ahead" }, [text]) : text; };
    page.append(
      root.KozData.stamp(captures[0].capturedAt),
      make("p", { class: "match" }, [t("mine.record", { wins: wins, losses: list.length - wins, n: list.length })]),
      root.KozData.table(
        [["mine.battle", "name"], ["mine.group"], ["mine.opponent"], ["mine.result"], ["mine.ourGold", "num"], ["mine.theirGold", "num"], ["mine.ourPlayers", "num"], ["mine.theirPlayers", "num"]],
        list.map(function (b) {
          const o = b.opponent;
          return [
            root.KozData.formatStamp(b.at, lang, true), b.group,
            make("span", {}, ["[" + o.tag + "] " + o.name, make("small", { class: "mute" }, [" " + t("mine.from", { kingdom: o.kingdom, group: o.group })])]),
            make("span", { class: "badge " + (b.win ? "win" : "loss") }, [t(b.win ? "mine.win" : "mine.loss")]),
            ahead(num(b.gold), b.win), ahead(num(o.gold), !b.win), String(b.players), String(o.players)
          ];
        })
      )
    );
    if (!groups) return page;

    const chips = make("div", { class: "chips", role: "group", "aria-label": t("mine.group") });
    const holder = make("div");
    const of = function (m) { return m.group || (m.alternate ? "alt" + m.alternate : "none"); };
    const label = { A: t("mine.groupN", { g: "A" }), B: t("mine.groupN", { g: "B" }), altA: t("mine.altN", { g: "A" }), altB: t("mine.altN", { g: "B" }), none: t("mine.none") };
    // With no filter the table shows who was picked; everyone else is one tap away.
    const inGroup = function (m, k) { return k ? of(m) === k : of(m) !== "none"; };
    const order = ["A", "B", "altA", "altB", "none"];
    const ranked = groups.members.slice().sort(function (a, b) { return order.indexOf(of(a)) - order.indexOf(of(b)) || b.power - a.power; });
    function draw(focus) {
      chips.replaceChildren.apply(chips, [""].concat(order).map(function (k) {
        const n = ranked.filter(function (m) { return inGroup(m, k); }).length;
        return make("button", { type: "button", "data-group": k, "aria-pressed": String(state.group === k), onclick: function () { state.group = k; draw('[data-group="' + k + '"]'); } },
          [k ? label[k] : t("mine.allPicked"), " ", make("small", {}, [String(n)])]);
      }));
      holder.replaceChildren(root.KozData.table([["allies.name", "name"], ["col.rank"], ["stat.power", "num"], ["mine.group"]],
        ranked.filter(function (m) { return inGroup(m, state.group); }).map(function (m) {
          return [m.name, make("span", { class: "badge " + m.rank.toLowerCase() }, [m.rank]), root.KozMembers.short(m.power), label[of(m)]];
        })));
      if (focus) page.querySelector(focus).focus();
    }
    const played = groups.battles.map(function (at) { return list.find(function (b) { return b.at === at; }); }).filter(Boolean);
    page.append(
      make("h2", {}, [t("mine.picked", { when: played.map(function (b) { return root.KozData.formatStamp(b.at, lang, true, true); }).reverse().join(", ") })]),
      make("p", { class: "sum" }, [t("mine.pickedLead")]),
      root.KozData.stamp(groups.capturedAt),
      make("p", { class: "sum" }, [played.map(function (b) {
        return t("mine.turnout", { g: b.group, picked: ranked.filter(function (m) { return m.group === b.group; }).length, played: b.players, when: root.KozData.formatStamp(b.at, lang, true) });
      }).join(" ")]),
      chips, holder
    );
    draw();
    return page;
  }

  return { view: view, battles: battles };
});
