const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const sandbox = {
  today: () => "2026-12-16",
  days: () => 4,
  sorted: (p) => p.logs,
  watered: (p) => p.logs.filter((l) => l.action === "已澆水"),
};
vm.runInNewContext(
  fs.readFileSync("care.js", "utf8") +
    "\nclimate={t:32,h:90,v:15,r:85,date:today()}",
  sandbox,
);
const p = {
  id: "1",
  name: "石化檜",
  logs: [
    { action: "觀察", date: "2026-12-16", m: "濕潤", h: "惡化" },
    { action: "已澆水", date: "2026-12-12" },
  ],
};
assert(sandbox.valid([p]));
assert(!sandbox.valid([p, p]));
assert(!sandbox.valid([{ ...p, cover: "https://example.org/photo" }]));
assert(!sandbox.valid([{ ...p, logs: [{ date: "invalid" }] }]));
assert.match(sandbox.strategy(p), /避雨/);
assert.match(sandbox.strategy(p), /延後補水/);
assert.match(sandbox.strategy(p), /暫停施肥/);
assert.doesNotMatch(sandbox.strategy({ ...p, indoor: true }), /避雨/);
for (const file of ["vectors.json", "references.json"])
  for (const row of JSON.parse(fs.readFileSync(file)))
    assert.equal(row.length, 512);
