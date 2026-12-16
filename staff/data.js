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

  function formatStamp(value, lang) {
    const stamp = parseStamp(value);
    if (!stamp) return "";
    const opts = { year: "numeric", month: "short", day: "numeric" };
    if (!stamp.dayOnly) Object.assign(opts, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    return new Intl.DateTimeFormat(LOCALE[lang] || LOCALE.en, opts).format(stamp.at);
  }

  // The "Last updated" line. Every table and report on the council shows one.
  function stamp(value) {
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

  // The game shows "Online", "11m ago", "5h ago" or "2d ago". Hours make those sortable.
  function hoursSince(text) {
    if (!text) return null;
    if (/^online$/i.test(text)) return 0;
    const m = /^(\d+)\s*([mhd]) ago$/i.exec(text);
    return m ? Number(m[1]) * { m: 1 / 60, h: 1, d: 24 }[m[2].toLowerCase()] : null;
  }

  return { parseStamp: parseStamp, daysOld: daysOld, formatStamp: formatStamp, stamp: stamp, newestFirst: newestFirst, latest: latest, hoursSince: hoursSince };
});
