// Pure markdown-to-block-list parser for legal documents
// No browser APIs — safe for Node testing

/**
 * Parse inline markdown: **bold**, `code`, [text](url)
 * Returns array of { type, text, href? } segments.
 */
export function parseInline(text) {
  const segments = [];
  const re = /(\*\*(.+?)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      segments.push({ type: 'text', text: text.slice(last, m.index) });
    }
    if (m[1]) segments.push({ type: 'bold', text: m[2] });
    else if (m[3]) segments.push({ type: 'code', text: m[4] });
    else if (m[5]) segments.push({ type: 'link', text: m[6], href: m[7] });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    segments.push({ type: 'text', text: text.slice(last) });
  }
  return segments;
}

/**
 * Parse a legal markdown document into structured blocks.
 * Returns { title, version, effectiveDate, isDraft, sections[] }
 * Each section: { id, heading, level, blocks[] }
 * Each block: { type: 'paragraph'|'list'|'table'|'blockquote'|'hr', ... }
 */
export function parseLegalMarkdown(md) {
  const lines = md.split('\n');
  let title = '';
  let version = '';
  let effectiveDate = '';
  let isDraft = false;
  const sections = [];
  let currentSection = null;
  let inBlockquote = false;
  let blockquoteLines = [];
  let inTable = false;
  let tableRows = [];
  let tableHeaders = [];

  function flushBlockquote() {
    if (!blockquoteLines.length) return;
    const text = blockquoteLines.join('\n');
    // Skip "Drafting note" blockquotes
    if (!/^Drafting note/i.test(text)) {
      const target = currentSection || { blocks: [] };
      target.blocks.push({ type: 'blockquote', text });
    }
    blockquoteLines = [];
    inBlockquote = false;
  }

  function flushTable() {
    if (!tableRows.length) return;
    const target = currentSection || { blocks: [] };
    target.blocks.push({ type: 'table', headers: tableHeaders, rows: tableRows });
    tableRows = [];
    tableHeaders = [];
    inTable = false;
  }

  function addBlock(block) {
    if (currentSection) {
      currentSection.blocks.push(block);
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Top-level metadata
    if (!title && /^# /.test(trimmed)) {
      title = trimmed.replace(/^# /, '');
      continue;
    }

    const versionMatch = trimmed.match(/^Version:\s*(.+)/);
    if (versionMatch && !version) {
      version = versionMatch[1].trim();
      continue;
    }

    const dateMatch = trimmed.match(/^Effective date:\s*(.+)/);
    if (dateMatch && !effectiveDate) {
      effectiveDate = dateMatch[1].trim();
      continue;
    }

    if (/^Status:.*DRAFT/i.test(trimmed)) {
      isDraft = true;
      continue;
    }

    // HR
    if (/^---\s*$/.test(trimmed)) {
      flushBlockquote();
      flushTable();
      addBlock({ type: 'hr' });
      continue;
    }

    // Section heading ## with optional {#id}
    const h2Match = trimmed.match(/^## (.+?)(?:\s*\{#([^}]+)\})?\s*$/);
    if (h2Match) {
      flushBlockquote();
      flushTable();
      const heading = h2Match[1].trim();
      const id = h2Match[2] || heading.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      currentSection = { id, heading, level: 2, blocks: [] };
      sections.push(currentSection);
      continue;
    }

    // Blockquote
    if (/^> /.test(trimmed) || (inBlockquote && trimmed.startsWith('>'))) {
      flushTable();
      inBlockquote = true;
      blockquoteLines.push(trimmed.replace(/^>\s?/, ''));
      continue;
    }
    if (inBlockquote && trimmed === '') {
      flushBlockquote();
      continue;
    }
    if (inBlockquote) {
      flushBlockquote();
    }

    // Table
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.split('|').slice(1, -1).map(c => c.trim());
      // Separator row
      if (cells.every(c => /^-+$/.test(c) || /^:?-+:?$/.test(c))) {
        continue;
      }
      if (!inTable) {
        inTable = true;
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    }
    if (inTable) {
      flushTable();
    }

    // List item
    if (/^[-*] /.test(trimmed) || /^\([a-z]\) /.test(trimmed) || /^\d+\.\d+ /.test(trimmed)) {
      addBlock({ type: 'list-item', text: trimmed.replace(/^[-*] /, '') });
      continue;
    }

    // Empty line
    if (trimmed === '') continue;

    // Paragraph
    addBlock({ type: 'paragraph', text: trimmed });
  }

  flushBlockquote();
  flushTable();

  return { title, version, effectiveDate, isDraft, sections };
}
