# Legal documents: read this first

These files are the canonical wording. The app renders them; it does not hold a second copy that can drift.

| File | Page | Purpose |
|---|---|---|
| TERMS.md | `/terms` | Contract with the user. Definitions are in section 2. |
| PRIVACY.md | `/privacy` | Notice required by the Data Protection Act, sections 26 and 29. |
| REFUNDS.md | `/refunds` | Refund and cancellation rules; part of the Terms. |
| CONSENT.md | sign-up, invite, `/consent` | Exact checkbox wording, versions, and what is recorded. |

**These are drafts. They are not legal advice and have not been reviewed by an advocate.** Have a Kenyan advocate review them before anything is published. The points most worth their time are in section 3.

## 1. Facts the business must supply

Every `[[...]]` in the documents is one of these. The coding agent must not invent them.

| Placeholder | Notes |
|---|---|
| `LEGAL_ENTITY_NAME`, `ENTITY_TYPE`, `REGISTRATION_NUMBER`, `REGISTERED_ADDRESS` | The registered entity that contracts with users. "IKO CFO" is treated as a trading name. |
| `SITE_URL` | The production address. The current address is an Amplify default domain; the backend defaults for passkeys assume `ikocfo.com`. |
| `SUPPORT_EMAIL`, `PRIVACY_EMAIL`, `LEGAL_NOTICES_EMAIL`, `PHONE_NUMBER` | The app has no contact address today. System emails are sent from an address at `forwardsflow.com`; decide whether that stays. |
| `DPO_NAME_OR_ROLE` | A named person or a role. |
| `ODPC_REGISTRATION_NUMBER` | See section 2. |
| `EFFECTIVE_DATE` | The day the documents go live. |
| VAT wording (Terms 9.3) | Inclusive or exclusive. |
| Liability floor (Terms 16.3) | Drafted at KES 10,000. |
| Response times (Terms 14.3, 20.2; Refunds 3(b), 5, 6) | Drafted at 2 Business Days and 14 days. |
| Retention periods (Privacy 8) | Drafted at 30 days, 7 years, 6 years, 2 years, 90 days. |
| Provider table (Privacy 7.1) | Check each row against the live AWS, Twilio, Pesapal and Stripe configuration. |

## 2. Things to do outside the code

1. **ODPC registration.** Section 18 of the Data Protection Act requires registration as a data controller unless an exemption applies. The exemption depends on turnover and headcount and does not apply to some sectors. Check the business's position with the advocate, and put the number, or "application in progress", in the Privacy Notice.
2. **Processor contracts.** Accept or sign the data processing terms of AWS, Twilio, Pesapal and Stripe, and keep copies. Privacy Notice 7.3 says these exist.
3. **Transfer record.** Regulation 41(2) expects a record of transfers out of Kenya: date, recipient, justification, data description. A one-page register is enough.
4. **Retention schedule and data protection policy.** Regulation 19 expects a written schedule. Privacy Notice section 8 can serve as its public face.
5. **Breach procedure.** Who decides, who notifies the ODPC within 72 hours, where the template is.
6. **Payment Provider requirements.** Pesapal and Stripe each have merchant rules about displaying terms, privacy and refund policies. Check the pages satisfy them.

## 3. Points for the advocate

1. **Not-advice clause (Terms 6) and Regulatory Flags.** The app labels a result "In Duplum Violation". The Terms say a flag is not a finding. Consider softening the on-screen label to "Possible in duplum issue" so the two agree. The check compares total interest with peak balance, which is not the test in section 44A of the Banking Act.
2. **Cross-border consent as a condition of sign-up (CONSENT.md box 2).** Drafted as a required box on the footing that hosting is necessary for the contract, so section 32(4) is not offended. Alternative: rely on necessity under section 48(c) plus safeguards, and make box 2 an acknowledgement.
3. **Whether the tool needs any licence.** Terms 6.3 says it is not a regulated service. Confirm.
4. **Liability cap and exclusions (Terms 15 and 16)** against the Consumer Protection Act, section 5(3), which voids terms that negate implied warranties.
5. **Dispute clause (Terms 20).** Arbitration is limited to Corporate Accounts and consumers keep court access, on the understanding that the Consumer Protection Act restricts mandatory arbitration for consumers. Confirm the section and the wording.
6. **Internet agreement formalities.** Sections 31 to 33 of the Consumer Protection Act refer to "prescribed" disclosures and a "prescribed period" for delivering a copy. Confirm what, if anything, has been prescribed. The design emails the terms link at sign-up.
7. **Whether a Corporate Account user's details are Personal Data** in each case (they are when they identify a natural person, such as a named finance manager's email).
8. **Statute citations.** Chapter numbers were taken from Kenya Law's current revision. Re-check on the day of publication, and check whether the Data Protection (Amendment) Bill has been enacted.

## 4. What must be true in the system before publishing

The Privacy Notice describes the system. These statements are false today:

| Statement | Where | Blocker |
|---|---|---|
| "Access to user records is limited to IKO CFO administrators" | Privacy 9 | docs/SECURITY.md section 2 FINDING: admin API routes are not authenticated. |
| "Passwords are stored only as a salted one-way hash" | Privacy 9 | True (PBKDF2), but the salt is one shared value with a hard-coded default: SECURITY section 3 FINDING. |
| Unverified sign-ups and unaccepted invitations deleted after 30 days | Privacy 8 | Not built. |
| Server logs kept 90 days | Privacy 8 | Log retention not set; the function also prints phone numbers to its log. |
| Consent records kept | Privacy 3 | Not built: PRD Feature 3. |
| "Clear history on this device" | Privacy 5.3 | Not built: PRD Feature 3. |
| Paid Plans require payment (Terms 9) | Terms 9 | `PricingPage.jsx` upgrades the plan without payment when no Payment Provider is configured, and that upgrade is held only in the browser session. |
| "Nothing is sent to any server" | Landing page | Overstated: account details are sent. PRD Feature 3 rewords it. |

## 5. Changing a document later

1. Edit the `.md` file here. When a document goes live, change its Status line to `Status: In force` and delete the drafting note; the page shows the draft banner until both are done and no `[[` remains.
2. Bump the version as CONSENT.md section 5 says and write a change summary.
3. Update the content module and the server constant in the same change.
4. Give 14 days' notice of a material change (Terms 19.2) before the new version takes effect.
