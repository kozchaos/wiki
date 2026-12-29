// The council's frame: passphrase, banner, menu and which page shows. Each page has its own file.
(function () {
  const make = KozUI.make;
  const SESSION = "koz-council-session";
  const ui = { route: "", shown: null, notice: null };
  // The session remembers which passphrase opened it, so changing it signs everyone out.
  let gate = null;
  let signedIn = false;

  // The newest captures from staff/data, loaded once at the start.
  const shared = { members: null, rankings: null, duelNow: null, duelWeeks: [], goldmine: [], minePoints: [], vanguard: [], worldboss: [], captains: [], plan: null, people: null, older: null };

  const PAGES = {
    dashboard: { label: "dash.title", view: function () { return KozDashboard.view(Object.assign({}, shared, { duel: shared.duelNow })); } },
    insights: { label: "ins.title", view: function (arg) { return KozInsights.view(shared, arg); } },
    members: { label: "members.title", view: function (arg) { return KozMembers.view(shared.members, shared.rankings, arg, shared.people); } },
    duel: { label: "duel.title", view: function (arg) { return KozDuel.view(shared.duelWeeks, arg, shared.people); } },
    "gold-mine": { label: "mine.title", view: function () { return KozGoldMine.view(shared.goldmine, shared.minePoints, shared.people); } },
    vanguard: { label: "vanguard.title", view: function () { return KozVanguard.view(shared.vanguard, shared.members, shared.people); } },
    "world-boss": { label: "boss.title", view: function (arg) { return KozWorldBoss.view(shared.worldboss, arg); } },
    captains: { label: "captains.schedule", view: function () { return KozCaptains.schedule(shared.captains, shared.members, shared.plan, shared.people); } },
    "by-member": { label: "captains.member", view: function (arg) { return KozCaptains.byMember(shared.captains, shared.members, shared.plan, arg, shared.people); } }
  };
  // The menu. A section with more than one page shows them as tabs beside the title, so a
  // new event adds a tab and not a menu item.
  const SECTIONS = [
    { label: "dash.title", pages: ["dashboard", "insights"] },
    { label: "members.title", pages: ["members"] },
    { label: "nav.events", pages: ["duel", "gold-mine", "vanguard", "world-boss"] },
    { label: "captains.title", pages: ["captains", "by-member"] }
  ];

  function t(key, vars) { return KozI18n.t(key, vars); }

  // "#/members/offline-2" is the members page showing one list.
  function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    // The lists by member were part of the Captain's Log page once, and the dashboard still links to them there.
    if (parts[0] === "captains" && parts[1] && parts[1] !== "schedule") return { name: "by-member", arg: parts[1] };
    return PAGES[parts[0]] ? { name: parts[0], arg: parts[1] || "" } : { name: "dashboard", arg: "" };
  }

  // The passphrase and its eye button. The eye shows the text, and the eye with a line through it hides it again.
  function secret() {
    const input = make("input", { id: "council-passphrase", name: "council-passphrase", type: "password", autocomplete: "current-password", autocapitalize: "none", spellcheck: "false", required: "" });
    const button = make("button", { type: "button", "aria-controls": input.id, onclick: function () { show(input.type === "password"); },
      // The field keeps the focus it has. Moving it to the button and back made the field's border flash.
      onmousedown: function (e) { e.preventDefault(); } }, []);
    function show(on) {
      input.type = on ? "text" : "password";
      const label = t(on ? "login.hide" : "login.show") + " " + t("login.passphrase").toLowerCase();
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>' + (on ? '<path d="M4 4l16 16"/>' : "") + "</svg>";
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    show(false);
    return make("div", { class: "field" }, [make("label", { for: input.id }, [t("login.passphrase")]), make("div", { class: "secret" }, [input, button])]);
  }

  function notice() {
    if (!ui.notice) return null;
    return make("div", { class: "alert " + (ui.notice.type === "err" ? "err" : "ok"), role: ui.notice.type === "err" ? "alert" : "status" }, [ui.notice.text]);
  }

  function banner(right) {
    return KozUI.banner({ logo: "../assets/koz-chaos-logo.png", wiki: "../", right: right, pick: function (code) { KozI18n.setLang(code); render(); } });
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
    return make("div", { class: "gate" }, [
      banner(),
      make("main", {}, [
        make("form", { class: "card", onsubmit: onLogin }, [
          notice(),
          make("h1", {}, [t("login.title")]),
          make("p", { class: "lead" }, [t(gate ? "login.lead" : "login.noGate")]),
          // Nobody types this. Browsers file a saved password under a user name, and one that never changes keeps it to one entry.
          make("input", { type: "text", name: "username", autocomplete: "username", value: "KOZ Council", readonly: "", hidden: "" }),
          secret(),
          make("button", { class: "primary", type: "submit" }, [t("login.submit")]),
          make("a", { href: "../" }, [t("nav.back")])
        ])
      ])
    ]);
  }

  async function onLogin(e) {
    e.preventDefault();
    const form = e.target;
    const input = form.querySelector("#council-passphrase");
    const submit = form.querySelector(".primary");
    const value = input.value;
    submit.disabled = true;
    if (!(await KozAuth.passphraseMatches(gate, value))) {
      // The same form stays. A browser takes a form that goes away as a sign-in that worked, and offers to save the wrong text.
      ui.notice = { type: "err", text: t("login.bad") };
      const old = form.querySelector(".alert");
      if (old) old.remove();
      form.prepend(notice());
      submit.disabled = false;
      input.focus();
      input.select();
      return;
    }
    openSession();
    ui.notice = null;
    // Hidden again first, so a browser sees a password field and not plain text.
    input.type = "password";
    render();
    // The form is gone and the address is set again: how a browser knows that a sign-in on one page worked.
    history.replaceState(history.state, "", location.href);
  }

  function shell() {
    const now = route();
    const section = SECTIONS.find(function (x) { return x.pages.includes(now.name); });
    const nav = KozUI.menu(SECTIONS.map(function (x) { return { href: "#/" + x.pages[0], label: t(x.label), on: x === section }; }));
    const main = KozGrid.draw(ui.shown !== location.hash, function () { return PAGES[now.name].view(now.arg); });
    ui.shown = location.hash;
    // Every page opens with its section's tabs (one tab while a section has one page). The page title stays for
    // screen readers only: the sidebar and the chosen tab already say where you are.
    const title = main.querySelector(".title");
    if (title) {
      title.firstElementChild.textContent = t(section.label);
      title.firstElementChild.classList.add("sr");
      const tabs = KozUI.tabs(t(section.label), section.pages.map(function (name) { return { label: t(PAGES[name].label), href: "#/" + name, on: name === now.name }; }));
      title.prepend(main.classList.contains("gridpage") ? make("div", { class: "tabline" }, [tabs, KozGrid.search()]) : tabs);
    }
    const toggle = make("button", { type: "button", class: "secbtn", "aria-expanded": "false", "aria-controls": "side", onclick: function () {
      const open = this.getAttribute("aria-expanded") !== "true";
      this.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("open", open);
    } }, [t(section.label), make("span", { class: "cv" }, [t("nav.sections") + " ▾"])]);
    const frag = document.createDocumentFragment();
    frag.append(banner(make("button", { type: "button", class: "out", onclick: logout }, [t("nav.signOut")])),
      make("div", { class: "shell" }, [toggle, nav, make("main", { class: "page" }, [notice(), main])]));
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
      node = KozUI.missing(t("screen.fail"));
    }
    document.getElementById("app").replaceChildren(node);
    // On a phone the tabs scroll sideways, so the chosen one is brought into view.
    const tab = document.querySelector(".tabs [aria-current]");
    if (tab) tab.parentNode.scrollLeft = tab.offsetLeft - tab.parentNode.offsetLeft - (tab.parentNode.clientWidth - tab.offsetWidth) / 2;
    const next = focusId && document.getElementById(focusId);
    if (next) next.focus();
  }

  async function fetchJson(url) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      return res.ok ? await res.json() : null;
    } catch (err) {
      return null;
    }
  }

  function memberNames() { return ((shared.members && shared.members.members) || []).map(function (m) { return m.name; }); }
  function rotation(text) {
    const at = new Date().toISOString().slice(0, 19) + "Z";
    const plan = KozRotation.parse(text, at, memberNames());
    if (plan) KozRotation.keep(text, at);
    return plan;
  }

  // Reads the rotation sheet again when someone opens the Captain's Log or comes back to it, such as after changing
  // the sheet in another tab. A failed read keeps what is showing, whose date still says when it was read.
  let checking = false;
  async function recheck() {
    if (checking || !signedIn || document.hidden || !["captains", "by-member"].includes(route().name)) return;
    checking = true;
    const plan = rotation(await KozRotation.read());
    checking = false;
    if (!plan) return;
    const old = shared.plan;
    const same = !!old && !!old.live && old.skipped === plan.skipped && JSON.stringify(old.turns) === JSON.stringify(plan.turns);
    shared.plan = plan;
    if (!signedIn || !["captains", "by-member"].includes(route().name)) return;
    // Nothing new but the time: not worth closing an open list or interrupting a search.
    if (same && (document.querySelector('.pop:not([hidden]), .dd [role="listbox"]:not([hidden])') || document.activeElement.matches("input"))) return;
    const at = window.scrollY;
    render();
    window.scrollTo(0, at);
  }

  async function start() {
    const loaded = await Promise.all([fetchJson("gate.json"), KozData.all("members", fetchJson), KozData.all("rankings", fetchJson), fetchJson("data/duel/index.json"),
      KozData.all("goldmine", fetchJson), KozData.latest("goldmine-groups", fetchJson), KozData.all("captains", fetchJson), KozData.latest("captain-schedule", fetchJson), KozData.all("vanguard", fetchJson), KozData.all("world-boss", fetchJson), KozData.latest("membership", fetchJson), KozRotation.read(), KozData.all("goldmine-points", fetchJson)]);
    gate = loaded[0];
    shared.members = loaded[1][0] || null;
    shared.rankings = loaded[2][0] || null;
    // Older captures still have the numbers of people who have left.
    shared.older = { members: loaded[1].concat(loaded[5] || []), rankings: loaded[2] };
    shared.people = loaded[10] ? KozMembership.build(loaded[10], shared.members) : null;
    // The newest capture of each week. All of them, because tiers run across weeks and the week list names the opponent.
    const weeks = [];
    KozData.newestFirst(loaded[3] && loaded[3].captures).forEach(function (c) {
      if (!weeks.some(function (w) { return w.week === c.week; })) weeks.push(c);
    });
    weeks.sort(function (a, b) { return b.week.localeCompare(a.week); });
    const duels = await Promise.all(weeks.map(function (w) { return fetchJson("data/duel/" + w.file); }));
    shared.duelWeeks = duels.filter(function (c) { return c && Array.isArray(c.players); });
    // The dashboard only shows the newest week, never an older one in its place.
    shared.duelNow = duels[0] || null;
    shared.goldmine = loaded[4];
    shared.minePoints = loaded[12];
    shared.captains = loaded[6];
    // The officers' sheet when it can be read, or the newest copy of it: this browser's or the release's.
    shared.plan = rotation(loaded[11]) || KozRotation.newer(KozRotation.kept(memberNames()), loaded[7]);
    shared.vanguard = loaded[8];
    shared.worldboss = loaded[9];
    KozFields.load(shared, shared.duelWeeks);
    signedIn = readSession();
    render();
  }

  // An open list or box closes when you click anywhere else.
  document.addEventListener("pointerdown", function (e) {
    document.querySelectorAll(".dd").forEach(function (d) { if (!d.contains(e.target)) d.close(); });
    document.querySelectorAll(".block").forEach(function (b) {
      if (!e.target.closest(".pop, .add, .info, .more")) b.close();
    });
  });
  // Another page starts at its top, not where the last one was scrolled to.
  window.addEventListener("hashchange", function () { render(); window.scrollTo(0, 0); recheck(); });
  // Another tab fires the first, another window only the second.
  document.addEventListener("visibilitychange", recheck);
  window.addEventListener("focus", recheck);
  start();
})();
