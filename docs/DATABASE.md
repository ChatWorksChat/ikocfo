# Database

This work changes no stored data. This file records the current model so the agent does not invent one. Items marked OPEN were not verified against a live table.

## 1. Database Engine
Database: DynamoDB, table `ikocfo-users` (env `DYNAMODB_TABLE`)
Hosting: AWS, region eu-north-1 (from `lambda/auth/deploy.sh`)

## 2. Naming Conventions
Tables: one table for everything.
Columns: mixed. Older fields are snake_case (`password_hash`), newer are camelCase (`resetCode`, `publishableKey`). New fields: camelCase.
Primary Keys: partition key `email` (string). No sort key.
Foreign Keys: none.
Timestamps: ISO 8601 strings.

## 3. Tables
### ikocfo-users (user items)
Purpose: Accounts.
Key: `email` = the user's email address.
Columns seen in code: email, password_hash, role, status, verification and reset codes with expiry, MFA settings (TOTP secret, recovery code hashes, WebAuthn credentials). OPEN - full list not catalogued.

### ikocfo-users (configuration items)
Purpose: Settings stored in the same table under reserved keys.
Keys: `config#stripe`, `config#mpesa`, `config#pesapal`, `config#plans`, `bankrate#<id>`. Bank templates are also stored; key prefix OPEN.

### Browser storage (not a database)
- sessionStorage `ikocfo_session`: the signed-in user object.
- localStorage `ikocfo_history`: per email, a list of `{ id, date, fileName, currency, transactionCount, expectedInterest, bankInterestCharged, variancePercent, status }`.
- Statement rows and the daily schedule are never stored.

### In-memory transaction row (engine input)
`{ date, valueDate, description, debit, credit, balance, interest, fees, classification }`
- `date`: posting date. `valueDate`: may be missing.
- `debit`: amount out. `credit`: amount in; negative = returned cheque.
- `fees`: charge on the row; negative = reversal.
- `classification`: `regular`, `overdraft_interest`, `other_facility_interest`, `fee`, `loan_recovery`.

### Daily schedule row (engine output)
`{ date, openingBalance, credits, debits, fees, chequeReturns, closingBalance, odBalance, rate, denominator, dailyInterest }`
- `debits` includes charges and returned cheques. `credits` includes reversed charges.
- `fees` is net of reversals and can be negative.
- `rate` is the rate for that day.

## 4. Relationships
None enforced. Bank templates refer to banks by name or alias.

## 5. Constraints
Required: `email`.
Unique: `email` (the key).
Foreign Keys: none.

## 6. Indexes
None found. Admin lists use table scans.

## 7. Data Validation
- Engine: rate > 0; period start before period end; rows without a parseable posting date are skipped.
- Backend validation: OPEN - not reviewed.

## 8. Soft Delete
Does the system use soft deletion? OPEN - users have a `status` field; deletion behaviour not reviewed.

## 9. Auditing
OPEN - no audit trail found.

## 10. Sensitive Data
Sensitive fields: password_hash, TOTP secrets, recovery code hashes, payment provider keys in `config#*` items.
Protection: see docs/SECURITY.md.

## 11. Migration Rules
Schema changes must:
1. Be documented here
2. Have a migration or a backward-compatible reader
3. Be tested
4. Avoid breaking existing production data
Changing the shape of a localStorage history entry needs a reader that tolerates old entries.

## 12. Seed Data
`lambda/auth/deploy.sh` seeds admin users. Test data for the engine: `tests/fixtures/od-statement-apr-oct-2026.json` (anonymised).
