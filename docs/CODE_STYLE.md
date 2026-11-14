# Code Style & Conventions

## 1. General Principles
- Prefer readable code
- Keep functions focused
- Avoid unnecessary abstractions
- Reuse existing components
- Reuse existing utilities
- Prefer consistency over novelty

## 2. Naming
Components: PascalCase, one per file, `.jsx` (`CalculationResults.jsx`)
Functions: camelCase verbs (`calculateDailyInterest`, `detectBankInterestCharged`)
Variables: camelCase
Constants: UPPER_SNAKE_CASE for module-level constants (`FEE_PATTERNS`, `STORAGE_KEYS`)
Files: components PascalCase `.jsx`; logic camelCase `.js` in `src/lib`; tests `*.test.mjs`
Database fields: camelCase for new fields (see docs/DATABASE.md)
API routes: lowercase with hyphens (`/admin/bank-rates`)

## 3. Folder Structure
See docs/ARCHITECTURE.md section 7. Logic goes in `src/lib`. Screens go in `src/components` and `src/pages`.

## 4. Imports
- ES modules with explicit file extensions (`'./formatters.js'`).
- No new dependencies without asking.

## 5. Components
Components should:
- Have a single responsibility
- Prefer reusable patterns
- Avoid unnecessary duplication
- Hold no calculation logic; call `src/lib`.

## 6. Functions
Functions should:
- Do one logical thing
- Have clear names
- Avoid unnecessary complexity
- In `src/lib` calculation modules: be pure and free of browser APIs.

## 7. Error Handling
Use: return `{ error: 'message' }` from calculation functions; the page shows it through its `error` state.
Do not: throw from the engine for bad user input, or swallow an error that changes a number.

## 8. Comments
Comments should explain:
- Why something exists
- Important tradeoffs
- Non-obvious behavior
Avoid comments that simply repeat the code.
Every banking rule in the engine carries a one-line reason (which date applies, and why).

## 9. Logging
Use: none in the frontend.
Rules:
- No `console.log` left in committed code.
- Never log statement rows.

## 10. Formatting
Formatter: none configured. Match the surrounding file (2 spaces, single quotes, semicolons).
Linter: oxlint (`npm run lint`), config `.oxlintrc.json`
Type Checking: none (plain JavaScript; JSDoc on exported functions)

## 11. Do
- Reuse existing patterns
- Keep changes focused
- Follow project conventions
- Remove dead code
- Parse money with `parseNumeric` and dates with `parseDate`.
- Build date keys with the local-date helper `toDateKey`.

## 12. Don't
- Create duplicate utilities
- Introduce unnecessary dependencies
- Ignore existing architecture
- Change unrelated files
- Apply `Math.abs` to a signed money column. A negative credit is a returned cheque and a negative fee is a reversal. If a sign must be dropped, say why in a comment.
- Derive a date with `toISOString()` (it shifts the day in timezones ahead of UTC).
- Round inside the engine. Round only for display and in test assertions.
- Tune the engine to a manual spreadsheet total.
