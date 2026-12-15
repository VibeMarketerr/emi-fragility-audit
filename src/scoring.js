/**
 * EMI fragility scoring engine.
 *
 * Pure functions only: no DOM, no I/O, no globals. Every number the UI shows is
 * derived here, which is what makes the logic testable and the thresholds easy to
 * argue with. The reasoning behind each rule lives in docs/METHODOLOGY.md.
 */

export const STATUS = Object.freeze({
  RESILIENT: 'resilient',
  STRESSED: 'stressed',
  FRAGILE: 'fragile',
});

const RANK = { resilient: 0, stressed: 1, fragile: 2 };
const POINTS = { resilient: 2, stressed: 1, fragile: 0 };

/**
 * Every judgement call in one place. Change a number here and the whole tool,
 * including the tests that pin the defaults, follows.
 */
export const DEFAULT_THRESHOLDS = Object.freeze({
  // EMI as a share of income: below `resilient` is comfortable, at or above `stressed` is fragile.
  ratio: Object.freeze({ resilient: 0.35, stressed: 0.5 }),
  // Months of cover you need divided by months of cover you have.
  coverage: Object.freeze({ resilient: 0.67, stressed: 1 }),
  // A pay cut is a phase. If a deficit empties savings inside this window, the EMI is not surviving it.
  payCutPhaseMonths: 12,
  // A salary reset is a new normal. A deficit has to be fundable for longer before it is acceptable.
  pivotHorizonMonths: 24,
  // Share of available points needed for each overall verdict.
  verdict: Object.freeze({ resilientAtLeast: 0.67, stressedAtLeast: 0.34 }),
});

export const DEFAULT_INPUTS = Object.freeze({
  emi: 50000,
  income: 200000,
  otherIncome: 0,
  expenses: 80000,
  savings: 900000,
  payCutPct: 30,
  gapMonths: 6,
  floorIncome: 120000,
  runwayMonths: 6,
});

export const SCENARIOS = Object.freeze(['payCut', 'gap', 'reset']);
export const DEFAULT_SCENARIO = 'reset';
export const HORIZON_MONTHS = 24;

// Half a rupee: absorbs floating point dust so an exact zero balance is not read as a shortfall.
const EPSILON = 0.5;

const toNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

/**
 * Coerce whatever the form or a share link hands us into safe numbers.
 * Missing keys take the default; a blank field means zero; junk falls back to the default.
 */
export function normalizeInputs(raw = {}) {
  const d = DEFAULT_INPUTS;
  const read = (key) => (raw[key] === undefined || raw[key] === null ? d[key] : toNumber(raw[key], d[key]));
  return {
    emi: Math.max(read('emi'), 0),
    income: Math.max(read('income'), 1),
    otherIncome: Math.max(read('otherIncome'), 0),
    expenses: Math.max(read('expenses'), 0),
    savings: Math.max(read('savings'), 0),
    payCutPct: clamp(read('payCutPct'), 0, 95),
    gapMonths: Math.round(clamp(read('gapMonths'), 0, 36)),
    floorIncome: Math.max(read('floorIncome'), 1),
    runwayMonths: Math.round(clamp(read('runwayMonths'), 0, 36)),
  };
}

export function classifyRatio(ratio, t = DEFAULT_THRESHOLDS.ratio) {
  if (ratio < t.resilient) return STATUS.RESILIENT;
  if (ratio < t.stressed) return STATUS.STRESSED;
  return STATUS.FRAGILE;
}

/** How much of the cover you have does the need consume? `available` may be Infinity. */
export function classifyCoverage(neededMonths, availableMonths, t = DEFAULT_THRESHOLDS.coverage) {
  if (neededMonths <= 0) return STATUS.RESILIENT;
  if (availableMonths <= 0) return STATUS.FRAGILE;
  const load = neededMonths / availableMonths;
  if (load <= t.resilient) return STATUS.RESILIENT;
  if (load <= t.stressed) return STATUS.STRESSED;
  return STATUS.FRAGILE;
}

export const worst = (...statuses) => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a));

/**
 * Overall verdict from the share of points earned.
 * Weakest link: one fragile test caps the verdict at "stressed", because it describes a
 * scenario in which the EMI breaks you, and an average should not hide that.
 */
export function verdictFor(score, fragileCount, t = DEFAULT_THRESHOLDS) {
  if (score < t.verdict.stressedAtLeast) return STATUS.FRAGILE;
  if (score >= t.verdict.resilientAtLeast && fragileCount === 0) return STATUS.RESILIENT;
  return STATUS.STRESSED;
}

/** Tests 1 and 3: the EMI against a lower income, with a deficit judged by how long savings can fund it. */
function incomeShockTest(id, atRiskIncome, i, t, horizonMonths) {
  const income = atRiskIncome + i.otherIncome;
  const ratio = i.emi / income;
  const surplus = income - i.expenses - i.emi;
  let status = classifyRatio(ratio, t.ratio);
  let monthsToDrain = Infinity;
  if (surplus < 0) {
    monthsToDrain = i.savings / -surplus;
    status = worst(status, monthsToDrain < horizonMonths ? STATUS.FRAGILE : STATUS.STRESSED);
  }
  return { id, status, income, ratio, surplus, monthsToDrain };
}

/** Tests 2 and 4: savings against a stretch of months with none of your income. */
function coverageTest(id, neededMonths, i, t) {
  const netBurn = Math.max(i.expenses + i.emi - i.otherIncome, 0);
  const coverMonths = netBurn === 0 ? Infinity : i.savings / netBurn;
  const cost = neededMonths * netBurn;
  return {
    id,
    status: classifyCoverage(neededMonths, coverMonths, t.coverage),
    neededMonths,
    coverMonths,
    netBurn,
    cost,
    savings: i.savings,
    shortfall: Math.max(cost - i.savings, 0),
  };
}

/**
 * Run all four career-fragility tests and the overall verdict.
 * `snapshot` is the test most people stop at, kept so the UI can show how far it flatters you.
 */
export function assess(raw, thresholds = DEFAULT_THRESHOLDS) {
  const i = normalizeInputs(raw);
  const t = thresholds;

  const totalIncome = i.income + i.otherIncome;
  const snapshotSurplus = totalIncome - i.expenses - i.emi;
  const snapshotRatio = i.emi / totalIncome;
  const snapshot = {
    ratio: snapshotRatio,
    surplus: snapshotSurplus,
    status: snapshotSurplus < 0 ? STATUS.FRAGILE : classifyRatio(snapshotRatio, t.ratio),
  };

  const payCut = incomeShockTest('payCut', i.income * (1 - i.payCutPct / 100), i, t, t.payCutPhaseMonths);
  const jobGap = coverageTest('jobGap', i.gapMonths, i, t);
  const floor = incomeShockTest('floor', i.floorIncome, i, t, t.pivotHorizonMonths);
  const freedom = coverageTest('freedom', i.runwayMonths, i, t);

  const tests = [payCut, jobGap, floor, freedom];
  const score = tests.reduce((sum, test) => sum + POINTS[test.status], 0) / (tests.length * 2);
  const fragileCount = tests.filter((test) => test.status === STATUS.FRAGILE).length;

  return {
    inputs: i,
    snapshot,
    tests,
    byId: { payCut, jobGap, floor, freedom },
    score,
    fragileCount,
    overall: verdictFor(score, fragileCount, t),
  };
}

/**
 * Month-by-month savings balance under one scenario. Month 0 is today.
 *  - payCut: income drops by the chosen percentage and stays there.
 *  - gap:    none of your income for `gapMonths`, then your current income returns.
 *  - reset:  none of your income for `gapMonths`, then the floor salary.
 * Other household income keeps arriving in every scenario.
 */
export function simulate(scenario, raw, horizon = HORIZON_MONTHS) {
  if (!SCENARIOS.includes(scenario)) throw new RangeError(`Unknown scenario: ${scenario}`);
  const i = normalizeInputs(raw);

  const atRiskIncome = (month) => {
    if (scenario === 'payCut') return i.income * (1 - i.payCutPct / 100);
    if (month <= i.gapMonths) return 0;
    return scenario === 'gap' ? i.income : i.floorIncome;
  };

  let balance = i.savings;
  let minBalance = balance;
  let minMonth = 0;
  let breakMonth = null;
  const series = [{ month: 0, income: i.income + i.otherIncome, balance }];

  for (let month = 1; month <= horizon; month += 1) {
    const income = atRiskIncome(month) + i.otherIncome;
    balance += income - i.expenses - i.emi;
    series.push({ month, income, balance });
    if (balance < minBalance) {
      minBalance = balance;
      minMonth = month;
    }
    if (breakMonth === null && balance < -EPSILON) breakMonth = month;
  }

  return {
    scenario,
    horizon,
    series,
    minBalance,
    minMonth,
    breakMonth,
    shortfall: Math.max(-minBalance, 0),
    endBalance: balance,
  };
}
