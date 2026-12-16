import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseLegalMarkdown, parseInline } from '../../src/lib/legalMarkdown.js';

describe('parseInline', () => {
  it('parses bold', () => {
    const result = parseInline('hello **world** end');
    assert.strictEqual(result.length, 3);
    assert.strictEqual(result[1].type, 'bold');
    assert.strictEqual(result[1].text, 'world');
  });

  it('parses links', () => {
    const result = parseInline('see [Terms](/terms) here');
    assert.strictEqual(result.length, 3);
    assert.strictEqual(result[1].type, 'link');
    assert.strictEqual(result[1].href, '/terms');
  });

  it('parses code', () => {
    const result = parseInline('use `ikocfo_session` key');
    assert.strictEqual(result.length, 3);
    assert.strictEqual(result[1].type, 'code');
    assert.strictEqual(result[1].text, 'ikocfo_session');
  });

  it('returns plain text when no markup', () => {
    const result = parseInline('plain text');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].type, 'text');
  });
});

describe('parseLegalMarkdown', () => {
  const md = [
    '# Test Document',
    'Version: 2.0',
    'Effective date: 2025-01-01',
    'Status: DRAFT',
    '',
    '---',
    '',
    '## 1. First Section {#first}',
    '',
    'A paragraph with **bold** text.',
    '',
    '- item one',
    '- item two',
    '',
    '| Col A | Col B |',
    '|---|---|',
    '| cell 1 | cell 2 |',
    '',
    '> A blockquote',
    '',
    '> Drafting note: this should be stripped',
    '',
    '## 2. Second Section {#second}',
    '',
    '2.1 A numbered paragraph.',
  ].join('\n');

  const doc = parseLegalMarkdown(md);

  it('extracts title', () => {
    assert.strictEqual(doc.title, 'Test Document');
  });

  it('extracts version', () => {
    assert.strictEqual(doc.version, '2.0');
  });

  it('extracts effective date', () => {
    assert.strictEqual(doc.effectiveDate, '2025-01-01');
  });

  it('detects draft status', () => {
    assert.strictEqual(doc.isDraft, true);
  });

  it('parses sections', () => {
    assert.strictEqual(doc.sections.length, 2);
    assert.strictEqual(doc.sections[0].id, 'first');
    assert.strictEqual(doc.sections[1].id, 'second');
  });

  it('contains paragraph blocks', () => {
    const paras = doc.sections[0].blocks.filter(b => b.type === 'paragraph');
    assert.ok(paras.length > 0);
  });

  it('contains list items', () => {
    const items = doc.sections[0].blocks.filter(b => b.type === 'list-item');
    assert.strictEqual(items.length, 2);
  });

  it('contains table', () => {
    const tables = doc.sections[0].blocks.filter(b => b.type === 'table');
    assert.strictEqual(tables.length, 1);
    assert.deepStrictEqual(tables[0].headers, ['Col A', 'Col B']);
    assert.strictEqual(tables[0].rows.length, 1);
  });

  it('contains blockquote (non-drafting)', () => {
    const bqs = doc.sections[0].blocks.filter(b => b.type === 'blockquote');
    assert.strictEqual(bqs.length, 1);
    assert.strictEqual(bqs[0].text, 'A blockquote');
  });

  it('strips drafting note blockquotes', () => {
    const allBqs = doc.sections.flatMap(s => s.blocks.filter(b => b.type === 'blockquote'));
    assert.ok(allBqs.every(bq => !bq.text.startsWith('Drafting note')));
  });
});
