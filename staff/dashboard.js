// The dashboard: where things stand, who may need a nudge, and the top ten. Each card shows its own date.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozDashboard = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const TOP = 10;

  function view(d) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const UI = root.KozUI;
    const make = UI.make;
    const short = root.KozMembers.short;
    const D = root.KozDuel;
    const list = d.members ? root.KozMembers.joined(d.members, d.rankings) : [];

    function card(href, title, capturedAt, kids) {
      return UI.card("#/" + href, title, Array.isArray(capturedAt) ? capturedAt : [["", capturedAt]], kids);
    }
    function top(rows, value, show) {
      return UI.places(rows.slice().sort(function (a, b) { return (value(b) || 0) - (value(a) || 0); }).slice(0, TOP).map(function (r) { return [r.name, show(value(r) || 0)]; }));
    }

    const page = make("div", { class: "dashboard" }, [UI.heading(t("dash.title"))]);
    const now = [];
    const crew = [];
    if (d.members) {
      now.push(card("members", t("members.title"), d.members.capturedAt, UI.facts([[t("dash.members"), String(list.length)], [t("dash.totalPower"), short(list.reduce(function (s, m) { return s + (m.power || 0); }, 0))]])));
    }
    if (d.duel) {
      const week = function (tag) { return d.duel.players.reduce(function (s, p) { return s + (p.alliance === tag ? p.total : 0); }, 0); };
      const closed = d.duel.days.filter(function (x) { return x === "final"; }).length;
      now.push(card("duel", t("duel.title"), d.duel.capturedAt, UI.facts(d.duel.alliances.map(function (a) { return [D.full(a), D.points(week(a.tag))]; }).concat([[t("dash.closed"), t("dash.closedOf", { n: closed })]]))));
    }
    if (d.goldmine.length) {
      const battles = root.KozGoldMine.battles(d.goldmine);
      const wins = battles.filter(function (b) { return b.win; }).length;
      now.push(card("gold-mine", t("mine.title"), d.goldmine[0].capturedAt, UI.facts(battles.slice(0, 2).map(function (b) {
        return [t("mine.groupN", { g: b.group }) + ", " + root.KozData.formatStamp(b.at, lang, true, true), make("span", {}, ["[" + b.opponent.tag + "] ", UI.result(b.win)])];
      }).concat([[t("dash.allBattles"), t("dash.winLoss", { wins: wins, losses: battles.length - wins })]]))));
    }
    page.append(make("div", { class: "cards three" }, now));
    const marshal = root.KozVanguard.events(d.vanguard)[0];
    if (marshal) {
      const V = root.KozVanguard;
      page.append(make("div", { class: "cards" }, [card("vanguard", t("vanguard.title"), marshal.capturedAt, [UI.split(
        [UI.facts([[t("dash.latestEvent"), root.KozData.formatDay(marshal.run, lang)], [t("vanguard.level"), String(marshal.difficulty)], [t("members.title"), String(marshal.members.length)], [t("dash.totalDamage"), V.short(V.total(marshal))]])],
        [UI.over(t("dash.top", { n: 5 })), UI.places(marshal.members.slice(0, 5).map(function (m) { return [m.name, V.short(m.damage)]; }))]
      )])]));
    }

    if (d.members && d.captains.length && d.plan) {
      const C = root.KozCaptains;
      const log = C.history(d.captains);
      const at = d.captains[0].capturedAt;
      const gaps = C.gaps(log, d.members, d.plan);
      const rankOf = {};
      d.members.members.forEach(function (m) { rankOf[m.name] = m.rank; });
      // Both cards show one date, the newest read of the log. The pages they open date every source.
      crew.push(card("captains/upcoming", t("captains.nextCard"), at, UI.facts(C.calendar(d.plan, log, d.duel, rankOf, new Date()).slice(0, 7).map(function (r) {
        return [root.KozData.formatDay(r.date, lang), r.name ? make("span", {}, [r.name, r.leads ? make("small", {}, [" " + t("captains.leads")]) : null]) : make("span", { class: "open" }, [t("captains.open")])];
      }))));
      crew.push(card("captains", t("captains.turnsCard"), at, [
        UI.facts([[t("captains.eligible"), String(gaps.eligible.length)]]),
        UI.watch("#/captains/no-turn", t("captains.noTurn", { from: root.KozData.formatStamp(log[log.length - 1].at, lang, true, true) }), gaps.noTurn, 5),
        UI.watch("#/captains/not-scheduled", t("captains.unscheduled"), gaps.unscheduled, 5)
      ]));
    }
    if (crew.length) page.append(make("h2", {}, [t("dash.captains")]), make("div", { class: "cards two" }, crew));

    const low = [];
    if (d.duel) {
      const ours = d.duel.players.filter(function (p) { return p.alliance === "KOZ"; });
      low.push(card("duel", t("dash.lowDuel"), d.duel.capturedAt, D.seenDays(d.duel).map(function (day) {
        const open = d.duel.days[D.DAYS.indexOf(day)] === "open";
        return UI.watch("#/duel/no-points-" + day, t("duel." + day) + (open ? " " + t("dash.soFar") : ""), ours.filter(function (p) { return D.noPoints(p, day); }).map(function (p) { return p.name; }));
      })));
    }
    if (d.members) {
      const names = function (k) { return list.filter(root.KozMembers.LOW[k]).map(function (m) { return m.name; }); };
      low.push(card("members", t("dash.lowOffline"), d.members.capturedAt, ["offline-1", "offline-2", "offline-3"].map(function (k) { return UI.watch("#/members/" + k, t("low." + k), names(k)); })));
      if (d.rankings) low.push(card("members", t("dash.lowDonations"), d.rankings.capturedAt, [UI.watch("#/members/no-donations", t("low.no-donations"), names("no-donations"))]));
    }
    page.append(make("h2", {}, [t("dash.low")]), make("div", { class: "cards three" }, low));

    const best = [];
    if (d.duel) best.push(card("duel", t("dash.topDuel"), d.duel.capturedAt, [top(d.duel.players.filter(function (p) { return p.alliance === "KOZ"; }), function (p) { return p.total; }, D.points)]));
    if (d.rankings) {
      [["power", "stat.power", short], ["kills", "stat.kills", short], ["donations", "members.donations", function (n) { return n.toLocaleString("en-US"); }]].forEach(function (x) {
        best.push(card("members", t(x[1]), d.rankings.capturedAt, [top(list, function (m) { return m[x[0]]; }, x[2])]));
      });
    }
    page.append(make("h2", {}, [t("dash.top", { n: TOP })]), make("div", { class: "cards four" }, best));
    return page;
  }

  return { view: view };
});
