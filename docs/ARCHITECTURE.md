# Architecture

## 1. System Overview
A single-page web app. Statements are parsed and calculated in the browser. A small serverless API handles accounts, MFA, admin data (users, bank rates, bank templates, plans) and payment configuration.

## 2. Architecture Pattern
Pattern: Client-side SPA + one serverless function.
Reason: The calculation needs no server; keeping statement rows in the browser limits what is stored.

## 3. Technology Stack
Frontend: React 19, React Router 7, Vite 8, plain JavaScript (ES modules, no TypeScript)
Backend: One AWS Lambda (Python, `lambda/auth/lambda_function.py`) behind API Gateway
Database: DynamoDB, single table `ikocfo-users`
Authentication: Email + password, email/SMS OTP, TOTP, WebAuthn (in the Lambda)
Storage: Browser sessionStorage (session) and localStorage (analysis history)
Hosting: Frontend hosting OPEN - not in the repo. Lambda region eu-north-1.
Payments: Stripe, Pesapal (M-Pesa configuration exists)
Email: AWS SES (eu-west-1); SMS via Twilio Verify
Analytics: none found
Other Services: none found
File parsing: papaparse (CSV), xlsx (Excel), pdfjs-dist (PDF)

## 4. System Components
### Frontend
Responsibilities:
- Parse the uploaded file (`src/lib/parser.js`).
- Map columns and classify rows (`src/lib/statementMapper.js`).
- Collect rate, period, opening balance and bank interest (`src/components/StatementPreview.jsx`).
- Calculate (`src/lib/calculator.js` -> `dailyInterestCalculator.js`, `earCalculator.js`, `xirr.js`, `regulatoryChecks.js`).
- Show and export results (`src/components/CalculationResults.jsx`).

### Backend
Responsibilities:
- Accounts, verification, login, MFA.
- Admin: users, bank rates, bank templates, plans, payment configuration.
- Pesapal order creation and status.

### Database
Responsibilities:
- Users and configuration items. No statement data.

## 5. Architecture Diagram
File -> parser.js -> StatementPreview (mapping + inputs) -> applyMapping -> runCalculation -> classifyTransactions -> calculateDailyInterest -> CalculationResults -> Excel / PDF

## 6. Data Flow
1. User uploads a statement (CSV, XLSX, XLS, TSV, TXT, PDF; 25 MB limit).
2. `parser.js` returns raw rows and a header row.
3. `StatementPreview` auto-detects columns, bank template, period, opening balance and bank interest; the user corrects them.
4. `applyMapping` turns each row into `{ date, valueDate, description, debit, credit, balance, interest, fees }`.
5. `runCalculation` classifies rows and calls `calculateDailyInterest`.
6. The engine splits each row into movements, dates them, builds a per-day movement map, walks every calendar day and sums interest.
7. Results are shown; a summary line is saved to localStorage history.

## 7. Project Structure
src/
  components/   screen parts (.jsx)
  pages/        routed pages (.jsx)
  lib/          pure logic and API clients (.js) - no React imports here
  assets/
lambda/auth/    backend function and deploy script
tests/
  unit/         node:test files (*.test.mjs)
  fixtures/     test data
docs/           these documents

## 8. Dependency Rules
- `src/lib/*` must not import from `src/components` or `src/pages`.
- Calculation modules (`dailyInterestCalculator.js`, `dayCount.js`, `formatters.js`, `statementMapper.js`) must stay free of browser APIs so they run under `node --test`.
- Components do not re-implement money or date parsing; they call `parseNumeric` and `parseDate`.
- Exports (Excel, PDF) read from the same `dailySchedule` the screen uses.

## 9. Key Technical Decisions
Decision: Interest is charged on each calendar day's closing cleared balance, for every day from period start to period end inclusive.
Context: The manual workbook charges "previous row's balance x days to next value date", which is the same thing when rows are complete.
Alternatives: Opening-balance basis; average-balance basis.
Reason: Reproduces the bank's debit to the cent on the fixture.

Decision: Principal follows the value date; a charge on a transaction row follows the posting date; a stand-alone fee row follows its value date.
Context: An unpaid-cheque row carries a 600 charge and a cheque value date days later. Dating the charge with the cheque dropped it from the month.
Alternatives: Everything on value date (previous behaviour); everything on posting date.
Reason: Only this split reproduces Apr, Jul, Aug and Sep 2026 to the cent. Inferred from one bank; see PRD Open Questions.

Decision: Money columns keep their sign. Negative credit = returned cheque (debit). Negative fee = reversal (credit).
Context: `Math.abs` on a signed column turned reversals into second charges twice.
Alternatives: none acceptable.
Reason: Correctness.

Decision: Debit keeps `Math.abs`.
Context: At least one PDF template prints every debit as a negative number.
Alternatives: Treat negative debit as a reversal.
Reason: Unknown per bank. OPEN - make it a template setting.

Decision: The bank's interest debit belongs to a period when the later of its posting and value date is after period start and no later than period end + 1 day.
Context: Month-end interest is posted on the last day and value-dated the 1st, so a file can hold two months' debits.
Alternatives: Sum all interest rows (previous behaviour).
Reason: Previous behaviour reported 255,483.12 for July instead of 62,635.26.

Decision: Rate changes are an ordered list of `{ effectiveDate, rate }`; `nominalRate` applies before the first.
Context: April 2026 changed rate on the 27th.
Alternatives: Split the month into two runs.
Reason: One schedule, one export.

## 10. Performance Considerations
- The engine is linear in rows plus days. Plans cap rows (1,000 / 5,000 / unlimited).
- PDF parsing is the slow step; not changed by this work.

## 11. Scalability Considerations
- Not a constraint for the calculation. OPEN for the backend.

## 12. Failure Scenarios
- File cannot be parsed: show the parser's error; nothing is calculated.
- No date column mapped, no rate, no opening balance, or start not before end: block on the Preview screen with a message.
- Row with an unparseable posting date: skipped by the engine.
- Missing value date: posting date is used and counted in the notes.
- API unavailable: bank rates and templates fall back to static defaults; calculation still works. Login does not.
