#!/usr/bin/env node
// CI gate: fail if any docs/legal/*.md contains [[placeholder]] or DRAFT status
import { readFileSync, readdirSync } from 'fs';
import { resolve } from 'path';

const dir = resolve(import.meta.dirname, '..', 'docs', 'legal');
const files = readdirSync(dir).filter(f => f.endsWith('.md'));
let failed = false;

for (const file of files) {
  const content = readFileSync(resolve(dir, file), 'utf-8');
  const placeholders = content.match(/\[\[[^\]]+\]\]/g);
  if (placeholders) {
    console.error(`${file}: ${placeholders.length} placeholder(s) found: ${placeholders.slice(0, 3).join(', ')}${placeholders.length > 3 ? '...' : ''}`);
    failed = true;
  }
  if (/^Status:.*DRAFT/m.test(content)) {
    console.error(`${file}: still marked as DRAFT`);
    failed = true;
  }
}

if (failed) {
  console.error('\nLegal documents are not ready for publication.');
  process.exit(1);
} else {
  console.log('All legal documents pass checks.');
}
