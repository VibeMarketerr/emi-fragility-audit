/**
 * Every sentence the tool says, kept apart from the logic that decides what is true.
 * Editing the voice of the product should never mean touching scoring.js.
 */
import { inr, pct, months } from './format.js';
import { HORIZON_MONTHS } from './scoring.js';

export const STATUS_LABEL = {
  resilient: 'Resilient',
  stressed: 'Stressed',
  fragile: 'Fragile',
};

export const VERDICT_COPY = {
  resilient: 'This EMI holds up across the shocks we tested. You could change jobs on your own terms.',
  stressed: 'This EMI survives some shocks but not all of them cleanly. A bad year would start steering your career choices.',
  fragile: 'This EMI only works if everything goes right. A bad year would turn into a money problem.',
};

export const SCENARIO_COPY = {
  payCut: {
    label: 'Pay cut',
    hint: 'Your take-home drops by the cut you set and stays there for all 24 months.',
  },
  gap: {
    label: 'Job gap',
    hint: 'None of your income for a while, then your current pay comes back.',
  },
  reset: {
    label: 'Gap, then reset',
    hint: 'None of your income for a while, then a lower salary. The shocks stack, so this is harsher than any single test below.',
  },
};

const incomeTail = (r) =>
  r.surplus >= 0
    ? `You keep ${inr(r.surplus)} a month after essentials.`
    : `You fall ${inr(-r.surplus)} short every month, so savings last ${months(r.monthsToDrain)}.`;

const noOutgo = 'Other household income covers all your outgo, so this costs you nothing.';

export const TEST_COPY = {
  payCut: {
    title: 'Pay cut',
    detail: (r) => `On ${inr(r.income)} a month the EMI takes ${pct(r.ratio)} of income. ${incomeTail(r)}`,
  },
  jobGap: {
    title: 'Job gap',
    detail: (r) => {
      if (r.neededMonths === 0) return 'No job gap set. Move the slider to test one.';
      if (!Number.isFinite(r.coverMonths)) return noOutgo;
      const base = `With none of your income for ${months(r.neededMonths)}, savings last ${months(r.coverMonths)}.`;
      return r.shortfall > 0
        ? `${base} You would be ${inr(r.shortfall)} short and have to sell or borrow.`
        : `${base} Nothing has to be sold.`;
    },
  },
  floor: {
    title: 'Salary reset',
    detail: (r) =>
      `On a reset salary the household earns ${inr(r.income)} a month and the EMI takes ${pct(r.ratio)}. ${incomeTail(r)}`,
  },
  freedom: {
    title: 'Decision freedom',
    detail: (r) => {
      if (r.neededMonths === 0) return 'No search time set. Move the slider to test one.';
      if (!Number.isFinite(r.coverMonths)) return noOutgo;
      const base = `Searching for ${months(r.neededMonths)} without taking the first offer needs ${inr(r.cost)}. You have ${inr(r.savings)}.`;
      return r.shortfall > 0 ? `${base} The ${inr(r.shortfall)} gap is what pushes people to say yes early.` : base;
    },
  },
};

/** One plain sentence under the chart, also used as its accessible description. */
export function chartSummary(sim) {
  if (sim.breakMonth !== null) {
    return `Savings run out in month ${sim.breakMonth}. By month ${sim.minMonth} you are ${inr(sim.shortfall)} below zero.`;
  }
  if (sim.minMonth === 0) {
    return `Savings never drop below today's level. After ${HORIZON_MONTHS} months you have ${inr(sim.endBalance)}.`;
  }
  return `Savings never run out. The low point is ${inr(sim.minBalance)} in month ${sim.minMonth}.`;
}

const RANK = { resilient: 0, stressed: 1, fragile: 2 };

/** The thesis of the whole tool in one line: how far today's snapshot flatters you. */
export function gapLine(snapshotStatus, overallStatus) {
  const snap = STATUS_LABEL[snapshotStatus].toLowerCase();
  const stress = STATUS_LABEL[overallStatus].toLowerCase();
  if (RANK[overallStatus] > RANK[snapshotStatus]) {
    return `A snapshot of today's salary calls this EMI ${snap}. Under stress it is ${stress}.`;
  }
  return `The snapshot and the stress test agree: ${stress}.`;
}
