// The dashboard. One card per page, each from that page's newest capture with its own date.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozDashboard = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  function view(d) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozData.make;
    const short = root.KozMembers.short;
    function card(href, title, capturedAt, rows) {
      return make("section", { class: "card" }, [
        make("h2", {}, [make("a", { href: "#/" + href }, [title])]),
        root.KozData.stamp(capturedAt),
        make("dl", {}, rows.map(function (r) { return make("div", {}, [make("dt", {}, [r[0]]), make("dd", {}, [r[1]])]); }))
      ]);
    }
    const cards = [];
    if (d.members) {
      const list = root.KozMembers.joined(d.members, d.rankings);
      const sum = list.reduce(function (s, m) { return s + (m.power || 0); }, 0);
      const away = list.filter(function (m) { return root.KozData.hoursSince(m.lastLogin) >= 72; }).length;
      cards.push(card("members", t("members.title"), d.members.capturedAt, [[t("dash.members"), String(list.length)], [t("dash.totalPower"), short(sum)], [t("dash.away"), String(away)]]));
    }
    if (d.duel) {
      const D = root.KozDuel;
      const week = function (tag) { return d.duel.players.reduce(function (s, p) { return s + (p.alliance === tag ? p.total : 0); }, 0); };
      const top = d.duel.players.filter(function (p) { return p.alliance === "KOZ"; }).sort(function (a, b) { return b.total - a.total; })[0];
      cards.push(card("duel", t("duel.title"), d.duel.capturedAt, d.duel.alliances.filter(function (a) { return week(a.tag); }).map(function (a) { return [D.full(a), D.points(week(a.tag))]; })
        .concat([[t("dash.topScorer"), top.name + ", " + D.points(top.total)]])));
    }
    if (d.goldmine.length) {
      const list = root.KozGoldMine.battles(d.goldmine);
      cards.push(card("gold-mine", t("mine.title"), d.goldmine[0].capturedAt, list.slice(0, 2).map(function (b) {
        return [t("mine.groupN", { g: b.group }) + ", " + root.KozData.formatStamp(b.at, lang, true), t(b.win ? "mine.win" : "mine.loss") + ", [" + b.opponent.tag + "]"];
      }).concat([[t("dash.allBattles"), t("dash.winLoss", { wins: list.filter(function (b) { return b.win; }).length, losses: list.filter(function (b) { return !b.win; }).length })]])));
    }
    if (d.captains.length) {
      cards.push(card("captains", t("captains.title"), d.captains[0].capturedAt, root.KozCaptains.history(d.captains).slice(0, 3).map(function (a) { return [root.KozData.formatStamp(a.at, lang, true), a.captain]; })));
    }
    return make("div", { class: "dashboard" }, [make("h1", {}, [t("dash.title")]), make("div", { class: "cards" }, cards)]);
  }

  return { view: view };
});
