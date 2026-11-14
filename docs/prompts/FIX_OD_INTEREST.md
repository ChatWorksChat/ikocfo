# Fix prompt: daily OD interest still disagrees with the bank

Paste the block below into the coding agent from the repository root. It follows the "Fix a bug" form: observed, expected, reproduction, root cause, focused fix, verification.

---

Read AGENTS.md, then docs/PRD.md (Feature 1), docs/ARCHITECTURE.md (section 9), docs/CODE_STYLE.md (section 12) and docs/TESTING.md (section 5) before changing anything.

**Observed behavior.** After the cheque-return and fees fixes, the daily OD interest check still gives wrong figures:
- July 2026 as a monthly statement: 62,634.60 expected against the bank's 62,635.26.
- A charge reversal (fees -2,760 on 5 May 2026) is debited a second time, so May is about 47 too high and the balance stays 5,520 too overdrawn afterwards.
- A file that also holds the 30 Jun interest row reports 255,483.12 as July's bank interest.
- The auto-detected period for July ends on 4 Aug (a cheque's value date), giving 35 days and 101,182.19.
- April 2026 has a rate change on the 27th; a single rate gives 375,986.02 or 435,865.28.

**Expected behavior.** The acceptance criteria in docs/PRD.md Feature 1 and the monthly targets in docs/TESTING.md section 5: Apr 426,750.47, May 384,872.08, Jun 191,013.01, Jul 62,635.26, Aug 160,249.01, Sep 176,573.47. Do not aim for the manual workbook's 62,487.10 for July; PRD section 11 explains why it is wrong.

**Reproduction steps.** Run `npm test`. On the code before this fix, all 7 tests in `tests/unit/dailyInterest.regression.test.mjs` fail.

**Root causes** (inspect the flow and confirm each before editing):
1. `src/lib/dailyInterestCalculator.js`, step 1: a row's charge is dated by the row's value date, which belongs to the principal. A charge on a row valued after period end is dropped.
2. Same place: `Math.abs(parseNumeric(tx.fees))` turns a reversal into a charge.
3. `detectBankInterestCharged` sums every `overdraft_interest` row in the file, with no period filter.
4. `src/components/StatementPreview.jsx`, period fallback: start and end are taken from posting dates and value dates together.
5. `calculateDailyInterest` takes one rate for the whole period.
6. `StatementPreview.jsx`, opening-balance fallback (3): ignores the first row's charge.

**Focused fix.**
1. Split each row into a principal movement (value date) and a charge movement. Charge date = posting date when the row has a debit or credit and is not classified `fee` or `overdraft_interest`; otherwise the row's value date. Apply the before-start and after-end filters to each movement separately.
2. Keep the sign of `fees`: positive is a debit, negative is a credit. Report daily `fees` net of reversals.
3. Give `detectBankInterestCharged(transactions, periodStart, periodEnd)` an optional period: count a row only when the later of its posting and value date is after `periodStart` and no later than `periodEnd` + 1 day. Pass the period from `StatementPreview.jsx`.
4. Detect the period from posting dates only; use value dates only when there is no posting-date column.
5. Add optional `rateChanges: [{ effectiveDate, rate }]` to `calculateDailyInterest` and pass it through `runCalculation` in `src/lib/calculator.js`. Store each day's rate in `dailySchedule`.
6. Opening-balance fallback: `balance - credit + debit + fees`.

All six are already applied in this working tree. Your job is to review them against the docs, then finish and verify:
- Add the rate-change input on the Preview screen (effective date + rate rows beside the nominal rate), pass it through `onConfirm` -> `CalculatorPage.jsx` -> `runCalculation`, and show the schedule in the results summary and both exports. Follow docs/DESIGN_SYSTEM.md section 9.
- Re-run bank-interest detection when the user edits the period and the interest field still holds the auto-detected value.

**Do not** change `debit = Math.abs(rawDebit)`, the status thresholds, or anything outside the files named here. Both are open questions in the PRD; ask instead of guessing.

**Verify.**
1. `npm test` passes 7 of 7.
2. `npm run lint` and `npm run build` are clean.
3. In the browser: July statement, period 1-31 Jul 2026, opening balance -4,996,173.70, rate 13.5% -> expected interest 62,635.26, variance 0.00. Check the Excel and PDF exports show the same total.
4. Check adjacent behavior: a statement with no charges column, and one with no value-date column, still calculate.

**Report** what changed file by file, which checks you ran and their results, anything not run, and any conflict you found between the docs and the code. Update docs/PRD.md, docs/ARCHITECTURE.md and docs/TESTING.md if behavior changed.
