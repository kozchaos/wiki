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
  const state = { side: "KOZ", q: "", tier: "", sort: "total", dir: -1, showRule: false };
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

  function make(tag, attrs, kids) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (kid) { if (kid != null) node.append(kid); });
    return node;
  }

  function full(a) { return "[" + a.tag + "]" + (a.name ? " " + a.name : ""); }

  // weeks: every week on file, newest first. onWeek(week) loads another one.
  function view(capture, weeks, onWeek) {
    const t = root.KozI18n.t;
    const page = make("div", { class: "members duel" }, [make("h1", {}, [t("duel.title")])]);
    if (!capture || !Array.isArray(capture.players)) {
      page.append(make("p", { class: "err", role: "alert" }, [t("duel.missing")]));
      return page;
    }
    rule = rule || loadRule();
    const num = function (n) { return n.toLocaleString("en-US"); };
    const dayHead = function (i) {
      return make("span", {}, [t("duel." + DAYS[i]), capture.days[i] === "open" ? make("small", { class: "open" }, [" " + t("duel.open")]) : null]);
    };

    // Alliance against alliance
    const us = capture.alliances[0];
    const them = capture.alliances[1];
    // Week 3 came from a KOZ-only report, so a week can have no opponent points.
    const sidesWithPoints = capture.alliances.filter(function (a) { return capture.players.some(function (p) { return p.alliance === a.tag; }); });
    if (!sidesWithPoints.some(function (a) { return a.tag === state.side; })) state.side = us.tag;
    const totals = sidesWithPoints.map(function (a) {
      const d = DAYS.map(function (x, i) { return capture.days[i] === "none" ? null : dayTotal(capture, a.tag, i); });
      return d.concat(d.reduce(function (s, v) { return s + (v || 0); }, 0));
    });
    const versus = make("div", { class: "member-wrap versus" }, [make("table", {}, [
      make("thead", {}, [make("tr", {}, [make("th", { scope: "col", class: "name" }, [t("duel.alliance")])].concat(
        DAYS.map(function (d, i) { return make("th", { scope: "col", class: "num" }, [dayHead(i)]); }),
        make("th", { scope: "col", class: "num" }, [t("duel.week")])))]),
      make("tbody", {}, sidesWithPoints.map(function (a, row) {
        return make("tr", {}, [make("th", { scope: "row", class: "name" }, [full(a)])].concat(totals[row].map(function (v, i) {
          const ahead = v != null && totals.length > 1 && v > totals[1 - row][i];
          return make("td", { class: "num" + (v == null ? " mute" : ""), title: v == null ? null : num(v) }, [v == null ? "–" : ahead ? make("b", { class: "ahead" }, [points(v)]) : points(v)]);
        })));
      }))
    ])]);

    const sides = make("div", { class: "chips", role: "group", "aria-label": t("duel.alliance") });
    const tiers = make("div", { class: "chips wraps", role: "group", "aria-label": t("duel.tier") });
    const ruleText = make("p", { class: "sum", "aria-live": "polite" });
    const head = make("tr");
    const body = make("tbody");
    const wrap = make("div", { class: "member-wrap" }, [make("table", {}, [make("thead", {}, [head]), body])]);

    function value(p, key) {
      if (key === "name") return p.name.toLowerCase();
      if (key === "total") return p.total;
      if (key === "avg") return average(p, capture);
      if (key === "tier") { const i = TIERS.indexOf(tierOf(p, capture, rule)); return i < 0 ? null : -i; }
      return p.days[DAYS.indexOf(key)];
    }

    function fit() {
      [wrap, versus].forEach(function (w) {
        w.classList.remove("scrolls");
        if (w.firstElementChild.offsetWidth > w.clientWidth + 1) w.classList.add("scrolls");
      });
    }

    function draw(focus) {
      const side = capture.players.filter(function (p) { return p.alliance === state.side; });
      const tierList = side.map(function (p) { return tierOf(p, capture, rule); });
      const q = state.q.trim().toLowerCase();
      const shown = side.filter(function (p, i) {
        return (!state.tier || tierList[i] === state.tier) && p.name.toLowerCase().includes(q);
      }).sort(function (a, b) {
        const x = value(a, state.sort);
        const y = value(b, state.sort);
        if (x == null && y != null) return 1;
        if (y == null && x != null) return -1;
        if (x != null && x !== y) return (typeof x === "string" ? x.localeCompare(y) : x - y) * state.dir;
        return b.total - a.total || a.name.localeCompare(b.name);
      });
      sides.replaceChildren.apply(sides, sidesWithPoints.map(function (a) {
        return make("button", { type: "button", "data-side": a.tag, "aria-pressed": String(state.side === a.tag), onclick: function () { state.side = a.tag; draw('[data-side="' + a.tag + '"]'); } }, [full(a)]);
      }));
      tiers.replaceChildren.apply(tiers, [""].concat(TIERS).map(function (k) {
        const n = k ? tierList.filter(function (x) { return x === k; }).length : side.length;
        return make("button", { type: "button", "data-tier": k, "aria-pressed": String(state.tier === k), onclick: function () { state.tier = k; draw('[data-tier="' + k + '"]'); } },
          [k ? t("tier." + k) : t("members.all"), " ", make("small", {}, [String(n)])]);
      }));
      const n = countedDays(capture, rule).length;
      const need = Math.max(1, Math.min(n, rule.need == null ? n - 1 : rule.need));
      ruleText.textContent = n ? t("duel.ruleNow", { need: need, of: n, top: points(rule.top), active: points(rule.active), engaged: points(rule.engaged) }) : t("duel.noDays");
      const cols = ["name"].concat(DAYS, ["total", "avg", "tier"]);
      head.replaceChildren.apply(head, cols.map(function (key) {
        const on = state.sort === key;
        const i = DAYS.indexOf(key);
        const label = i >= 0 ? dayHead(i) : t(key === "name" ? "allies.name" : "duel." + key);
        return make("th", { scope: "col", class: key === "name" ? "name" : key === "tier" ? "" : "num", "aria-sort": on ? (state.dir < 0 ? "descending" : "ascending") : "none" }, [
          make("button", { type: "button", "data-sort": key, onclick: function () {
            if (on) state.dir *= -1;
            else { state.sort = key; state.dir = key === "name" ? 1 : -1; }
            draw('[data-sort="' + key + '"]');
          } }, [label, on ? (state.dir < 0 ? " ↓" : " ↑") : ""])
        ]);
      }));
      body.replaceChildren.apply(body, shown.length ? shown.map(function (p) {
        const tier = tierOf(p, capture, rule);
        const avg = average(p, capture);
        return make("tr", {}, [make("th", { scope: "row", class: "name" }, [p.name])].concat(
          p.days.map(function (v, i) {
            const away = v == null && capture.days[i] !== "none";
            return make("td", { class: "num" + (v == null ? " mute" : ""), title: away ? t("duel.notIn") : v == null ? null : num(v) }, [make("span", {}, [away ? "✘" : v == null ? "–" : points(v)])]);
          }),
          make("td", { class: "num", title: num(p.total) }, [make("b", {}, [points(p.total)])]),
          make("td", { class: "num" + (avg == null ? " mute" : ""), title: avg == null ? null : num(avg) }, [avg == null ? "–" : points(avg)]),
          make("td", {}, [tier ? make("span", { class: "badge tier-" + tier }, [t("tier." + tier)]) : "–"])
        ));
      }) : [make("tr", {}, [make("td", { class: "mute", colspan: cols.length }, [t("members.empty")])])]);
      fit();
      if (focus && page.querySelector(focus)) page.querySelector(focus).focus();
    }

    // The rule editor
    const bad = make("p", { class: "err", role: "alert", hidden: "" }, [t("duel.ruleBad")]);
    const inputs = {};
    function readRule() {
      const next = {
        top: Math.round(Number(inputs.top.value) * 1e6),
        active: Math.round(Number(inputs.active.value) * 1e6),
        engaged: Math.round(Number(inputs.engaged.value) * 1e6),
        need: inputs.need.value === "" ? null : Number(inputs.need.value),
        open: inputs.open.checked
      };
      bad.hidden = validRule(next);
      if (!bad.hidden) return;
      rule = next;
      saveRule();
      draw();
    }
    function fillRule() {
      ["top", "active", "engaged"].forEach(function (k) { inputs[k].value = String(rule[k] / 1e6); });
      inputs.need.value = rule.need == null ? "" : String(rule.need);
      inputs.open.checked = rule.open;
      bad.hidden = true;
    }
    ["top", "active", "engaged"].forEach(function (k) {
      inputs[k] = make("input", { id: "rule-" + k, type: "number", min: "0.01", step: "0.01", inputmode: "decimal", oninput: readRule });
    });
    inputs.need = make("select", { id: "rule-need", onchange: readRule }, [make("option", { value: "" }, [t("duel.needAuto")])].concat(
      [1, 2, 3, 4, 5, 6].map(function (n) { return make("option", { value: String(n) }, [t(n === 1 ? "duel.needOne" : "duel.needN", { n: n })]); })));
    inputs.open = make("input", { id: "rule-open", type: "checkbox", onchange: readRule });
    const editor = make("details", { class: "rule" }, [
      make("summary", {}, [t("duel.ruleEdit")]),
      make("div", { class: "rule-grid" }, [
        make("label", {}, [t("duel.markTop"), inputs.top]),
        make("label", {}, [t("duel.markActive"), inputs.active]),
        make("label", {}, [t("duel.markEngaged"), inputs.engaged]),
        make("label", {}, [t("duel.need"), inputs.need]),
        make("label", { class: "check" }, [inputs.open, t("duel.countOpen")]),
        make("button", { type: "button", class: "ghost", onclick: function () { rule = Object.assign({}, RULE); saveRule(); fillRule(); draw(); } }, [t("duel.ruleReset")])
      ]),
      bad,
      make("p", { class: "mute" }, [t("duel.ruleNote")])
    ]);
    editor.open = state.showRule;
    editor.addEventListener("toggle", function () { state.showRule = editor.open; });

    const search = make("input", { id: "duel-q", type: "search", autocomplete: "off", placeholder: t("members.search"), "aria-label": t("members.search"), oninput: function (e) { state.q = e.target.value; draw(); } });
    search.value = state.q;
    page.append(
      weeks && weeks.length > 1 ? make("div", { class: "chips weeks", role: "group", "aria-label": t("duel.pickWeek") }, weeks.map(function (w) {
        return make("button", { type: "button", id: "week-" + w.week, "aria-pressed": String(w.week === capture.week), onclick: function () { onWeek(w.week); } }, [t("duel.weekOf", { week: root.KozData.formatStamp(w.week, root.KozI18n.lang(), true) })]);
      })) : "",
      root.KozData.stamp(capture.capturedAt),
      make("p", { class: "match" }, [t("duel.match", { week: root.KozData.formatStamp(capture.week, root.KozI18n.lang()), us: full(us), them: full(them) })]),
      sidesWithPoints.length < 2 ? make("p", { class: "sum" }, [t("duel.noOpponent")]) : "",
      versus,
      make("h2", {}, [t("duel.players")]),
      make("div", { class: "tools" }, [search, sides]),
      tiers, ruleText, editor, wrap
    );
    fillRule();
    draw();
    new ResizeObserver(fit).observe(page);
    return page;
  }

  return { view: view, full: full, tierOf: tierOf, average: average, dayTotal: dayTotal, validRule: validRule, points: points, RULE: RULE, DAYS: DAYS };
});
