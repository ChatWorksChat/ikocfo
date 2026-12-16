// Consent logic — pure, no browser APIs
// Wording copied from docs/legal/CONSENT.md

// Version constants defined here (not imported from content/legal/index.js)
// to keep this module pure and Node-testable without Vite.
// content/legal/index.js re-exports the same values.
export const TERMS_VERSION = '1.0';
export const PRIVACY_VERSION = '1.0';

export const PRIVACY_NOTICE_LINE =
  'Our Privacy Notice explains what we collect and why. Your bank statements are processed in your browser and are never sent to us.';

export const CORPORATE_AUTHORISED_LABEL =
  'I am authorised to accept these terms and to act for this company in using the Service.';

export const CORPORATE_AUTHORISED_ERROR = 'Authorisation is required.';

export const PHONE_HINT =
  'Optional. If you give a number we send codes by SMS through a provider in the United States. Include the country code (e.g. +254).';

export const CONSENT_BOXES = [
  {
    field: 'acceptTerms',
    required: true,
    label:
      'I am 18 or older and I agree to the [Terms and Conditions](/terms) and the [Refunds and Cancellation Policy](/refunds).',
    error:
      'You need to agree to the Terms and Conditions to create an account.',
  },
  {
    field: 'consentTransfer',
    required: true,
    label:
      'I consent to IKO CFO storing and processing my account details on servers outside Kenya (currently Sweden and Ireland, and the United States for SMS codes). I have read [what this means and the risks](/privacy#transfers).',
    error:
      'We host accounts outside Kenya and need your consent to do that. Without it we cannot create an account.',
  },
  {
    field: 'marketingOptIn',
    required: false,
    label:
      'Email me product updates and offers from IKO CFO. Optional; I can unsubscribe at any time.',
    error: '',
  },
];

/**
 * Validate consent fields. Returns object of { field: errorMessage }.
 * corporateInfo: { isCorporate: bool, authorized: bool }
 */
export function validateConsent(fields, corporateInfo) {
  const errors = {};
  for (const box of CONSENT_BOXES) {
    if (box.required && !fields[box.field]) {
      errors[box.field] = box.error;
    }
  }
  if (corporateInfo?.isCorporate && !corporateInfo?.authorized) {
    errors.authorized = CORPORATE_AUTHORISED_ERROR;
  }
  return errors;
}

/**
 * Build consent payload for API.
 */
export function buildConsentPayload(fields) {
  return {
    acceptTerms: !!fields.acceptTerms,
    consentTransfer: !!fields.consentTransfer,
    marketingOptIn: !!fields.marketingOptIn,
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
  };
}

/**
 * Check if user needs to re-consent based on version comparison.
 * Server is source of truth, but browser can show the prompt proactively.
 */
export function needsReconsent(userConsent) {
  if (!userConsent || !userConsent.termsVersion || !userConsent.privacyVersion) {
    return true;
  }
  const termsMajor = parseInt(userConsent.termsVersion.split('.')[0], 10);
  const privacyMajor = parseInt(userConsent.privacyVersion.split('.')[0], 10);
  const currentTermsMajor = parseInt(TERMS_VERSION.split('.')[0], 10);
  const currentPrivacyMajor = parseInt(PRIVACY_VERSION.split('.')[0], 10);
  return termsMajor < currentTermsMajor || privacyMajor < currentPrivacyMajor;
}
