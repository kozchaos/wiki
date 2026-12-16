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

  // When the data was captured. Every table and report shows this, in the same place: the right end of
  // the line above it. items: [label, capturedAt]; the label is for pages with more than one date.
  function updated(items) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    return make("p", { class: "updated" }, items.map(function (item) {
      const days = daysOld(item[1]);
      const full = formatStamp(item[1], lang);
      const age = days === 0 ? t("data.today") : days === 1 ? t("data.yesterday") : t("data.daysAgo", { n: days });
      return make("span", { title: full || null }, [(item[0] || t("data.updated")) + " " + (full ? formatStamp(item[1], lang, true) + " (" + age + ")" : t("data.noDate"))]);
    }));
  }

  // The first row of every page: the section's title, then its tabs if it has any.
  function heading(text, tabs) {
    return make("div", { class: "title" }, [make("h1", {}, [text]), tabs || null]);
  }

  // Three levels of controls, each with its own look: the main menu (app.js), tabs for the pages or views of
  // a section, and the table controls (switcher and dropdown).
  // items: { key, label, on, href or click }
  function tabs(label, items) {
    const links = items.some(function (x) { return x.href; });
    return make(links ? "nav" : "div", { class: "tabs", role: links ? null : "group", "aria-label": label }, items.map(function (x) {
      return x.href ? make("a", { href: x.href, "aria-current": x.on ? "page" : null }, [x.label])
        : make("button", { type: "button", "data-key": x.key, "aria-pressed": String(x.on), onclick: x.click }, [x.label]);
    }));
  }

  // One choice out of two or three, above a table.
  function switcher(label, items) {
    return make("div", { class: "switch", role: "group", "aria-label": label }, items.map(function (x) {
      return make("button", { type: "button", "data-key": x.key, "aria-pressed": String(x.on), onclick: x.click }, [x.label]);
    }));
  }

  // A filter that names itself: "Rank: All". o: { id, label, value, options [{ key, label, count }], pick(key) }
  // Our own list, because the browser's uses its own colors.
  function dropdown(o) {
    let value = o.value || "";
    const shown = make("b");
    const button = make("button", { type: "button", id: o.id, "aria-haspopup": "listbox", "aria-expanded": "false", onclick: function () { toggle(list.hidden); } }, [o.label ? o.label + ":" : null, shown]);
    const list = make("ul", { role: "listbox", "aria-label": o.label || o.name, hidden: "" });
    const node = make("div", { class: "dd", onkeydown: keys }, [button, list]);
    function items() { return Array.from(list.children); }
    function toggle(yes, back) {
      list.hidden = !yes;
      button.setAttribute("aria-expanded", String(yes));
      if (yes) {
        list.classList.remove("end");
        if (list.getBoundingClientRect().right > document.documentElement.clientWidth - 8) list.classList.add("end");
        (items().find(function (x) { return x.getAttribute("aria-selected") === "true"; }) || items()[0]).focus();
      } else if (back) button.focus();
    }
    function choose(key) {
      const changed = key !== value;
      node.set(key);
      toggle(false, true);
      if (changed) o.pick(key);
    }
    function keys(e) {
      if (list.hidden) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); toggle(true); }
        return;
      }
      const all = items();
      const at = all.indexOf(document.activeElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (to != null) all[Math.max(0, Math.min(all.length - 1, to))].focus();
      else if ((e.key === "Enter" || e.key === " ") && at >= 0) choose(all[at].dataset.key);
      else if (e.key === "Escape") toggle(false, true);
      else { if (e.key === "Tab") toggle(false); return; }
      e.preventDefault();
      e.stopPropagation();
    }
    node.set = function (key) {
      value = key;
      const now = o.options.find(function (x) { return x.key === key; }) || o.options[0];
      shown.textContent = now.label;
      node.classList.toggle("on", !!o.filter && key !== "");
      list.replaceChildren.apply(list, o.options.map(function (x) {
        return make("li", { role: "option", tabindex: "-1", "data-key": x.key, "aria-selected": String(x === now), onclick: function () { choose(x.key); } }, [make("span", {}, [x.label]), x.count == null ? null : make("small", {}, [String(x.count)])]);
      }));
    };
    node.close = function () { if (!list.hidden) toggle(false); };
    node.set(value);
    return node;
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

  // The game shows "Online", "11m ago", "5h ago" or "2d ago". Hours make those sortable.
  function hoursSince(text) {
    if (!text) return null;
    if (/^online$/i.test(text)) return 0;
    const m = /^(\d+)\s*([mhd]) ago$/i.exec(text);
    return m ? Number(m[1]) * { m: 1 / 60, h: 1, d: 24 }[m[2].toLowerCase()] : null;
  }

  return { parseStamp: parseStamp, daysOld: daysOld, formatStamp: formatStamp, updated: updated, newestFirst: newestFirst, latest: latest, all: all, make: make, heading: heading, tabs: tabs, switcher: switcher, dropdown: dropdown, hoursSince: hoursSince };
});
