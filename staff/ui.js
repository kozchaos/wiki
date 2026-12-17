// Every shared piece of the interface. Pages are built from these and from table.js, and don't make their own.
// When to use which: docs/design/README.md.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozUI = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  function make(tag, attrs, kids) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (kid) { if (kid != null) node.append(kid); });
    return node;
  }

  // When the data was captured. Every table and report shows this, in the same place: the right end of
  // the line above it. Only the date and time: "today" or "2 days ago" stops being true. items: [label, capturedAt]; the label is for pages with more than one date.
  function updated(items) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    return make("p", { class: "updated" }, items.map(function (item) {
      const full = root.KozData.formatStamp(item[1], lang);
      return make("span", { title: full || null }, [(item[0] || t("data.updated")) + " " + (full ? root.KozData.formatStamp(item[1], lang, true) : t("data.noDate"))]);
    }));
  }

  // The first row of every page: the section's title, then its tabs if it has any.
  function heading(text, tabs) {
    return make("div", { class: "title" }, [make("h1", {}, [text]), tabs || null]);
  }

  // Three levels of controls, each with its own look: the main menu (menu, below), tabs for the pages or views of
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

  // What stands in for a page or table whose data is missing.
  function missing(text) { return make("p", { class: "err", role: "alert" }, [text]); }

  // kind: a rank ("R4") or a tier ("tier-top"). The R5 and the Top tier are gold.
  function badge(kind, label) { return make("span", { class: "badge " + kind.toLowerCase() }, [label || kind]); }

  // WIN or LOSS, in the reader's language.
  function result(win) { return make("span", { class: win ? "win" : "loss" }, [root.KozI18n.t(win ? "mine.win" : "mine.loss")]); }

  // A dashboard card: a title that opens the page, its contents, and when the data was captured.
  // updatedItems: as for updated().
  function card(href, title, updatedItems, kids) {
    return make("section", { class: "card" }, [make("h3", {}, [make("a", { href: href }, [title])])].concat(kids, updated(updatedItems)));
  }

  // Inside a card: labels with their values. rows: [label, value]
  function facts(rows) {
    return make("dl", {}, rows.map(function (r) { return make("div", {}, [make("dt", {}, [r[0]]), make("dd", {}, [r[1]])]); }));
  }

  // Inside a card: a numbered list. rows: [name, value]
  function places(rows) {
    return make("ol", {}, rows.map(function (r) { return make("li", {}, [make("span", {}, [r[0]]), make("b", {}, [r[1]])]); }));
  }

  // Inside a card that takes a whole row: two halves side by side, stacked on a phone. Each is a list of elements.
  function split(left, right) { return make("div", { class: "split" }, [make("div", {}, left), make("div", {}, right)]); }

  // Inside a card: a label over a list that shares the card with something else.
  function over(text) { return make("p", { class: "over" }, [text]); }

  // Inside a card: what it is, then how many, with the first few names below. It links to the full list.
  const NAMES = 8;
  // max: how many names to show, 8 unless the list is long and the card has other lines.
  function watch(href, label, names, max) {
    const cap = max || NAMES;
    const more = names.length - cap;
    const line = [make("span", {}, [label]), make("b", {}, [String(names.length)])];
    return make("div", { class: "watch" + (names.length ? "" : " clear") }, [
      names.length ? make("a", { href: href }, line) : make("div", {}, line),
      names.length ? make("p", {}, [names.slice(0, cap).join(", ") + (more > 0 ? " " + root.KozI18n.t("dash.more", { n: more }) : "")]) : null
    ]);
  }

  // The wiki's banner, so moving between the two feels like one site. o: { logo, pick(language), right }
  function banner(o) {
    const t = root.KozI18n.t;
    const langs = make("span", { class: "tr" });
    langs.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z"/></svg>');
    root.KozI18n.choices().forEach(function (code) {
      langs.append(make("a", { href: "#", lang: code, translate: "no", "data-tl": code, onclick: function (e) { e.preventDefault(); o.pick(code); } }, [root.KozI18n.NAMES[code]]));
    });
    return make("header", { class: "banner" }, [
      make("img", { class: "logo", src: o.logo, alt: "" }),
      make("div", { class: "brand" }, [make("b", {}, [t("brand")]), make("span", {}, [t("brand.sub")]), langs]),
      o.right || null
    ]);
  }

  // The main menu, the first level of controls. items: { href, label, on }; wiki: the link at the far end.
  function menu(items, wiki) {
    return make("nav", { class: "nav", "aria-label": root.KozI18n.t("nav.aria") }, items.map(function (x) {
      return make("a", { href: x.href, "aria-current": x.on ? "page" : null }, [x.label]);
    }).concat(make("a", { class: "wiki", href: wiki, title: root.KozI18n.t("nav.back") }, ["Wiki ↗"])));
  }

  return { make: make, updated: updated, heading: heading, tabs: tabs, switcher: switcher, dropdown: dropdown, missing: missing, badge: badge, result: result, card: card, facts: facts, places: places, split: split, over: over, watch: watch, banner: banner, menu: menu };
});
