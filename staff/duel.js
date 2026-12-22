// Alliance Duel. The points are captured from the game. The tier is a calculation made here,
// from a rule the reader can change; it is never saved with the points.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozDuel = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat"];
  const TIERS = ["top", "active", "engaged", "coasting", "inactive"];
  // Starting values come from the REAP sheets. need: null means "all counted days but one".
  const RULE = { top: 2600000, active: 1000000, engaged: 540000, need: null, open: false };
  const KEY = "koz-duel-rule";
  const SHOW = "koz-duel-tier";
  const state = { q: "", on: {}, side: "KOZ", sort: "total", dir: -1, options: false };
  let rule = null;

  function countedDays(capture, r) {
    return DAYS.map(function (d, i) { return i; }).filter(function (i) {
      return capture.days[i] === "final" || (r.open && capture.days[i] === "open");
    });
  }

  // Days before a player joined (null) don't count for or against them.
  function tierOf(player, capture, r) {
    const points = countedDays(capture, r).map(function (i) { return player.days[i]; }).filter(function (v) { return v != null; });
    if (!points.length) return "";
    if (!points.some(function (v) { return v > 0; })) return "inactive";
    const need = Math.max(1, Math.min(points.length, r.need == null ? points.length - 1 : r.need));
    const hits = function (mark) { return points.filter(function (v) { return v >= mark; }).length >= need; };
    return hits(r.top) ? "top" : hits(r.active) ? "active" : hits(r.engaged) ? "engaged" : "coasting";
  }

  function average(player, capture) {
    const points = countedDays(capture, { open: false }).map(function (i) { return player.days[i]; }).filter(function (v) { return v != null; });
    return points.length ? Math.round(points.reduce(function (s, v) { return s + v; }, 0) / points.length) : null;
  }

  function dayTotal(capture, tag, i) {
    return capture.players.reduce(function (s, p) { return s + (p.alliance === tag && p.days[i] != null ? p.days[i] : 0); }, 0);
  }

  // Whether a day's points are on file for an alliance. A report can cover one alliance and not the other.
  function covered(capture, tag, i) {
    return capture.days[i] !== "none" && capture.players.some(function (p) { return p.alliance === tag && p.days[i] != null; });
  }

  function validRule(r) {
    const num = function (v) { return typeof v === "number" && Number.isFinite(v) && v > 0; };
    return !!r && num(r.top) && num(r.active) && num(r.engaged) && r.top > r.active && r.active > r.engaged &&
      (r.need === null || (Number.isInteger(r.need) && r.need >= 1 && r.need <= 6)) && typeof r.open === "boolean";
  }

  function loadRule() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (validRule(saved)) return saved;
    } catch (e) { /* no saved rule */ }
    return Object.assign({}, RULE);
  }

  function saveRule() {
    try { localStorage.setItem(KEY, JSON.stringify(rule)); } catch (e) { /* private mode */ }
  }

  function points(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(3) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return Math.round(n / 1e3) + "K";
    return String(n);
  }

  function full(a) { return "[" + a.tag + "]" + (a.name ? " " + a.name : ""); }

  // Days with points to look at: closed ones, and the open one if it was captured part way.
  function seenDays(capture) { return DAYS.filter(function (d, i) { return capture.days[i] !== "none"; }); }

  // Who had no points on a day, for the dashboard and its links (#/duel/no-points-tue). Only days the player was in.
  function noPoints(player, day) { return player.days[DAYS.indexOf(day)] === 0; }

  function tierShown() {
    try { return localStorage.getItem(SHOW) === "1"; } catch (e) { return false; }
  }

  // weeks: every week on file, newest first. onWeek(week) loads another one.
  // people: who has left (KozMembership.build).
  function view(capture, weeks, onWeek, low, people) {
    const t = root.KozI18n.t;
    const make = root.KozUI.make;
    const page = make("div", { class: "duel" });
    page.append(root.KozUI.heading(t("duel.title")));
    if (!capture || !Array.isArray(capture.players)) {
      page.append(root.KozUI.missing(t("duel.missing")));
      return page;
    }
    rule = rule || loadRule();
    let tiersOn = tierShown();
    const gone = function (p) { return p.alliance === "KOZ" && !!people && people.past(p.name); };
    const lowDay = seenDays(capture).find(function (d) { return low === "no-points-" + d; });
    if (lowDay) { state.q = ""; state.on = {}; state.side = "KOZ"; }
    const num = function (n) { return n.toLocaleString("en-US"); };
    // The week of Dec 7 came from a KOZ-only report, so a week can have no opponent points.
    const has = function (a) { return capture.players.some(function (p) { return p.alliance === a.tag; }); };
    const sides = capture.alliances.filter(has);
    if (!sides.some(function (a) { return a.tag === state.side; })) state.side = capture.alliances[0].tag;

    const week = root.KozUI.dropdown({
      id: "duel-week", label: t("duel.week"), value: capture.week, pick: onWeek,
      options: weeks.map(function (w) { return { key: w.week, label: root.KozData.formatStamp(w.week, root.KozI18n.lang(), true) }; })
    });

    function columns() {
      return [{ key: "name", label: t("duel.player"), name: true, asc: true, value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name + (gone(p) ? "*" : ""); } }].concat(
        DAYS.map(function (d, i) {
          return { key: d, label: t("duel." + d), num: true, sub: function () { return capture.days[i] === "open" ? t("duel.open") : ""; },
            value: function (p) { return p.days[i]; },
            cell: function (p, v) { return v == null ? (covered(capture, p.alliance, i) ? "*" : "–") : points(v); },
            title: function (p, v) { return v != null ? num(v) : covered(capture, p.alliance, i) ? t("duel.notIn") : null; } };
        }),
        { key: "total", label: t("duel.total"), num: true, value: function (p) { return p.total; }, cell: function (p, v) { return make("b", {}, [points(v)]); }, title: function (p, v) { return num(v); } },
        { key: "avg", label: t("duel.avg"), num: true, value: function (p) { return average(p, capture); }, cell: function (p, v) { return v == null ? "–" : points(v); } },
        tiersOn ? [{ key: "tier", label: t("duel.tier"), value: function (p) { const i = TIERS.indexOf(tierOf(p, capture, rule)); return i < 0 ? null : -i; },
          cell: function (p) { const k = tierOf(p, capture, rule); return k ? root.KozUI.badge("tier-" + k, t("tier." + k)) : "–"; } }] : []);
    }

    // Alliance against alliance, as the first rows so the days line up with the players below.
    function pinned() {
      const totals = capture.alliances.map(function (a) {
        if (!has(a)) return null;
        const d = DAYS.map(function (x, i) { return covered(capture, a.tag, i) ? dayTotal(capture, a.tag, i) : null; });
        return d.concat(d.reduce(function (s, v) { return s + (v || 0); }, 0));
      });
      // Week totals only compare when both alliances have the same days on file.
      const even = totals.length === 2 && totals.every(Boolean) && DAYS.every(function (x, i) { return (totals[0][i] == null) === (totals[1][i] == null); });
      return capture.alliances.map(function (a, row) {
        const other = totals[1 - row];
        const cells = (totals[row] || [null, null, null, null, null, null, null]).map(function (v, i) {
          return v == null ? "–" : make("span", { class: other && other[i] != null && (i < DAYS.length || even) && v > other[i] ? "ahead" : null, title: num(v) }, [points(v)]);
        });
        return [make("span", {}, [full(a), totals[row] ? null : make("small", {}, [" " + t("duel.noOpponent")])])].concat(cells, [""], tiersOn ? [""] : []);
      });
    }

    let table = null;
    const bad = make("p", { class: "err", role: "alert", hidden: "" }, [t("duel.ruleBad")]);
    const inputs = {};
    ["top", "active", "engaged"].forEach(function (k) { inputs[k] = make("input", { id: "rule-" + k, type: "number", min: "0.01", step: "0.01", inputmode: "decimal", oninput: readRule }); });
    let need = "";
    inputs.need = root.KozUI.dropdown({
      id: "rule-need", name: t("duel.need"), pick: function (key) { need = key; readRule(); },
      options: [{ key: "", label: t("duel.needAuto") }].concat([1, 2, 3, 4, 5, 6].map(function (n) { return { key: String(n), label: t(n === 1 ? "duel.needOne" : "duel.needN", { n: n }) }; }))
    });
    inputs.open = make("input", { id: "rule-open", type: "checkbox", onchange: readRule });
    function readRule() {
      const next = {
        top: Math.round(Number(inputs.top.value) * 1e6), active: Math.round(Number(inputs.active.value) * 1e6), engaged: Math.round(Number(inputs.engaged.value) * 1e6),
        need: need === "" ? null : Number(need), open: inputs.open.checked
      };
      bad.hidden = validRule(next);
      if (!bad.hidden) return;
      rule = next;
      saveRule();
      table.redraw();
    }
    function fillRule() {
      ["top", "active", "engaged"].forEach(function (k) { inputs[k].value = String(rule[k] / 1e6); });
      need = rule.need == null ? "" : String(rule.need);
      inputs.need.set(need);
      inputs.open.checked = rule.open;
      bad.hidden = true;
    }

    function options() {
      const show = make("input", { id: "show-tier", type: "checkbox", onchange: function () {
        tiersOn = show.checked;
        state.on = Object.assign({}, state.on, { tier: "" });
        try { localStorage.setItem(SHOW, tiersOn ? "1" : "0"); } catch (e) { /* private mode */ }
        build("#show-tier");
      } });
      show.checked = tiersOn;
      fillRule();
      return make("div", { class: "pop", role: "group", "aria-label": t("members.columns"), hidden: "" }, [make("label", { class: "check" }, [show, t("duel.showTier")])].concat(tiersOn ? [
          make("p", {}, [t("duel.ruleNote")]),
          make("label", {}, [t("duel.markTop"), inputs.top]), make("label", {}, [t("duel.markActive"), inputs.active]), make("label", {}, [t("duel.markEngaged"), inputs.engaged]),
          make("div", { class: "field" }, [t("duel.need"), inputs.need]), make("label", { class: "check" }, [inputs.open, t("duel.countOpen")]),
          bad, make("button", { type: "button", class: "ghost", onclick: function () { rule = Object.assign({}, RULE); saveRule(); fillRule(); table.redraw(); } }, [t("duel.ruleReset")])
        ] : []));
    }

    function build(focus) {
      const tools = document.createDocumentFragment();
      if (sides.length > 1) {
        tools.append(root.KozUI.switcher(t("duel.alliance"), sides.map(function (a) {
          return { key: a.tag, label: "[" + a.tag + "]", on: a.tag === state.side, click: function () { state.side = a.tag; build('[data-key="' + a.tag + '"]'); } };
        })));
      }
      // The other alliance's joins aren't on file, so only KOZ has the Filters box.
      const ours = state.side === "KOZ" && people;
      const some = ours && capture.players.some(gone);
      // One mark for everyone who wasn't in the alliance: beside a name now, in a day's column then.
      const marked = capture.players.some(function (p) { return p.alliance === state.side && p.days.some(function (v, i) { return v == null && covered(capture, p.alliance, i); }); });
      const next = root.KozTable.create({
        people: ours || null, notes: some || marked ? [function (s) { return marked || (s.on && s.on.past) ? t("members.notIn") : null; }, function (s) { return some && !(s.on && s.on.past) ? t("members.hidden") : null; }] : null,
        rows: capture.players.filter(function (p) { return p.alliance === state.side; }), cols: columns(), state: state, search: "duel-q",
        nameOf: function (p) { return p.name; },
        tie: function (a, b) { return b.total - a.total || a.name.localeCompare(b.name); },
        filters: tiersOn ? [{ key: "tier", label: t("duel.tier"), options: [{ key: "", label: t("members.all") }].concat(TIERS.map(function (k) { return { key: k, label: t("tier." + k), test: function (p) { return tierOf(p, capture, rule) === k; } }; })) }] : [],
        only: lowDay && state.side === "KOZ" ? { label: t("duel.noPoints", { day: t("duel." + lowDay) }), test: function (p) { return noPoints(p, lowDay); }, clear: function () { location.hash = "#/duel"; } } : null,
        aside: weeks.length > 1 ? week : null, columns: { panel: options(), open: state.options, toggled: function (yes) { state.options = yes; } },
        tools: tools, pinned: pinned, updated: [["", capture.capturedAt]]
      });
      if (table) table.replaceWith(next);
      else page.append(next);
      table = next;
      // After the table has reopened its "+ Columns" box, or the focus has nowhere to go.
      if (focus) requestAnimationFrame(function () { const next = page.querySelector(focus); if (next) next.focus(); });
    }
    build();
    return page;
  }

  return { view: view, full: full, seenDays: seenDays, noPoints: noPoints, tierOf: tierOf, average: average, covered: covered, dayTotal: dayTotal, validRule: validRule, points: points, RULE: RULE, DAYS: DAYS };
});
