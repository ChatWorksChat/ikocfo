import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseLegalMarkdown } from '../../src/lib/legalMarkdown.js';
import { TERMS_VERSION, PRIVACY_VERSION } from '../../src/lib/consent.js';

const LEGAL_DIR = resolve(import.meta.dirname, '..', '..', 'docs', 'legal');
const REFUNDS_VERSION = '1.0';

const termsParsed = parseLegalMarkdown(readFileSync(resolve(LEGAL_DIR, 'TERMS.md'), 'utf-8'));
const privacyParsed = parseLegalMarkdown(readFileSync(resolve(LEGAL_DIR, 'PRIVACY.md'), 'utf-8'));
const refundsParsed = parseLegalMarkdown(readFileSync(resolve(LEGAL_DIR, 'REFUNDS.md'), 'utf-8'));

describe('legal version constants', () => {
  it('TERMS_VERSION is a non-empty string', () => {
    assert.equal(typeof TERMS_VERSION, 'string');
    assert.ok(TERMS_VERSION.length > 0);
  });

  it('PRIVACY_VERSION is a non-empty string', () => {
    assert.equal(typeof PRIVACY_VERSION, 'string');
    assert.ok(PRIVACY_VERSION.length > 0);
  });

  it('REFUNDS_VERSION is a non-empty string', () => {
    assert.equal(typeof REFUNDS_VERSION, 'string');
    assert.ok(REFUNDS_VERSION.length > 0);
  });

  it('content module versions match the parsed document versions', () => {
    assert.equal(termsParsed.version, TERMS_VERSION);
    assert.equal(privacyParsed.version, PRIVACY_VERSION);
    assert.equal(refundsParsed.version, REFUNDS_VERSION);
  });
});

describe('parsed legal documents', () => {
  it('Terms has a title', () => {
    assert.ok(termsParsed.title.includes('Terms'));
  });

  it('Privacy has a title', () => {
    assert.ok(privacyParsed.title.includes('Privacy'));
  });

  it('Refunds has a title', () => {
    assert.ok(refundsParsed.title.includes('Refund'));
  });

  it('Terms has sections', () => {
    assert.ok(termsParsed.sections.length > 0);
  });

  it('Privacy has sections', () => {
    assert.ok(privacyParsed.sections.length > 0);
  });

  it('Refunds has sections', () => {
    assert.ok(refundsParsed.sections.length > 0);
  });
});
