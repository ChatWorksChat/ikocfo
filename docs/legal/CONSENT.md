# Consent wording and record

This is the source of truth for every word shown at a consent point and for what is recorded. The coding agent copies the wording character for character. A change to any wording here is a change to the legal documents and needs a version bump (section 5).

Status: DRAFT for review by a Kenyan advocate.

## 1. Why there are three boxes, not one

- Data Protection (General) Regulations, 2021, regulation 4(4): consent is not freely given when it is presumed from silence, is a non-negotiable part of terms and conditions, or merges several purposes without specific consent for each.
- Data Protection Act, section 32(1): the controller carries the burden of proving consent.
- Data Protection Act, section 25(h) and regulation 46: transfer outside Kenya without an adequacy decision needs explicit consent, given after the risks are explained.
- Data Protection Act, section 37: commercial use (marketing) needs express consent.
- Consumer Protection Act, section 31(2): the consumer must have an express opportunity to accept or decline.

So: accepting the contract is one act; consenting to the cross-border transfer is a second, separate act; marketing is a third, optional act. No box is pre-ticked. Account processing itself rests on contract, not consent (Privacy Notice section 4), so it has no box.

## 2. Sign-up form (`RegistrationForm.jsx`), both account types

Placed after the phone number field and before the "Create Account" button, in this order.

**Box 1, required. Field `acceptTerms`.**
> I am 18 or older and I agree to the [Terms and Conditions](/terms) and the [Refunds and Cancellation Policy](/refunds).

Error if unticked: `You need to agree to the Terms and Conditions to create an account.`

**Notice line (not a box), directly under box 1.**
> Our [Privacy Notice](/privacy) explains what we collect and why. Your bank statements are processed in your browser and are never sent to us.

**Box 2, required. Field `consentTransfer`.**
> I consent to IKO CFO storing and processing my account details on servers outside Kenya (currently Sweden and Ireland, and the United States for SMS codes). I have read [what this means and the risks](/privacy#transfers).

Error if unticked: `We host accounts outside Kenya and need your consent to do that. Without it we cannot create an account.`

**Box 3, optional. Field `marketingOptIn`.**
> Email me product updates and offers from IKO CFO. Optional; I can unsubscribe at any time.

**Corporate accounts only: the existing `authorized` box is reworded.**
> I am authorised to accept these terms and to act for this company in using the Service.

Error if unticked: `Authorisation is required.` (replaces "Authorization is required.")

**Phone number hint (replaces the current hint text).**
> Optional. If you give a number we send codes by SMS through a provider in the United States. Include the country code (e.g. +254).

Rules:
- All boxes start unticked. Ticking is the only way to tick: no "select all".
- Links open in a new tab (`target="_blank" rel="noopener noreferrer"`) so the form is not lost.
- "Create Account" stays enabled; validation runs on submit and shows the errors above, consistent with the other fields.
- The link text is inside the `<label>`, but clicking a link must not toggle the box.

## 3. Invitation acceptance (`AcceptInvitePage.jsx`)

Above the password fields, a notice:
> An IKO CFO administrator created this invitation using your name, email address and company. If you do not accept, these details are deleted 30 days after the invitation was sent.

Then boxes 1, 2 and 3 exactly as in section 2, before the submit button.

## 4. Re-consent screen (`/consent`)

Shown after sign-in when the account's recorded `termsVersion` or `privacyVersion` is older than the current one, or the account has no consent record (every account created before this feature).

Heading: `We have updated our terms`
For accounts with no record, heading: `Please review our terms`

Body:
> To keep using IKO CFO, please review and accept the current documents. A summary of what changed is below.

Then the change summary for the current version (from the content module), boxes 1 and 2 as in section 2, box 3 pre-set to the account's current marketing choice, and two buttons: `Accept and continue` and `Not now` (signs out).

Under the buttons:
> If you do not agree, you can close your account by emailing [[SUPPORT_EMAIL]].

## 5. Versions

- `TERMS_VERSION`, `PRIVACY_VERSION`, `REFUNDS_VERSION`: strings, starting at `"1.0"`. Defined once on the server (source of truth) and once in the frontend content module; a test asserts they are equal.
- A change of wording that alters rights or obligations: bump the first number (`2.0`) and trigger re-consent.
- A correction of a typo or contact detail: bump the second number (`1.1`); no re-consent.
- Changing box 2's wording or the list of countries always bumps `PRIVACY_VERSION`'s first number.

## 6. What is recorded (see docs/DATABASE.md)

On the user item, written by the server at the moment of acceptance, using the server's clock:

| Field | Value |
|---|---|
| `termsVersion` | version accepted, e.g. `"1.0"` |
| `termsAcceptedAt` | ISO 8601 UTC |
| `privacyVersion` | version of the notice shown, e.g. `"1.0"` |
| `transferConsentAt` | ISO 8601 UTC |
| `marketingOptIn` | boolean |
| `marketingOptInAt` | ISO 8601 UTC of the last change |
| `consentSource` | `register`, `invite` or `reconsent` |
| `consentHistory` | list of `{ termsVersion, privacyVersion, at, source, marketingOptIn }`, appended on every acceptance, never rewritten |

Not recorded: IP address or device fingerprint. The version, time and authenticated action are enough to show consent, and collecting more would cut against data minimisation (section 25(d)). [[Advocate to confirm.]]

## 7. Emails

**Agreement confirmation email (new).** Sent by email when the account is verified (`handle_verify`), when an invitation is accepted, and after each re-consent. It is always an email, even when the verification code went by SMS. Subject: `IKO CFO - your agreement with us`
> Hello {firstName},
>
> You agreed to version {termsVersion} of the IKO CFO Terms and Conditions on {date}.
>
> Terms and Conditions: {APP_URL}/terms
> Privacy Notice: {APP_URL}/privacy
> Refunds and Cancellation Policy: {APP_URL}/refunds
>
> You can read, save or print them at any time. If you did not create this account, reply to this email.

This is the copy of the agreement the Consumer Protection Act, section 32, requires the supplier to deliver.

**Invitation email, added paragraph:**
> We received your name, email address and company from an IKO CFO administrator. If you do not accept this invitation, these details are deleted after 30 days. Our Privacy Notice: {APP_URL}/privacy

**Marketing emails (none exist today).** When the first one is built it must carry the sender's identity and a working unsubscribe link, and must be sent only where `marketingOptIn` is true.

## 8. Withdrawing

| Consent | How | Effect |
|---|---|---|
| Marketing | Unsubscribe link in any marketing email; or email [[PRIVACY_EMAIL]] | `marketingOptIn` false within 7 days; Account unaffected |
| Cross-border transfer | Ask to close the Account | Account closed and data deleted under the Privacy Notice, section 8 |
| Terms | Close the Account | Contract ends under clause 17 of the Terms |
