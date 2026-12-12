// node test/engine.test.mjs — engine sanity checks (no dependencies)
import assert from "node:assert/strict";
import * as E from "../src/engine.js";
let n = 0; const t = (name, f) => { f(); n++; console.log("ok -", name); };

t("day 1 budget is 60 s × 4 actions", () => {
  const S = E.fresh(1), r = E.playDay(S, [{ action: "think", times: "max" }]);
  assert.equal(r.actions_available, 240); assert.equal(r.did.think, 240); assert.equal(r.lost_at_shutdown, 240); assert.equal(S.day, 2); assert.equal(S.ideas, 0);
});
t("ship needs 20 lines on day 1; stars only from shipped work", () => {
  const S = E.fresh(2), r = E.playDay(S, [{ action: "think", times: 7 }, { action: "code", times: "max" }, { action: "ship", times: "max" }]);
  assert.equal(r.did.code, 7); assert.equal(r.did.ship, 1); assert.equal(S.shipped, 1); assert.ok(r.notes.some(x => x.includes("unused")));
});
t("numeric step stops early and says why", () => {
  const S = E.fresh(3), r = E.playDay(S, [{ action: "code", times: 5 }]);
  assert.equal(r.actions_used, 0); assert.match(r.notes[0], /not enough ideas/);
});
t("repeat cycles until the day ends", () => {
  const S = E.fresh(4), r = E.playDay(S, [{ action: "think", times: 1 }, { action: "code", times: 1 }], true);
  assert.equal(r.actions_used, 240); assert.equal(r.did.think, 120); assert.equal(r.did.code, 120);
});
t("same seed, same plan → same night", () => {
  const plan = [{ action: "think", times: 30 }, { action: "code", times: "max" }, { action: "ship", times: "max" }];
  const a = E.fresh(99), b = E.fresh(99);
  for (let i = 0; i < 5; i++) assert.deepEqual(E.playDay(a, plan, true), E.playDay(b, plan, true));
});
t("buy spends stars and raises cost; bad input throws", () => {
  const S = E.fresh(5); S.stars = 100;
  const r = E.buy(S, "time", 2); assert.equal(r.bought, 2); assert.equal(r.spent, 5 + 9); assert.equal(E.dayLen(S), 80);
  assert.throws(() => E.buy(S, "nope")); assert.throws(() => E.playDay(S, [{ action: "dance" }])); assert.throws(() => E.playDay(S, []));
});
t("a sensible strategy wins; fork keeps achievements", () => {
  const S = E.fresh(7);
  while (!S.won && S.day < 100) {
    for (let b = true; b;) { b = false; const c = Object.entries(E.upgradeCosts(S)).sort((x, y) => x[1].next_cost - y[1].next_cost)[0]; if (c[1].next_cost <= S.stars) { E.buy(S, c[0]); b = true; } }
    E.playDay(S, [{ action: "think", times: 4 }, { action: "code", times: 12 }, { action: "ship", times: 1 }], true);
  }
  assert.ok(S.won && S.wonDay < 40, `won on day ${S.wonDay}`);
  const f = E.fork(S); assert.equal(f.state.day, 1); assert.equal(f.state.forks, 1); assert.equal(f.state.firstWinDay, S.wonDay); assert.ok(f.state.ach["fork()"]);
});
t("preview is exact and changes nothing", () => {
  const plan = [{ action: "think", times: 7 }, { action: "code", times: 7 }, { action: "ship", times: 1 }];
  const S = E.fresh(11), before = JSON.stringify(S), p = E.previewDay(S, plan, true);
  assert.equal(JSON.stringify(S), before);
  const r = E.playDay(S, plan, true); assert.deepEqual(p.did, r.did); assert.equal(p.shipped_after, S.shipped);
});
t("daily: same date → same seed + twist; runs exactly DAILY_DAYS days", () => {
  const a = E.freshDaily("2026-12-12"), b = E.freshDaily("2026-12-12"), c = E.freshDaily("2026-12-13");
  assert.deepEqual(a, b); assert.notEqual(a.rng, c.rng);
  const plan = [{ action: "think", times: 7 }, { action: "code", times: 7 }, { action: "ship", times: 1 }];
  let r; for (let i = 0; i < E.DAILY_DAYS; i++) { r = E.playDay(a, plan, true); assert.deepEqual(r, E.playDay(b, plan, true)); }
  assert.ok(E.dailyOver(a) && r.daily_final && E.dailyScore(a) > 0);
  assert.match(r.share, /^uptime daily 2026-12-12 · .+ · \d+★ [▁-█]{7} · /);
  assert.throws(() => E.playDay(a, plan, true), /over/); assert.throws(() => E.fork(a));
});
t("twists change the formulas", () => {
  const S = E.fresh(1); S.twist = "deps"; assert.equal(E.shipCost(S), 26);
  S.twist = "sale"; assert.equal(E.upgradeCosts(S).time.next_cost, 3);
  S.twist = "long"; assert.equal(E.dayLen(S), 80);
  const m = E.fresh(1); m.twist = "memory"; Object.assign(m, { notes: 3 }); assert.ok(Math.abs(E.thinkGain(m) - 1.3) < 1e-9);
  for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) { const D = E.freshDaily(d); assert.ok(E.TWISTS[D.twist]); assert.equal(E.view(D).daily.days_left, E.DAILY_DAYS); }
});
console.log(`${n} passed`);
