// Ship Captains, from the in-game Alliance Log. It shows who has been captain; it doesn't plan who is next.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozCaptains = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  // The log may drop old entries, so every capture is read and repeats are dropped.
  function history(captures) {
    const seen = {};
    (captures || []).forEach(function (c) { c.appointments.forEach(function (a) { seen[a.at + a.captain] = a; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
  }

  function turns(list) {
    const by = {};
    list.forEach(function (a) {
      by[a.captain] = by[a.captain] || { name: a.captain, count: 0, last: a.at };
      by[a.captain].count += 1;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.count - a.count || b.last.localeCompare(a.last); });
  }

  function view(captures) {
    const t = root.KozI18n.t;
    const lang = root.KozI18n.lang();
    const make = root.KozData.make;
    const page = make("div", { class: "members captains" }, [make("h1", {}, [t("captains.title")])]);
    const list = history(captures);
    if (!list.length) {
      page.append(make("p", { class: "err", role: "alert" }, [t("captains.missing")]));
      return page;
    }
    const when = function (at) { return root.KozData.formatStamp(at, lang, true); };
    const people = turns(list);
    page.append(
      root.KozData.stamp(captures[0].capturedAt),
      make("p", { class: "match" }, [t("captains.sum", { n: list.length, people: people.length, from: when(list[list.length - 1].at) })]),
      make("div", { class: "pair" }, [
        make("section", {}, [make("h2", {}, [t("captains.history")]),
          root.KozData.table([["captains.captain", "name"], ["captains.when"], ["captains.by"]], list.map(function (a) { return [a.captain, when(a.at), a.by]; }))]),
        make("section", {}, [make("h2", {}, [t("captains.turns")]),
          root.KozData.table([["captains.captain", "name"], ["captains.count", "num"], ["captains.last"]], people.map(function (p) { return [p.name, String(p.count), when(p.last)]; }))])
      ])
    );
    return page;
  }

  return { view: view, history: history, turns: turns };
});
