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
const csv = load("csv.js", sandbox);
sandbox.KozCsv = csv;
const store = load("store.js", sandbox);
const auth = load("auth.js", sandbox);
const data = load("data.js", sandbox);
sandbox.KozData = data;
const members = load("members.js", sandbox);

const EXPECTED = [
  ["ThreeTrees", "R5", "Rei", 65100000, 26, 526400, 1797],
  ["Night Lord", "R4", "Senhor da Guerra", 29900000, 23, 522800, 1133],
  ["xaxabel", "R4", "Recrutador", 35100000, 22, 667900, 791],
  ["ilorla", "R4", "Deusa", 56000000, 22, 609600, 1594],
  ["leon1217", "R4", "Governador", 26200000, 22, 756700, 728],
  ["Iron Baron", "R4", "", 49600000, 23, 59900, 603],
  ["ChicoBlack", "R4", "", 21000000, 21, 103400, 570],
  ["Danimals", "R4", "", 38000000, 23, 315500, 940],
  ["dudeman", "R4", "", 35400000, 24, 421800, 813],
  ["TechSean", "R4", "", 30000000, 22, 176000, 589],
  ["ChicagoJit", "R4", "", 56000000, 24, 534000, 1287]
];

assert(auth.ROSTER.length === 97, "roster has every member");
assert(auth.ROSTER.filter(function (r) { return r.role === "R5"; }).length === 1, "one R5");
assert(auth.ROSTER.filter(function (r) { return r.role === "R4"; }).length === 10, "ten R4");
assert(auth.ROSTER.filter(function (r) { return r.role === "R3"; }).length === 25, "twenty-five R3");
assert(auth.ROSTER.filter(function (r) { return r.role === "R2"; }).length === 38, "thirty-eight R2");
assert(auth.ROSTER.filter(function (r) { return r.role === "R1"; }).length === 23, "twenty-three R1");
EXPECTED.forEach(function (row) {
  const got = auth.ROSTER.find(function (r) { return r.name === row[0]; });
  assert(got && got.role === row[1] && got.title === row[2] && got.power === row[3] && got.castle === row[4] && got.kills === row[5] && got.hearts === row[6], "roster row " + row[0]);
});
assert(auth.namedText("Ainda Não Nomeado") === "" && auth.namedText("Ainda Não Investido") === "" && auth.namedText("A Glória Aguarda") === "" && auth.namedText("Ainda Sem Provas") === "", "placeholders are not highlighted titles");
assert(auth.namedText("Rei") === "Rei" && auth.namedText("Mão de Ouro") === "Mão de Ouro" && auth.namedText("Comandante Militar") === "Comandante Militar", "named offices stay visible");
assert(auth.WEEKLY.length === 80, "weekly ranking lists only the printed places");
assert(auth.WEEKLY[0].rank === 1 && auth.WEEKLY[0].name === "ChicagoJit" && auth.WEEKLY[0].points === 137176557 && auth.WEEKLY[0].nobility === "Duque", "ChicagoJit leads the weekly ranking");
assert(auth.WEEKLY[1].name === "ThreeTrees" && auth.WEEKLY[1].rank === 2 && auth.WEEKLY[1].nobility === "Grão-Duque", "ThreeTrees is second");
assert(auth.WEEKLY[2].name === "ilorla" && auth.WEEKLY[2].rank === 3 && auth.WEEKLY[2].nobility === "Conde", "ilorla is third");
assert(!auth.WEEKLY.some(function (row) { return row.rank >= 25 && row.rank <= 39; }), "ranks 25 to 39 are absent");
auth.WEEKLY.forEach(function (row) {
  assert(auth.ROSTER.some(function (member) { return member.name === row.name; }), "weekly name is a member: " + row.name);
});
const painel = fs.readFileSync(path.join(staff, "app.js"), "utf8");
const painelFn = painel.slice(painel.indexOf("function viewPainel"));
assert(painelFn.indexOf("weeklyBoard()") >= 0 && painelFn.indexOf("weeklyBoard()") < painelFn.indexOf('t("dash.title")'), "weekly ranking is the first dashboard block");
const chicago = auth.ROSTER.find(function (r) { return r.name === "ChicagoJit"; });
assert(chicago && chicago.posto === "Duque Condado de Ondas Azuis" && chicago.cargo === "Comandante Militar" && chicago.honra === "Mão de Ouro" && chicago.powerTitle === "Ainda Sem Provas", "ChicagoJit profile");
const cole = auth.ROSTER.find(function (r) { return r.name === "ColeP"; });
assert(cole && cole.role === "R3" && cole.power === 31400000 && cole.castle === 22 && cole.honra === "A Glória Aguarda" && !auth.isOfficer(cole.role), "R3 is a member without login");
const trees = auth.ROSTER.find(function (r) { return r.name === "ThreeTrees"; });
assert(trees && trees.castle === 26 && trees.week && trees.week.helps === 10 && trees.week.rewards === 0 && trees.week.rewardsMax === 3, "ThreeTrees helps 10 and rewards 0");
const chico = auth.ROSTER.find(function (r) { return r.name === "ChicoBlack"; });
assert(chico && chico.week && chico.week.rewards === 3, "ChicoBlack rewards 3");
const manny = auth.ROSTER.find(function (r) { return r.name === "Mannyflowers"; });
assert(manny && manny.role === "R1" && manny.castle === 20 && !auth.isOfficer(manny.role), "Mannyflowers exists and cannot log in");
const peterson = auth.ROSTER.find(function (r) { return r.name === "Lord Peterson"; });
assert(peterson && peterson.role === "R1" && peterson.week && peterson.week.soldierKills === 11 && !auth.isOfficer(peterson.role), "Lord Peterson soldierKills 11");
const gabriel = auth.ROSTER.find(function (r) { return r.name === "Gabriel Paulo"; });
assert(gabriel && gabriel.role === "R3" && gabriel.castle === 20 && !auth.isOfficer(gabriel.role), "Gabriel Paulo is R3 without login");
assert(auth.ROSTER.find(function (r) { return r.name === "KKenny"; }).castle === 25, "KKenny castle is 25");
assert(auth.ROSTER.find(function (r) { return r.name === "Lady Emille"; }).castle === 21, "Lady Emille castle is 21");
assert(auth.ROSTER.find(function (r) { return r.name === "Rezist"; }).castle === 16, "Rezist castle is 16");
assert(!auth.WEEKLY.some(function (row) { return row.name === "Mannyflowers" || row.name === "Lord Peterson"; }), "new members have no invented VS rank");
const withoutWeek = auth.ROSTER.filter(function (r) { return !r.week; }).map(function (r) { return r.name; }).sort();
assert(withoutWeek.length === 2 && withoutWeek[0] === "TakandTak" && withoutWeek[1] === "UrADeekhole", "only members missing from the reward screen have no week");

(async function () {
  const gate = JSON.parse(fs.readFileSync(path.join(staff, "gate.json"), "utf8"));
  assert(Object.keys(gate).sort().join() === "hash,salt", "gate.json holds only a salt and a hash");
  const own = await auth.hashPassword("a test passphrase");
  assert(await auth.passphraseMatches(own, "a test passphrase"), "right passphrase opens the council");
  assert(!(await auth.passphraseMatches(own, "A test passphrase")), "wrong passphrase is refused");
  assert(!(await auth.passphraseMatches(null, "a test passphrase")), "a missing gate file opens nothing");
  assert(!(await auth.passphraseMatches(gate, "")), "an empty passphrase is refused");

  const db = store.emptyDb();
  auth.applyRoster(db, store);
  assert(db.officers.length === 11, "apply roster officers");
  assert(db.members.length === 97, "apply roster members");
  assert(db.officers.every(function (o) { return !o.hash && !o.salt; }), "officers carry no password data");
  const leader = auth.findOfficer(db, "threetrees", store);
  assert(leader && leader.role === "R5" && leader.id === "r5-threetrees", "nickname login is case insensitive");
  const spaces = auth.findOfficer(db, "  night   lord ", store);
  assert(spaces && spaces.role === "R4" && spaces.title === "Senhor da Guerra", "nickname ignores extra spaces");
  assert(auth.findOfficer(db, "ColeP", store) === null, "R3 is not an officer");
  const loginSource = fs.readFileSync(path.join(staff, "app.js"), "utf8");
  const memberSource = fs.readFileSync(path.join(staff, "members.js"), "utf8");
  const dataSource = fs.readFileSync(path.join(staff, "data.js"), "utf8");
  const i18n = load("i18n.js", sandbox);
  assert(i18n.lang() === "en", "default language is English");
  const labels = ["nav.dashboard", "nav.allies", "nav.infractions", "nav.signOut"];
  const seen = {};
  ["en", "es", "pt"].forEach(function (code) {
    i18n.setLang(code);
    labels.forEach(function (key) {
      const value = i18n.t(key);
      assert(value && value !== key, code + " has " + key);
      seen[key] = seen[key] || {};
      seen[key][code] = value;
    });
  });
  ["nav.dashboard", "nav.infractions", "nav.signOut"].forEach(function (key) {
    assert(seen[key].en !== seen[key].es && seen[key].en !== seen[key].pt && seen[key].es !== seen[key].pt, key + " changes with the language");
  });
  assert(seen["nav.allies"].en !== seen["nav.allies"].pt, "nav.allies changes from English");
  i18n.setLang("pt");
  assert(i18n.choices().indexOf("en") >= 0, "English stays available from Português");
  i18n.setLang("en");
  assert(i18n.choices().indexOf("es") >= 0 && i18n.choices().indexOf("pt") >= 0 && i18n.choices().indexOf("en") < 0, "English offers Español and Português");
  const used = {};
  const keyRe = /(?:\bt\(|\[|\? |: )"([a-z]+\.[a-zA-Z0-9]+)"(?=\s*[,)\]])/g;
  let found;
  const sources = loginSource + memberSource + dataSource + ["duel.js", "goldmine.js", "captains.js", "dashboard.js"].map(function (f) { return fs.readFileSync(path.join(staff, f), "utf8"); }).join("");
  while ((found = keyRe.exec(sources))) used[found[1]] = true;
  Object.keys(used).forEach(function (key) {
    ["en", "es", "pt"].forEach(function (code) {
      assert(i18n.STR[code][key], code + " missing " + key);
    });
  });
  i18n.setLang("en");
  const ilorla = store.findMember(db, { name: "ilorla" });
  const power = store.currentStat(ilorla, "power");
  const kills = store.currentStat(ilorla, "kills");
  const castle = store.currentStat(ilorla, "castle");
  assert(ilorla && power && power.value === 56000000 && kills && kills.value === 609600 && castle && castle.value === 22 && ilorla.hearts === 1594 && ilorla.posto === "Conde Forte Rouxinol", "Deusa reading from the lord profile");
  const leaderMember = store.findMember(db, { name: "ThreeTrees" });
  const leaderPower = store.currentStat(leaderMember, "power");
  assert(leader && leader.title === "Rei" && leaderMember && leaderPower && leaderPower.value === 65100000 && leaderMember.hearts === 1797 && leaderMember.posto === "Grão-Duque Todos de Chama Sagrada" && leaderMember.cargo === "Ainda Não Nomeado", "R5 is King with the lord profile");
  const below = store.findMember(db, { name: "Famine" });
  assert(below && below.rank === "R1" && below.powerTitle === "Ainda Sem Provas" && below.honra === "A Glória Aguarda", "R1 profile");

  auth.applyRoster(db, store);
  assert(db.officers.length === 11 && db.members.length === 97, "roster apply is idempotent");
  const mannyMember = store.findMember(db, { name: "Mannyflowers" });
  assert(mannyMember && mannyMember.rank === "R1" && mannyMember.week && mannyMember.week.helps === 96 && mannyMember.week.rewards === 0 && auth.findOfficer(db, "Mannyflowers", store) === null, "Mannyflowers is stored without a login");
  const petersonMember = store.findMember(db, { name: "Lord Peterson" });
  assert(petersonMember && petersonMember.week && petersonMember.week.soldierKills === 11 && petersonMember.week.rewardsMax === 3, "Lord Peterson week is on the member");
  const treesMember = store.findMember(db, { name: "ThreeTrees" });
  assert(treesMember && treesMember.week && treesMember.week.helps === 10 && treesMember.week.rewards === 0 && treesMember.week.cityAttacks === 2 && treesMember.week.soldierKills === 0 && treesMember.week.donations === 4, "ThreeTrees week is on the member");
  assert(store.findMember(db, { name: "ChicoBlack" }).week.rewards === 3, "ChicoBlack week rewards are 3");
  const kenny = store.findMember(db, { name: "KKenny" });
  kenny.snapshots.push({
    id: "old-kkenny",
    date: "2026-12-12",
    power: 79600000,
    kills: null,
    castle: 24,
    contribution: null,
    donations: null,
    troops: null,
    at: "2026-12-12T00:00:00.000Z"
  });
  auth.applyRoster(db, store);
  assert(kenny.snapshots.some(function (s) { return s.date === "2026-12-12" && s.castle === 24; }), "older castle reading stays");
  assert(store.currentStat(kenny, "castle").value === 25, "KKenny current castle is 25");
  assert(kenny.snapshots.filter(function (s) { return s.date === "2026-12-13"; }).length === 1, "new roster date adds one snapshot");
  assert(store.currentStat(store.findMember(db, { name: "Lady Emille" }), "castle").value === 21, "Lady Emille current castle is 21");
  assert(store.currentStat(store.findMember(db, { name: "Rezist" }), "castle").value === 16, "Rezist current castle is 16");
  assert(store.findMember(db, { name: "Gabriel Paulo" }).rank === "R3", "Gabriel Paulo rank is stored as R3");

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
      const names = capture.members.map(function (m) { return store.normName(m.name); });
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
  read("goldmine-groups").forEach(function (c) {
    c.members.forEach(function (m) { assert(/^R[1-5]$/.test(m.rank) && !(m.group && m.alternate), "gold mine group of " + m.name); });
  });
  read("captains").forEach(function (c) { c.appointments.forEach(function (a) { assert(timed(a.at) && a.captain && a.by, "captain entry " + a.at); }); });
  const mine = load("goldmine.js", sandbox);
  const captains = load("captains.js", sandbox);
  const log = [{ appointments: [{ at: "2026-12-02T00:00:00Z", captain: "A", by: "X" }, { at: "2026-12-01T00:00:00Z", captain: "B", by: "X" }] }, { appointments: [{ at: "2026-12-01T00:00:00Z", captain: "B", by: "X" }, { at: "2026-11-30T00:00:00Z", captain: "A", by: "X" }] }];
  assert(captains.history(log).length === 3 && captains.turns(captains.history(log))[0].count === 2, "two captain captures merge without repeats");
  assert(mine.battles([{ battles: [{ at: "b" }, { at: "a" }] }, { battles: [{ at: "a" }, { at: "0" }] }]).map(function (b) { return b.at; }).join() === "b,a,0", "two gold mine captures merge without repeats");
  const duel = load("duel.js", sandbox);
  const R = duel.RULE;
  const four = { days: ["final", "final", "final", "final", "open", "none"] };
  const tier = function (days, r, c) { return duel.tierOf({ days: days }, c || four, Object.assign({}, R, r)); };
  assert(tier([3e6, 3e6, 3e6, 0, 0, null]) === "top" && tier([3e6, 3e6, 1e6, 0, 0, null]) === "active", "one miss is allowed by default");
  assert(tier([3e6, 3e6, 1e5, 0, 0, null]) === "coasting" && tier([3e6, 3e6, 1e5, 0, 0, null], { need: 2 }) === "top", "dropping the days needed from 3 to 2 changes the tier");
  assert(tier([0, 0, 0, 0, 5e6, null]) === "inactive" && tier([0, 0, 0, 0, 5e6, null], { open: true, need: 1 }) === "top", "the open day counts only when asked");
  assert(tier([null, null, null, 6e5, 0, null]) === "engaged" && tier([null, null, null, null, 9e6, null]) === "", "days before joining don't count");
  assert(duel.validRule(R) && !duel.validRule(Object.assign({}, R, { active: 3e6 })) && !duel.validRule(null), "rule marks go down from Top");
  assert(data.parseStamp("2026-12-13").dayOnly && !data.parseStamp("2026-12-15T22:01:00-07:00").dayOnly, "day-only and timed stamps");
  assert(!data.parseStamp("") && !data.parseStamp("2026-02-31") && !data.parseStamp("2026-12-15T22:01:00"), "a stamp needs a real day, and a time needs its offset");
  assert(data.daysOld("2026-12-13", new Date(2026, 11, 15, 22)) === 2 && data.formatStamp("2026-12-13", "en") === "Dec 13, 2026", "age and format");
  assert(data.newestFirst([{ file: "a", capturedAt: "2026-12-13" }, { file: "b", capturedAt: "2026-12-15T22:01:00-07:00" }])[0].file === "b", "newest capture first");
  assert(data.hoursSince("Online") === 0 && data.hoursSince("5h ago") === 5 && data.hoursSince("2d ago") === 48 && data.hoursSince("soon") === null, "last login in hours");
  const first = JSON.parse(fs.readFileSync(path.join(sets, "members", "2026-12-13.json"), "utf8"));
  assert(first.members.length === 97 && first.members.every(function (m) {
    const row = auth.ROSTER.find(function (x) { return x.name === m.name; });
    return row && row.role === m.rank && row.power === m.power && row.castle === m.castle && row.kills === m.kills && row.hearts === m.hearts;
  }), "Dec 13 member file matches the roster it came from");
  const join = members.joined({ members: [{ name: "A", rank: "R1", power: 1, castle: 2, lastLogin: "Online" }, { name: "B", rank: "R1", power: 5, castle: 2, lastLogin: "Online" }] }, { members: [{ name: "A", power: 9, kills: 0, donations: 0 }, { name: "Gone", power: 7, kills: 1, donations: 1 }] });
  assert(join.length === 2 && join[0].power === 9 && join[0].kills === 0 && join[1].power === 5 && join[1].kills === null, "rankings fill in members, and only members on the list show");
  const by = function (q, rank, sort, dir) { return members.select(first.members, { q: q, rank: rank, sort: sort, dir: dir }).map(function (m) { return m.name; }); };
  assert(by("", "", "rank", -1)[0] === "ThreeTrees" && by("", "", "power", -1)[0] === "KKenny", "member sorting");
  assert(by("", "", "power", -1).slice(-2).sort().join() === "Lord Peterson,Mannyflowers" && by("", "", "power", 1).slice(-2).sort().join() === "Lord Peterson,Mannyflowers", "missing values stay last both ways");
  assert(by("dan", "R4", "name", 1).join() === "Danimals", "member search and rank filter");
  assert(memberSource.includes("KozData.stamp(capture.capturedAt") && memberSource.includes("KozData.stamp(rankings.capturedAt"), "the member table dates both of its sources");

  const text = [
    "nome;data;tipo;descricao;print",
    "ilorla;10/12/2026;NAP;Ataque na janela;print-a",
    "ilorla;10/12/2026;NAP;Ataque na janela;print-a",
    "Danimals;10/12/2026;Sem doação;;print-b"
  ].join("\n");
  const rows = csv.parseCsv(text);
  const plan = store.planInfractions(db, { rows: rows, mapping: csv.mapColumns(rows[0]), header: true });
  assert(plan.items.length === 2 && plan.skippedDuplicates === 1 && plan.creates.length === 0, "infraction import uses the roster and skips a repeated print");
  const committed = store.commitInfractions(db, plan, { by: "ThreeTrees" });
  assert(store.countFor(db, ilorla.id) === 1 && committed.id, "one NAP stays on the account");
  const undone = store.undoImport(db, committed.id);
  assert(undone.removedInfractions === 2 && store.countFor(db, ilorla.id) === 0, "undo removes the imported infractions");

  const deploy = fs.readFileSync(path.join(root, ".github", "workflows", "deploy.yml"), "utf8");
  assert(deploy.includes("node tests/regression.cjs"), "workflow runs regression tests");
  assert(deploy.includes("cp -r staff _site/staff"), "published site includes the council");
  const template = fs.readFileSync(path.join(root, "template.html"), "utf8");
  assert(!/href="[^"]*staff\//.test(template), "wiki does not link to the council");
  const uiEntry = fs.readFileSync(path.join(staff, "ui-entry.jsx"), "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert(pkg.dependencies.recharts === "2.15.4", "charts use Recharts 2.15.4");
  assert(pkg.dependencies["@tanstack/react-virtual"] === "3.13.19", "lists use TanStack Virtual 3.13.19");
  assert(uiEntry.includes("ANIMATION_MS = 1200") && uiEntry.includes("animationDuration: ANIMATION_MS") && uiEntry.includes('animationEasing: "ease-out"'), "charts animate on load");
  assert(uiEntry.includes("useVirtualizer") && uiEntry.includes("THRESHOLD = 24"), "long lists virtualize from 24 rows");
  assert(uiEntry.includes("row.week") && loginSource.includes("weekBoard") && loginSource.includes('t("week.helps")') && loginSource.includes('t("week.soldierKills")'), "ally screens show the weekly reward figures");
  assert(fs.existsSync(path.join(staff, "vendor", "koz-ui.js")), "UI bundle is built");
  assert(fs.readFileSync(path.join(staff, "index.html"), "utf8").includes("vendor/koz-ui.js"), "council page loads the UI bundle");
  if (failed) {
    console.error(failed + " failed");
    process.exit(1);
  }
  console.log("regression ok");
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
