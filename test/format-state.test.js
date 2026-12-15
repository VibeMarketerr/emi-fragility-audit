import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inr, inrCompact, pct, months } from '../src/format.js';
import { encodeState, decodeState } from '../src/state.js';
import { DEFAULT_INPUTS, DEFAULT_SCENARIO } from '../src/scoring.js';

describe('format', () => {
  it('groups digits the Indian way', () => {
    assert.equal(inr(800000), '₹8,00,000');
    assert.equal(inr(12345678), '₹1,23,45,678');
    assert.equal(inr(-1500), '−₹1,500');
  });

  it('does not print a negative zero', () => {
    assert.equal(inr(-0.2), '₹0');
    assert.equal(inrCompact(-0.2), '₹0');
  });

  it('shortens to thousands, lakhs and crores', () => {
    assert.equal(inrCompact(950), '₹950');
    assert.equal(inrCompact(4000), '₹4k');
    assert.equal(inrCompact(1250000), '₹12.5L');
    assert.equal(inrCompact(45000000), '₹4.5Cr');
    assert.equal(inrCompact(-90000), '−₹90k');
  });

  it('formats percentages and spans of time', () => {
    assert.equal(pct(0.356), '36%');
    assert.equal(months(1), '1 month');
    assert.equal(months(6.923), '6.9 months');
    assert.equal(months(Infinity), 'no limit');
    assert.equal(months(900000), 'over 10 years');
  });
});

describe('share-link state', () => {
  it('writes nothing for the defaults', () => {
    assert.equal(encodeState(DEFAULT_INPUTS, DEFAULT_SCENARIO), '');
  });

  it('writes only what changed', () => {
    assert.equal(encodeState({ ...DEFAULT_INPUTS, emi: 60000 }), 'emi=60000');
    assert.equal(encodeState(DEFAULT_INPUTS, 'gap'), 's=gap');
  });

  it('round-trips through a URL fragment', () => {
    const inputs = { ...DEFAULT_INPUTS, emi: 72000, savings: 150000, gapMonths: 9 };
    const decoded = decodeState(`#${encodeState(inputs, 'payCut')}`);
    assert.deepEqual({ ...DEFAULT_INPUTS, ...decoded.inputs }, inputs);
    assert.equal(decoded.scenario, 'payCut');
  });

  it('ignores unknown keys, junk values and unknown scenarios', () => {
    const decoded = decodeState('#emi=abc&evil=1&income=&savings=1000&s=earthquake');
    assert.deepEqual(decoded.inputs, { savings: 1000 });
    assert.equal(decoded.scenario, DEFAULT_SCENARIO);
  });
});
