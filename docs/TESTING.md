# Testing

## 1. Testing Goals
Critical functionality:
- Daily OD interest engine (`src/lib/dailyInterestCalculator.js`)
- Detection of the bank's interest debit for the period
- Period and opening-balance auto-detection on the Preview screen

## 2. Test Types
### Unit Testing
The calculation modules run under Node with no browser. Every engine rule has a test against the fixture.
### Integration Testing
None yet. OPEN - parser + mapper + engine on a sample statement file per bank.
### End-to-End Testing
None automated. Manual check of the critical flow below.

## 3. Testing Tools
Unit: Node's built-in runner (`node:test`, `node:assert`). No test dependency.
Integration: OPEN
E2E: manual

## 4. Test File Structure
tests/
  unit/        *.test.mjs
  fixtures/    od-statement-apr-oct-2026.json (anonymised; see docs/SECURITY.md)
  integration/ (none yet)
  e2e/         (none yet)

## 5. Critical User Flows
Flow: Monthly OD interest check
Steps:
1. Upload the statement for one month.
2. Confirm columns: posting date, value date, description, debit, credit, charges, balance.
3. Confirm rate, period (1st to last day), opening balance, bank interest.
4. Run and read the Results screen.
Expected result: expected interest and variance as in the table.

Regression targets (opening ledger balance -26,762,785.40 at close of 31 Mar 2026; KES; Actual/365; 15.65% to 26 Apr 2026, 13.5% from 27 Apr 2026):

| Month | Bank debited | Engine | Variance | Why |
|---|---|---|---|---|
| Apr 2026 | 426,750.47 | 426,750.47 | 0.00 | rate change on the 27th |
| May 2026 | 384,880.35 | 384,872.08 | 8.27 | 22,357 credit posted 1 Jun, value-dated 31 May |
| Jun 2026 | 192,847.86 | 191,013.01 | 1,834.85 | bank variance, unexplained by the rows |
| Jul 2026 | 62,635.26 | 62,635.26 | 0.00 | returned cheques and their charges |
| Aug 2026 | 160,249.01 | 160,249.01 | 0.00 | |
| Sep 2026 | 176,573.47 | 176,573.47 | 0.00 | |

July as a stand-alone statement: period 1-31 Jul 2026, opening balance -4,996,173.70, rate 13.5% -> 62,635.26.
A file that also holds the 30 Jun interest row must still report 62,635.26 as July's bank charge.

The manual workbook totals are not targets (PRD section 11).

## 6. Coverage
Target: every rule in PRD Feature 1 has at least one assertion.
Prioritize:
- Critical business logic (the engine)
- Sign handling of credit and fees
- Period boundaries (first day, last day, value date outside the period)
- Rate changes

## 7. Commands
Test: `npm test`
Lint: `npm run lint`
Build: `npm run build`
Type Check: none (plain JavaScript)

## 8. Definition of Done
- [ ] Tests pass
- [ ] Build passes
- [ ] Lint passes
- [ ] Type checking passes (not applicable)
- [ ] Critical flow verified in the browser with a real statement
- [ ] No blocking errors

## 9. Status of this change
- `npm test`: 7 of 7 pass on the patched engine; the same tests fail 7 of 7 on the code before the patch.
- `npm run build` and `npm run lint`: NOT run (dependencies were not installed where the patch was written). Run both before merging.
- `StatementPreview.jsx` and `CalculationResults.jsx` edits: NOT exercised in a browser.
