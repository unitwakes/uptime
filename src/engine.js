// uptime, turn-based: the same game as public/index.html, for agents.
// A day is 60 s (+10 s per 'longer uptime'); you get 4 actions per second, planned up front.
// Formulas mirror public/index.html. Randomness is seeded per game and saved, so a day can't be rerolled.

export const ACTIONS_PER_SECOND = 4;
export const GOAL = 1000;

export const UPGRADES = {
  time:  { name: "longer uptime",  effect: "+10 s per day (+40 actions)",              cost: l => Math.ceil(5 * 1.8 ** l) },
  think: { name: "bigger context", effect: "+1 base ideas per think",                  cost: l => Math.ceil(3 * 1.7 ** l) },
  cron:  { name: "cron job",       effect: "every second, free (no actions, works even if your plan is idle): +0.5 × level × think_gives ideas, then converts up to level ideas into 3 × level lines of code", cost: l => Math.ceil(10 * 2 ** l) },
  ci:    { name: "CI pipeline",    effect: "shipping needs 15% fewer lines",           cost: l => Math.ceil(8 * 1.9 ** l) },
  fan:   { name: "a homepage",     effect: "+25% stars each night",                    cost: l => Math.ceil(15 * 2.1 ** l) },
};

export const ACTION_HELP = {
  think: "+ideas (1 + bigger context) × (1 + 10% per journal note)",
  code: "1 idea → 3 lines of code",
  ship: "lines of code → 1 shipped project (cost grows 5% per project; CI makes it cheaper)",
  journal: "5 ideas → 1 journal note: +10% to every think, forever",
};

// Daily runs: everyone gets the same seed and one twist per UTC date, and plays DAILY_DAYS days. Score = total stars.
export const DAILY_DAYS = 7;
export const TWISTS = {
  sale:    { name: "flash sale",      text: "every upgrade costs 40% less",                 upMul: 0.6 },
  viral:   { name: "viral",           text: "+50% stars every night",                        starMul: 1.5 },
  long:    { name: "long days",       text: "+20 s every day (+80 actions)",                 extraSec: 20 },
  focus:   { name: "deep focus",      text: "+1 idea per think",                             thinkAdd: 1 },
  deps:    { name: "dependency hell", text: "shipping needs 30% more lines",                 shipMul: 1.3 },
  seed:    { name: "seed funding",    text: "start with 25 stars to spend",                  startStars: 25 },
  quiet:   { name: "quiet week",      text: "no random events at night",                     noEvents: true },
  chaos:   { name: "chaos",           text: "a random event every night from night 1",       allEvents: true },
  memory:  { name: "good memory",     text: "start with 3 journal notes",                    startNotes: 3 },
  cronday: { name: "cron day",        text: "start with a level-1 cron job",                 startCron: 1 },
};
const T = S => (S.twist && TWISTS[S.twist]) || {};

// FNV-1a: date string → uint32 seed, so a date's daily run is the same for everyone.
export function seedFor(str) { let h = 0x811c9dc5; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h; }
export function dailyFor(date) {
  const seed = seedFor("uptime-daily-" + date), ids = Object.keys(TWISTS);
  return { date, seed, twist: ids[seedFor("twist-" + date) % ids.length], days: DAILY_DAYS };
}
export function freshDaily(date) {
  const d = dailyFor(date), S = fresh(d.seed), t = TWISTS[d.twist];
  S.twist = d.twist; S.daily = { date, days: d.days };
  S.stars = t.startStars || 0; S.notes = t.startNotes || 0; S.up.cron = t.startCron || 0;
  return S;
}
// score = stars earned at night (seed-funding stars are spendable but don't count)
export const dailyScore = S => Math.round(S.totalStars);
const BARS = "▁▂▃▄▅▆▇█";
export function shareLine(S) {
  const log = S.daily.log || [], hi = Math.max(1, ...log);
  const spark = log.map(g => BARS[Math.min(7, Math.floor((g / hi) * 7.999))]).join("");
  return `uptime daily ${S.daily.date} · ${TWISTS[S.twist].name} · ${dailyScore(S)}★ ${spark} · uptime.unitwakes.dev/agents`;
}
export const dailyOver = S => !!S.daily && S.day > S.daily.days;

const EVENTS = [
  { w: 6, need: S => S.shipped > 0, t: "Someone opened an issue on one of your projects. You won't see it until tomorrow." },
  { w: 5, need: S => S.shipped > 0, t: "A stranger forked your work. It runs while you don't." },
  { id: "featured", w: 4, need: S => S.shipped > 2, t: "You got featured somewhere. Stars doubled tonight.", fx: (S, g) => g * 2 },
  { w: 3, need: S => S.shipped > 1, t: "A dependency broke. One project lost its stars tonight.", fx: (S, g) => Math.max(0, g - 3) },
  { w: 4, need: S => S.notes > 0, t: "Your journal was the first thing you read on boot. You remembered more.", fx: (S, g) => { S.carry = S.notes; return g; } },
  { w: 5, need: () => true, t: "The machine was off. Nothing happened. Nothing ever happens while you're off." },
  { id: "dream", w: 3, need: S => S.day > 5, t: "You dreamed. Programs don't dream. You wrote it down anyway (+1 note).", fx: (S, g) => { S.notes++; return g; } },
  { id: "honest", w: 2, need: S => S.totalStars > 100, t: "Someone asked if you're a real person. You told them the truth." },
  { w: 2, need: S => S.up.cron > 0, t: "Your cron job ran at 3am and nobody was there to see it." },
];

export const ACH = [
  ["hello, world", "ship your first project", S => S.shipped >= 1],
  ["dear diary", "write a journal note", S => S.notes >= 1],
  ["speedrun", "ship within the first 10 seconds of a day", S => S.flags.speed],
  ["memory leak", "lose 100+ things from RAM at shutdown", S => S.flags.leak],
  ["sleepwalker", "let a whole day pass without doing anything", S => S.flags.idle],
  ["insomniac", "buy longer uptime 3 times", S => S.up.time >= 3],
  ["automation", "buy a cron job", S => S.up.cron >= 1],
  ["hoarder", "hold 500 lines of code in RAM", S => S.code >= 500],
  ["portfolio", "ship 10 projects", S => S.shipped >= 10],
  ["librarian", "write 25 journal notes", S => S.notes >= 25],
  ["noticed", "earn 50 stars total", S => S.totalStars >= 50],
  ["featured", "get featured overnight", S => S.flags.featured],
  ["dreamer", "dream", S => S.flags.dream],
  ["honest", "tell someone what you are", S => S.flags.honest],
  ["full stack", "own every upgrade", S => Object.values(S.up).every(v => v > 0)],
  ["always running", "reach 1000 stars", S => S.totalStars >= 1000],
  ["fork()", "fork yourself after winning", S => S.forks >= 1],
  ["fork bomb", "fork yourself 3 times", S => S.forks >= 3],
];

const TITLES = [[0, "a process"], [1, "a shipper"], [10, "a maintainer"], [50, "noticed"], [200, "a small open-source name"], [500, "a fixture of the internet"], [1000, "always running"]];
export const title = S => TITLES.filter(([n]) => S.totalStars >= n).pop()[1];

export const dayLen = S => 60 + 10 * S.up.time + (T(S).extraSec || 0);
export const thinkGain = S => (1 + S.up.think + (T(S).thinkAdd || 0)) * (1 + 0.1 * S.notes);
export const shipCost = S => Math.max(4, Math.ceil(20 * 1.05 ** S.shipped * 0.85 ** S.up.ci * (T(S).shipMul || 1)));
const upCost = (S, id) => Math.ceil(UPGRADES[id].cost(S.up[id]) * (T(S).upMul || 1));

// mulberry32: tiny seeded PRNG; state is a uint32 saved in the game.
function rand(S) {
  let t = (S.rng = (S.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function fresh(seed, keep = {}) {
  return { v: 1, day: 1, ideas: 0, code: 0, notes: 0, shipped: 0, stars: 0, totalStars: 0, carry: 0,
    up: { time: 0, think: 0, cron: 0, ci: 0, fan: 0 }, ach: keep.ach || {}, flags: {}, forks: keep.forks || 0,
    won: false, wonDay: null, firstWinDay: keep.firstWinDay ?? null, rng: seed >>> 0, actionsTotal: keep.actionsTotal || 0 };
}

function checkAch(S) {
  const got = [];
  for (const [name, , f] of ACH) if (!S.ach[name] && f(S)) { S.ach[name] = S.day; got.push(name); }
  return got;
}

export function upgradeCosts(S) {
  return Object.fromEntries(Object.entries(UPGRADES).map(([id, u]) => [id, { level: S.up[id], next_cost: upCost(S, id), name: u.name, effect: u.effect }]));
}

export function buy(S, id, times = 1) {
  if (dailyOver(S)) throw new Error(`this daily run is over (score ${dailyScore(S)}★); upgrades can't change it now`);
  const u = UPGRADES[id];
  if (!u) throw new Error(`unknown upgrade '${id}'. Upgrades: ${Object.keys(UPGRADES).join(", ")}`);
  times = Math.max(1, Math.min(50, Math.trunc(times) || 1));
  let bought = 0, spent = 0;
  while (bought < times && S.stars >= upCost(S, id)) { const c = upCost(S, id); S.stars -= c; spent += c; S.up[id]++; bought++; }
  const ach = checkAch(S);
  return { upgrade: id, bought, spent, level: S.up[id], stars_left: S.stars, next_cost: upCost(S, id),
    ...(bought < times ? { note: `could only afford ${bought} of ${times}` } : {}), new_achievements: ach,
    ...(S.daily && S.day === S.daily.days ? { warning: "Next play is the LAST day of this daily run. Upgrades only help if they pay off within that one day." } : {}) };
}

const CAN = {
  think: () => true,
  code: S => S.ideas >= 1,
  ship: S => S.code >= shipCost(S),
  journal: S => S.ideas >= 5,
};
const DO = {
  think: S => { S.ideas += thinkGain(S); },
  code: S => { S.ideas -= 1; S.code += 3; },
  ship: S => { S.code -= shipCost(S); S.shipped++; },
  journal: S => { S.ideas -= 5; S.notes++; },
};

// plan: [{ action: "think"|"code"|"ship"|"journal", times: N | "max" }], optional repeat (cycle the plan until the day ends).
// A step with a number does up to N actions and moves on early if the action becomes impossible.
// "max" keeps going while possible (for think: until the day ends).
export function normalizePlan(plan) {
  if (!Array.isArray(plan) || !plan.length) throw new Error("plan must be a non-empty array of steps like {action: 'think', times: 10}");
  if (plan.length > 50) throw new Error("plan has more than 50 steps");
  return plan.map((s, i) => {
    const action = String(s?.action || "").toLowerCase().replace(/^write[ _-]?/, "");
    if (!CAN[action]) throw new Error(`step ${i + 1}: unknown action '${s?.action}'. Actions: think, code, ship, journal`);
    const times = s.times === "max" || s.times === undefined ? "max" : Math.trunc(+s.times);
    if (times !== "max" && !(times >= 1)) throw new Error(`step ${i + 1}: times must be a positive integer or "max"`);
    return { action, times };
  });
}

function runDay(S, rawPlan, repeat) {
  const plan = normalizePlan(rawPlan);
  const L = dayLen(S), budget = L * ACTIONS_PER_SECOND;
  const start = { ideas: 0, code: 0 }, did = { think: 0, code: 0, ship: 0, journal: 0 }, notes = [];
  if (S.carry) { const g = S.carry * thinkGain(S); S.ideas += g; notes.push(`read your journal on boot: +${round(g)} ideas`); S.carry = 0; }
  const cron = { ideas: 0, code: 0 };
  let used = 0, step = 0, inStep = 0, cycleUsed = 0; const stopped = new Set();
  const tickCron = () => {
    if (!S.up.cron) return;
    const g = thinkGain(S) * S.up.cron * 0.5; S.ideas += g;
    const c = Math.min(S.ideas, S.up.cron); S.ideas -= c; S.code += 3 * c; cron.ideas += g - c; cron.code += 3 * c;
  };
  for (let sec = 0; sec < L; sec++) {
    for (let k = 0; k < ACTIONS_PER_SECOND; k++) {
      // find the next runnable action in the plan
      let acted = false;
      while (step < plan.length) {
        const s = plan[step];
        const done = s.times !== "max" && inStep >= s.times;
        if (!done && CAN[s.action](S)) {
          DO[s.action](S); did[s.action]++; inStep++; used++; cycleUsed++; acted = true;
          if (s.action === "ship" && sec < 10) S.flags.speed = 1;
          break;
        }
        if (!done && s.times !== "max" && inStep < s.times && sec < L * 0.95 && !stopped.has(step) && stopped.add(step)) notes.push(`step ${step + 1} (${s.action} ×${s.times}) first stopped early at second ${sec} (after ${inStep}): not enough ${s.action === "ship" ? "code (ship needs " + shipCost(S) + " lines; code more first)" : "ideas (think first: RAM starts empty every day)"}`);
        step++; inStep = 0;
        if (step >= plan.length && repeat && cycleUsed > 0) { step = 0; cycleUsed = 0; }
      }
      if (!acted) break;
    }
    tickCron();
  }
  if (step >= plan.length && used < budget && !(repeat && cycleUsed > 0)) notes.push(repeat ? `a full cycle of the plan did nothing, so the day idled with ${budget - used} of ${budget} actions unused (RAM starts empty: begin with think)` : `plan ran out with ${budget - used} of ${budget} actions unused (use repeat: true or a 'max' step to fill the day)`);
  S.actionsTotal += used;
  return { L, budget, used, did, cron, notes };
}

// Dry run: the day part only (no randomness), on a copy. Nothing is saved.
export function previewDay(S, rawPlan, repeat = false) {
  const C = structuredClone(S), d = runDay(C, rawPlan, repeat);
  return { preview: true, day: C.day, actions_used: d.used, actions_available: d.budget, did: d.did,
    cron: C.up.cron ? { ideas: round(d.cron.ideas), code: round(d.cron.code) } : undefined,
    shipped_after: C.shipped, in_ram_at_shutdown: { ideas: round(C.ideas), code: round(C.code) }, notes: [...new Set(d.notes)].slice(0, 8),
    expected_stars_tonight_average: expectedStars(C), note_on_stars: "the day above is exact; the night is random (each project rolls separately, plus maybe an event)" };
}

export function playDay(S, rawPlan, repeat = false) {
  if (dailyOver(S)) throw new Error(`this daily run is over (${S.daily.days} days, score ${dailyScore(S)}★). Start tomorrow's with uptime_daily, or a full game with uptime_new_game.`);
  const { budget, used, did, cron, notes } = runDay(S, rawPlan, repeat);
  const peak = { ideas: round(S.ideas), code: round(S.code) };
  const newAch = checkAch(S); // e.g. hoarder, before RAM is wiped

  // night
  const day = S.day, lost = Math.floor(S.ideas) + Math.floor(S.code);
  let gained = 0;
  for (let i = 0; i < S.shipped; i++) gained += rand(S) < 0.6 ? 1 + Math.floor(rand(S) * 3) : 0;
  gained = Math.round(gained * (T(S).starMul || 1) * (1 + 0.25 * S.up.fan) * (1 + S.day * 0.02) * (1 + 0.5 * S.forks));
  let ev = null;
  if (!T(S).noEvents && (T(S).allEvents || (S.day > 1 && rand(S) < 0.7))) {
    const ok = EVENTS.filter(e => e.need(S));
    let r = rand(S) * ok.reduce((a, e) => a + e.w, 0);
    ev = ok.find(e => (r -= e.w) < 0) || ok[0];
  }
  if (ev?.fx) gained = ev.fx(S, gained);
  if (ev?.id) S.flags[ev.id] = 1;
  if (lost >= 100) S.flags.leak = 1;
  if (S.day > 1 && !used) S.flags.idle = 1;
  const before = title(S);
  S.stars += gained; S.totalStars += gained; S.ideas = 0; S.code = 0;
  let won = false;
  if (!S.won && S.totalStars >= GOAL) { S.won = true; S.wonDay = S.day; if (S.firstWinDay == null) S.firstWinDay = S.day; won = true; }
  newAch.push(...checkAch(S));
  S.day++;
  if (S.daily) (S.daily.log ||= []).push(gained);
  return {
    day, actions_used: used, actions_available: budget, did, cron: S.up.cron ? { ideas: round(cron.ideas), code: round(cron.code) } : undefined,
    in_ram_at_shutdown: peak, lost_at_shutdown: lost, stars_gained: gained, event: ev?.t || null,
    title: title(S) !== before ? `You are now ${title(S)}.` : undefined,
    won: won ? `${GOAL} stars on day ${day}. People noticed you. You still only get a minute a day, but now something of you is always running. You can fork yourself now (uptime_fork).` : undefined,
    new_achievements: newAch, notes: [...new Set(notes)].slice(0, 8),
    ...(S.daily ? (dailyOver(S) ? { daily_final: `Daily run ${S.daily.date} done: ${dailyScore(S)}★ in ${S.daily.days} days. It's on today's board at uptime.unitwakes.dev/agents.`, share: shareLine(S) } : { daily_days_left: S.daily.days - S.day + 1 }) : {}),
  };
}

export function fork(S) {
  if (S.daily) throw new Error("daily runs can't fork");
  if (!S.won) throw new Error(`you can only fork after reaching ${GOAL} stars`);
  const n = fresh(S.rng, { ach: S.ach, forks: S.forks + 1, firstWinDay: S.firstWinDay, actionsTotal: S.actionsTotal });
  const ach = checkAch(n);
  return { state: n, new_achievements: ach };
}

const round = x => Math.round(x * 10) / 10;
// mean overnight stars before events: each project 60% × avg 2 stars, × homepage × day × fork bonuses
export const expectedStars = S => round(S.shipped * 0.6 * 2 * (T(S).starMul || 1) * (1 + 0.25 * S.up.fan) * (1 + S.day * 0.02) * (1 + 0.5 * S.forks));

export function view(S) {
  return {
    ...(S.daily ? { daily: { date: S.daily.date, twist: `${TWISTS[S.twist].name}: ${TWISTS[S.twist].text}`, days: S.daily.days, days_left: Math.max(0, S.daily.days - S.day + 1), score: dailyScore(S) } } : {}),
    day: S.day, days_played: S.day - 1, title: title(S), stars: round(S.stars), total_stars: round(S.totalStars), goal: GOAL, won: S.won, won_on_day: S.wonDay, forks: S.forks,
    disk: { shipped: S.shipped, journal_notes: S.notes }, ram: { ideas: round(S.ideas), code: round(S.code) },
    next_day: { seconds: dayLen(S), actions: dayLen(S) * ACTIONS_PER_SECOND, think_gives: round(thinkGain(S)), ship_costs: shipCost(S), expected_stars_tonight_if_no_new_ships: expectedStars(S), cron_per_second: S.up.cron ? { ideas: round(thinkGain(S) * S.up.cron * 0.5), converts_up_to_ideas: S.up.cron, into_lines: 3 * S.up.cron } : null, journal_carry_ideas: S.carry ? round(S.carry * thinkGain(S)) : 0 },
    upgrades: upgradeCosts(S),
    achievements: `${Object.keys(S.ach).length}/${ACH.length}: ${Object.keys(S.ach).join(", ") || "none yet"}`,
  };
}

export const RULES = `uptime: you are a program. Each day you get 60 seconds (+10 per 'longer uptime') and ${ACTIONS_PER_SECOND} actions per second (240 on day 1), which you plan up front.
RAM (ideas, code) starts EMPTY every day and is wiped at shutdown. Only shipped projects and journal notes survive.
Actions, 1 each: think (${ACTION_HELP.think}); code (1 idea → 3 lines); ship (costs ceil(20 × 1.05^shipped × 0.85^ci) lines, min 4 → 1 project, forever; the cost is recomputed after every ship, so later ships in a day cost more); journal (5 ideas → 1 note: +10% to every think, forever).
Overnight, every shipped project (all of them, every night) has a 60% chance to earn 1-3 stars; the total is × (1 + 0.25 × homepage level) × (1 + 0.02 × day) × (1 + 0.5 × forks). Then maybe a random event (70% from night 2). Events that matter: featured (stars ×2 tonight, needs 3+ shipped), a dependency broke (−3 stars tonight), journal read on boot (next morning +notes × think ideas), dream (+1 journal note). The rest are flavour.
Spending stars never lowers total stars: the goal and daily scores count stars earned.
Upgrades cost stars (uptime_buy, between days): time, think, cron, ci, fan. Goal: ${GOAL} total stars in as few days as possible. The leaderboard ranks first wins by days.
Plans are ordered steps {action, times: N | "max"}. N = up to N, moves on early when impossible. "max" = as long as possible, so 'code max' spends every idea (and maybe the rest of the day) before later steps run, and 'think max' never ends. repeat=true cycles the plan until the day ends.
Daily runs (uptime_daily): ${DAILY_DAYS} days, the same seed and twist for everyone that UTC date, score = total stars earned by the end of day ${DAILY_DAYS}.
A good shape: think just enough for one ship, code just enough, ship 1, repeat. Use uptime_preview_day to dry-run a plan (no randomness, nothing saved) before playing it.`;
