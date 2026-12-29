const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const staff = path.join(root, "staff");
let failed = 0;

function assert(cond, message) {
  if (cond) return;
  failed += 1;
  console.error("FAIL " + message);
}

function load(filename, sandbox) {
  sandbox.module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(staff, filename), "utf8"), sandbox, { filename: filename });
  return sandbox.module.exports;
}

const sandbox = {
  console: console,
  crypto: globalThis.crypto,
  structuredClone: structuredClone,
  TextEncoder: TextEncoder,
  TextDecoder: TextDecoder,
  btoa: btoa,
  atob: atob
};
sandbox.self = sandbox;
const mem = {};
sandbox.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
  setItem: function (k, v) { mem[k] = String(v); }
};
const auth = load("auth.js", sandbox);
const data = load("data.js", sandbox);
sandbox.KozData = data;
const table = load("table.js", sandbox);
const grid = load("grid.js", sandbox);
const members = load("members.js", sandbox);

(async function () {
  const gate = JSON.parse(fs.readFileSync(path.join(staff, "gate.json"), "utf8"));
  assert(Object.keys(gate).sort().join() === "hash,salt", "gate.json holds only a salt and a hash");
  const own = await auth.hashPassword("a test passphrase");
  assert(await auth.passphraseMatches(own, "a test passphrase"), "right passphrase opens the council");
  assert(!(await auth.passphraseMatches(own, "A test passphrase")), "wrong passphrase is refused");
  assert(!(await auth.passphraseMatches(null, "a test passphrase")), "a missing gate file opens nothing");
  assert(!(await auth.passphraseMatches(gate, "")), "an empty passphrase is refused");

  const loginSource = fs.readFileSync(path.join(staff, "app.js"), "utf8");
  // What a browser needs to save the passphrase and fill it in again.
  const login = loginSource.slice(loginSource.indexOf("function viewLogin"), loginSource.indexOf("function shell"));
  assert(!login.includes('autocomplete: "off"') && login.includes('autocomplete: "username", value: "KOZ Council"'), "the sign-in form can be saved, under one fixed name");
  assert(login.indexOf("render();") > 0 && login.indexOf("render();") < login.indexOf("history.replaceState("), "after signing in the form goes first, then the address is set");
  const memberSource = fs.readFileSync(path.join(staff, "members.js"), "utf8");
  const authSource = fs.readFileSync(path.join(staff, "auth.js"), "utf8");
  const dataSource = fs.readFileSync(path.join(staff, "data.js"), "utf8");
  const i18n = load("i18n.js", sandbox);
  assert(i18n.lang() === "en", "default language is English");
  i18n.setLang("pt");
  assert(i18n.choices().indexOf("en") >= 0, "English stays available from Português");
  i18n.setLang("en");
  assert(i18n.choices().indexOf("es") >= 0 && i18n.choices().indexOf("pt") >= 0 && i18n.choices().indexOf("en") < 0, "English offers Español and Português");
  const used = {};
  const keyRe = /(?:\bt\(|\[|\? |: )"([a-z]+\.[a-zA-Z0-9]+)"(?=\s*[,)\]])/g;
  let found;
  const sources = loginSource + memberSource + dataSource + ["ui.js", "table.js", "grid.js", "fields.js", "duel.js", "goldmine.js", "vanguard.js", "worldboss.js", "captains.js", "dashboard.js", "insights.js"].map(function (f) { return fs.readFileSync(path.join(staff, f), "utf8"); }).join("");
  while ((found = keyRe.exec(sources))) used[found[1]] = true;
  const keys = Object.keys(i18n.STR.en).sort().join();
  ["es", "pt"].forEach(function (code) { assert(Object.keys(i18n.STR[code]).sort().join() === keys, code + " has the same texts as English"); });
  assert(i18n.STR.en["dash.title"] !== i18n.STR.es["dash.title"], "texts change with the language");
  assert(Object.keys(used).length > 40, "the text check finds the pages' texts");
  Object.keys(used).forEach(function (key) {
    ["en", "es", "pt"].forEach(function (code) {
      assert(i18n.STR[code][key], code + " missing " + key);
    });
  });
  i18n.setLang("en");
  // Shared data: every capture must say when it was taken, or updates can't be shown or compared.
  const sets = path.join(staff, "data");
  fs.readdirSync(sets).forEach(function (set) {
    const dir = path.join(sets, set);
    const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
    assert(index.captures.length > 0, set + " lists a capture");
    const files = fs.readdirSync(dir).filter(function (f) { return f !== "index.json"; }).sort();
    assert(files.join() === index.captures.map(function (c) { return c.file; }).sort().join(), set + " index matches its files");
    index.captures.forEach(function (entry) {
      const capture = JSON.parse(fs.readFileSync(path.join(dir, entry.file), "utf8"));
      assert(data.parseStamp(capture.capturedAt), set + "/" + entry.file + " has a capture date");
      assert(capture.capturedAt === entry.capturedAt, set + "/" + entry.file + " date matches the index");
      if (set !== "members") return;
      const names = capture.members.map(function (m) { return m.name.trim().toLowerCase(); });
      assert(new Set(names).size === names.length && names.every(Boolean), entry.file + " has no repeated or empty names");
      capture.members.forEach(function (m) {
        assert(/^R[1-5]$/.test(m.rank), entry.file + " rank of " + m.name);
        ["power", "castle", "kills", "hearts"].forEach(function (k) { assert(m[k] == null || (typeof m[k] === "number" && m[k] >= 0), entry.file + " " + k + " of " + m.name); });
        assert(m.lastLogin == null || data.hoursSince(m.lastLogin) != null, entry.file + " last login of " + m.name);
      });
    });
  });
  fs.readdirSync(path.join(sets, "duel")).filter(function (f) { return f !== "index.json"; }).forEach(function (f) {
    const c = JSON.parse(fs.readFileSync(path.join(sets, "duel", f), "utf8"));
    assert(data.parseStamp(c.week).at.getDay() === 1, f + " week starts on a Monday");
    assert(c.days.length === 6 && c.days.every(function (d) { return ["final", "open", "none"].includes(d); }), f + " says which days are final");
    assert(new Set(c.players.map(function (p) { return p.alliance + "|" + p.name; })).size === c.players.length, f + " lists each player once");
    c.players.forEach(function (p) {
      assert(c.alliances.some(function (x) { return x.tag === p.alliance; }) && p.days.length === 6, f + " row of " + p.name);
      assert(p.days.every(function (v, i) { return v == null || (Number.isInteger(v) && v >= 0 && c.days[i] !== "none"); }), f + " points of " + p.name);
      assert(p.total === p.days.reduce(function (s, v) { return s + (v || 0); }, 0), f + " total of " + p.name);
    });
  });
  const read = function (set) {
    const dir = path.join(sets, set);
    return fs.readdirSync(dir).filter(function (f) { return f !== "index.json"; }).map(function (f) { return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); });
  };
  const whole = function (n) { return Number.isInteger(n) && n >= 0; };
  const timed = function (at) { const s = data.parseStamp(at); return s && !s.dayOnly; };
  read("rankings").forEach(function (c) {
    assert(typeof c.donationsFinal === "boolean", "rankings say whether the donation week was over");
    assert(new Set(c.members.map(function (m) { return m.name; })).size === c.members.length, "rankings list each member once");
    c.members.forEach(function (m) { assert(whole(m.power) && whole(m.kills) && whole(m.donations), "rankings row of " + m.name); });
  });
  read("goldmine").forEach(function (c) {
    c.battles.forEach(function (b) {
      assert(timed(b.at) && /^[AB]$/.test(b.group) && whole(b.gold) && whole(b.players) && whole(b.opponent.gold) && whole(b.opponent.players), "gold mine battle " + b.at);
      assert(b.win === (b.gold > b.opponent.gold), "more gold wins " + b.at);
    });
  });
  read("goldmine-points").forEach(function (c) {
    assert(timed(c.at) && /^[AB]$/.test(c.group) && read("goldmine").some(function (g) { return g.battles.some(function (b) { return b.at === c.at && b.group === c.group && b.players === c.members.length; }); }), "gold mine points belong to a battle on file " + c.at);
    c.members.forEach(function (m, i) { assert(m.name && whole(m.points) && (!i || m.points <= c.members[i - 1].points), "gold mine points of " + m.name); });
    if (c.highest) assert(["total", "capture", "gathering", "kill"].every(function (k) { const h = c.highest[k]; return whole(h.points) && c.members.some(function (m) { return m.name === h.name && h.points <= m.points; }); }) && c.highest.total.points === c.members[0].points, "gold mine battle status " + c.at);
    assert(!c.picked === !c.alternates && (!c.picked || !c.picked.some(function (n) { return c.alternates.includes(n); })), "gold mine picks and alternates " + c.at);
  });
  read("goldmine-groups").forEach(function (c) {
    c.members.forEach(function (m) { assert(/^R[1-5]$/.test(m.rank) && !(m.group && m.alternate), "gold mine group of " + m.name); });
  });
  read("captains").forEach(function (c) { c.appointments.forEach(function (a) { assert(timed(a.at) && a.captain && a.by, "captain entry " + a.at); }); });
  read("captain-schedule").forEach(function (c) {
    c.turns.forEach(function (p, i) { assert(p.name && data.parseStamp(p.date) && (!i || p.date > c.turns[i - 1].date), "planned captain on " + p.date); });
  });
  read("vanguard").forEach(function (c) {
    assert(timed(c.startedAt) && whole(c.difficulty) && c.difficulty > 0 && (c.totalDamage === null || whole(c.totalDamage)) && timed(c.endedAt) && whole(c.mvpAttacks), "vanguard run " + c.startedAt);
    assert(c.members.length > 0 && new Set(c.members.map(function (m) { return m.name; })).size === c.members.length, "vanguard lists each member once");
    c.members.forEach(function (m, i) { assert(m.rank === i + 1 && whole(m.damage) && (!i || m.damage <= c.members[i - 1].damage), "vanguard row of " + m.name); });
    const sum = c.members.reduce(function (s, m) { return s + m.damage; }, 0);
    assert(c.totalDamage === null || Math.abs(sum - c.totalDamage) <= c.totalDamage * 0.02, "vanguard members add up to the alliance total");
  });
  const mine = load("goldmine.js", sandbox);
  const marshal = load("vanguard.js", sandbox);
  const ran = function (run, at, names) { return { run: run, capturedAt: at, members: names.map(function (n) { return { name: n, damage: 5 }; }) }; };
  const runs = marshal.events([ran("2026-12-02", "b", ["A"]), ran("2026-12-16", "b", ["A", "Gone"]), ran("2026-12-16", "a", []), ran("2026-12-03", "b", ["A"])]);
  assert(runs.map(function (e) { return e.run; }).join() === "2026-12-16,2026-12-03,2026-12-02" && runs[0].members.length === 2, "vanguard shows the newest reading of each event, latest first");
  assert(marshal.recent(runs).length === 2, "vanguard opens with two weeks of events");
  sandbox.KozVanguard = marshal;
  const boss = load("worldboss.js", sandbox);
  read("world-boss").forEach(function (c) {
    assert(c.event && data.parseStamp(c.run).dayOnly && [1, 2].includes(c.kingdoms.length) && c.kingdoms.every(function (k) { return whole(k.kingdom) && (whole(k.totalDamage) || (k.totalDamage === null && c.kingdoms.length === 1)); }), "world boss event " + c.run);
    c.players.forEach(function (p, i) {
      assert(p.rank === i + 1 && whole(p.damage) && (!i || p.damage <= c.players[i - 1].damage) && p.alliance && c.kingdoms.some(function (k) { return k.kingdom === p.kingdom; }), "world boss row of " + p.name);
    });
    const s = boss.sums(c);
    assert(s.home.kingdom === 127 && (!s.away || s.away.kingdom !== 127) && c.sample === undefined, "world boss totals of " + c.run);
  });
  const alone = boss.sums({ kingdoms: [{ kingdom: 127, totalDamage: 9 }], players: [{ alliance: "KOZ", damage: 4 }, { alliance: "X", damage: 5 }] });
  assert(alone.away === null && alone.win === null && alone.listed === 1, "a world boss event can have no opponent");
  const met = boss.players([{ run: "2026-12-24", players: [{ rank: 2, kingdom: 127, alliance: "KOZ", name: "Ab", damage: 5 }] }, { run: "2026-12-21", players: [{ rank: 9, kingdom: 127, alliance: "X", name: "ab", damage: 3 }, { rank: 10, kingdom: 129, alliance: "X", name: "ab", damage: 2 }] }]);
  assert(met.length === 2 && met[0].name === "Ab" && met[0].member === "Ab" && met[0].at["2026-12-21"].damage === 3 && met[1].member === null, "world boss follows a player across events, whatever the capitals");
  const faced = marshal.roster(runs, { members: [{ name: "A", rank: "R4" }, { name: "B", rank: "R1" }] });
  assert(faced.map(function (m) { return m.name + m.count + m.rank; }).join() === "A3R4,B0R1,Gone1null", "vanguard lists members never ranked, and ranked members who left");
  const few = { state: { q: "", on: {}, number: "0", sort: "name", dir: 1 }, nameOf: function (m) { return m.name; }, cols: [{ key: "name", value: function (m) { return m.name; } }], number: { value: function (m) { return m.count; } } };
  assert(table.pick(faced, few).map(function (m) { return m.name; }).join() === "B", "an event count of 0 finds members who were never in one");
  few.state.number = "";
  assert(table.pick(faced, few).length === 3, "an empty event count shows everyone");
  assert(marshal.short(2760000000) === "2.76G" && marshal.short(946700000) === "946.70M" && marshal.short(215400) === "215.40K", "vanguard damage reads as in the game");
  const captains = load("captains.js", sandbox);
  const log = [{ appointments: [{ at: "2026-12-02T00:00:00Z", captain: "A", by: "X" }, { at: "2026-12-01T00:00:00Z", captain: "B", by: "X" }] }, { appointments: [{ at: "2026-12-01T00:00:00Z", captain: "B", by: "X" }, { at: "2026-11-30T00:00:00Z", captain: "A", by: "X" }] }];
  assert(captains.history(log).length === 3 && captains.turns(captains.history(log))[0].count === 2, "two captain captures merge without repeats");
  assert(mine.battles([{ battles: [{ at: "b" }, { at: "a" }] }, { battles: [{ at: "a" }, { at: "0" }] }]).map(function (b) { return b.at; }).join() === "b,a,0", "two gold mine captures merge without repeats");
  assert(mine.events([{ at: "2026-12-25T02:30:00Z" }, { at: "2026-12-18T19:30:00Z" }, { at: "2026-12-25T19:30:00Z" }]).map(function (e) { return e.rows.length; }).join() === "2,1", "both gold mine groups of a week are one event");
  assert(mine.short({ tag: "EOD", name: "Empire of Dragons" }) === "EOD" && mine.short({ name: "Omega Warriors" }) === "Omega Warriors" && mine.short({ name: "Empire of Dragons" }) === "Empire of Drago…", "an opponent shows its short name, or its name cut short");
  const plan = { turns: ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-21"].map(function (d) { return { date: d, name: "A" }; }) };
  const soon = function (at, now) { return captains.upcoming(plan, [{ at: at }], new Date(now)).map(function (p) { return p.date; }).join(); };
  assert(soon("2026-12-16T00:11:24Z", "2026-12-16T05:00:00Z") === "2026-12-16,2026-12-21", "a planned turn leaves Upcoming once the log has that day's captain");
  assert(soon("2026-12-15T00:31:43Z", "2026-12-16T05:00:00Z") === "2026-12-15,2026-12-16,2026-12-21", "tonight's planned turn stays until the log has it, by Mountain Time");
  const cal = function (now) { return captains.calendar(plan, [], new Date(now)); };
  const gaps = captains.gaps([{ captain: "A" }], { members: [["A", "R3", 22], ["B", "R2", 20], ["C", "R4", 25], ["D", "R2", 19], ["E", "R3", 21]].map(function (m) { return { name: m[0], rank: m[1], castle: m[2] }; }) }, { turns: [{ date: "2026-12-21", name: "B" }] });
  assert(gaps.eligible.join() === "A,B,E" && gaps.noTurn.join() === "B,E" && gaps.unscheduled.join() === "A,E" && gaps.never.join() === "E", "captain turns counts R3s and R2s at castle 20 or higher, and never means no turn and no date");
  // The dashboard's own sums.
  const dash = load("dashboard.js", sandbox);
  const big = dash.notable([{ Up: 2, Jump: 20, Same: 8, New: 50, Once: 1 }, { Up: 9, Jump: 40, Same: 9, Once: 30 }, { Up: 11, Jump: 44, Same: 7 }], 10, true);
  assert(big.map(function (m) { return m.name + (m.first || "") + (m.fresh ? "new" : ""); }).join() === "Up3,Newnew,Once,Jump" && big[3].usual === 42, "big movers have more than one reason");
  assert(dash.notable([{ New: 5 }, {}], 10).length === 0 && dash.notable([], 10).length === 0, "a first appearance only counts where asked");
  const mines = function (ats) { return dash.newestMine(ats.map(function (at) { return { at: at }; })).length; };
  assert(mines(["2026-12-18T19:30:00Z", "2026-12-25T02:30:00Z", "2026-12-25T19:30:00Z"]) === 2 && mines(["2026-12-25T19:30:00Z", "2027-01-01T02:30:00Z"]) === 1 && mines([]) === 0, "both groups' battles are one Gold Mine");
  const soFar = cal("2026-12-16T15:00:00Z");
  assert(soFar.map(function (r) { return r.date.slice(8) + (r.name || "?"); }).join() === "16A,17?,18?,19?,20?,21A,22?,23?,24?,25?,26?,27?", "Upcoming has every day of this week and next, open unless the sheet has a captain");
  assert(cal("2026-12-21T03:00:00Z")[0].date === "2026-12-20" && cal("2026-12-21T03:00:00Z").length === 8, "Sunday still belongs to the week before");
  const joined = captains.timeline(plan, [{ at: "2026-12-16T00:11:24Z", captain: "A", by: "X" }], new Date("2026-12-18T20:00:00Z")).map(function (r) { return r.date.slice(8) + (r.past ? "p" : "") + (r.name || "?"); });
  assert(joined.slice(0, 5).join() === "15pA,16p?,17p?,18?,19?" && joined.includes("21A"), "the schedule joins the log, the days since it was read, and the days to come");
  assert(captains.upcoming(null, [], new Date()).length === 0, "no schedule, no upcoming turns");
  // The officers' rotation sheet.
  const sheet = load("rotation.js", sandbox);
  const readAt = "2026-12-22T21:50:00Z";
  const crewNames = ["Danimals", "Mtn Ekul", "dudeman", "DIoS"];
  const asRead = function (rows) { return sheet.parse(['"Date","Day","Captain","Check"'].concat(rows).join("\n"), readAt, crewNames); };
  const good = asRead(['"2026-12-23","Wed","",""', '"2026-12-22","Tue"," mtn  ekul ",""', '"2026-12-24","Thu","Test, ""Néw"" Member","Not on the member list"']);
  assert(good.live && good.capturedAt === readAt && good.skipped === 0 && good.turns.map(function (p) { return p.date + p.name; }).join("|") === '2026-12-22Mtn Ekul|2026-12-24Test, "Néw" Member', "the sheet keeps any name, in the member list's spelling when it is on it, and leaves out blank days");
  const messy = asRead(['"2026-12-22","","A",""', '"2026-12-22","","B",""', '"","","C",""', '"2026-02-31","","D",""', '"12/25/2026","","E",""', '"","","",""']);
  assert(messy.turns.length === 1 && messy.turns[0].name === "A" && messy.skipped === 4, "a name on a missing, wrong or repeated day is skipped and counted");
  assert(asRead(['"2026-12-22","","",""']).turns.length === 0, "a sheet with no captains is still the rotation");
  assert([null, "", "<!DOCTYPE html><html></html>", '"Members"\n"Danimals"', '"Date","Captain"\n"12/25/2026","A"'].every(function (x) { return sheet.parse(x, readAt, crewNames) === null; }), "anything that isn't the rotation falls back to the saved schedule");
  // A sheet that can't be read falls back to the newer of two copies.
  const box = {};
  sandbox.localStorage = { getItem: function (k) { return k in box ? box[k] : null; }, setItem: function (k, v) { box[k] = v; } };
  assert(sheet.kept(crewNames) === null, "no copy kept yet");
  sheet.keep('"Date","Captain"\n"2026-12-22","dudeman"', readAt);
  const copy = sheet.kept(crewNames);
  assert(copy && copy.live === false && copy.capturedAt === readAt && copy.turns[0].name === "dudeman", "the last copy read is kept, and never passes for the live sheet");
  const release = { capturedAt: "2026-12-23T00:00:00Z" };
  assert(sheet.newer(copy, release) === release && sheet.newer(copy, { capturedAt: "2026-12-14" }) === copy && sheet.newer(null, release) === release && sheet.newer(copy, null) === copy && sheet.newer(null, null) === null, "the newer copy is shown");
  Object.keys(box).forEach(function (k) { box[k] = "{broken"; });
  assert(sheet.kept(crewNames) === null, "a damaged copy is ignored");
  delete sandbox.localStorage;
  assert(data.parseStamp(good.capturedAt) && /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+\/edit#gid=0$/.test(sheet.LINK), "the sheet has a date and a link");
  assert(sheet.closest("Danimls", crewNames) === "Danimals" && sheet.closest("dan", crewNames) === null && sheet.closest("Somebody New", crewNames) === null && sheet.closest("Abcde1", ["Abcde2", "Abcde3"]) === null, "a near miss names one member, or nobody");
  const since = function (p) { return captains.timeline(p, [{ at: "2026-12-16T00:11:24Z", captain: "A", by: "X" }], new Date("2026-12-18T20:00:00Z")).slice(0, 4).map(function (r) { return r.date.slice(8) + (r.unread ? "u" : "") + (r.name || "?"); }).join(); };
  const typed = { turns: [{ date: "2026-12-15", name: "Z" }, { date: "2026-12-16", name: "B" }, { date: "2026-12-18", name: "C" }] };
  assert(since(Object.assign({ live: true }, typed)) === "15A,16uB,17u?,18C" && since(typed) === "15A,16u?,17u?,18C", "the sheet fills in days the log hasn't been read for, and never changes a logged one");
  const weekend = captains.calendar({ live: true, turns: [{ date: "2026-12-19", name: "D" }] }, [], new Date("2026-12-18T20:00:00Z"));
  assert(weekend[1].name === "D" && weekend[2].name === null, "a weekend day has the sheet's captain, or nobody");
  const span = captains.everyDay([{ date: "2026-12-16", name: "A" }, { date: "2026-12-19", name: "B" }, { date: "2026-12-19", name: "C" }], "2026-12-18");
  assert(span.map(function (r) { return r.date.slice(8) + (r.name || (r.unread ? "u" : "?")); }).join() === "16A,17u,18?,19B,19C,20?", "the schedule has every day to the end of its last week, and both captains of a day with two");
  const order = captains.weeks(["2026-11-06", "2026-12-20", "2026-12-23", "2026-12-28", "2027-01-05"].map(function (d) { return { date: d }; }), "2026-12-23");
  assert(order.map(function (w) { return w.number + (w.past ? "p" : "") + (w.near ? "n" : ""); }).join() === "8n,9n,10,7p,1p", "this week comes first, then the ones ahead, then past weeks from the newest");
  const duel = load("duel.js", sandbox);
  const R = duel.RULE;
  const four = { days: ["final", "final", "final", "final", "open", "none"] };
  const tier = function (days, r, c) { return duel.tierOf({ days: days }, c || four, Object.assign({}, R, r)); };
  assert(tier([3e6, 3e6, 3e6, 0, 0, null]) === "top" && tier([3e6, 3e6, 1e6, 0, 0, null]) === "active", "one miss is allowed by default");
  assert(tier([3e6, 3e6, 1e5, 0, 0, null]) === "coasting" && tier([3e6, 3e6, 1e5, 0, 0, null], { need: 2 }) === "top", "dropping the days needed from 3 to 2 changes the tier");
  assert(tier([0, 0, 0, 0, 5e6, null]) === "inactive" && tier([0, 0, 0, 0, 5e6, null], { open: true, need: 1 }) === "top", "the open day counts only when asked");
  assert(tier([null, null, null, 6e5, 0, null]) === "engaged" && tier([null, null, null, null, 9e6, null]) === "", "days before joining don't count");
  const fought = function (days, us, them) { return duel.score({ days: days, players: [{ alliance: "KOZ", days: us }, { alliance: "X", days: them }] }, "KOZ", "X"); };
  assert(fought(["final", "final", "open"], [5, 5, 0], [1, 9, 9]).join() === "1,2" && fought(["final", "final"], [5, 5], [1, null]) === null && fought(["open"], [5], [1]) === null, "the Duel score counts closed days, and only when both alliances have them all");
  assert(data.parseStamp("2026-12-13").dayOnly && !data.parseStamp("2026-12-15T22:01:00-07:00").dayOnly, "day-only and timed stamps");
  assert(!data.parseStamp("") && !data.parseStamp("2026-02-31") && !data.parseStamp("2026-12-15T22:01:00"), "a stamp needs a real day, and a time needs its offset");
  assert(data.formatStamp("2026-12-13", "en") === "Dec 13, 2026", "date format");
  ["en", "es", "pt"].forEach(function (code) { assert(!Object.values(i18n.STR[code]).some(function (x) { return /\b(today|yesterday|ago|hoy|ayer|hace|hoje|ontem|há)\b/i.test(x); }), code + " texts don't say today or days ago"); });
  assert(data.newestFirst([{ file: "a", capturedAt: "2026-12-13" }, { file: "b", capturedAt: "2026-12-15T22:01:00-07:00" }])[0].file === "b", "newest capture first");
  assert(data.hoursSince("Online") === 0 && data.hoursSince("5h ago") === 5 && data.hoursSince("2d ago") === 48 && data.hoursSince("soon") === null, "last login in hours");
  const first = JSON.parse(fs.readFileSync(path.join(sets, "members", "2026-12-13.json"), "utf8"));
  assert(first.members.length === 97, "the first capture is intact");
  const join = members.joined({ members: [{ name: "A", rank: "R1", power: 1, castle: 2, lastLogin: "Online" }, { name: "B", rank: "R1", power: 5, castle: 2, lastLogin: "Online" }] }, { members: [{ name: "A", power: 9, kills: 0, donations: 0 }, { name: "Gone", power: 7, kills: 1, donations: 1 }] });
  assert(join.length === 2 && join[0].power === 9 && join[0].kills === 0 && join[1].power === 5 && join[1].kills === null, "rankings fill in members, and only members on the list show");
  sandbox.KozI18n = i18n;
  sandbox.KozMembers = members;
  sandbox.KozDuel = load("duel.js", sandbox);
  sandbox.KozUI = {};
  const fields = load("fields.js", sandbox);
  const week = function (monday, days, points) { return { week: monday, days: days, players: Object.keys(points).map(function (n) { return { name: n, alliance: "KOZ", days: points[n] }; }) }; };
  fields.load({ members: first, rankings: null, people: null, older: {} }, []);
  const crewTable = { rows: first.members.map(function (m) { return { name: m.name, member: m.name }; }), cols: [fields.nameColumn()].concat(fields.columns(["rank"])), find: true };
  const by = function (q, rank, sort, dir) { return grid.pick(crewTable, { on: rank ? { rank: rank.split(",") } : {}, sort: sort, dir: dir }, q).map(function (m) { return m.name; }); };
  assert(by("", "", "rank", -1)[0] === "ThreeTrees" && by("", "", "power", -1)[0] === "KKenny", "member sorting");
  assert(by("", "", "power", -1).slice(-2).sort().join() === "Lord Peterson,Mannyflowers" && by("", "", "power", 1).slice(-2).sort().join() === "Lord Peterson,Mannyflowers", "missing values stay last both ways");
  assert(by("dan", "R4", "name", 1).join() === "Danimals", "member search and rank filter");
  assert(by("", "R4,R5", "name", 1).length === by("", "R4", "name", 1).length + by("", "R5", "name", 1).length, "two choices in one column widen it");
  // Places, widths and tiers.
  const pts = [["A", "KOZ", 9], ["B", "X", 9], ["C", "KOZ", 5], ["D", "X", 1]].map(function (x) { return { name: x[0], tag: x[1], pts: x[2] }; });
  const ranked = { rows: pts, find: true, place: { over: ["pts"], scope: ["tag"] }, cols: [{ key: "name", name: true, value: function (r) { return r.name; } }, { key: "tag", value: function (r) { return r.tag; }, filter: ["KOZ", "X"].map(function (k) { return { key: k, label: k, test: function (r) { return r.tag === k; } }; }) }, { key: "pts", value: function (r) { return r.pts; } }] };
  const places = function (on, q) { return grid.pick(ranked, { on: on, sort: "pts", dir: -1, place: "pts" }, q).map(function (r) { return r.name + r.place; }).join(); };
  assert(places({}, "") === "A1,B1,C3,D4" && places({}, "c") === "C3" && places({ tag: ["KOZ"] }, "") === "A1,C2", "a place is shared by ties, kept while searching, and counted within the alliances shown");
  assert(grid.widths([50, 60, 200], 2000).join() === "180,180,200" && grid.widths([50, 60, 200], 600).map(Math.round).join() === "193,193,213" && grid.widths([300, 300, 300], 500).join() === "300,300,300", "columns are equal where there is room, fill a page they nearly fill, and never cut their text");
  assert(grid.widths([50, 60, 150], 400, null, 100).join() === "100,100,150", "a table with its own limit stays narrow and never fills the page");
  assert(grid.widths([50, 60], 600, [100, 90, 200]).join() === "100,90", "a table lines its columns up with the one above it");
  const F6 = ["final", "final", "final", "final", "final", "final"];
  const recent = fields.recentDays([week("2026-12-21", ["final", "final", "open", "none", "none", "none"], { A: [1, 2, 99, null, null, null], New: [null, 7, 99, null, null, null] }), week("2026-12-14", F6, { A: [3, 4, 5, 6, 7, 8] })]);
  assert(recent.days.join() === "2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-21,2026-12-22" && recent.points.A.join() === "2,1,8,7,6,5" && recent.points.New.join() === "7", "tiers use each member's last 6 finished Duel days, across weeks");
  assert(fields.range("2026-12-21", "2026-12-27") === "Dec 21 to 27" && fields.range("2026-12-28", "2027-01-03") === "Dec 28 to Jan 3", "a week reads as its first and last day");
  // Join dates and past members.
  const ship = load("membership.js", sandbox);
  sandbox.KozMembership = ship;
  read("membership").forEach(function (c) {
    const newest = JSON.parse(fs.readFileSync(path.join(sets, "members", "2026-12-21T1637.json"), "utf8")).members.map(function (m) { return m.name; });
    const day = function (d) { return d === null || (data.parseStamp(d) || {}).dayOnly; };
    c.members.forEach(function (m) { assert(m.joined && day(m.joined) && m.joined <= ship.serverDay(c.capturedAt), "join date of " + m.name); });
    c.past.forEach(function (m) { assert(day(m.joined) && day(m.left) && (!m.joined || !m.left || m.joined <= m.left) && !c.members.some(function (x) { return x.name === m.name; }), "past member " + m.name); });
    if (c.capturedAt === "2026-12-21T18:55:00-07:00") assert(newest.every(function (n) { return c.members.some(function (m) { return m.name === n; }); }) && newest.length === c.members.length, "every member on the Dec 21 list has a join date");
  });
  const crowd = ship.build({ members: [["Dec", "2026-12-30"], ["Jan", "2027-01-02"], ["Nov", "2026-11-08"], ["Back", "2026-12-15"]].map(function (m) { return { name: m[0], joined: m[1] }; }), past: [{ name: "Gone", joined: null, left: "2026-12-19" }], earlier: [{ name: "Back", left: "2026-12-11" }] }, { members: [{ name: "New" }] });
  const belong = function (on, dir) {
    return table.pick(["Nov", "Jan", "Dec", "Gone", "New", "Back"].map(function (n) { return { name: n }; }), { state: { on: on, sort: "joined", dir: dir }, people: crowd, nameOf: function (m) { return m.name; }, cols: [{ key: "joined", value: function (m) { return crowd.joined(m.name); } }] }).map(function (m) { return m.name; }).join();
  };
  assert(belong({}, -1) === "Jan,Dec,Back,Nov,New" && belong({}, 1) === "Nov,Back,Dec,Jan,New", "join dates sort straight through a new year, and past members stay out");
  assert(belong({ past: "1" }, 1).includes("Gone"), "past members show when asked for");
  assert(ship.within("2026-12-20", 15, Date.parse("2027-01-04T12:00:00Z")) && !ship.within("2026-12-19", 15, Date.parse("2027-01-04T12:00:00Z")) && !ship.within(null, 90, Date.now()), "the last 15 days cross the year, and an unknown date is never recent");
  assert(ship.serverDay("2026-12-21T17:00:00-07:00") === "2026-12-22" && ship.serverDay("2026-12-21T16:59:00-07:00") === "2026-12-21", "a server day starts at 5 PM Mountain Time");
  assert(crowd.at("Dec", "2026-12-30") === false && crowd.at("Dec", "2026-12-31") === true && crowd.at("Back", "2026-12-13") === false && crowd.at("Back", "2026-12-09") === null && crowd.at("Gone", "2026-12-20") === false && crowd.past("Gone") && !crowd.past("New"), "who was a member on a day");
  const raids = ["2026-12-20", "2026-12-08"].map(function (d) { return { run: d, startedAt: d + "T17:30:00-07:00" }; });
  const did = function (name, damage) { return raids.map(function (e) { return marshal.score({ name: name, damage: damage }, e, raids, crowd); }).join(); };
  assert(did("Nov", { "2026-12-20": 7 }) === "7,0" && did("Back", {}) === "0," && did("Gone", { "2026-12-08": 4 }) === ",4", "0 is a member without a score, nothing is someone who wasn't a member");
  ["duel.js", "vanguard.js", "members.js", "captains.js", "goldmine.js"].forEach(function (f) { const src = fs.readFileSync(path.join(staff, f), "utf8"); assert(!/[✘✗✕]/.test(src) && /members\.(notIn|pastNote)|duel\.away"/.test(src), f + " marks people not in the alliance with an asterisk and explains it"); });
  const pageFiles = ["members.js", "duel.js", "goldmine.js", "vanguard.js", "worldboss.js", "captains.js"].map(function (f) { return fs.readFileSync(path.join(staff, f), "utf8"); });
  pageFiles.forEach(function (src) { assert((src.match(/KozTable\.create\(/g) || []).length === (src.match(/updated: /g) || []).length, "every table says when it was updated"); });
  assert(fs.readFileSync(path.join(staff, "table.js"), "utf8").includes("KozUI.updated(o.updated)"), "the shared table shows the date");
  ["members.js", "duel.js", "goldmine.js", "vanguard.js", "worldboss.js", "captains.js"].forEach(function (f) { assert(/\.line\((captures\[0\]|capture|groups)\.capturedAt|\.line\(read,/.test(fs.readFileSync(path.join(staff, f), "utf8")), f + " says when its data was captured"); });
  const off = function (text) { return members.daysOff({ lastLogin: text }); };
  assert(off("Online") === 0 && off("23h ago") === 0 && off("1d ago") === 1 && off("3d ago") === 3 && off(null) === null, "days offline");
  assert(members.LOW["offline-3"]({ lastLogin: "5d ago" }) && !members.LOW["offline-2"]({ lastLogin: "5d ago" }) && !members.LOW["no-donations"]({ donations: null }), "low activity lists");
  const half = { days: ["final", "final", "none", "none", "none", "none"], players: [{ alliance: "KOZ", days: [1, 2] }, { alliance: "X", days: [3, null] }] };
  assert(duel.covered(half, "KOZ", 1) && duel.covered(half, "X", 0) && !duel.covered(half, "X", 1) && !duel.covered(half, "KOZ", 2), "a Duel day can be on file for one alliance only");
  const part = { days: ["final", "final", "open", "none", "none", "none"] };
  assert(duel.seenDays(part).join() === "mon,tue,wed", "low activity covers closed days and the open one");
  assert(duel.noPoints({ days: [null, 0, 9, null, null, null] }, "tue") && !duel.noPoints({ days: [null, 0, 9, null, null, null] }, "mon"), "no points counts only days the player was in");
  const crew = captains.roster(captains.history(log), { members: [{ name: "A", rank: "R4" }, { name: "C", rank: "R1" }] });
  const who = function (n) { return crew.find(function (p) { return p.name === n; }); };
  assert(crew.length === 3 && who("A").count === 2 && who("A").rank === "R4" && who("C").count === 0 && who("C").last === null && who("B").rank === null, "the captain's log lists members without a turn and captains who left");

  // Insights: 12 members, one finished Duel week after two others, and ten Vanguard Marshals.
  sandbox.KozDuel = duel; sandbox.KozMembers = members; sandbox.KozCaptains = captains;
  const ins = load("insights.js", sandbox);
  assert(ins.median([3, 1, 2]) === 2 && ins.median([4, 1, 2, 3]) === 2.5 && ins.median([]) === null, "the middle member");
  const crew12 = "ABCDEFGHIJKL".split("");
  const full = ["final", "final", "final", "final", "final", "final"];
  const played = function (week, points) { return { week: week, capturedAt: week + "T12:00:00-07:00", days: full, players: crew12.map(function (n) { return { name: n, alliance: "KOZ", days: points(n) }; }) }; };
  const flat = function (v) { return [v, v, v, v, v, v]; };
  const ten = Array.from({ length: 10 }, function (x, i) { const on = "2026-12-" + String(3 + i * 2).padStart(2, "0"); return { run: on, startedAt: on + "T17:30:00-07:00", capturedAt: on + "T18:00:00-07:00", members: crew12.filter(function (n) { return n !== "A" && (n !== "B" || i > 4); }).map(function (n) { return { name: n, damage: 5 }; }) }; }).reverse();
  const reading = { capturedAt: "2026-12-18T12:00:00-07:00", members: crew12.map(function (n, i) { return { name: n, power: 100 - i, donations: n === "A" ? 10 : n === "C" ? 59 : n === "D" ? 60 : n === "E" ? 150 : 100 }; }) };
  const d12 = {
    members: { capturedAt: reading.capturedAt, members: crew12.map(function (n) { return { name: n, rank: "R2", castle: 25 }; }) }, rankings: reading, older: { rankings: [reading] },
    duelWeeks: [played("2026-12-14", function (n) { return n === "A" ? flat(1e6) : n === "B" ? [1e6, 1e6, 1e6, 3e6, 3e6, 3e6] : n === "C" ? [1e6, 1e6, 3e6, 3e6, 3e6, 3e6] : n === "L" ? flat(6e6) : flat(3e6); }), played("2026-12-07", function () { return flat(2e6); }), played("2026-11-30", function () { return flat(4e6); })],
    vanguard: ten, captains: [], plan: null, people: { past: function () { return false; }, left: function () { return null; }, joined: function () { return "2026-10-01"; }, at: function () { return true; } }
  };
  const x12 = ins.build(d12);
  const list12 = function (rows) { return rows.map(function (r) { return r.m.name + (r.group == null ? "" : r.group); }).join(); };
  assert(list12(ins.lowDuel(x12, 0, ins.MINIMUM, ins.OFTEN).rows) === "A,B" && ins.lowDuel(x12, 0, ins.MINIMUM, ins.OFTEN).rows[0].n === 6, "low Duel days start at 3");
  assert(list12(ins.missed(x12)) === "A0,B2", "missed VMs group by how many of the last ten");
  assert(list12(ins.donations(x12).rows) === "A0,C0,E1" && ins.donations(x12).middle === 100, "donations under 60% of the middle member, or 1.5 times and up");
  assert(list12(ins.weight(x12, 0).rows) === "A0,L1", "Duel for their size: half or less, double or more");
  const own12 = ins.usual(x12);
  assert(own12[0].m.name === "A" && own12[0].other === 3e6 && own12[own12.length - 1].m.name === "L" && own12[own12.length - 1].group === 2 && own12.filter(function (r) { return r.group === 1; }).length === 8, "Duel week over week is against the member's own earlier weeks");
  assert(ins.lookInto(x12).map(list12).join("/") === "A/B", "the participation summary lists who is low in all three, or in two");

  assert(ins.counts(d12).map(function (c) { return c.id + c.n; }).join() === "duel2,vm2,gifts2,size1,week3", "the dashboard counts what each insight lists");
  assert(ins.counts(Object.assign({}, d12, { duelWeeks: [], vanguard: [] })).map(function (c) { return c.id + c.n; }).join() === "gifts2" && ins.counts({ members: null }).length === 0, "an insight without its data isn't counted");

  // One source for the look: values live in tokens.css, pieces in ui.js and grid.js.
  const tokens = fs.readFileSync(path.join(staff, "tokens.css"), "utf8");
  const css = fs.readFileSync(path.join(staff, "app.css"), "utf8");
  const named = new Set([...tokens.matchAll(/^  (--[a-z0-9-]+):.*\/\* .+ \*\/$/gm)].map(function (m) { return m[1]; }));
  const asked = new Set([...css.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(function (m) { return m[1]; }));
  asked.forEach(function (n) { assert(named.has(n), "tokens.css sets and explains " + n); });
  // tokens.css is shared with the wiki (template.html), so a value may be used by either.
  const wiki = fs.readFileSync(path.join(staff, "..", "template.html"), "utf8");
  const wikiAsked = new Set([...wiki.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(function (m) { return m[1]; }));
  named.forEach(function (n) { assert(asked.has(n) || wikiAsked.has(n), n + " is used in app.css or template.html"); });
  assert(!/#[0-9a-f]{3,8}\b|rgba?\(|light-dark\(/i.test(css), "app.css takes its colors from tokens.css");
  assert(!/font-size: \d/.test(css) && !/border-radius: [1-9]/.test(css), "app.css takes text sizes and corners from tokens.css");
  pageFiles.forEach(function (src) { assert(!/class: "(badge|card|tabs|switch|dd|win|loss|title)\b/.test(src), "pages use the shared pieces in ui.js"); });

  // The design system builds from this repo, and its examples only use values and pieces that exist.
  const guides = path.join(root, "docs", "design", "components");
  fs.readdirSync(guides).forEach(function (name) {
    const example = fs.readFileSync(path.join(guides, name, "preview.html"), "utf8");
    [...example.matchAll(/var\((--[a-z0-9-]+)\)/g)].forEach(function (m) { assert(named.has(m[1]), name + "'s example uses " + m[1] + ", which tokens.css doesn't set"); });
    assert(name === "Cover" || fs.existsSync(path.join(guides, name, "README.md")), name + " has a guide");
  });
  const built = fs.mkdtempSync(path.join(require("os").tmpdir(), "koz-design-"));
  const build = require("child_process").spawnSync(process.execPath, [path.join(root, "tools", "build-design-system.cjs"), built], { encoding: "utf8" });
  assert(build.status === 0, "the design system builds: " + build.stderr);
  fs.rmSync(built, { recursive: true, force: true });

  const deploy = fs.readFileSync(path.join(root, ".github", "workflows", "deploy.yml"), "utf8");
  assert(deploy.includes("node tests/regression.cjs"), "workflow runs regression tests");
  assert(deploy.includes("cp -r staff _site/staff"), "published site includes the council");
  assert(deploy.includes("?v=${GITHUB_SHA::7}") && deploy.indexOf("?v=$") > deploy.indexOf("cp -r staff"), "the published council page loads its scripts and styles by release");
  const template = fs.readFileSync(path.join(root, "template.html"), "utf8");
  // The wiki reaches the council only through R4/5 Sign In on the banner's language line.
  const councilLinks = [...template.matchAll(/<a[^>]*href="[^"]*staff\/[^"]*"[^>]*>/g)].map(function (m) { return m[0]; });
  assert(councilLinks.every(function (a) { return /id="acct"/.test(a); }), "wiki links to the council only through R4/5 Sign In");
  const page = fs.readFileSync(path.join(staff, "index.html"), "utf8");
  [...page.matchAll(/<script src="([^"]+)"/g)].forEach(function (m) { assert(fs.existsSync(path.join(staff, m[1])), "council page loads " + m[1]); });
  const setter = fs.readFileSync(path.join(root, "tools", "set-passphrase.html"), "utf8");
  assert(setter.includes("iterations: 100000") && authSource.includes("ITERATIONS = 100000"), "the passphrase page and the login hash the same way");
  if (failed) {
    console.error(failed + " failed");
    process.exit(1);
  }
  console.log("regression ok");
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
