// Column auto-detection heuristics for bank statements
import { parseNumeric } from './formatters.js';

// PATTERNS iteration order matters: each type claims the first matching header,
// so more-specific types (serialNo, reference, chequeNo, transactionCode) are
// checked BEFORE the broader types (description, debit, credit) they could
// otherwise be confused with.  'amount' comes after debit/credit so explicit
// DR/CR columns get priority over a single signed-amount column.
const PATTERNS = {
  serialNo: [
    /^s\.?\/?no\.?$/i, /^serial/i, /^#$/, /^no\.?$/i, /^row\s*no/i,
    /^seq(uence)?/i, /^line\s*no/i, /^sl\.?\s*no/i, /^entry\s*no/i,
  ],
  date: [
    /^date$/i, /posting\s*date/i, /post(ed)?\s*date/i, /trans(action)?\s*date/i,
    /^dt$/i, /^txn\s*date$/i, /^op\.?\s*date$/i, /^booking\s*date/i,
    /^entry\s*date/i, /^post(ed)?\s*dt/i,
  ],
  valueDate: [
    /^value$/i, /value\s*date/i, /^val\.?\s*date/i, /^val\.?\s*dt$/i,
    /^effective\s*date/i, /^val$/i,
  ],
  reference: [
    /^ref\s*\.?\s*no/i, /^reference\s*\.?\s*no/i, /^reference\s*\.?\s*#/i,
    /^trans(action)?\s*ref/i, /^receipt\s*no/i, /^voucher/i,
    /^doc(ument)?\s*\.?\s*no/i, /^slip\s*no/i, /^reference$/i, /^ref$/i,
  ],
  chequeNo: [
    /^che?que?\s*\.?\s*no/i, /^chq/i, /^instrument/i, /^instr\s*\.?\s*no/i,
    /^cheque$/i,
  ],
  transactionCode: [
    /^(txn?|transaction)\s*(type|code)/i, /^type$/i, /^code$/i,
    /^dr[\s/]*cr$/i, /^(debit|credit)\s*ind/i, /^channel$/i,
  ],
  description: [
    /^desc/i, /narrative/i, /particulars/i, /details/i, /^narration$/i,
    /^payment\s*details/i, /^beneficiary/i, /^payee/i,
  ],
  debit: [
    /^debit/i, /^dr$/i, /^dr\s+amount/i, /^amount\s*\(?dr\)?/i,
    /^dr\.?\s*amt/i, /withdrawal/i, /^debit\s*amount/i, /^amount\s*debit/i,
    /^money\s*out/i, /^payments?$/i,
  ],
  credit: [
    /^credits?$/i, /^cr$/i, /^cr\s+amount/i, /^amount\s*\(?cr\)?/i,
    /^cr\.?\s*amt/i, /deposits?/i, /^credit\s*amount/i, /^amount\s*credit/i,
    /^money\s*in/i, /^receipts?$/i,
  ],
  amount: [
    /^amount$/i, /^(txn?|transaction)\s*amount/i, /^amt$/i,
    /^amount\s*\([A-Z]{2,4}\)$/i,
  ],
  balance: [
    /balance/i, /running\s*bal/i, /^bal$/i, /closing\s*bal/i,
    /^book\s*bal/i, /^available\s*bal/i, /^ledger\s*bal/i,
    /^clear(ed)?\s*bal/i,
  ],
  interest: [/interest/i, /^int\s*charged/i, /int\.\s*charged/i],
  fees: [
    /^fees?$/i, /^charges?$/i, /commission/i, /ledger\s*fee/i,
    /service\s*charge/i, /^bank\s*charge/i, /^excise/i,
  ],
};

export function autoDetectColumns(headers) {
  const mapping = {};
  const used = new Set();

  // For each column type, try to match a header
  for (const [type, patterns] of Object.entries(PATTERNS)) {
    for (const header of headers) {
      if (used.has(header)) continue;
      const normalized = header.trim();
      for (const pattern of patterns) {
        if (pattern.test(normalized)) {
          mapping[header] = type;
          used.add(header);
          break;
        }
      }
      if (mapping[header]) break;
    }
  }

  // Mark remaining as 'ignore'
  for (const header of headers) {
    if (!mapping[header]) {
      mapping[header] = 'ignore';
    }
  }

  return mapping;
}

export function applyMapping(rows, columnMapping) {
  // Informational-only types — pass through but don't affect calculation
  const INFO_TYPES = new Set(['serialNo', 'reference', 'chequeNo', 'transactionCode']);

  return rows.map(row => {
    const mapped = {};
    for (const [originalCol, type] of Object.entries(columnMapping)) {
      if (type === 'ignore' || INFO_TYPES.has(type)) continue;
      if (type === 'amount') {
        // Single signed-amount column: negative = debit, positive = credit.
        // Only populate if explicit debit/credit columns are not already mapped.
        const val = parseNumeric(row[originalCol]);
        if (val < 0 && !mapped.debit) {
          mapped.debit = String(Math.abs(val));
        } else if (val > 0 && !mapped.credit) {
          mapped.credit = String(val);
        }
        continue;
      }
      mapped[type] = row[originalCol];
    }
    return mapped;
  });
}

export function validateMapping(columnMapping) {
  const types = Object.values(columnMapping);
  const errors = [];

  if (!types.includes('date')) {
    errors.push('A Date column must be mapped.');
  }
  if (!types.includes('balance') && !types.includes('debit') && !types.includes('credit')) {
    errors.push('At least a Balance, Debit, or Credit column must be mapped.');
  }

  return { valid: errors.length === 0, errors };
}

// --- Transaction Classification ---

// Match account-prefixed interest entries like "1234567:Int.Coll:..."
// Use relaxed pattern (Int\.C) because PDF text wrapping can truncate the
// description mid-word (e.g., "00504164746350:Int.C" when "oll:..." wraps).
const INTEREST_PATTERN = /(\d+):Int\.C/i;
const GENERIC_INTEREST_PATTERNS = [
  /\binterest\s*charged\b/i,
  /\bod\s*interest\b/i,
  /\boverdraft\s*interest\b/i,
  /\bint(erest)?\s*debit\b/i,
  /\bdebit(or)?\s*interest/i,
  /\binterest\s*on\s*(od|overdraft|overdrawn)/i,
  /\bint\s*charg(ed|e|es)\b/i,
  /\binterest\s*applied\b/i,
  /\baccrue?d?\s*interest\b/i,
  /\bfinance\s*charge/i,
];
const FEE_PATTERNS = [
  /ledger\s*fee/i,
  /excise\s*duty/i,
  /excise\s*tax/i,
  /commitment\s*fee/i,
  /commitment\s*commission/i,
  /standing\s*instruction/i,
  /swift\s*charges?/i,
  /service\s*charge/i,
  /commission/i,
  /arrangement\s*fee/i,
  /facility\s*fee/i,
  /acct?\s*maintenance/i,
  /account\s*maintenance/i,
  /inward\s*eft.*fees/i,
  /transaction\s*fee/i,
  /appraisal\s*fee/i,
  /insurance\s*premium/i,
  /stamp\s*duty/i,
];
const LOAN_RECOVERY_PATTERN = /\d+:Loan\s*Recovery:/i;

/**
 * Classify transactions by analyzing descriptions to identify:
 * - overdraft_interest: interest charged on the primary OD account
 * - other_facility_interest: interest for other credit facilities
 * - fee: bank fees (ledger fee, commitment fee, excise duty, etc.)
 * - loan_recovery: loan repayment entries
 * - regular: normal debits/credits
 *
 * The primary OD account is auto-detected as the shortest account number
 * found in Int.Coll entries (typically the main current account).
 */
export function classifyTransactions(transactions) {
  // First pass: collect account numbers from Int.Coll entries
  // Check full row text to handle PDF misalignment
  const interestAccounts = {};
  for (const tx of transactions) {
    const desc = (tx.description || '').trim();
    const fullText = Object.values(tx).filter(v => typeof v === 'string').join(' ');
    const match = desc.match(INTEREST_PATTERN) || fullText.match(INTEREST_PATTERN);
    if (match) {
      const acctNum = match[1];
      interestAccounts[acctNum] = (interestAccounts[acctNum] || 0) + 1;
    }
  }

  // Determine primary OD account: shortest account number
  let primaryAccount = null;
  const acctNums = Object.keys(interestAccounts);
  if (acctNums.length === 1) {
    primaryAccount = acctNums[0];
  } else if (acctNums.length > 1) {
    primaryAccount = acctNums.sort((a, b) => a.length - b.length)[0];
  }

  // Check if any Int.Coll-style entries were found — if not, use generic patterns
  const hasAccountPrefixed = acctNums.length > 0;

  // Second pass: classify each transaction
  // PDF parsing can misalign text across columns, so also check all column values
  // joined, and a cleaned version with dates/numbers stripped for split keywords.
  return transactions.map(tx => {
    const desc = (tx.description || '').trim();
    const fullText = Object.values(tx).filter(v => typeof v === 'string').join(' ');
    const cleanedText = fullText.replace(/\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/g, ' ')
      .replace(/[\d,]+\.\d+/g, ' ').replace(/\s+/g, ' ').trim();
    let classification = 'regular';

    const intMatch = desc.match(INTEREST_PATTERN) || fullText.match(INTEREST_PATTERN) || cleanedText.match(INTEREST_PATTERN);
    if (intMatch) {
      classification = intMatch[1] === primaryAccount
        ? 'overdraft_interest'
        : 'other_facility_interest';
    } else if (!hasAccountPrefixed) {
      // No Int.Coll entries found — try generic interest patterns
      for (const pattern of GENERIC_INTEREST_PATTERNS) {
        if (pattern.test(desc) || pattern.test(fullText) || pattern.test(cleanedText)) {
          classification = 'overdraft_interest';
          break;
        }
      }
    }

    if (classification === 'regular' && (LOAN_RECOVERY_PATTERN.test(desc) || LOAN_RECOVERY_PATTERN.test(fullText))) {
      classification = 'loan_recovery';
    }

    if (classification === 'regular') {
      for (const pattern of FEE_PATTERNS) {
        if (pattern.test(desc) || pattern.test(fullText) || pattern.test(cleanedText)) {
          classification = 'fee';
          break;
        }
      }
    }

    return { ...tx, classification, primaryAccount };
  });
}

/**
 * Detect bank name from statement content by checking descriptions
 * against known bank aliases.
 */
export function detectBank(rows, headers, bankRates) {
  // Check all text content (headers + first 50 rows of descriptions)
  const textPool = [...headers];
  const descKey = Object.keys(rows[0] || {}).find(k =>
    /desc|narrative|particulars|details/i.test(k)
  );
  if (descKey) {
    for (const row of rows.slice(0, 50)) {
      if (row[descKey]) textPool.push(String(row[descKey]));
    }
  }
  // Also check all header-row values
  for (const row of rows.slice(0, 5)) {
    for (const val of Object.values(row)) {
      if (val) textPool.push(String(val));
    }
  }

  const combined = textPool.join(' ').toUpperCase();

  for (const bank of bankRates) {
    for (const alias of bank.aliases) {
      if (combined.includes(alias.toUpperCase())) {
        return bank;
      }
    }
  }
  return null;
}

// --- Template-aware classification ---

/**
 * Classify transactions using a bank template's interest/fee patterns
 * instead of (or in addition to) the default regex-based classification.
 *
 * Falls back to the default classifyTransactions() if no template is provided.
 */
export function classifyWithTemplate(transactions, template) {
  if (!template) return classifyTransactions(transactions);

  const interestPatterns = template.interestPatterns || [];
  const feePatterns = template.feePatterns || [];

  // If the template uses the default account-prefixed regex, fall back to default
  const usesDefaultRegex = interestPatterns.length > 0 &&
    interestPatterns.every(p => p.regex && p.classification === 'account_prefixed');
  if (usesDefaultRegex) {
    // Use default classification but add template fee patterns
    const classified = classifyTransactions(transactions);
    if (feePatterns.length > 0) {
      return classified.map(tx => {
        if (tx.classification === 'regular') {
          const desc = (tx.description || '').toUpperCase();
          const fullText = Object.values(tx).filter(v => typeof v === 'string').join(' ').toUpperCase();
          for (const feeKey of feePatterns) {
            const fk = feeKey.toUpperCase();
            if (desc.includes(fk) || fullText.includes(fk)) {
              return { ...tx, classification: 'fee' };
            }
          }
        }
        return tx;
      });
    }
    return classified;
  }

  // Template uses keyword-based matching (e.g., BOA)
  // PDF parsing can misalign text across columns (e.g., "DEBITOR" ends up in the
  // date column while "INTERESTS" is in description). Check ALL column values
  // joined together, and also a cleaned version with dates/numbers stripped so that
  // keywords split across columns (like "DEBITOR {date} INTERESTS") can be matched.
  return transactions.map(tx => {
    const desc = (tx.description || '').toUpperCase();
    const fullText = Object.values(tx).filter(v => typeof v === 'string').join(' ').toUpperCase();
    // Strip dates and numbers so "DEBITOR 30/09/26 INTERESTS" becomes "DEBITOR INTERESTS"
    const cleanedText = fullText.replace(/\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/g, ' ')
      .replace(/[\d,]+\.\d+/g, ' ').replace(/\s+/g, ' ').trim();
    let classification = 'regular';

    // Check interest patterns (keyword-based) against description, full text, and cleaned text
    for (const pattern of interestPatterns) {
      if (pattern.keyword) {
        const kw = pattern.keyword.toUpperCase();
        if (desc.includes(kw) || fullText.includes(kw) || cleanedText.includes(kw)) {
          classification = pattern.classification || 'overdraft_interest';
          break;
        }
      }
      if (pattern.regex) {
        const re = new RegExp(pattern.regex, 'i');
        if (re.test(desc) || re.test(fullText) || re.test(cleanedText)) {
          classification = pattern.classification || 'overdraft_interest';
          break;
        }
      }
    }

    // Check fee patterns against full row text and cleaned text
    if (classification === 'regular') {
      for (const feeKey of feePatterns) {
        const fk = feeKey.toUpperCase();
        if (desc.includes(fk) || fullText.includes(fk) || cleanedText.includes(fk)) {
          classification = 'fee';
          break;
        }
      }
    }

    // Check loan recovery (always use default pattern)
    if (classification === 'regular' && LOAN_RECOVERY_PATTERN.test(tx.description || '')) {
      classification = 'loan_recovery';
    }

    return { ...tx, classification, primaryAccount: null };
  });
}

/**
 * Detect which bank template matches the uploaded statement.
 * Checks preamble rows and headers against template aliases and column headers.
 *
 * @param {Array} rawRows - All raw rows from the parsed file
 * @param {number} headerRowIdx - Index of the detected header row
 * @param {Array} templates - Array of bank template objects
 * @returns {Object|null} Matching template or null
 */
export function detectBankFromTemplate(rawRows, headerRowIdx, templates) {
  if (!templates || templates.length === 0) return null;

  // Build a text pool from ALL rows — some banks (e.g., I&M) place their name
  // in footer/additional-info sections below the transaction data.
  const headerRow = rawRows[headerRowIdx] || [];
  const headerTexts = headerRow.map(cell => String(cell || '').trim());

  const combinedText = rawRows
    .map(row => row.map(cell => String(cell || '')).join(' '))
    .join(' ')
    .toUpperCase();

  let bestMatch = null;
  let bestScore = 0;

  for (const template of templates) {
    let score = 0;

    // Check alias matches in combined text
    const aliases = template.aliases || [];
    for (const alias of aliases) {
      if (combinedText.includes(alias.toUpperCase())) {
        score += 10;
        break;
      }
    }

    // Check column header overlap
    const templateHeaders = template.columnHeaders || [];
    if (templateHeaders.length > 0) {
      let headerMatches = 0;
      for (const tplHeader of templateHeaders) {
        const tplUpper = tplHeader.toUpperCase().trim();
        for (const hdr of headerTexts) {
          if (hdr.toUpperCase().trim() === tplUpper) {
            headerMatches++;
            break;
          }
        }
      }
      // Score based on fraction of template headers matched
      if (headerMatches >= 3) {
        score += headerMatches * 3;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = template;
    }
  }

  // Require a minimum confidence score (at least alias match or 3+ header matches)
  return bestScore >= 9 ? bestMatch : null;
}
