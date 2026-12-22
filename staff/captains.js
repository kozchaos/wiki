// Ship Captains. Schedule has one row per day: past days from the in-game Alliance Log, days to come from the leaders'
// own rotation sheet (rotation.js), shown as it is. The sheet also fills in days the log hasn't been read for yet. The days it leaves out are added, with the Duel leaders on weekends. By member counts turns.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozCaptains = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const members = { q: "", on: {}, sort: "last", dir: -1 };
  const days = { q: "", on: {}, sort: "date", dir: 1 };
  const helping = {};
  let show = "schedule";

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

  // Who can be captain Monday to Wednesday by that notice, and of those, who has had no turn and who isn't planned.
  function gaps(list, capture, plan) {
    const had = new Set(list.map(function (a) { return a.captain; }));
    const planned = new Set(((plan && plan.turns) || []).map(function (p) { return p.name; }));
    const eligible = ((capture && capture.members) || []).filter(function (m) { return ["R3", "R2"].includes(m.rank) && m.castle >= 20; }).map(function (m) { return m.name; });
    return { eligible: eligible, noTurn: eligible.filter(function (n) { return !had.has(n); }), unscheduled: eligible.filter(function (n) { return !planned.has(n); }) };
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
    return best ? { name: best.name, duel: true, leads: duel.days.some(function (d) { return d !== "final"; }) } : null;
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

  // The sheet's captain for a day. A saved schedule is only a plan, so it says nothing about a day that is over.
  function entered(plan, date) {
    const turn = plan && plan.live ? plan.turns.find(function (p) { return p.date === date; }) : null;
    return turn ? turn.name : null;
  }

  // Every day in one list: the log's, then the days since it was last read, then the days to come. A day since then
  // has the sheet's captain until the log is read; turns are counted from the log only.
  function timeline(plan, list, duel, rankOf, now) {
    const today = root.KozData.mountainDay(now);
    const past = list.map(function (a) { return { date: root.KozData.mountainDay(new Date(a.at)), name: a.captain, by: a.by, at: a.at, past: true }; });
    if (past.length) for (let date = addDays(past[0].date, 1); date < today; date = addDays(date, 1)) past.push({ date: date, name: entered(plan, date), past: true, unread: true });
    return past.concat(calendar(plan, list, duel, rankOf, now)).sort(function (a, b) { return a.date.localeCompare(b.date); });
  }

  // low: a list the dashboard links to, as #/captains/no-turn or #/captains/not-scheduled. "schedule" and "members" open that view.
  // membership: who has left (KozMembership.build).
  function view(captures, capture, plan, duel, low, membership) {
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
    const rank = function (get) { return { key: "rank", label: t("col.rank"), value: get, cell: function (r, v) { return v ? root.KozUI.badge(v) : "–"; } }; };
    const since = root.KozData.formatStamp(list[list.length - 1].at, lang, true, true);
    const updated = [["", captures[0].capturedAt]];
    const both = plan ? [[t("captains.logDate"), captures[0].capturedAt], [t("captains.planDate"), plan.capturedAt]] : updated;
    const had = function (p) { return p.count > 0; };

    // What a name needs beside it: a line under it, or an asterisk for someone who has left.
    const listed = ((capture && capture.members) || []).map(function (m) { return m.name; });
    const gone = function (name) { return !!membership && membership.gone.includes(name) && !listed.includes(name); };
    function remark(p) {
      if (p.leads) return t("captains.leads");
      if (p.past && !p.unread) return null;
      const unknown = listed.length && !listed.includes(p.name) && !gone(p.name);
      const near = unknown ? root.KozRotation.closest(p.name, listed) : null;
      return [p.unread ? t("captains.entered") : null, near ? t("captains.meant", { name: near }) : unknown ? t("captains.notListed") : null].filter(Boolean).join(", ") || null;
    }

    const lists = gaps(list, capture, plan);
    const only = { "no-turn": { label: t("captains.noTurn", { from: since }), names: lists.noTurn }, "not-scheduled": { label: t("captains.unscheduled"), names: lists.unscheduled } }[low];
    if (only) { show = "members"; members.q = ""; members.on = {}; }

    function memberTable() {
      return root.KozTable.create({
        people: membership, notes: membership ? [function (s) { return s.on && s.on.past ? t("members.notIn") : null; }] : null,
        rows: people, state: members, search: "captain-q", nameOf: function (p) { return p.name; }, updated: both,
        tie: function (a, b) { return String(b.rank || "").localeCompare(String(a.rank || "")) || a.name.localeCompare(b.name); },
        only: only ? { label: only.label, test: function (p) { return only.names.includes(p.name); }, clear: function () { location.hash = "#/captains"; } } : null,
        filters: [{ key: "turn", label: t("captains.count"), options: [{ key: "", label: t("members.all") }, { key: "had", label: t("captains.had"), test: had }, { key: "none", label: t("captains.none"), test: function (p) { return !had(p); } }] }],
        cols: [
          { key: "name", label: t("allies.name"), name: true, asc: true, value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name + (membership && membership.past(p.name) ? "*" : ""); } },
          rank(function (p) { return p.rank; }),
          { key: "count", label: t("captains.count"), sub: function () { return t("captains.since", { from: since }); }, value: function (p) { return p.count; } },
          { key: "last", label: t("captains.last"), value: function (p) { return p.last; }, cell: function (p, v) { return v ? day(root.KozData.mountainDay(new Date(v))) : "–"; } }
        ].concat(plan ? [{ key: "next", label: t("captains.next"), asc: true, value: function (p) { return p.next; }, cell: function (p, v) { return day(v); } }] : [])
      });
    }
    function rules() {
      return [make("dl", {}, RULES.map(function (r) { return make("div", {}, [make("dt", {}, [t(r[0])]), make("dd", {}, [t(r[1])])]); })), make("p", {}, [t("captains.howFrom")])];
    }
    function dayTable() {
      const rows = timeline(plan, list, duel, rankOf, new Date());
      const time = function (at) { return new Date(at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }); };
      return root.KozTable.create({
        rows: rows, state: days, search: "captain-q", nameOf: function (p) { return p.name || ""; },
        notes: [rows.some(function (p) { return p.name && gone(p.name); }) ? t("members.notIn") : null, plan && plan.skipped ? t("captains.skipped", { n: plan.skipped }) : null],
        updated: both,
        tie: function (a, b) { return a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)); },
        filters: [{ key: "days", label: t("captains.show"), options: [
          { key: "", label: t("captains.upcoming"), test: function (p) { return !p.past; } },
          { key: "all", label: t("members.all") }
        ] }],
        cols: [
          { key: "date", label: t("captains.date"), name: true, asc: true, value: function (p) { return p.date; }, cell: function (p) { return day(p.date); } },
          { key: "captain", label: t("captains.captain"), asc: true, info: { label: t("captains.how"), body: rules() }, value: function (p) { return p.name ? p.name.toLowerCase() : null; },
            cell: function (p) { return p.name ? make("span", {}, [p.name + (gone(p.name) ? "*" : ""), remark(p) ? make("small", { class: "under" }, [remark(p)]) : null]) : t(p.past ? "captains.unread" : "captains.open"); } },
          rank(function (p) { return rankOf[p.name]; }),
          // Nobody has been appointed yet on a day still to come.
          { key: "by", label: t("captains.by"), asc: true, only: function (s) { return !!(s.on && s.on.days); }, value: function (p) { return p.by; }, cell: function (p, v) { return v ? make("span", {}, [v, make("small", {}, [" " + time(p.at)])]) : "–"; } }
        ]
      });
    }

    const VIEWS = { schedule: ["captains.schedule", dayTable], members: ["captains.member", memberTable] };
    if (VIEWS[low]) show = low;
    let table = null;
    const help = root.KozUI.guide({
      title: t("captains.helpTitle"), state: helping, link: { href: root.KozRotation.LINK, label: t("captains.update") },
      items: [t("captains.helpAccess"), t("captains.helpPick"), t("captains.helpNew"), t("captains.helpClear"), t("captains.helpShown"), t("captains.helpLog")]
    });
    const beside = make("div", { class: "beside" }, [help]);
    let views = make("span");
    if (plan && !plan.live) page.append(root.KozUI.missing(t("captains.sheetDown", { date: root.KozData.formatStamp(plan.capturedAt, lang, true, true) })));
    page.append(make("div", { class: "views" }, [views]));
    function draw(focus) {
      const now = root.KozUI.switcher(t("captains.view"), Object.keys(VIEWS).map(function (k) {
        return { key: k, label: t(VIEWS[k][0]), on: show === k, click: function () { show = k; draw('[data-key="' + k + '"]'); } };
      }));
      views.replaceWith(now);
      views = now;
      const next = VIEWS[show][1]();
      help.hidden = show !== "schedule";
      if (table) table.replaceWith(next);
      else { beside.append(next); page.append(beside); }
      table = next;
      if (focus) page.querySelector(focus).focus();
    }
    draw();
    return page;
  }

  return { view: view, history: history, roster: roster, turns: turns, upcoming: upcoming, calendar: calendar, timeline: timeline, gaps: gaps };
});
