import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSENT_BOXES,
  validateConsent,
  buildConsentPayload,
  needsReconsent,
  PRIVACY_NOTICE_LINE,
  CORPORATE_AUTHORISED_LABEL,
  CORPORATE_AUTHORISED_ERROR,
  PHONE_HINT,
} from '../../src/lib/consent.js';

describe('CONSENT_BOXES', () => {
  it('has three boxes', () => {
    assert.strictEqual(CONSENT_BOXES.length, 3);
  });

  it('box 1 is acceptTerms (required)', () => {
    assert.strictEqual(CONSENT_BOXES[0].field, 'acceptTerms');
    assert.strictEqual(CONSENT_BOXES[0].required, true);
  });

  it('box 2 is consentTransfer (required)', () => {
    assert.strictEqual(CONSENT_BOXES[1].field, 'consentTransfer');
    assert.strictEqual(CONSENT_BOXES[1].required, true);
  });

  it('box 3 is marketingOptIn (optional)', () => {
    assert.strictEqual(CONSENT_BOXES[2].field, 'marketingOptIn');
    assert.strictEqual(CONSENT_BOXES[2].required, false);
  });

  it('exports label constants', () => {
    assert.ok(PRIVACY_NOTICE_LINE.includes('Privacy Notice'));
    assert.ok(CORPORATE_AUTHORISED_LABEL.includes('authorised'));
    assert.strictEqual(CORPORATE_AUTHORISED_ERROR, 'Authorisation is required.');
    assert.ok(PHONE_HINT.includes('country code'));
  });
});

describe('validateConsent', () => {
  it('returns errors when both required boxes are unchecked', () => {
    const errors = validateConsent({ acceptTerms: false, consentTransfer: false });
    assert.ok(errors.acceptTerms);
    assert.ok(errors.consentTransfer);
  });

  it('returns no errors when required boxes are checked', () => {
    const errors = validateConsent({ acceptTerms: true, consentTransfer: true });
    assert.strictEqual(Object.keys(errors).length, 0);
  });

  it('does not require marketingOptIn', () => {
    const errors = validateConsent({ acceptTerms: true, consentTransfer: true, marketingOptIn: false });
    assert.strictEqual(errors.marketingOptIn, undefined);
  });

  it('validates corporate authorization when isCorporate', () => {
    const errors = validateConsent(
      { acceptTerms: true, consentTransfer: true },
      { isCorporate: true, authorized: false },
    );
    assert.strictEqual(errors.authorized, CORPORATE_AUTHORISED_ERROR);
  });

  it('passes corporate authorization when checked', () => {
    const errors = validateConsent(
      { acceptTerms: true, consentTransfer: true },
      { isCorporate: true, authorized: true },
    );
    assert.strictEqual(errors.authorized, undefined);
  });
});

describe('buildConsentPayload', () => {
  it('includes version constants', () => {
    const payload = buildConsentPayload({ acceptTerms: true, consentTransfer: true, marketingOptIn: false });
    assert.strictEqual(payload.termsVersion, '1.0');
    assert.strictEqual(payload.privacyVersion, '1.0');
    assert.strictEqual(payload.acceptTerms, true);
    assert.strictEqual(payload.consentTransfer, true);
    assert.strictEqual(payload.marketingOptIn, false);
  });

  it('coerces marketingOptIn to boolean', () => {
    const payload = buildConsentPayload({ acceptTerms: true, consentTransfer: true, marketingOptIn: undefined });
    assert.strictEqual(payload.marketingOptIn, false);
  });
});

describe('needsReconsent', () => {
  it('returns true when userConsent is null', () => {
    assert.strictEqual(needsReconsent(null), true);
  });

  it('returns true when userConsent is empty', () => {
    assert.strictEqual(needsReconsent({}), true);
  });

  it('returns false when versions match', () => {
    assert.strictEqual(needsReconsent({ termsVersion: '1.0', privacyVersion: '1.0' }), false);
  });

  it('returns false for minor version ahead', () => {
    assert.strictEqual(needsReconsent({ termsVersion: '1.1', privacyVersion: '1.0' }), false);
  });

  it('returns true when terms version is behind', () => {
    assert.strictEqual(needsReconsent({ termsVersion: '0.9', privacyVersion: '1.0' }), true);
  });
});
