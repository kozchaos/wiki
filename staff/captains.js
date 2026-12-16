// Ship Captains. By member and By date come from the in-game Alliance Log: who has been captain. Upcoming and
// Next turn come from the leaders' own schedule, shown as it is. The days it leaves out are added, with the Duel leaders on weekends.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozCaptains = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const members = { q: "", on: {}, sort: "last", dir: -1 };
  const dates = { q: "", sort: "at", dir: -1 };
  const plans = { q: "", sort: "date", dir: 1 };
  let show = "member";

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

  // Planned turns still to come: from today on, leaving out a day the log already has a captain for.
  // A turn belongs to the evening it starts, so both sides are compared by their date in Mountain Time.
  function upcoming(plan, list, now) {
    const today = root.KozData.mountainDay(now);
    const done = list.map(function (a) { return root.KozData.mountainDay(new Date(a.at)); });
    return ((plan && plan.turns) || []).filter(function (p) { return p.date >= today && !done.includes(p.date); });
  }

  // How each day's captain is chosen, from the R5's notice in the game (Dec 7, 2026).
  const RULES = [["captains.dayRotation", "captains.ruleRotation"], ["captains.dayChoice", "captains.ruleChoice"], ["captains.dayLeaders", "captains.ruleLeaders"], ["captains.dayTopR3", "captains.ruleTopR3"], ["captains.dayTopR4", "captains.ruleTopR4"]];

  // Who can be captain Monday to Wednesday by that notice, and of those, who has had no turn, who has had more than
  // one (any day counts, most turns first) and who isn't planned.
  function gaps(list, capture, plan) {
    const had = {};
    turns(list).forEach(function (p) { had[p.name] = p.count; });
    const planned = new Set(((plan && plan.turns) || []).map(function (p) { return p.name; }));
    const eligible = ((capture && capture.members) || []).filter(function (m) { return ["R3", "R2"].includes(m.rank) && m.castle >= 20; }).map(function (m) { return m.name; });
    return { eligible: eligible, noTurn: eligible.filter(function (n) { return !had[n]; }), repeat: eligible.filter(function (n) { return had[n] > 1; }).sort(function (a, b) { return had[b] - had[a] || a.localeCompare(b); }), counts: had, unscheduled: eligible.filter(function (n) { return !planned.has(n); }) };
  }

  function addDays(date, n) { return new Date(Date.parse(date + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10); }
  function weekday(date) { return new Date(date + "T00:00:00Z").getUTCDay(); }
  // A Duel week runs Monday to Saturday, and its ranking decides that Saturday and the Sunday after.
  function monday(date) { return addDays(date, -((weekday(date) + 6) % 7)); }

  // The member with the most points that week, among the ranks a weekend day is for. Nobody until there are points.
  function leader(duel, date, rankOf) {
    const ranks = { 6: ["R3"], 0: ["R4", "R5"] }[weekday(date)];
    if (!ranks || !duel || duel.week !== monday(date)) return null;
    const best = duel.players.filter(function (p) { return p.alliance === "KOZ" && p.total > 0 && ranks.includes(rankOf[p.name]); }).sort(function (a, b) { return b.total - a.total; })[0];
    return best ? { name: best.name, leads: duel.days.some(function (d) { return d !== "final"; }) } : null;
  }

  // The planned turns, plus every other day of this week and next.
  function calendar(plan, list, duel, rankOf, now) {
    const today = root.KozData.mountainDay(now);
    const done = list.map(function (a) { return root.KozData.mountainDay(new Date(a.at)); });
    const rows = upcoming(plan, list, now).map(function (p) { return { date: p.date, name: p.name, leads: false }; });
    for (let date = today; date <= addDays(monday(today), 13); date = addDays(date, 1)) {
      if (done.includes(date) || rows.some(function (r) { return r.date === date; })) continue;
      rows.push(Object.assign({ date: date, name: null, leads: false }, leader(duel, date, rankOf)));
    }
    return rows.sort(function (a, b) { return a.date.localeCompare(b.date); });
  }

  // low: a list the dashboard links to, as #/captains/no-turn, more-than-one or not-scheduled. "upcoming" opens that view.
  function view(captures, capture, plan, duel, low) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozUI.make;
    const page = make("div", { class: "captains" });
    const title = root.KozUI.heading(t("captains.title"));
    page.append(title);
    const list = history(captures);
    if (!list.length) {
      page.append(root.KozUI.missing(t("captains.missing")));
      return page;
    }
    const people = roster(list, capture);
    const rankOf = {};
    const person = {};
    const ahead = upcoming(plan, list, new Date());
    people.forEach(function (p) {
      const turn = ahead.find(function (x) { return x.name === p.name; });
      p.next = turn ? turn.date : null;
      rankOf[p.name] = p.rank;
      person[p.name] = p;
    });
    const day = function (date) { return date ? root.KozData.formatDay(date, lang) : "–"; };
    const when = function (at) { return at ? root.KozData.formatStamp(at, lang, true) : "–"; };
    const rank = function (get) { return { key: "rank", label: t("col.rank"), width: "12%", value: get, cell: function (r, v) { return v ? root.KozUI.badge(v) : "–"; } }; };
    const since = root.KozData.formatStamp(list[list.length - 1].at, lang, true, true);
    const updated = [["", captures[0].capturedAt]];
    const both = plan ? [[t("captains.logDate"), captures[0].capturedAt], [t("captains.planDate"), plan.capturedAt]] : updated;
    const had = function (p) { return p.count > 0; };

    const lists = gaps(list, capture, plan);
    const only = { "no-turn": { label: t("captains.noTurn", { from: since }), names: lists.noTurn }, "more-than-one": { label: t("captains.repeat"), names: lists.repeat }, "not-scheduled": { label: t("captains.unscheduled"), names: lists.unscheduled } }[low];
    if (only) { show = "member"; members.q = ""; members.on = {}; }

    function memberTable() {
      return root.KozTable.create({
        rows: people, state: members, search: "captain-q", nameOf: function (p) { return p.name; }, updated: both,
        tie: function (a, b) { return String(b.rank || "").localeCompare(String(a.rank || "")) || a.name.localeCompare(b.name); },
        only: only ? { label: only.label, test: function (p) { return only.names.includes(p.name); }, clear: function () { location.hash = "#/captains"; } } : null,
        filters: [{ key: "turn", label: t("captains.count"), options: [{ key: "", label: t("members.all") }, { key: "had", label: t("captains.had"), test: had }, { key: "none", label: t("captains.none"), test: function (p) { return !had(p); } }] }],
        cols: [
          { key: "name", label: t("allies.name"), name: true, asc: true, width: plan ? "24%" : "28%", value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name; } },
          rank(function (p) { return p.rank; }),
          { key: "count", label: t("captains.count"), width: "14%", sub: function () { return t("captains.since", { from: since }); }, value: function (p) { return p.count; } },
          { key: "last", label: t("captains.last"), width: "18%", value: function (p) { return p.last; }, cell: function (p, v) { return when(v); } },
          { key: "by", label: t("captains.by"), width: "16%", asc: true, value: function (p) { return p.by; } }
        ].concat(plan ? [{ key: "next", label: t("captains.next"), width: "16%", asc: true, value: function (p) { return p.next; }, cell: function (p, v) { return day(v); } }] : [])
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

    function rules() {
      return [make("dl", {}, RULES.map(function (r) { return make("div", {}, [make("dt", {}, [t(r[0])]), make("dd", {}, [t(r[1])])]); })), make("p", {}, [t("captains.howFrom")])];
    }
    function planTable() {
      const of = function (p) { return person[p.name] || { rank: null, count: null, last: null }; };
      return root.KozTable.create({
        heading: make("h2", {}, [t("captains.plan"), make("small", {}, [t("captains.planNote")])]),
        rows: calendar(plan, list, duel, rankOf, new Date()), state: plans, search: "captain-q", nameOf: function (p) { return p.name || ""; },
        updated: duel ? both.concat([[t("captains.duelDate"), duel.capturedAt]]) : both,
        tie: function (a, b) { return a.date.localeCompare(b.date); },
        cols: [
          { key: "date", label: t("captains.date"), name: true, asc: true, width: "22%", value: function (p) { return p.date; }, cell: function (p) { return day(p.date); } },
          { key: "captain", label: t("captains.captain"), width: "32%", asc: true, info: { label: t("captains.how"), body: rules() }, value: function (p) { return p.name ? p.name.toLowerCase() : null; },
            cell: function (p) { return p.name ? make("span", {}, [p.name, p.leads ? make("small", {}, [" " + t("captains.leads")]) : null]) : t("captains.open"); } },
          rank(function (p) { return of(p).rank; }),
          { key: "count", label: t("captains.count"), width: "16%", sub: function () { return t("captains.since", { from: since }); }, value: function (p) { return of(p).count; } },
          { key: "last", label: t("captains.last"), width: "18%", value: function (p) { return of(p).last; }, cell: function (p, v) { return when(v); } }
        ]
      });
    }

    const VIEWS = { member: ["captains.member", memberTable], date: ["captains.bydate", dateTable], upcoming: ["captains.upcoming", planTable] };
    if (low === "upcoming") show = "upcoming";
    if (!plan && show === "upcoming") show = "member";
    let table = null;
    let views = make("span");
    title.append(views);
    function draw(focus) {
      const now = root.KozUI.tabs(t("captains.view"), Object.keys(VIEWS).filter(function (k) { return plan || k !== "upcoming"; }).map(function (k) {
        return { key: k, label: t(VIEWS[k][0]), on: show === k, click: function () { show = k; draw('[data-key="' + k + '"]'); } };
      }));
      views.replaceWith(now);
      views = now;
      const next = VIEWS[show][1]();
      if (table) table.replaceWith(next);
      else page.append(next);
      table = next;
      if (focus) page.querySelector(focus).focus();
    }
    draw();
    return page;
  }

  return { view: view, history: history, roster: roster, turns: turns, upcoming: upcoming, calendar: calendar, gaps: gaps };
});
