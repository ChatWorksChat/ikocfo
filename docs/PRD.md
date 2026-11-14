# Product Requirements Document

Scope note: this PRD covers the product at a summary level and the daily OD interest check in detail. Items marked OPEN are undecided; do not implement them by guessing.

## 1. Product Overview
Product Name: IKO CFO
One-Line Description: Upload a bank statement and check whether the overdraft interest the bank charged matches what the transactions support.
Product Type: SaaS
Primary Platform: Web

## 2. Problem
What problem are we solving? Businesses on overdraft cannot easily verify the monthly interest debit. Checking it by hand means rebuilding the cleared balance for every day of the month.
Why does this problem matter? Errors are small per month but recur, and a hand-built spreadsheet is itself error-prone (see section 11).
How are users solving this today? A manual spreadsheet: one row per transaction, an "available balance" column adjusted for uncleared cheques, and interest per value date.

## 3. Goal
Primary Goal: Reproduce the bank's month-end OD interest debit from the statement rows, to the cent, and report any difference.
Secondary Goals:
- Show a daily schedule the user can audit and export (Excel, PDF).
- Report effective cost of the facility (cost ratio, XIRR) and regulatory flags.

## 4. Target Users
### Finance lead of an SME with an overdraft
Description: Reconciles the bank account monthly and challenges the bank on wrong charges.
Needs:
- A figure they can put in front of the bank, with the daily working behind it.
- An explanation of every difference from the bank's charge.
Pain Points:
- Value dates, returned cheques and charges make the manual calculation slow.
- Rate changes mid-month.

## 5. User Stories
- As a finance lead, I want to upload a monthly statement so that I can see the expected OD interest for that month.
- As a finance lead, I want returned cheques and bank charges handled the way the bank handles them so that the result matches the bank when the bank is right.
- As a finance lead, I want to enter a rate change with its effective date so that months with a CBR change are calculated correctly.
- As a finance lead, I want to export the daily schedule so that I can send it to the bank.

## 6. Core Features
### Feature 1 - Daily OD interest check
Purpose: Rebuild the cleared balance for each calendar day of the period and compute expected interest.
User Flow: Upload -> Preview (map columns, rate, period, opening balance, bank interest) -> Confirm -> Results.
Inputs: statement rows (posting date, value date, description, debit, credit, fees, balance); currency; nominal rate; optional rate changes; opening balance; period start and end; bank interest charged.
Outputs: expected interest, bank interest, variance, status, daily schedule, data-quality notes.
Acceptance Criteria:
- Interest for a day = overdrawn closing cleared balance x that day's rate / 365 (KES) or 360 (USD, EUR, GBP). A credit balance earns nothing.
- The period is every calendar day from period start to period end inclusive.
- A debit or credit affects the balance from its VALUE date. If the value date is missing, the posting date is used and counted in the notes.
- A negative credit is a returned cheque and reduces the balance on its value date.
- A charge on a row that also has a debit or credit (RTGS fee, unpaid-cheque charge) reduces the balance on the row's POSTING date.
- A charge on a row with no debit or credit, or on a row classified as fee or OD interest (ledger fees), reduces the balance on that row's VALUE date.
- A negative charge is a reversal and increases the balance.
- A movement dated before period start adjusts the opening balance. A movement dated after period end is excluded.
- Bank interest charged counts only the interest debit for this period: the later of its posting date and value date is after period start and no later than period end + 1 day.
- The auto-detected period comes from posting dates, not value dates.
- A rate change applies from its effective date onwards.
- On the regression fixture the engine gives the figures in docs/TESTING.md section 5.
Edge Cases:
- Cheque deposited on the last day and value-dated after period end.
- Cheque returned unpaid with a later value date than its posting date.
- Statement file that also contains the previous month-end interest and ledger-fee rows.
- Credit posted after month-end but value-dated inside the month (May 2026: the bank did not give value for it; the engine does, and reports the 8.27 difference).

### Feature 2 - Cost of facility (secondary)
Purpose: Cost ratio, XIRR and nominal EAR from the same rows.
User Flow: Shown on the Results screen.
Acceptance Criteria:
- Not changed by this work. Existing behaviour is preserved.

## 7. Non-Goals
- Reproducing the user's manual spreadsheet totals. The target is the bank's debit and the stated rules.
- Deciding whether the bank is entitled to a charge.
- Multi-account or multi-facility consolidation.

## 8. MVP Scope
Must Have:
- Feature 1 with all acceptance criteria above.
- Regression test in the repository.
Nice to Have:
- Screen input for rate changes (engine support exists; see Open Questions).
- Re-detect bank interest when the user edits the period.
Future:
- Per-bank handling of signed debit columns.

## 9. Success Metrics
Primary Metrics:
- Expected interest equals the bank's debit to the cent in every fixture month where the bank is right (Apr, Jul, Aug, Sep 2026).
- Known bank variances are reported at their true size (Jun 2026: 1,834.85).
Secondary Metrics:
- No manual override of period or bank interest needed for a standard monthly statement.

## 10. Constraints
Technical: Calculation runs in the browser. No TypeScript. No new dependencies for this work.
Business: OPEN - not stated.
Design: Follow docs/DESIGN_SYSTEM.md.
Timeline: OPEN - not stated.

## 11. Assumptions
- The bank's month-end debit is the reference, not the manual workbook. Evidence: for July 2026 the workbook gives 62,487.10 against the bank's 62,635.26. The 148.16 gap is 147.94 from two Sundays (19 and 26 July) where a 200,000 cheque value-dated the following Monday was treated as cleared, plus 0.22 from the timing of one 600 charge.
- The posting-date rule for charges is inferred from one account over six months. It reproduces the bank to the cent there. It is not confirmed by the bank's terms.

## 12. Open Questions
- Status thresholds: with the default 5% tolerance, June 2026's 1,834.85 overcharge (0.96%) is labelled "matches". What threshold, percentage or absolute, should apply?
- Negative debit values: some PDF templates print every debit as a negative number, others may use a negative debit for a reversal. Which banks do which?
- Where should the rate-change input sit on the Preview screen, and should bank rate history be stored per bank?
- Does the charge posting-date rule hold for other banks?

## 13. Definition of Done
- [ ] Requirements are implemented
- [ ] Critical user flows work
- [ ] Tests pass
- [ ] Build succeeds
- [ ] Security requirements are satisfied
- [ ] Documentation is updated
