# IKO CFO Privacy Notice

Version: 1.0
Effective date: [[EFFECTIVE_DATE]]
Status: DRAFT for review by a Kenyan advocate. Not published.

> Drafting note (remove before publishing): text in [[DOUBLE BRACKETS]] is a fact only the business can supply. Every statement about what the system does was checked against the repository on 16 December 2026. Statements marked (REQUIRES BUILD) describe behaviour that docs/PRD.md Feature 3 specifies and that does not exist yet. Do not publish this notice until those are built or the sentence is changed. Defined terms are in section 2 of the Terms and Conditions.

---

## 1. Who we are {#who-we-are}

[[LEGAL_ENTITY_NAME]], trading as IKO CFO, of [[REGISTERED_ADDRESS]], is the Data Controller for the Personal Data described in this notice.

- Privacy contact / Data Protection Officer: [[DPO_NAME_OR_ROLE]], [[PRIVACY_EMAIL]], [[PHONE_NUMBER]]
- ODPC registration: [[ODPC_REGISTRATION_NUMBER or "application in progress"]]

This notice is given under sections 26 and 29 of the Data Protection Act, 2019 (Cap. 411C) and the Data Protection (General) Regulations, 2021.

## 2. The short version {#summary}

- Your bank statement never leaves your device. It is read and calculated in your browser. We do not receive it or store it.
- We hold the details you give us to open and secure an Account, and a record of payments.
- Our servers are outside Kenya (Sweden and Ireland). We ask for your explicit consent to that when you sign up.
- We do not sell Personal Data. We send marketing only if you opt in.
- You can ask to see, correct or delete your data, or object to how we use it, at any time, free of charge.

## 3. What we collect {#what-we-collect}

| Category | What it includes | Where it comes from | Required? |
|---|---|---|---|
| Identity and contact (Individual Account) | First name, last name, email address | You, at sign-up | Yes. Without these we cannot create an Account. |
| Organisation details (Corporate Account) | Company name, company address, your position, company email address, your confirmation that you are authorised | You, at sign-up | Yes for a Corporate Account. |
| Profile details | Industry, company size, geographic area | You, at sign-up | Optional for an Individual Account. Required for a Corporate Account. |
| Phone number | Mobile number in international format | You, at sign-up | Optional. If you do not give one, codes are sent by email only. |
| Sign-in and security | A one-way hash of your password (never the password itself), email and SMS verification codes and their expiry, authenticator-app secret, hashed recovery codes, passkey public keys and identifiers, date of last sign-in | You and our systems | Yes. Authenticator and passkeys are your choice. |
| Consent records | The version of the Terms and of this notice you accepted, the date and time, your cross-border transfer consent, your marketing choice and when you made or changed it | Our systems, when you tick the boxes (REQUIRES BUILD) | Yes. The law requires us to be able to show consent. |
| Account status | Plan, role, account status, date created | Our systems | Yes. |
| Payments | Plan bought, amount, currency, date, payment status and the Payment Provider's reference | You and the Payment Provider | Yes for a paid Plan. We never receive your full card number or mobile money PIN. |
| Invitations | Email address, name and company entered by an IKO CFO administrator who invites you | Our administrator, or the Organisation that asked us to invite you | The invitation email tells you where the details came from. If you do not accept, see section 8. |
| Messages | Emails you send us and our replies | You | Only if you contact us. |
| Technical records | Date and time of requests to our servers, IP address and browser type as recorded by our hosting provider's logs | Your device | Collected automatically. |

**What we do not collect.** We do not receive Statement Data: balances, transactions, counterparties or account numbers. We do not ask for national ID or KRA PIN numbers, and we do not knowingly collect Sensitive Personal Data. Please do not send Statements or Sensitive Personal Data to us by email.

## 4. Why we use it and our legal basis {#purposes}

| Purpose | Data used | Legal basis (Data Protection Act, section 30) |
|---|---|---|
| Create and run your Account; apply your Plan | Identity, contact, Organisation details, account status | Necessary to perform our contract with you |
| Verify your email or phone and keep your Account secure | Contact, sign-in and security data | Contract; our legitimate interest in preventing unauthorised access |
| Take payment and keep financial records | Payments, contact | Contract; legal obligation (tax and accounting law) |
| Answer questions and complaints | Messages, contact | Contract; legitimate interest in supporting users |
| Understand who uses the Service, in aggregate (for example, sign-ups by industry or company size) | Profile details, account status | Legitimate interest in improving the Service. We report this only as totals. You may object (section 10). |
| Keep proof of what you agreed to | Consent records | Legal obligation (section 32(1) of the Act) |
| Detect misuse and keep the Service working | Technical records, account status | Legitimate interest in security |
| Send product news and offers | Email address | Your consent, given by the optional box at sign-up. Withdraw at any time. |
| Host your Account data outside Kenya | All Account data | Your explicit consent (section 7), together with our contracts with the providers |
| Comply with the law and respond to lawful requests | As required | Legal obligation |

We do not use your Personal Data for a new purpose that is incompatible with these without telling you first and, where the law requires, asking for consent.

## 5. Your statements and your browser {#statements}

5.1 When you run an Analysis, the file is opened by code running in your browser. The rows are held in your device's memory while the page is open and are discarded when you leave or reload it.

5.2 After an Analysis, a summary line is saved in your browser's local storage on that device: file name, date, currency, number of rows, Expected Interest, Bank Interest Charged, Variance and status. It is used to show your history and to count Analyses against your Plan. It is not sent to us. Anyone who can use your browser profile on that device may be able to see it.

5.3 You can remove this history by clearing site data in your browser, or with the "Clear history on this device" button in Privacy settings (REQUIRES BUILD).

5.4 An Export is a file on your device. What you do with it is your responsibility.

## 6. Cookies and browser storage {#browser-storage}

The Service does not set advertising or analytics cookies. It uses the following, all needed for the Service to work:

| Name | Type | Purpose | Kept until |
|---|---|---|---|
| `ikocfo_session` | Session storage | Keeps you signed in on this tab | You sign out or close the tab |
| `ikocfo_history` | Local storage | Your Analysis history on this device (section 5.2) | You clear it |
| `pesapal_order_tracking_id` | Session storage | Matches you to a payment when you return from the Payment Provider | Payment is confirmed or the tab is closed |

Third parties:

- **Payment pages.** When you pay, you are sent to the Payment Provider's own page, which may set its own cookies under its own policy.
- **Fonts.** The site currently loads its typeface from Google Fonts, so your browser sends your IP address to Google when a page loads. [[Remove this bullet once the font is hosted on our own site; see docs/PRD.md Feature 3.]]

Because we use only storage that is strictly necessary, we do not show a cookie banner. If we add analytics or advertising tools we will ask for your consent first and update this section.

## 7. Who we share it with, and transfers outside Kenya {#transfers}

7.1 We do not sell or rent Personal Data. We share it only with the providers below, who act on our instructions, and where the law requires.

| Provider | What it does for us | Data involved | Location |
|---|---|---|---|
| Amazon Web Services | Hosts the website, our application server and our database; sends our emails | All Account data; technical records | Sweden (database and application); Ireland (email) |
| Twilio | Sends verification codes by SMS | Phone number, only if you gave one | United States |
| Pesapal | Takes card and mobile money payments | Email address, plan, amount; what you enter on Pesapal's page goes to Pesapal directly | Kenya |
| Stripe (only if offered at checkout) | Takes card payments | Email address, plan; what you enter on Stripe's page goes to Stripe directly | Ireland and United States |
| Google (Fonts) | Serves the site's typeface | IP address | United States and other countries |

[[Confirm each row against the live configuration before publishing. Add the website hosting region.]]

7.2 **What transfer outside Kenya means for you.** Sweden and Ireland apply the European Union's General Data Protection Regulation. The United States does not have a single comprehensive data protection law. In any of these countries your data may be subject to requests from local authorities under local law, and the remedies open to you may differ from those in Kenya. The Data Commissioner has not, as far as we are aware, issued an adequacy decision for these countries.

7.3 **Safeguards.** We have written data processing terms with each provider that require them to keep the data secure, use it only on our instructions and help us meet our obligations. [[Confirm: AWS Data Processing Addendum; Twilio Data Protection Addendum; Pesapal and Stripe terms.]]

7.4 **Your consent.** Because the Service cannot run without this hosting, we ask at sign-up for your explicit consent to the transfer, in a box separate from the Terms. You can withdraw it at any time by asking us to close your Account. Withdrawal does not affect processing that happened before it.

7.5 **Other disclosures.** We may disclose Personal Data to a court, regulator or law-enforcement body where Kenyan law requires it; to our professional advisers under a duty of confidence; and to a buyer of the business, who must continue to honour this notice.

## 8. How long we keep it {#retention}

| Data | Kept for | Then |
|---|---|---|
| Account data | While your Account is open | Deleted within [[30]] days of closure, except as below |
| Sign-up that was never verified | [[30]] days from sign-up (REQUIRES BUILD) | Deleted |
| Invitation that was never accepted | [[30]] days from the invitation (REQUIRES BUILD) | Deleted |
| Verification and reset codes | Until used or expired (30 minutes or less) | Overwritten or removed |
| Payment records | [[7]] years from the payment, as tax and company law require | Deleted |
| Consent records | While your Account is open and [[6]] years after closure, the period within which a contract claim may be brought | Deleted |
| Support messages | [[2]] years from the last message | Deleted |
| Technical records (server logs) | [[90]] days (REQUIRES BUILD: log retention must be set) | Deleted automatically |
| Analysis history in your browser | Until you clear it | Under your control |

Where we need to keep something to establish or defend a legal claim, we restrict its use to that purpose instead of deleting it, and tell you.

## 9. How we protect it {#security}

- Connections to the Service are encrypted in transit (HTTPS).
- Passwords are stored only as a salted one-way hash. Recovery codes are hashed.
- The database is encrypted at rest by our hosting provider.
- Multi-factor authentication is available by authenticator app, passkey, email code or SMS code.
- Access to user records is limited to IKO CFO administrators who need it.
- Statement Data is kept out of our systems altogether (section 5).

No system is perfectly secure. You can help by using a strong, unique password, turning on multi-factor authentication and signing out on shared devices.

[[Do not publish section 9 until the FINDING items in docs/SECURITY.md sections 2, 3 and 5 are closed. As the code stands, the administrator-access statement above is not true.]]

## 10. Your rights {#your-rights}

Under the Data Protection Act you have the right:

- **to be informed** of how your Personal Data is used. This notice does that.
- **to access** your Personal Data and receive a copy.
- **to object** to all or part of the processing, including an absolute right to object to direct marketing.
- **to correction** of data that is inaccurate, out of date, incomplete or misleading.
- **to deletion** of data that is false or misleading, or that we are no longer entitled to keep.
- **to restrict** processing while a query is being resolved.
- **to data portability**: to receive the data you gave us in a commonly used electronic format.
- **to withdraw consent** at any time, where we rely on consent.
- **not to be subject to a decision based solely on automated processing** that significantly affects you. See section 11.

**How to use them.** Email [[PRIVACY_EMAIL]] from your registered address, or use Privacy settings in your Account where an option is offered. We may ask for information to confirm it is you. Someone you have authorised may make a request for you.

**How quickly we respond.** We answer access requests within 7 days; correction, deletion, restriction and objection requests within 14 days; and portability requests within 30 days. These requests are free of charge, except that the law allows a reasonable fee, not more than our cost, for a portability request. If we decline a request we will say why in writing and tell you how to complain.

## 11. Automated decisions {#automated}

The Results are produced automatically, but they are a calculation shown to you. We do not use them, or any profiling, to make decisions about you that have legal or similarly significant effects.

## 12. Marketing {#marketing}

We send product news and offers by email only if you ticked the optional box at sign-up or opt in later. Every message identifies us and has a free unsubscribe link, and you can also email [[PRIVACY_EMAIL]]. We act on an opt-out within 7 days. We do not pass your details to third parties for their marketing.

Service messages, such as verification codes, receipts and notices of changes to the Terms, are not marketing and are sent to all users.

## 13. Children {#children}

The Service is for adults. We do not knowingly collect Personal Data from anyone under 18. If you believe a child has opened an Account, tell us and we will close it and delete the data.

## 14. If something goes wrong {#breach}

If there is a breach of security that creates a real risk of harm to you, we will notify the Data Commissioner within 72 hours of becoming aware of it and will tell you in writing as soon as reasonably practicable, with what happened, what data was involved and what you can do.

## 15. Changes to this notice {#changes}

We will post any change here with a new version number and date. If a change affects what we do with your Personal Data in a significant way, we will tell you by email or in the Service before it takes effect and, where the law requires, ask for your consent again.

## 16. Questions and complaints {#complaints}

Contact [[PRIVACY_EMAIL]] first; we would like the chance to put it right. You also have the right to complain to:

Office of the Data Protection Commissioner
Website: www.odpc.go.ke
[[ODPC postal address, email and telephone: copy from odpc.go.ke on the day of publication]]
