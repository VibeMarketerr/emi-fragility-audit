# Methodology

How the audit scores an EMI, and why. Everything here is implemented in [`src/scoring.js`](../src/scoring.js) and pinned by tests in [`test/scoring.test.js`](../test/scoring.test.js).

## Inputs

| Input | Meaning |
| --- | --- |
| EMI | Monthly instalment |
| Take-home | Your monthly income, the income that is at risk |
| Other household income | Income that keeps arriving if yours stops (a partner, rent) |
| Essentials | Monthly spending you would not cut, excluding the EMI |
| Savings | Money you could actually spend: cash, FDs, liquid funds |
| Pay cut | Percentage your take-home falls in the pay cut scenario |
| Time without a job | Months with none of your income |
| Floor salary | What you could realistically earn after a forced change |
| Search time | Months you want to be able to look without taking the first offer |

Blank fields count as zero. Unparseable values fall back to the default. Everything is clamped to a sensible range before any scoring happens (`normalizeInputs`).

## Statuses

Every test returns one of three statuses.

- **Resilient**: the EMI holds with room to spare.
- **Stressed**: it holds, but only just, or only by spending savings.
- **Fragile**: it breaks. You would sell assets, borrow, or take the first offer.

## The four tests

### 1. Pay cut

Income becomes `take-home × (1 − cut) + other income`.

- Ratio = `EMI / income`. Below 35% is resilient, below 50% is stressed, otherwise fragile.
- Surplus = `income − essentials − EMI`. If it is negative, savings fund the deficit for `savings / deficit` months. Under 12 months is fragile; otherwise the status is at least stressed.

The 12 months comes from the framework: a fragile phase of 12 to 24 months. A pay cut is a phase, so surviving a year is the bar.

### 2. Job gap

Net monthly burn = `max(essentials + EMI − other income, 0)`.

- Cover = `savings / burn` months.
- Load = `months without a job / cover`. At or below 0.67 is resilient, at or below 1.0 is stressed, above 1.0 is fragile.
- Shortfall = `months × burn − savings`, the amount you would have to sell or borrow.

Exactly enough savings is *stressed*, not resilient. Cover that is fully consumed leaves nothing for the next surprise.

### 3. Salary reset

The same logic as the pay cut, run on the floor salary instead. A reset is a new normal, not a phase, so a deficit must be fundable for longer before it is acceptable: under 24 months is fragile.

### 4. Decision freedom

The same mechanism as the job gap, with a different horizon. The job gap asks what you must survive. This asks what you want to afford: the months you would like to search without panic-timing an offer. If savings cannot fund that, the EMI is quietly deciding your next job.

## Overall verdict

Each test earns 2 points (resilient), 1 (stressed) or 0 (fragile). The score is points earned over points available.

| Score | Verdict |
| --- | --- |
| below 0.34 | Fragile |
| 0.34 or more | Stressed |
| 0.67 or more **and no fragile test** | Resilient |

The last condition is deliberate. An average can hide a scenario in which the EMI breaks you, and the framework says an EMI passes only if it survives all of them. So one fragile test caps the verdict at stressed no matter how well the others do.

## The snapshot

The tool also computes what most people stop at: EMI as a share of current income, and whether current income covers essentials plus the EMI. It is shown beside the stress verdict. The distance between the two is the point of the exercise.

## The simulation

The chart plays a scenario forward for 24 months. Month 0 is today; each month adds that month's income and subtracts essentials and the EMI.

- **Pay cut**: reduced income for all 24 months.
- **Job gap**: none of your income for the gap, then your current income returns.
- **Gap, then reset**: none of your income for the gap, then the floor salary.

Other household income arrives in every scenario. A balance below zero means savings are gone and you are borrowing or selling to keep paying.

The tests judge each shock **on its own**. The simulation **stacks** them, so "gap, then reset" can run out of savings even when every single test reads stressed. That is the realistic bad year and the reason the tool shows both.

## Why these thresholds

They are judgement calls, not regulation or lender policy. A comfortable EMI share in the region of a third of income is a common rule of thumb; the 35% and 50% split is this project's reading of it. The coverage bands (0.67 and 1.0) mean you should be using at most two thirds of your cover to call it comfortable. All of them are named constants in `DEFAULT_THRESHOLDS`. Change them and the tests will show what moved.

## What the model leaves out

- Inflation and rising essentials over the period
- Floating-rate EMIs that reset upward
- Tax effects of the loan and of income changes
- Pay step-ups or a recovery that is faster or slower than modelled
- Severance, notice pay and unused leave encashment
- One-off costs: medical, family, relocation
- The fact that some savings sell slowly or at a loss
- Partial income during a gap, such as freelance work
- Anything about whether the asset you are buying is a good one

The tool tests one thing: whether the EMI's payment schedule is compatible with an uneven career. Treat the output as a prompt for a conversation, not a decision.
