// The member table. Rank, castle and last login come from the Member List capture. Power, kills and
// donations come from the Rankings capture, which has exact numbers for everyone. Nothing is edited here.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozMembers = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const COLUMNS = {
    name: { label: "allies.name", asc: true },
    rank: { label: "col.rank" },
    power: { label: "stat.power", num: true },
    castle: { label: "stat.castle", num: true },
    lastLogin: { label: "members.lastLogin", num: true, asc: true },
    kills: { label: "stat.kills", num: true },
    donations: { label: "members.donations", num: true }
  };
  const BASE = ["name", "rank", "power", "castle", "lastLogin", "kills", "donations"];
  const RANKS = ["R5", "R4", "R3", "R2", "R1"];
  const state = { q: "", rank: "", sort: "rank", dir: -1 };

  function value(member, key) {
    if (key === "lastLogin") return root.KozData.hoursSince(member.lastLogin);
    if (key === "name") return member.name.toLowerCase();
    return member[key] == null ? null : member[key];
  }

  // One row per member on the Member List. Its own power is the fallback for anyone not yet in the rankings.
  function joined(capture, rankings) {
    const rows = {};
    ((rankings && rankings.members) || []).forEach(function (r) { rows[r.name] = r; });
    return capture.members.map(function (m) {
      const r = rows[m.name] || {};
      return { name: m.name, rank: m.rank, castle: m.castle, lastLogin: m.lastLogin, power: r.power == null ? m.power : r.power, kills: r.kills == null ? null : r.kills, donations: r.donations == null ? null : r.donations };
    });
  }

  function select(list, opts) {
    const q = opts.q.trim().toLowerCase();
    return list.filter(function (m) {
      return (!opts.rank || m.rank === opts.rank) && m.name.toLowerCase().includes(q);
    }).sort(function (a, b) {
      const x = value(a, opts.sort);
      const y = value(b, opts.sort);
      // Values that were not captured stay at the bottom in both directions.
      if (x == null && y != null) return 1;
      if (y == null && x != null) return -1;
      if (x != null && x !== y) return (typeof x === "string" ? x.localeCompare(y) : x - y) * opts.dir;
      return (b.power || 0) - (a.power || 0) || a.name.localeCompare(b.name);
    });
  }

  function short(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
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

  function view(capture, rankings) {
    const t = root.KozI18n.t;
    const page = make("div", { class: "members" }, [make("h1", {}, [t("members.title")])]);
    if (!capture || !Array.isArray(capture.members)) {
      page.append(make("p", { class: "err", role: "alert" }, [t("members.missing")]));
      return page;
    }
    const list = joined(capture, rankings);
    const chips = make("div", { class: "chips", role: "group", "aria-label": t("members.byRank") });
    const sum = make("p", { class: "sum", "aria-live": "polite" });
    const head = make("tr");
    const body = make("tbody");
    const wrap = make("div", { class: "member-wrap" }, [make("table", {}, [make("thead", {}, [head]), body])]);

    function fit() {
      wrap.classList.remove("scrolls");
      if (wrap.firstElementChild.offsetWidth > wrap.clientWidth + 1) wrap.classList.add("scrolls");
    }

    function cell(m, key) {
      if (key === "name") return make("th", { scope: "row", class: "name" }, [m.name]);
      if (key === "rank") return make("td", {}, [make("span", { class: "badge " + String(m.rank).toLowerCase() }, [m.rank])]);
      const raw = m[key];
      let text = raw;
      if (raw == null) text = "–";
      else if (key === "power" || key === "kills") text = short(raw);
      else if (key === "donations") text = raw.toLocaleString("en-US");
      const away = key === "lastLogin" && root.KozData.hoursSince(raw) >= 72;
      return make("td", { class: "num" + (raw == null ? " mute" : ""), title: raw == null ? t("members.notCaptured") : key === "power" || key === "kills" ? raw.toLocaleString("en-US") : null },
        [make("span", { class: away ? "away" : null }, [String(text)])]);
    }

    function draw(focus) {
      const keys = BASE;
      const shown = select(list, state);
      chips.replaceChildren.apply(chips, [""].concat(RANKS).map(function (r) {
        const count = r ? list.filter(function (m) { return m.rank === r; }).length : list.length;
        return make("button", { type: "button", "data-rank": r, "aria-pressed": String(state.rank === r), onclick: function () { state.rank = r; draw('[data-rank="' + r + '"]'); } },
          [r || t("members.all"), " ", make("small", {}, [String(count)])]);
      }));
      const known = shown.filter(function (m) { return m.power != null; });
      const gap = shown.length - known.length;
      sum.textContent = t("members.sum", { n: shown.length, power: short(known.reduce(function (s, m) { return s + m.power; }, 0)) }) +
        (gap ? " " + t("members.gap", { n: gap }) : "");
      head.replaceChildren.apply(head, keys.map(function (key) {
        const on = state.sort === key;
        return make("th", { scope: "col", class: (COLUMNS[key].num ? "num" : "") + (key === "name" ? "name" : ""), "aria-sort": on ? (state.dir < 0 ? "descending" : "ascending") : "none" }, [
          make("button", { type: "button", "data-sort": key, onclick: function () {
            if (on) state.dir *= -1;
            else { state.sort = key; state.dir = COLUMNS[key].asc ? 1 : -1; }
            draw('[data-sort="' + key + '"]');
          } }, [t(COLUMNS[key].label) + (on ? (state.dir < 0 ? " ↓" : " ↑") : "")])
        ]);
      }));
      body.replaceChildren.apply(body, shown.length
        ? shown.map(function (m) { return make("tr", {}, keys.map(function (key) { return cell(m, key); })); })
        : [make("tr", {}, [make("td", { class: "mute", colspan: keys.length }, [t("members.empty")])])]);
      fit();
      if (focus) page.querySelector(focus).focus();
    }

    const search = make("input", { id: "member-q", type: "search", autocomplete: "off", placeholder: t("members.search"), "aria-label": t("members.search"), oninput: function (e) { state.q = e.target.value; draw(); } });
    search.value = state.q;
    page.append(
      root.KozData.stamp(capture.capturedAt, t("members.listData")),
      rankings ? root.KozData.stamp(rankings.capturedAt, t("members.rankData")) : "",
      rankings && !rankings.donationsFinal ? make("p", { class: "stamp" }, [t("members.donationsOpen")]) : "",
      make("div", { class: "tools" }, [search, chips]),
      make("div", { class: "under" }, [sum]),
      wrap
    );
    draw();
    new ResizeObserver(fit).observe(page);
    return page;
  }

  return { view: view, joined: joined, select: select, short: short };
});
