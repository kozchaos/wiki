// Shared data files. Every data set keeps one file per capture, and every capture says when it was taken.
// staff/data/<set>/index.json lists the captures; the newest one is what the council shows.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozData = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const DAY = 86400000;
  const LOCALE = { en: "en-US", es: "es", pt: "pt-BR" };

  // "2026-12-13" when only the day is known, or a full time with its offset ("2026-12-15T22:01:00-07:00").
  function parseStamp(value) {
    const text = String(value || "");
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (day) {
      const at = new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
      return at.getMonth() === Number(day[2]) - 1 ? { at: at, dayOnly: true } : null;
    }
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(text)) return null;
    const at = new Date(text);
    return Number.isNaN(at.getTime()) ? null : { at: at, dayOnly: false };
  }

  function daysOld(value, now) {
    const stamp = parseStamp(value);
    if (!stamp) return null;
    const from = new Date(stamp.at.getFullYear(), stamp.at.getMonth(), stamp.at.getDate());
    const n = now || new Date();
    return Math.max(0, Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - from) / DAY));
  }

  // brief: the reader already knows the year and time zone (their own), as in a column of dates.
  function formatStamp(value, lang, brief, dateOnly) {
    const stamp = parseStamp(value);
    if (!stamp) return "";
    const opts = { month: "short", day: "numeric" };
    if (!brief) opts.year = "numeric";
    if (!stamp.dayOnly && !dateOnly) Object.assign(opts, { hour: "numeric", minute: "2-digit" }, brief ? {} : { timeZoneName: "short" });
    return new Intl.DateTimeFormat(LOCALE[lang] || LOCALE.en, opts).format(stamp.at);
  }

  // The "Last updated" line. Every table and report on the council shows one.
  // label: names the data when a page shows more than one date.
  function stamp(value, label) {
    const i18n = root.KozI18n;
    const p = document.createElement("p");
    p.className = "stamp";
    const when = formatStamp(value, i18n.lang());
    const days = daysOld(value);
    if (!when) p.textContent = i18n.t("data.noDate");
    else p.textContent = i18n.t("data.updated", {
      when: when,
      age: days === 0 ? i18n.t("data.today") : days === 1 ? i18n.t("data.yesterday") : i18n.t("data.daysAgo", { n: days })
    });
    if (label) p.prepend(label + ": ");
    return p;
  }

  function newestFirst(captures) {
    return (captures || []).filter(function (c) { return c && c.file && parseStamp(c.capturedAt); })
      .sort(function (a, b) { return parseStamp(b.capturedAt).at - parseStamp(a.capturedAt).at; });
  }

  async function latest(set, fetchJson) {
    const index = await fetchJson("data/" + set + "/index.json");
    const first = newestFirst(index && index.captures)[0];
    return first ? fetchJson("data/" + set + "/" + first.file) : null;
  }

  // Every capture of a set, newest first, for records the game may stop showing.
  async function all(set, fetchJson) {
    const index = await fetchJson("data/" + set + "/index.json");
    const files = await Promise.all(newestFirst(index && index.captures).map(function (c) { return fetchJson("data/" + set + "/" + c.file); }));
    return files.filter(Boolean);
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

  // A read-only table. cols: [label key, "name" | "num" | none]. The first column names the row.
  function table(cols, rows) {
    const t = root.KozI18n.t;
    const wrap = make("div", { class: "member-wrap plain" }, [make("table", {}, [
      make("thead", {}, [make("tr", {}, cols.map(function (c) { return make("th", { scope: "col", class: c[1] }, [t(c[0])]); }))]),
      make("tbody", {}, rows.map(function (row) {
        return make("tr", {}, row.map(function (v, i) { return i ? make("td", { class: cols[i][1] }, [v]) : make("th", { scope: "row", class: "name" }, [v]); }));
      }))
    ])]);
    new ResizeObserver(function () {
      wrap.classList.remove("scrolls");
      if (wrap.firstElementChild.offsetWidth > wrap.clientWidth + 1) wrap.classList.add("scrolls");
    }).observe(wrap);
    return wrap;
  }

  // The game shows "Online", "11m ago", "5h ago" or "2d ago". Hours make those sortable.
  function hoursSince(text) {
    if (!text) return null;
    if (/^online$/i.test(text)) return 0;
    const m = /^(\d+)\s*([mhd]) ago$/i.exec(text);
    return m ? Number(m[1]) * { m: 1 / 60, h: 1, d: 24 }[m[2].toLowerCase()] : null;
  }

  return { parseStamp: parseStamp, daysOld: daysOld, formatStamp: formatStamp, stamp: stamp, newestFirst: newestFirst, latest: latest, all: all, make: make, table: table, hoursSince: hoursSince };
});
