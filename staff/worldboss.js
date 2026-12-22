// World Boss (Tusk Berserker and the others). One capture per event, from the in-game rankings, which list only the
// top 100 players of the two kingdoms facing each other.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozWorldBoss = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const HOME = 127;
  const OURS = "KOZ";
  const order = { on: {}, sort: "run", dir: -1 };
  // run: the event shown in the rankings, or "" for the newest.
  const state = { q: "", on: {}, sort: "damage", dir: -1, run: "" };

  // Our kingdom against the other one, and what KOZ did in the top 100.
  function sums(e) {
    const ours = e.players.filter(function (p) { return p.alliance === OURS; });
    return {
      home: e.kingdoms.find(function (k) { return k.kingdom === HOME; }), away: e.kingdoms.find(function (k) { return k.kingdom !== HOME; }),
      listed: ours.length, damage: ours.reduce(function (s, p) { return s + p.damage; }, 0)
    };
  }

  // The Monday that starts an event's week. All bosses in a week are fought against the same kingdom.
  function week(run) {
    const at = new Date(run + "T00:00:00Z");
    at.setUTCDate(at.getUTCDate() - (at.getUTCDay() + 6) % 7);
    return at.toISOString().slice(0, 10);
  }

  // Events of the newest week. Older weeks stay on file until the page gets a way to choose one.
  function latest(list) { return list.filter(function (e) { return week(e.run) === week(list[0].run); }); }

  function view(captures) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozUI.make;
    const short = root.KozVanguard.short;
    const page = make("div", { class: "worldboss" }, [root.KozUI.heading(t("boss.title"))]);
    const list = latest(root.KozVanguard.events(captures));
    if (!list.length) {
      page.append(root.KozUI.missing(t("boss.missing")));
      return page;
    }
    const day = function (e) { return root.KozData.formatDay(e.run, lang); };
    const rival = sums(list[0]).away.kingdom;
    const read = list.map(function (e) { return e.capturedAt; }).sort().pop();
    // The kingdom that did more damage is marked, as on the other event pages. The game gives one decimal.
    const side = function (other) { return function (e, v) { const s = sums(e); return make("span", { class: v > s[other].totalDamage ? "ahead" : null }, [(v / 1e9).toFixed(1) + "G"]); }; };

    page.append(root.KozTable.create({
      heading: make("h2", {}, [t("boss.versus", { a: HOME, b: rival }), make("small", {}, [t("boss.week", { when: root.KozData.formatStamp(week(list[0].run), lang, true) })])]),
      rows: list, state: order, nameOf: day, updated: [["", read]],
      cols: [
        { key: "run", label: t("vanguard.event"), name: true, value: function (e) { return e.run; }, cell: day },
        { key: "boss", label: t("boss.boss"), asc: true, value: function (e) { return e.event; } },
        { key: "home", label: t("boss.kingdom", { n: HOME }), num: true, value: function (e) { return sums(e).home.totalDamage; }, cell: side("away"),
          info: { label: t("boss.kingdom", { n: HOME }), body: [make("p", {}, [t("boss.totals")])] } },
        { key: "away", label: t("boss.kingdom", { n: rival }), num: true, value: function (e) { return sums(e).away.totalDamage; }, cell: side("home") },
        // The higher total always wins.
        { key: "win", label: t("mine.result"), value: function (e) { const x = sums(e); return x.home.totalDamage > x.away.totalDamage ? 1 : 0; }, cell: function (e, v) { return root.KozUI.result(v === 1); } },
        { key: "listed", label: t("boss.listed"), num: true, value: function (e) { return sums(e).listed; } },
        { key: "damage", label: t("boss.ours"), num: true, value: function (e) { return sums(e).damage; }, cell: function (e, v) { return short(v); } }
      ]
    }));

    const section = make("section", {});
    page.append(section);

    function build(focus) {
      const e = list.find(function (x) { return x.run === state.run; }) || list[0];
      const from = function (n) { return { key: String(n), label: t("boss.kingdom", { n: n }), test: function (p) { return p.kingdom === n; } }; };
      const exact = function (p, v) { return v.toLocaleString("en-US"); };
      section.replaceChildren(
        make("h2", {}, [e.event, make("small", {}, [day(e)])]),
        root.KozTable.create({
          rows: e.players, state: state, search: "boss-q", nameOf: function (p) { return p.name; }, updated: [["", e.capturedAt]], sizes: [10, 25, 50],
          tie: function (a, b) { return a.rank - b.rank; },
          filters: [{ key: "players", label: t("boss.players"), options: [{ key: "", label: t("members.all") },
            { key: "ours", label: OURS, test: function (p) { return p.alliance === OURS; } }].concat(e.kingdoms.map(function (k) { return from(k.kingdom); })) }],
          aside: list.length > 1 ? root.KozUI.dropdown({ id: "boss-event", label: t("vanguard.event"), value: e.run,
            options: list.map(function (x) { return { key: x.run, label: x.event + ", " + root.KozData.formatStamp(x.run, lang, true) }; }),
            pick: function (key) { state.run = key; build("#boss-event"); } }) : null,
          notes: [t("boss.top")],
          cols: [
            { key: "name", label: t("duel.player"), name: true, asc: true, value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name; } },
            { key: "place", label: t("boss.place"), num: true, asc: true, value: function (p) { return p.rank; } },
            { key: "alliance", label: t("duel.alliance"), asc: true, value: function (p) { return p.alliance.toLowerCase(); }, cell: function (p) { return "[" + p.alliance + "]"; } },
            { key: "kingdom", label: t("boss.from"), num: true, asc: true, value: function (p) { return p.kingdom; } },
            { key: "damage", label: t("vanguard.damage"), num: true, value: function (p) { return p.damage; }, cell: function (p, v) { return short(v); }, title: exact }
          ]
        }));
      if (focus && section.querySelector(focus)) section.querySelector(focus).focus();
    }
    build();
    return page;
  }

  return { view: view, sums: sums, week: week, latest: latest };
});
