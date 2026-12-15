/**
 * One-click example cases. Content as data, like copy.js: add a case here and it appears on the page.
 * Every case changes only what it needs to; the rest comes from DEFAULT_INPUTS.
 */
import { DEFAULT_INPUTS, DEFAULT_SCENARIO } from './scoring.js';

export const EXAMPLES = Object.freeze([
  {
    id: 'half',
    label: 'Half your salary',
    blurb: '₹50,000 EMI on ₹1,00,000 take-home. The starting example.',
    inputs: {},
  },
  {
    id: 'light',
    label: 'Light EMI',
    blurb: '₹20,000 EMI on the same salary. The simplest case that passes.',
    inputs: { emi: 20000 },
  },
  {
    id: 'thin',
    label: 'Looks fine, thin savings',
    blurb: 'A ₹30,000 EMI looks comfortable today, but only ₹1,00,000 is saved.',
    inputs: { emi: 30000, savings: 100000 },
  },
  {
    id: 'two',
    label: 'Two incomes',
    blurb: 'The same ₹50,000 EMI, with a partner earning ₹80,000 as well.',
    inputs: { otherIncome: 80000, expenses: 45000, savings: 400000 },
  },
]);

/** The full, normalised input set for an example, ready for the form. */
export const exampleInputs = (example) => ({ ...DEFAULT_INPUTS, ...example.inputs });

export const EXAMPLE_SCENARIO = DEFAULT_SCENARIO;
