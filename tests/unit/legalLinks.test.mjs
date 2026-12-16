import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const LEGAL_DIR = resolve(import.meta.dirname, '..', '..', 'docs', 'legal');
const VALID_ROUTES = ['/terms', '/privacy', '/refunds'];

function readLegal(name) {
  return readFileSync(resolve(LEGAL_DIR, name), 'utf-8');
}

describe('legal document internal links', () => {
  const docs = [
    { name: 'TERMS.md', content: readLegal('TERMS.md') },
    { name: 'PRIVACY.md', content: readLegal('PRIVACY.md') },
    { name: 'REFUNDS.md', content: readLegal('REFUNDS.md') },
    { name: 'CONSENT.md', content: readLegal('CONSENT.md') },
  ];

  for (const doc of docs) {
    it(doc.name + ': all internal links point to valid routes or anchors', () => {
      const linkRe = /\[([^\]]+)\]\((\/[^)]+)\)/g;
      let match;
      while ((match = linkRe.exec(doc.content)) !== null) {
        const href = match[2];
        const route = href.split('#')[0];
        assert.ok(
          VALID_ROUTES.includes(route),
          doc.name + ': link "' + match[1] + '" points to ' + href + ', route ' + route + ' not in ' + VALID_ROUTES.join(', '),
        );
      }
    });
  }
});

describe('consent wording links', () => {
  it('CONSENT.md box labels link to /terms, /refunds, /privacy', () => {
    const content = readLegal('CONSENT.md');
    assert.ok(content.includes('[Terms and Conditions](/terms)'));
    assert.ok(content.includes('[Refunds and Cancellation Policy](/refunds)'));
    assert.ok(content.includes('[what this means and the risks](/privacy#transfers)'));
  });
});
