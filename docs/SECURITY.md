# Security Guidelines

This records the rules for the project and what a read of the repository showed. It is not a security audit. Items marked FINDING need an owner; items marked OPEN were not verified.

## 1. Authentication
Authentication Provider: custom, in `lambda/auth/lambda_function.py`.
Methods:
- Email/password with email verification
- Email or SMS one-time code
- TOTP authenticator app, recovery codes
- WebAuthn passkeys

## 2. Authorization
Roles: admin, user
Permissions:
### Admin
- List users, change status and role, send credentials and invites
- Manage bank rates, bank templates, plans, payment configuration
### User
- Run analyses within plan limits
Authorization must be enforced server-side.

FINDING: the Lambda route dispatcher calls the `/admin/*` handlers without checking who is calling, and the frontend API client sends no Authorization header. `AdminRoute.jsx` only hides the page in the browser. Unless API Gateway enforces an authorizer that is not in this repository, anyone with the API URL can call the admin routes. Verify and fix before anything else on the backend.

## 3. Secrets
- Never hard-code credentials
- Never commit production secrets
- Never expose private secrets to the client
- Use environment variables
- Rotate compromised credentials
- Use appropriate secret storage

FINDING: `PASSWORD_SALT` has a hard-coded default in the Lambda and in `deploy.sh`. Move it to secret storage and plan a re-hash.
FINDING: `.env` was present in the shared archive. It holds only `VITE_API_URL`, which is public, but keep `.env` out of archives and commits.

## 4. Environment Variables
Public (bundled into the frontend): VITE_API_URL, VITE_STRIPE_PK, VITE_STRIPE_PRICE_BASIC, VITE_STRIPE_PRICE_PRO
Private (Lambda only): DYNAMODB_TABLE, SES_SENDER, SES_REGION, PASSWORD_SALT, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID, WEBAUTHN_RP_ID, WEBAUTHN_RP_NAME, WEBAUTHN_ORIGIN
Anything prefixed `VITE_` is visible to every visitor.

## 5. API Security
Input validation: OPEN - not reviewed.
Rate limiting: OPEN - none found in the code.
CORS: FINDING - the Lambda `response` helper returns `Access-Control-Allow-Origin: *`. Restrict it to the site origin.
Authentication: see section 1.
Authorization: see the finding in section 2.

## 6. Data Protection
Sensitive data: bank statements (balances, counterparties, account numbers), user credentials, MFA secrets, payment keys.
Statements: parsed and calculated in the browser. Rows are not sent to the API and not stored. Only a summary line goes to localStorage.
Encryption: OPEN.
Retention: localStorage history stays until the browser data is cleared. OPEN - no retention rule.
Deletion: OPEN.

Test fixtures: never commit a client's raw statement. `tests/fixtures/od-statement-apr-oct-2026.json` keeps dates, amounts and the bank's transaction-type text only; counterparty names, cheque numbers and references are removed. It is still one client's real cash flow: keep the repository private, or scale the amounts before making it public.

## 7. Logging
Never log:
- Passwords
- API keys
- Tokens
- Sensitive personal information
- Statement rows or balances
Log:
- Authentication events
- Important actions
- Errors
- Security events

## 8. File Uploads
Allowed file types: .csv, .xlsx, .xls, .tsv, .txt, .pdf
Maximum size: 25 MB
Validation: size check in `FileUploader.jsx`; row cap by plan.
Storage: none. Files are read in the browser only.
Exports: cell text starting with `=`, `+`, `-` or `@` is prefixed with a quote (`sanitizeCell`) to stop spreadsheet formula injection. Keep this for any new exported text column.

## 9. Security Checklist
- [x] Authentication implemented
- [ ] Authorization implemented (see finding, section 2)
- [ ] Server-side validation (not reviewed)
- [ ] Secrets protected (see findings, section 3)
- [x] Sensitive data protected (statements stay in the browser)
- [ ] Rate limiting considered
- [x] File uploads validated
- [ ] Errors do not expose sensitive details (not reviewed)
- [ ] Dependencies reviewed
