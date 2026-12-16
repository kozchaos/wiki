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
  const state = { q: "", filter: "", side: "KOZ", sort: "total", dir: -1, options: false };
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
  function view(capture, weeks, onWeek, low) {
    const t = root.KozI18n.t;
    const make = root.KozData.make;
    const page = make("div", { class: "duel" });
    const title = make("div", { class: "title" }, [make("h1", {}, [t("duel.title")])]);
    page.append(title);
    if (!capture || !Array.isArray(capture.players)) {
      page.append(make("p", { class: "err", role: "alert" }, [t("duel.missing")]));
      return page;
    }
    rule = rule || loadRule();
    let tiersOn = tierShown();
    const lowDay = seenDays(capture).find(function (d) { return low === "no-points-" + d; });
    if (lowDay) { state.q = ""; state.filter = ""; state.side = "KOZ"; }
    const num = function (n) { return n.toLocaleString("en-US"); };
    // The week of Dec 7 came from a KOZ-only report, so a week can have no opponent points.
    const has = function (a) { return capture.players.some(function (p) { return p.alliance === a.tag; }); };
    const sides = capture.alliances.filter(has);
    if (!sides.some(function (a) { return a.tag === state.side; })) state.side = capture.alliances[0].tag;

    const week = make("select", { id: "duel-week", "aria-label": t("duel.pickWeek"), onchange: function () { onWeek(week.value); } }, weeks.map(function (w) {
      return make("option", { value: w.week }, [t("duel.weekOf", { week: root.KozData.formatStamp(w.week, root.KozI18n.lang(), true) })]);
    }));
    week.value = capture.week;
    title.append(week);

    function columns() {
      return [{ key: "name", label: t("duel.player"), name: true, asc: true, value: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return p.name; } }].concat(
        DAYS.map(function (d, i) {
          return { key: d, label: t("duel." + d), num: true, sub: function () { return capture.days[i] === "open" ? t("duel.open") : ""; },
            value: function (p) { return p.days[i]; },
            cell: function (p, v) { return v == null ? (capture.days[i] === "none" ? "–" : "✘") : points(v); },
            title: function (p, v) { return v != null ? num(v) : capture.days[i] === "none" ? null : t("duel.notIn"); } };
        }),
        { key: "total", label: t("duel.total"), num: true, value: function (p) { return p.total; }, cell: function (p, v) { return make("b", {}, [points(v)]); }, title: function (p, v) { return num(v); } },
        { key: "avg", label: t("duel.avg"), num: true, value: function (p) { return average(p, capture); }, cell: function (p, v) { return v == null ? "–" : points(v); } },
        tiersOn ? [{ key: "tier", label: t("duel.tier"), value: function (p) { const i = TIERS.indexOf(tierOf(p, capture, rule)); return i < 0 ? null : -i; },
          cell: function (p) { const k = tierOf(p, capture, rule); return k ? make("span", { class: "badge tier-" + k }, [t("tier." + k)]) : "–"; } }] : []);
    }

    // Alliance against alliance, as the first rows so the days line up with the players below.
    function pinned() {
      const totals = capture.alliances.map(function (a) {
        if (!has(a)) return null;
        const d = DAYS.map(function (x, i) { return capture.days[i] === "none" ? null : dayTotal(capture, a.tag, i); });
        return d.concat(d.reduce(function (s, v) { return s + (v || 0); }, 0));
      });
      return capture.alliances.map(function (a, row) {
        const other = totals[1 - row];
        const cells = (totals[row] || [null, null, null, null, null, null, null]).map(function (v, i) {
          return v == null ? "–" : make("span", { class: other && v > other[i] ? "ahead" : null, title: num(v) }, [points(v)]);
        });
        return [make("span", {}, [full(a), totals[row] ? null : make("small", {}, [" " + t("duel.noOpponent")])])].concat(cells, [""], tiersOn ? [""] : []);
      });
    }

    let table = null;
    const bad = make("p", { class: "err", role: "alert", hidden: "" }, [t("duel.ruleBad")]);
    const inputs = {};
    ["top", "active", "engaged"].forEach(function (k) { inputs[k] = make("input", { id: "rule-" + k, type: "number", min: "0.01", step: "0.01", inputmode: "decimal", oninput: readRule }); });
    inputs.need = make("select", { id: "rule-need", onchange: readRule }, [make("option", { value: "" }, [t("duel.needAuto")])].concat(
      [1, 2, 3, 4, 5, 6].map(function (n) { return make("option", { value: String(n) }, [t(n === 1 ? "duel.needOne" : "duel.needN", { n: n })]); })));
    inputs.open = make("input", { id: "rule-open", type: "checkbox", onchange: readRule });
    function readRule() {
      const next = {
        top: Math.round(Number(inputs.top.value) * 1e6), active: Math.round(Number(inputs.active.value) * 1e6), engaged: Math.round(Number(inputs.engaged.value) * 1e6),
        need: inputs.need.value === "" ? null : Number(inputs.need.value), open: inputs.open.checked
      };
      bad.hidden = validRule(next);
      if (!bad.hidden) return;
      rule = next;
      saveRule();
      table.redraw();
    }
    function fillRule() {
      ["top", "active", "engaged"].forEach(function (k) { inputs[k].value = String(rule[k] / 1e6); });
      inputs.need.value = rule.need == null ? "" : String(rule.need);
      inputs.open.checked = rule.open;
      bad.hidden = true;
    }

    function options() {
      const show = make("input", { id: "show-tier", type: "checkbox", onchange: function () {
        tiersOn = show.checked;
        state.filter = "";
        try { localStorage.setItem(SHOW, tiersOn ? "1" : "0"); } catch (e) { /* private mode */ }
        build("#show-tier");
      } });
      show.checked = tiersOn;
      fillRule();
      const box = make("details", { class: "options" }, [
        make("summary", {}, ["+ " + t("members.columns")]),
        make("div", { class: "pop" }, [make("label", { class: "check" }, [show, t("duel.showTier")])].concat(tiersOn ? [
          make("p", {}, [t("duel.ruleNote")]),
          make("label", {}, [t("duel.markTop"), inputs.top]), make("label", {}, [t("duel.markActive"), inputs.active]), make("label", {}, [t("duel.markEngaged"), inputs.engaged]),
          make("label", {}, [t("duel.need"), inputs.need]), make("label", { class: "check" }, [inputs.open, t("duel.countOpen")]),
          bad, make("button", { type: "button", class: "ghost", onclick: function () { rule = Object.assign({}, RULE); saveRule(); fillRule(); table.redraw(); } }, [t("duel.ruleReset")])
        ] : []))
      ]);
      box.open = state.options;
      box.addEventListener("toggle", function () { state.options = box.open; });
      box.addEventListener("keydown", function (e) { if (e.key === "Escape") { box.open = false; box.firstElementChild.focus(); } });
      return box;
    }

    function build(focus) {
      const side = make("div", { class: "chips", role: "group", "aria-label": t("duel.alliance") }, sides.length > 1 ? sides.map(function (a) {
        return make("button", { type: "button", "data-side": a.tag, "aria-pressed": String(a.tag === state.side), onclick: function () { state.side = a.tag; build('[data-side="' + a.tag + '"]'); } }, ["[" + a.tag + "]"]);
      }) : []);
      const tools = document.createDocumentFragment();
      tools.append(side, options());
      const next = root.KozTable.create({
        rows: capture.players.filter(function (p) { return p.alliance === state.side; }), cols: columns(), state: state, search: "duel-q",
        nameOf: function (p) { return p.name; },
        tie: function (a, b) { return b.total - a.total || a.name.localeCompare(b.name); },
        filterLabel: t("duel.tier"),
        filters: tiersOn ? [{ key: "", label: t("members.all") }].concat(TIERS.map(function (k) { return { key: k, label: t("tier." + k), test: function (p) { return tierOf(p, capture, rule) === k; } }; })) : [],
        only: lowDay && state.side === "KOZ" ? { label: t("duel.noPoints", { day: t("duel." + lowDay) }), test: function (p) { return noPoints(p, lowDay); }, clear: function () { location.hash = "#/duel"; } } : null,
        tools: tools, pinned: pinned, updated: [["", capture.capturedAt]]
      });
      if (table) table.replaceWith(next);
      else page.append(next);
      table = next;
      if (focus && page.querySelector(focus)) page.querySelector(focus).focus();
    }
    build();
    return page;
  }

  return { view: view, full: full, seenDays: seenDays, noPoints: noPoints, tierOf: tierOf, average: average, dayTotal: dayTotal, validRule: validRule, points: points, RULE: RULE, DAYS: DAYS };
});
