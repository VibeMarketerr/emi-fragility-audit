import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STATUS,
  DEFAULT_INPUTS,
  SCENARIOS,
  HORIZON_MONTHS,
  normalizeInputs,
  classifyRatio,
  classifyCoverage,
  verdictFor,
  assess,
  simulate,
} from '../src/scoring.js';

const RANK = { resilient: 0, stressed: 1, fragile: 2 };
// The numbers the arithmetic tests below were worked out against. Kept apart from DEFAULT_INPUTS so the
// on-page example can change without touching them.
const HEADLINE = Object.freeze({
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
const base = (overrides = {}) => ({ ...HEADLINE, ...overrides });
const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, message ?? `${actual} is not close to ${expected}`);

describe('normalizeInputs', () => {
  it('fills every missing key with its default', () => {
    assert.deepEqual(normalizeInputs({}), DEFAULT_INPUTS);
  });

  it('reads a blank field as zero, not as the default', () => {
    assert.equal(normalizeInputs({ emi: '' }).emi, 0);
  });

  it('falls back to the default for junk', () => {
    assert.equal(normalizeInputs({ emi: 'abc' }).emi, DEFAULT_INPUTS.emi);
    assert.equal(normalizeInputs({ emi: NaN }).emi, DEFAULT_INPUTS.emi);
  });

  it('clamps values into a usable range', () => {
    const n = normalizeInputs({ income: 0, savings: -5, payCutPct: 150, gapMonths: 99, floorIncome: -1 });
    assert.equal(n.income, 1);
    assert.equal(n.savings, 0);
    assert.equal(n.payCutPct, 95);
    assert.equal(n.gapMonths, 36);
    assert.equal(n.floorIncome, 1);
  });

  it('rounds month counts to whole months', () => {
    assert.equal(normalizeInputs({ gapMonths: 2.6 }).gapMonths, 3);
  });
});

describe('classification', () => {
  it('splits the EMI ratio at 35% and 50%', () => {
    assert.equal(classifyRatio(0.349), STATUS.RESILIENT);
    assert.equal(classifyRatio(0.35), STATUS.STRESSED);
    assert.equal(classifyRatio(0.499), STATUS.STRESSED);
    assert.equal(classifyRatio(0.5), STATUS.FRAGILE);
  });

  it('judges coverage by how much of your cover the need consumes', () => {
    assert.equal(classifyCoverage(0, 0), STATUS.RESILIENT, 'nothing needed is always fine');
    assert.equal(classifyCoverage(3, 0), STATUS.FRAGILE, 'no cover at all');
    assert.equal(classifyCoverage(6.7, 10), STATUS.RESILIENT);
    assert.equal(classifyCoverage(10, 10), STATUS.STRESSED, 'exactly enough is stressed, not resilient');
    assert.equal(classifyCoverage(10.1, 10), STATUS.FRAGILE);
    assert.equal(classifyCoverage(12, Infinity), STATUS.RESILIENT);
  });

  it('caps the verdict at stressed while any single test is fragile', () => {
    assert.equal(verdictFor(0.75, 0), STATUS.RESILIENT);
    assert.equal(verdictFor(0.75, 1), STATUS.STRESSED);
    assert.equal(verdictFor(0.5, 0), STATUS.STRESSED);
    assert.equal(verdictFor(0.25, 3), STATUS.FRAGILE);
  });
});

describe('assess', () => {
  it('shows the headline case: fine as a snapshot, stressed under stress', () => {
    const a = assess(HEADLINE);
    assert.equal(a.snapshot.status, STATUS.RESILIENT);
    assert.equal(a.overall, STATUS.STRESSED);
    assert.deepEqual(
      a.tests.map((t) => t.status),
      [STATUS.STRESSED, STATUS.STRESSED, STATUS.STRESSED, STATUS.STRESSED],
    );
    near(a.score, 0.5);
  });

  it('computes the pay cut and cover figures it reports', () => {
    const { payCut, jobGap, floor } = assess(HEADLINE).byId;
    near(payCut.income, 140000);
    near(payCut.surplus, 10000);
    near(jobGap.coverMonths, 900000 / 130000);
    near(floor.surplus, -10000);
    near(floor.monthsToDrain, 90);
  });

  it('reports the amount you would have to sell or borrow', () => {
    const { jobGap } = assess(base({ savings: 400000 })).byId;
    near(jobGap.shortfall, 6 * 130000 - 400000);
  });

  it('treats a deficit that empties savings inside the window as fragile', () => {
    // 300k against a 10k monthly deficit lasts 30 months, past the 24 month pivot horizon: stressed, not fragile.
    assert.equal(assess(base({ floorIncome: 120000, savings: 300000 })).byId.floor.status, STATUS.STRESSED);
    // 100k lasts 10 months, inside the horizon.
    assert.equal(assess(base({ floorIncome: 120000, savings: 100000 })).byId.floor.status, STATUS.FRAGILE);
  });

  it('lets other household income carry the outgo', () => {
    const { jobGap, freedom } = assess(base({ otherIncome: 200000 })).byId;
    assert.equal(jobGap.coverMonths, Infinity);
    assert.equal(jobGap.status, STATUS.RESILIENT);
    assert.equal(freedom.shortfall, 0);
  });

  it('has nothing to fail when no gap is set', () => {
    const { jobGap } = assess(base({ gapMonths: 0 })).byId;
    assert.equal(jobGap.status, STATUS.RESILIENT);
    assert.equal(jobGap.shortfall, 0);
  });

  it('is resilient when income, savings and EMI are all comfortable', () => {
    const a = assess(base({ emi: 20000, income: 300000, savings: 3000000 }));
    assert.equal(a.overall, STATUS.RESILIENT);
    assert.equal(a.score, 1);
  });

  it('is fragile when there are no savings at all', () => {
    const a = assess(base({ savings: 0 }));
    assert.equal(a.byId.jobGap.status, STATUS.FRAGILE);
    assert.equal(a.overall, STATUS.FRAGILE);
  });

  it('does not let three strong tests hide one fragile one', () => {
    const a = assess({
      emi: 10000,
      income: 1000000,
      expenses: 50000,
      savings: 600000,
      payCutPct: 30,
      gapMonths: 3,
      floorIncome: 500000,
      runwayMonths: 24,
    });
    assert.deepEqual(
      a.tests.map((t) => t.status),
      [STATUS.RESILIENT, STATUS.RESILIENT, STATUS.RESILIENT, STATUS.FRAGILE],
    );
    near(a.score, 0.75);
    assert.equal(a.overall, STATUS.STRESSED);
  });

  it('flags an EMI that already outruns income today', () => {
    assert.equal(assess(base({ emi: 130000, income: 200000, expenses: 90000 })).snapshot.status, STATUS.FRAGILE);
  });

  it('never gets better as the EMI rises', () => {
    let previous = 0;
    for (let emi = 0; emi <= 160000; emi += 5000) {
      const rank = RANK[assess(base({ emi })).overall];
      assert.ok(rank >= previous, `raising the EMI to ${emi} improved the verdict`);
      previous = rank;
    }
  });

  it('never gets worse as savings rise', () => {
    let previous = 2;
    for (let savings = 0; savings <= 3000000; savings += 100000) {
      const rank = RANK[assess(base({ savings })).overall];
      assert.ok(rank <= previous, `adding savings up to ${savings} worsened the verdict`);
      previous = rank;
    }
  });
});

describe('simulate', () => {
  it('walks a job gap month by month and finds the month savings run out', () => {
    const sim = simulate('gap', base({ savings: 300000, gapMonths: 3 }));
    assert.deepEqual(
      sim.series.slice(0, 6).map((p) => p.balance),
      [300000, 170000, 40000, -90000, -20000, 50000],
    );
    assert.equal(sim.breakMonth, 3);
    assert.equal(sim.minMonth, 3);
    assert.equal(sim.minBalance, -90000);
    assert.equal(sim.shortfall, 90000);
    assert.equal(sim.endBalance, 1380000);
  });

  it('drops to the floor salary after the gap in the reset scenario', () => {
    const sim = simulate('reset', base({ gapMonths: 2 }));
    assert.equal(sim.series[2].balance, 640000);
    assert.equal(sim.endBalance, 420000);
    assert.equal(sim.breakMonth, null);
  });

  it('applies the pay cut for the whole horizon', () => {
    near(simulate('payCut', HEADLINE).endBalance, 900000 + 24 * 10000);
  });

  it('keeps other household income arriving through a gap', () => {
    const sim = simulate('reset', base({ otherIncome: 50000, gapMonths: 1 }));
    assert.equal(sim.series[1].balance, 900000 + 50000 - 130000);
  });

  it('covers months 0 to the horizon inclusive', () => {
    for (const scenario of SCENARIOS) {
      assert.equal(simulate(scenario, DEFAULT_INPUTS).series.length, HORIZON_MONTHS + 1);
    }
  });

  it('does not mistake an exact zero balance for a shortfall', () => {
    const sim = simulate('gap', base({ savings: 390000, gapMonths: 3 }));
    assert.equal(sim.breakMonth, null);
  });

  it('rejects an unknown scenario', () => {
    assert.throws(() => simulate('earthquake', DEFAULT_INPUTS), RangeError);
  });
});
