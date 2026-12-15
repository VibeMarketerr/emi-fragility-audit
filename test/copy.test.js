import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assess, simulate, SCENARIOS, DEFAULT_INPUTS, STATUS } from '../src/scoring.js';
import { TEST_COPY, VERDICT_COPY, STATUS_LABEL, SCENARIO_COPY, chartSummary, gapLine } from '../src/copy.js';

// Inputs chosen to hit every branch: no savings, no EMI, no outgo, no gap, absurd EMI, big household income.
const CASES = {
  defaults: DEFAULT_INPUTS,
  noSavings: { ...DEFAULT_INPUTS, savings: 0 },
  noEmi: { ...DEFAULT_INPUTS, emi: 0 },
  noOutgo: { ...DEFAULT_INPUTS, emi: 0, expenses: 0 },
  noGap: { ...DEFAULT_INPUTS, gapMonths: 0, runwayMonths: 0 },
  absurdEmi: { ...DEFAULT_INPUTS, emi: 5000000 },
  householdCovers: { ...DEFAULT_INPUTS, otherIncome: 500000 },
  rich: { ...DEFAULT_INPUTS, emi: 10000, savings: 50000000 },
};

const assertClean = (text, label) => {
  assert.equal(typeof text, 'string', `${label} is not a string`);
  assert.ok(text.length > 0, `${label} is empty`);
  assert.doesNotMatch(text, /undefined|NaN|Infinity|null/, `${label} leaked a bad value: ${text}`);
};

describe('copy', () => {
  it('has a label and a sentence for every status', () => {
    for (const status of Object.values(STATUS)) {
      assertClean(STATUS_LABEL[status], `label ${status}`);
      assertClean(VERDICT_COPY[status], `verdict ${status}`);
    }
  });

  it('has a label and a hint for every scenario', () => {
    for (const id of SCENARIOS) {
      assertClean(SCENARIO_COPY[id].label, `scenario label ${id}`);
      assertClean(SCENARIO_COPY[id].hint, `scenario hint ${id}`);
    }
  });

  for (const [name, inputs] of Object.entries(CASES)) {
    it(`never prints a broken number (${name})`, () => {
      const a = assess(inputs);
      for (const test of a.tests) assertClean(TEST_COPY[test.id].detail(test), `${name}/${test.id}`);
      for (const scenario of SCENARIOS) assertClean(chartSummary(simulate(scenario, inputs)), `${name}/${scenario}`);
      assertClean(gapLine(a.snapshot.status, a.overall), `${name}/gapLine`);
    });
  }

  it('says when the snapshot flatters the EMI', () => {
    assert.match(gapLine('resilient', 'stressed'), /snapshot of today's salary calls this EMI resilient/);
    assert.match(gapLine('stressed', 'stressed'), /agree/);
  });
});
