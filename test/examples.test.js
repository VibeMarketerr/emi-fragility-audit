import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLES, exampleInputs } from '../src/examples.js';
import { DEFAULT_INPUTS, STATUS, assess, normalizeInputs } from '../src/scoring.js';

const verdicts = (id) => {
  const a = assess(exampleInputs(EXAMPLES.find((example) => example.id === id)));
  return { snapshot: a.snapshot.status, overall: a.overall };
};

describe('starting example', () => {
  it('is a ₹50,000 EMI on a ₹1,00,000 salary', () => {
    assert.equal(DEFAULT_INPUTS.emi, 50000);
    assert.equal(DEFAULT_INPUTS.income, 100000);
  });

  it('is the first example, so "Back to the example" lands on it', () => {
    assert.deepEqual(exampleInputs(EXAMPLES[0]), DEFAULT_INPUTS);
  });

  it('has a floor salary below the current one, as a reset implies', () => {
    assert.ok(DEFAULT_INPUTS.floorIncome < DEFAULT_INPUTS.income);
  });
});

describe('examples', () => {
  it('have unique ids and a label and blurb each', () => {
    assert.equal(new Set(EXAMPLES.map((e) => e.id)).size, EXAMPLES.length);
    for (const e of EXAMPLES) {
      assert.ok(e.label.length > 0 && e.blurb.length > 0, e.id);
    }
  });

  it('survive normalisation untouched, so the form shows exactly what is written here', () => {
    for (const e of EXAMPLES) {
      assert.deepEqual(normalizeInputs(exampleInputs(e)), exampleInputs(e), e.id);
    }
  });

  it('are all different from each other, or the picker would highlight two', () => {
    const keys = EXAMPLES.map((e) => JSON.stringify(exampleInputs(e)));
    assert.equal(new Set(keys).size, keys.length);
  });

  it('each teach the lesson in their blurb', () => {
    assert.deepEqual(verdicts('half'), { snapshot: STATUS.FRAGILE, overall: STATUS.FRAGILE });
    assert.deepEqual(verdicts('light'), { snapshot: STATUS.RESILIENT, overall: STATUS.RESILIENT });
    // Comfortable on paper, fragile under stress: the gap the tool exists to show.
    assert.deepEqual(verdicts('thin'), { snapshot: STATUS.RESILIENT, overall: STATUS.FRAGILE });
    // The same EMI as the starting example, rescued by a second income.
    assert.equal(exampleInputs(EXAMPLES.find((e) => e.id === 'two')).emi, DEFAULT_INPUTS.emi);
    assert.deepEqual(verdicts('two'), { snapshot: STATUS.RESILIENT, overall: STATUS.RESILIENT });
  });
});
