// The council's frame: passphrase, banner, menu and which page shows. Each page has its own file.
(function () {
  const SESSION = "koz-council-session";
  const ui = { route: "", notice: null };
  // The session remembers which passphrase opened it, so changing it signs everyone out.
  let gate = null;
  let signedIn = false;

  // The newest captures from staff/data, loaded once at the start.
  const shared = { members: null, rankings: null, duel: null, duelNow: null, duelWeeks: [], goldmine: [], groups: null, captains: [] };

  const PAGES = {
    dashboard: { label: "dash.title", view: function () { return KozDashboard.view(Object.assign({}, shared, { duel: shared.duelNow })); } },
    members: { label: "members.title", view: function (arg) { return KozMembers.view(shared.members, shared.rankings, arg); } },
    duel: { label: "duel.title", view: function (arg) { return KozDuel.view(shared.duel, shared.duelWeeks, openWeek, arg); } },
    "gold-mine": { label: "mine.title", view: function () { return KozGoldMine.view(shared.goldmine, shared.groups); } },
    captains: { label: "captains.title", view: function () { return KozCaptains.view(shared.captains, shared.members); } }
  };
  // The menu. A section with more than one page shows them as tabs beside the title, so a
  // new event adds a tab and not a menu item.
  const SECTIONS = [
    { label: "dash.title", pages: ["dashboard"] },
    { label: "members.title", pages: ["members"] },
    { label: "nav.events", pages: ["duel", "gold-mine"] },
    { label: "captains.title", pages: ["captains"] }
  ];

  function t(key, vars) { return KozI18n.t(key, vars); }

  // "#/members/offline-2" is the members page showing one list.
  function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    return PAGES[parts[0]] ? { name: parts[0], arg: parts[1] || "" } : { name: "dashboard", arg: "" };
  }

  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      const v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "htmlFor") n.htmlFor = v;
      else if (k.indexOf("on") === 0 && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
      else n.setAttribute(k, v === true ? "" : String(v));
    });
    (kids || []).forEach(function (kid) {
      if (kid == null || kid === false) return;
      n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    });
    return n;
  }

  function field(label, control) {
    return el("label", { class: "field" }, [el("span", {}, [label]), control]);
  }

  function notice() {
    if (!ui.notice) return null;
    return el("div", { class: "alert " + (ui.notice.type === "err" ? "err" : "ok"), role: ui.notice.type === "err" ? "alert" : "status" }, [ui.notice.text]);
  }

  function langSwitch() {
    const wrap = el("span", { class: "tr" });
    wrap.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z"/></svg>');
    KozI18n.choices().forEach(function (code) {
      wrap.append(el("a", {
        href: "#",
        lang: code,
        translate: "no",
        "data-tl": code,
        onclick: function (e) {
          e.preventDefault();
          KozI18n.setLang(code);
          render();
        }
      }, [KozI18n.NAMES[code]]));
    });
    return wrap;
  }

  // The same banner as the wiki, so moving between the two feels like one site.
  function banner(right) {
    return el("header", { class: "banner" }, [
      el("img", { class: "logo", src: "../assets/koz-chaos-logo.png", alt: "" }),
      el("div", { class: "brand" }, [el("b", {}, [t("brand")]), el("span", {}, [t("brand.sub")]), langSwitch()]),
      right || null
    ]);
  }

  function readSession() {
    try {
      return !!gate && sessionStorage.getItem(SESSION) === gate.hash;
    } catch (e) { return false; }
  }

  function openSession() {
    signedIn = true;
    try { sessionStorage.setItem(SESSION, gate.hash); } catch (e) { /* private mode: signed in until reload */ }
  }

  function logout() {
    signedIn = false;
    try { sessionStorage.removeItem(SESSION); } catch (e) { /* private mode */ }
    ui.notice = null;
    render();
  }

  function viewLogin() {
    return el("div", { class: "gate" }, [
      banner(),
      el("main", {}, [
        el("form", { class: "card stack", autocomplete: "off", style: "width:min(460px,100%)", onsubmit: onLogin }, [
          notice(),
          el("h1", {}, [t("login.title")]),
          el("p", { class: "lead" }, [t(gate ? "login.lead" : "login.noGate")]),
          field(t("login.passphrase"), el("input", { id: "council-passphrase", name: "council-passphrase", type: "password", autocomplete: "current-password", required: true })),
          el("button", { class: "primary", type: "submit" }, [t("login.submit")]),
          el("a", { href: "../" }, [t("nav.back")])
        ])
      ])
    ]);
  }

  async function onLogin(e) {
    e.preventDefault();
    const value = String(new FormData(e.target).get("council-passphrase") || "");
    e.target.querySelector("button").disabled = true;
    if (!(await KozAuth.passphraseMatches(gate, value))) {
      ui.notice = { type: "err", text: t("login.bad") };
      render();
      return;
    }
    openSession();
    ui.notice = null;
    render();
  }

  function shell() {
    const now = route();
    const section = SECTIONS.find(function (x) { return x.pages.includes(now.name); });
    const link = function (name, label, on) { return el("a", { href: "#/" + name, "aria-current": on ? "page" : null }, [t(label)]); };
    const nav = el("nav", { class: "nav", "aria-label": t("nav.aria") }, SECTIONS.map(function (x) { return link(x.pages[0], x.label, x === section); })
      .concat(el("a", { class: "wiki", href: "../", title: t("nav.back") }, ["Wiki ↗"])));
    const main = PAGES[now.name].view(now.arg);
    // A section with several pages keeps its own name as the title, with a tab for each page beside it.
    if (section.pages.length > 1) {
      const title = main.querySelector(".title");
      title.firstElementChild.textContent = t(section.label);
      title.append(KozData.tabs(t(section.label), section.pages.map(function (name) { return { label: t(PAGES[name].label), href: "#/" + name, on: name === now.name }; })));
    }
    const frag = document.createDocumentFragment();
    frag.append(banner(el("button", { type: "button", class: "out", onclick: logout }, [t("nav.signOut")])), nav, el("main", { class: "page" }, [notice(), main]));
    return frag;
  }

  function render() {
    if (ui.route !== location.hash) {
      if (ui.route) ui.notice = null;
      ui.route = location.hash;
    }
    document.documentElement.lang = KozI18n.lang();
    const focusId = document.activeElement && document.activeElement.id;
    let node;
    try {
      node = signedIn ? shell() : viewLogin();
    } catch (err) {
      console.error(err);
      node = el("p", { class: "err", role: "alert" }, [t("screen.fail")]);
    }
    document.getElementById("app").replaceChildren(node);
    const next = focusId && document.getElementById(focusId);
    if (next) next.focus();
  }

  async function openWeek(week) {
    const entry = shared.duelWeeks.find(function (w) { return w.week === week; });
    const capture = entry && await fetchJson("data/duel/" + entry.file);
    if (!capture) { ui.notice = { type: "err", text: t("duel.missing") }; }
    else { ui.notice = null; shared.duel = capture; }
    render();
  }

  async function fetchJson(url) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      return res.ok ? await res.json() : null;
    } catch (err) {
      return null;
    }
  }

  async function start() {
    const loaded = await Promise.all([fetchJson("gate.json"), KozData.latest("members", fetchJson), KozData.latest("rankings", fetchJson), fetchJson("data/duel/index.json"),
      KozData.all("goldmine", fetchJson), KozData.latest("goldmine-groups", fetchJson), KozData.all("captains", fetchJson)]);
    gate = loaded[0];
    shared.members = loaded[1];
    shared.rankings = loaded[2];
    // One entry per week: the newest capture of it.
    KozData.newestFirst(loaded[3] && loaded[3].captures).forEach(function (c) {
      if (!shared.duelWeeks.some(function (w) { return w.week === c.week; })) shared.duelWeeks.push(c);
    });
    shared.duelWeeks.sort(function (a, b) { return b.week.localeCompare(a.week); });
    if (shared.duelWeeks.length) shared.duel = shared.duelNow = await fetchJson("data/duel/" + shared.duelWeeks[0].file);
    shared.goldmine = loaded[4];
    shared.groups = loaded[5];
    shared.captains = loaded[6];
    signedIn = readSession();
    render();
  }

  // An open list or "+ Columns" box closes when you click anywhere else.
  document.addEventListener("pointerdown", function (e) {
    document.querySelectorAll(".dd").forEach(function (d) { if (!d.contains(e.target)) d.close(); });
    document.querySelectorAll(".block").forEach(function (b) {
      const panel = b.querySelector(".pop:not([hidden])");
      if (panel && !panel.contains(e.target) && !e.target.closest(".add")) b.closeColumns();
    });
  });
  window.addEventListener("hashchange", render);
  start();
})();
