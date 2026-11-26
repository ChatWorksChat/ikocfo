import { useState, useEffect, useMemo } from 'react';
import { autoDetectColumns, detectBank, applyMapping, classifyTransactions, classifyWithTemplate, detectBankFromTemplate } from '../lib/statementMapper.js';
import { COLUMN_TYPES, CURRENCIES, KENYA_BANKS } from '../lib/constants.js';
import { fetchBankRates, addBankRate, fetchBankTemplates, saveBankTemplate } from '../lib/auth.js';
import { parseDate, parseNumeric } from '../lib/formatters.js';
import { detectBankInterestCharged } from '../lib/dailyInterestCalculator.js';

export default function StatementPreview({ parsedData, onConfirm }) {
  const { rawRows: originalRawRows, headerRowIndex: initialHeaderRow } = parsedData;

  const [headerRowIdx, setHeaderRowIdx] = useState(initialHeaderRow);
  const [columnMapping, setColumnMapping] = useState({});
  const [nominalRate, setNominalRate] = useState('');
  const [overdraftLimit, setOverdraftLimit] = useState('');
  const [currency, setCurrency] = useState('KES');
  const [detectedBank, setDetectedBank] = useState(null);
  const [selectedBank, setSelectedBank] = useState('');
  const [bankRates, setBankRates] = useState([]);
  const [bankTemplates, setBankTemplates] = useState([]);
  const [matchedTemplate, setMatchedTemplate] = useState(null);
  const [error, setError] = useState('');

  // New fields for daily interest calculation
  const [openingBalance, setOpeningBalance] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [bankInterestCharged, setBankInterestCharged] = useState('');
  const [autoDetectedInterest, setAutoDetectedInterest] = useState(false);
  const [autoDetectedBalance, setAutoDetectedBalance] = useState(false);
  const [balanceWarning, setBalanceWarning] = useState('');

  // Multi-month support: when statement spans multiple months, let user pick which month
  const [availableMonths, setAvailableMonths] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState('');

  // Apply template-based transformations to raw rows:
  // - Reverse rows for reverse_chronological templates
  // - Filter out multiPageRepeatRow duplicates
  // - Filter out closingMarkers rows
  const rawRows = useMemo(() => {
    if (!matchedTemplate) return originalRawRows;

    const hIdx = initialHeaderRow;
    const preamble = originalRawRows.slice(0, hIdx + 1);
    let dataRows = originalRawRows.slice(hIdx + 1);

    // Reverse data rows if template says reverse_chronological
    if (matchedTemplate.transactionOrder === 'reverse_chronological') {
      dataRows = [...dataRows].reverse();
    }

    // Filter out multiPageRepeatRow duplicates (keep only first occurrence)
    if (matchedTemplate.multiPageRepeatRow) {
      const marker = matchedTemplate.multiPageRepeatRow.toUpperCase();
      let seen = false;
      dataRows = dataRows.filter(row => {
        const rowText = row.map(c => String(c || '')).join(' ').toUpperCase();
        if (rowText.includes(marker)) {
          if (seen) return false; // Remove duplicate
          seen = true;
        }
        return true;
      });
    }

    // Filter out closingMarkers rows
    const closingMarkers = matchedTemplate.closingMarkers || [];
    if (closingMarkers.length > 0) {
      const markersUpper = closingMarkers.map(m => m.toUpperCase());
      dataRows = dataRows.filter(row => {
        const rowText = row.map(c => String(c || '')).join(' ').toUpperCase();
        return !markersUpper.some(marker => rowText.includes(marker));
      });
    }

    return [...preamble, ...dataRows];
  }, [originalRawRows, matchedTemplate, initialHeaderRow]);

  // Derive headers and data rows from rawRows + headerRowIdx
  const { headers, rows } = useMemo(() => {
    const headerCells = rawRows[headerRowIdx] || [];
    const h = headerCells.map((cell, i) => {
      const text = String(cell || '').trim();
      return text || `Column ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}`;
    });

    const dataRows = rawRows.slice(headerRowIdx + 1).map(row => {
      const obj = {};
      h.forEach((header, i) => {
        obj[header] = row[i] != null ? String(row[i]).trim() : '';
      });
      return obj;
    });

    // Filter out fully empty rows
    const nonEmpty = dataRows.filter(row =>
      Object.values(row).some(v => v !== '')
    );

    return { headers: h, rows: nonEmpty };
  }, [rawRows, headerRowIdx]);

  // Fetch bank rates and templates from API on mount
  useEffect(() => {
    fetchBankRates().then(res => {
      if (res.success) setBankRates(res.rates);
    });
    fetchBankTemplates().then(res => {
      if (res.success) setBankTemplates(res.templates);
    });
  }, []);

  // Template detection: run once when templates are loaded
  useEffect(() => {
    if (bankTemplates.length > 0 && !matchedTemplate) {
      const template = detectBankFromTemplate(originalRawRows, initialHeaderRow, bankTemplates);
      if (template) {
        setMatchedTemplate(template);
        if (template.currency) setCurrency(template.currency);
      }
    }
  }, [bankTemplates, originalRawRows, initialHeaderRow]);

  // Re-run auto-detection whenever headers or bankRates change
  useEffect(() => {
    // If a template matched, apply its column mapping instead of auto-detect
    if (matchedTemplate && matchedTemplate.columnMapping) {
      const tplMapping = matchedTemplate.columnMapping;
      // Build mapping from current headers to template types
      const mapping = {};
      for (const h of headers) {
        if (tplMapping[h]) {
          mapping[h] = tplMapping[h];
        }
      }
      // Fill any unmapped headers with auto-detect fallback
      const autoMapping = autoDetectColumns(headers);
      for (const h of headers) {
        if (!mapping[h]) {
          mapping[h] = autoMapping[h] || 'ignore';
        }
      }
      setColumnMapping(mapping);
    } else {
      setColumnMapping(autoDetectColumns(headers));
    }

    if (bankRates.length > 0) {
      const bank = detectBank(rows, headers, bankRates);
      if (bank) {
        setDetectedBank(bank);
        setSelectedBank(bank.id);
        setNominalRate(String(bank.odAPR));
        if (bank.currency) setCurrency(bank.currency);
      } else {
        setDetectedBank(null);
      }
    }
  }, [headers, rows, bankRates, matchedTemplate]);

  // Auto-detect period dates, bank interest charged, opening balance when mapping changes
  useEffect(() => {
    const mapping = columnMapping;
    if (!mapping || Object.keys(mapping).length === 0) return;

    const fmt = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    // --- Period dates ---
    // Strategy: (1) scan preamble for explicit period info, (2) fall back to date range from data rows
    const dateCol = Object.entries(mapping).find(([, t]) => t === 'date')?.[0];
    const valueDateCol = Object.entries(mapping).find(([, t]) => t === 'valueDate')?.[0];

    // Period actually in force for this detection pass (entered by the user, or detected below).
    // Needed so the bank-interest detection only counts the interest debit for THIS period.
    let effectiveStart = periodStart ? parseDate(periodStart) : null;
    let effectiveEnd = periodEnd ? parseDate(periodEnd) : null;

    if (!periodStart || !periodEnd) {
      let detectedStart = null;
      let detectedEnd = null;

      // (1) Scan preamble for explicit period/date range text
      const preamble = rawRows.slice(0, headerRowIdx);
      const periodPatterns = [
        /(?:period|statement)\s*(?:of|from|:)\s*/i,
        /(?:from|start)\s*(?:date)?\s*:?\s*/i,
        /(?:end|to)\s*(?:date)?\s*:?\s*/i,
        /(?:date)\s*(?:from)\s*:?\s*/i,
        /\bperiod\s+of\b/i,
      ];
      const dateExtractPattern = /(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4}|\d{4}[/\-\.]\d{1,2}[/\-\.]\d{1,2}|\d{1,2}[\s\-]*[A-Za-z]{3,9}[\s\-]*\d{2,4})/g;

      for (const row of preamble) {
        const rowText = row.map(c => String(c || '')).join(' ');
        const isRelevant = periodPatterns.some(p => p.test(rowText)) ||
          /statement.*period/i.test(rowText);
        if (isRelevant) {
          // Extract all date-like strings from this row
          const dateMatches = rowText.match(dateExtractPattern);
          if (dateMatches && dateMatches.length >= 2) {
            const d1 = parseDate(dateMatches[0]);
            const d2 = parseDate(dateMatches[dateMatches.length - 1]);
            if (d1 && d2) {
              detectedStart = d1 < d2 ? d1 : d2;
              detectedEnd = d1 < d2 ? d2 : d1;
              break;
            }
          } else if (dateMatches && dateMatches.length === 1) {
            // Single date — check for "to" or "end" on a nearby row
            const d = parseDate(dateMatches[0]);
            if (d) {
              if (/\b(from|start)\b/i.test(rowText)) detectedStart = d;
              else if (/\b(to|end|through)\b/i.test(rowText)) detectedEnd = d;
            }
          }
        }
      }

      // (2) Fall back to transaction date range
      if (!detectedStart || !detectedEnd) {
        // Use POSTING dates only. Value dates run past the statement period
        // (a cheque banked on the last day is value-dated days later, month-end
        // interest is value-dated the 1st of next month); using them stretches
        // the period and adds whole days of interest. Fall back to value dates
        // only when the statement has no posting-date column.
        const allDates = [];
        for (const r of rows) {
          if (dateCol) { const d = parseDate(r[dateCol]); if (d) allDates.push(d); }
        }
        if (allDates.length === 0 && valueDateCol) {
          for (const r of rows) { const d = parseDate(r[valueDateCol]); if (d) allDates.push(d); }
        }
        allDates.sort((a, b) => a - b);
        if (allDates.length > 0) {
          if (!detectedStart) detectedStart = allDates[0];
          if (!detectedEnd) detectedEnd = allDates[allDates.length - 1];
        }
      }

      // Check if detected range spans multiple calendar months
      if (detectedStart && detectedEnd) {
        const months = [];
        const cursor = new Date(detectedStart.getFullYear(), detectedStart.getMonth(), 1);
        const endMonth = new Date(detectedEnd.getFullYear(), detectedEnd.getMonth(), 1);
        while (cursor <= endMonth) {
          months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
          cursor.setMonth(cursor.getMonth() + 1);
        }

        if (months.length > 1 && !periodStart && !periodEnd) {
          setAvailableMonths(months);
          // Default to last complete month in the range
          const lastDayOfEndMonth = new Date(detectedEnd.getFullYear(), detectedEnd.getMonth() + 1, 0).getDate();
          const endMonthIsComplete = detectedEnd.getDate() >= lastDayOfEndMonth - 1;
          const defaultMonth = endMonthIsComplete ? months[months.length - 1] : months[months.length - 2] || months[months.length - 1];
          setSelectedMonth(defaultMonth);

          // Narrow period to the default month
          const [y, m] = defaultMonth.split('-').map(Number);
          const monthStart = `${y}-${String(m).padStart(2, '0')}-01`;
          const lastDay = new Date(y, m, 0).getDate();
          const monthEnd = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
          detectedStart = parseDate(monthStart);
          detectedEnd = parseDate(monthEnd);
        } else if (months.length <= 1) {
          setAvailableMonths([]);
          setSelectedMonth('');
        }
      }

      if (detectedStart && !periodStart) setPeriodStart(fmt(detectedStart));
      if (detectedEnd && !periodEnd) setPeriodEnd(fmt(detectedEnd));
      if (!effectiveStart) effectiveStart = detectedStart;
      if (!effectiveEnd) effectiveEnd = detectedEnd;
    }

    // --- Bank interest charged ---
    // Strategy: (1) classify transactions and sum interest debits, (2) check mapped interest column,
    //           (3) scan preamble for stated interest total
    try {
      const mapped = applyMapping(rows, mapping);
      const classified = matchedTemplate
        ? classifyWithTemplate(mapped, matchedTemplate)
        : classifyTransactions(mapped);
      let detectedInterest = detectBankInterestCharged(classified, effectiveStart, effectiveEnd);

      // Also check mapped interest column (if any)
      if (detectedInterest === 0) {
        const interestCol = Object.entries(mapping).find(([, t]) => t === 'interest')?.[0];
        if (interestCol) {
          for (const row of rows) {
            const val = parseNumeric(row[interestCol]);
            if (val > 0) detectedInterest += val;
          }
        }
      }

      // Also scan preamble AND summary rows for stated interest totals
      if (detectedInterest === 0) {
        const interestPreamblePatterns = [
          /interest\s*charged\s*:?\s*/i,
          /total\s*interest\s*:?\s*/i,
          /od\s*interest\s*:?\s*/i,
          /overdraft\s*interest\s*:?\s*/i,
          /debit(or)?\s*interest\s*:?\s*/i,
        ];
        // Check preamble (above header) and summary rows (all rows, since
        // some banks place summaries below transaction data)
        const searchRows = rawRows;
        for (const row of searchRows) {
          const rowText = row.map(c => String(c || '')).join(' ');
          if (interestPreamblePatterns.some(p => p.test(rowText))) {
            // Extract the last numeric value from matching row (typically the amount)
            const cells = [...row].reverse();
            for (const cell of cells) {
              const val = parseNumeric(cell);
              if (val > 0) {
                detectedInterest = val;
                break;
              }
            }
            if (detectedInterest > 0) break;
          }
        }
      }

      if (detectedInterest > 0 && !bankInterestCharged) {
        setBankInterestCharged(String(detectedInterest.toFixed(2)));
        setAutoDetectedInterest(true);
      }
    } catch {
      // Silently ignore classification errors during auto-detection
    }

    // --- Opening balance ---
    // Strategy: (1) scan preamble for "opening balance" label, (2) scan data for B/F rows,
    //           (3) derive from first transaction's balance
    try {
      const descCol = Object.entries(mapping).find(([, t]) => t === 'description')?.[0];
      const balCol = Object.entries(mapping).find(([, t]) => t === 'balance')?.[0];
      const debitCol = Object.entries(mapping).find(([, t]) => t === 'debit')?.[0];
      const creditCol = Object.entries(mapping).find(([, t]) => t === 'credit')?.[0];
      const dateColKey = Object.entries(mapping).find(([, t]) => t === 'date')?.[0];
      const feesCol = Object.entries(mapping).find(([, t]) => t === 'fees')?.[0];

      if (!openingBalance) {
        let detected = null;
        const obMethod = matchedTemplate?.openingBalanceMethod || 'auto';
        const obPattern = matchedTemplate?.openingBalancePattern || '';

        const bfKeywords = [
          /opening\s*bal(ance)?/i,
          /balance\s*b\.?\/?f\.?\b/i,
          /brought?\s*f(or)?w/i,
          /balance\s*(as\s*)?(at\s*)?close/i,
          /closing\s*bal(ance)?/i,
        ];
        if (obPattern) {
          bfKeywords.unshift(new RegExp(obPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
        }

        // Helper: extract the first monetary-looking value from a row's cells,
        // scanning left-to-right from startIdx.  This finds the value nearest to
        // a matched keyword rather than the rightmost value on the row.
        // PDF preamble rows often contain multiple figures on one line, e.g.:
        //   "Opening Balance -4,996,173.70  Available Balance -26,078,571.35"
        // We want the first number after the keyword, not the last.
        const extractAmountFrom = (cells, startIdx = 0) => {
          for (let i = startIdx; i < cells.length; i++) {
            const cellStr = String(cells[i] || '').trim();
            // Strip currency codes (e.g., "-KES 12,640,421.05" → "-12,640,421.05")
            const stripped = cellStr.replace(/\s/g, '').replace(/[A-Za-z]{2,4}/g, '');
            if (/^-?[\d,]+\.?\d*$/.test(stripped) || /^-?\d[\d,]*(\.\d+)?$/.test(stripped)) {
              const val = parseNumeric(stripped);
              if (val !== 0) return val;
            }
          }
          return null;
        };

        // (1) Scan preamble for opening balance keywords (no balance column needed)
        if (obMethod === 'preamble' || obMethod === 'auto') {
          const preambleRows = rawRows.slice(0, headerRowIdx);
          for (const row of preambleRows) {
            // Find which cell contains the keyword so we extract the nearest
            // numeric value, not an unrelated figure further along the row.
            let keywordIdx = -1;
            for (let i = 0; i < row.length; i++) {
              const cellText = String(row[i] || '');
              if (bfKeywords.some(p => p.test(cellText))) {
                keywordIdx = i;
                break;
              }
            }

            if (keywordIdx >= 0) {
              // Scan from the keyword cell rightwards
              detected = extractAmountFrom(row, keywordIdx);
            } else {
              // Keyword not in a single cell — check joined row text
              const rowText = row.map(c => String(c || '')).join(' ');
              if (bfKeywords.some(p => p.test(rowText))) {
                detected = extractAmountFrom(row, 0);
              }
            }
            if (detected != null) break;
          }
        }

        // (2) Scan data rows for B/F / Opening Balance descriptions.
        //     Check ALL text-like columns — different banks put the B/F label in
        //     description, reference, transaction type, or other columns.
        //     Read balance from the balance column if mapped, otherwise from the row.
        if (detected == null && (obMethod === 'brought_forward' || obMethod === 'auto')) {
          const refCol = Object.entries(mapping).find(([, t]) => t === 'reference')?.[0];
          const txnTypeCol = Object.entries(mapping).find(([, t]) => t === 'transactionCode')?.[0];
          const textCols = [descCol, refCol, txnTypeCol].filter(Boolean);
          if (textCols.length > 0) {
            const bfPatterns = [...bfKeywords];
            for (const row of rows) {
              const matched = textCols.some(col => {
                const text = String(row[col] || '');
                return bfPatterns.some(p => p.test(text));
              });
              if (matched) {
                if (balCol) {
                  const bal = parseNumeric(row[balCol]);
                  if (bal !== 0) { detected = bal; break; }
                } else {
                  // No balance column — pick the last numeric value from the row
                  const vals = Object.entries(mapping)
                    .filter(([, t]) => !['date', 'valueDate', 'description', 'reference', 'chequeNo', 'transactionCode', 'serialNo', 'ignore'].includes(t))
                    .map(([col]) => parseNumeric(row[col]))
                    .filter(v => v !== 0);
                  if (vals.length > 0) { detected = vals[vals.length - 1]; break; }
                }
              }
            }
          }
        }

        // (3) Derive from first dated transaction: opening = balance - credit + debit + charges
        if (detected == null && balCol && (obMethod === 'first_transaction' || obMethod === 'auto') && dateColKey) {
          for (const row of rows) {
            if (!parseDate(row[dateColKey])) continue;
            const bal = parseNumeric(row[balCol]);
            const dr = debitCol ? parseNumeric(row[debitCol]) : 0;
            const cr = creditCol ? parseNumeric(row[creditCol]) : 0;
            const fee = feesCol ? parseNumeric(row[feesCol]) : 0;
            if (bal !== 0) {
              detected = bal - cr + dr + fee;
              break;
            }
          }
        }

        if (detected != null && detected !== 0) {
          setOpeningBalance(String(detected));
          setAutoDetectedBalance(true);
        }
      }
    } catch {
      // Silently ignore detection errors
    }
  }, [columnMapping, rows, matchedTemplate]);

  function handleMonthChange(monthKey) {
    setSelectedMonth(monthKey);
    const [y, m] = monthKey.split('-').map(Number);
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    setPeriodStart(start);
    setPeriodEnd(end);

    // Re-detect bank interest charged for the new period
    try {
      const mapped = applyMapping(rows, columnMapping);
      const classified = matchedTemplate
        ? classifyWithTemplate(mapped, matchedTemplate)
        : classifyTransactions(mapped);
      const interest = detectBankInterestCharged(classified, start, end);
      if (interest > 0) {
        setBankInterestCharged(String(interest.toFixed(2)));
        setAutoDetectedInterest(true);
      } else {
        setBankInterestCharged('');
        setAutoDetectedInterest(false);
      }
    } catch {
      // ignore classification errors
    }
  }

  function handleMappingChange(header, type) {
    setColumnMapping(prev => ({ ...prev, [header]: type }));
    // Reset auto-detected values when mapping changes so they re-detect
    setAutoDetectedInterest(false);
    setBankInterestCharged('');
    setAutoDetectedBalance(false);
    setOpeningBalance('');
    setBalanceWarning('');
  }

  async function handleConfirm() {
    const mappedTypes = Object.values(columnMapping);
    if (!mappedTypes.includes('date')) {
      setError('Please map at least one column as Date.');
      return;
    }
    if (!mappedTypes.includes('balance') && !mappedTypes.includes('debit') && !mappedTypes.includes('credit')) {
      setError('Please map at least a Balance, Debit, or Credit column.');
      return;
    }
    if (!nominalRate || parseFloat(nominalRate) <= 0) {
      setError('Please enter a valid nominal interest rate.');
      return;
    }

    // Use parseNumeric to handle comma-formatted values (e.g. "-75,286,209.03")
    const parsedBalance = parseNumeric(openingBalance);
    if (!openingBalance && openingBalance !== '0') {
      setError('Please enter the opening cleared balance.');
      return;
    }
    if (parsedBalance === 0 && !/^[\s\-]?0/.test(String(openingBalance).replace(/,/g, ''))) {
      setError('Could not parse the opening balance. Remove any non-numeric characters except minus sign, commas, and decimal point.');
      return;
    }

    if (!periodStart || !periodEnd) {
      setError('Please enter the analysis period start and end dates.');
      return;
    }
    if (new Date(periodStart) >= new Date(periodEnd)) {
      setError('Period start date must be before end date.');
      return;
    }

    // Cross-validate: check that the entered balance is plausible against the first transaction
    const balCol = Object.entries(columnMapping).find(([, t]) => t === 'balance')?.[0];
    const debitCol = Object.entries(columnMapping).find(([, t]) => t === 'debit')?.[0];
    const creditCol = Object.entries(columnMapping).find(([, t]) => t === 'credit')?.[0];
    const dateColKey = Object.entries(columnMapping).find(([, t]) => t === 'date')?.[0];

    if (balCol && dateColKey) {
      for (const row of rows) {
        if (!parseDate(row[dateColKey])) continue;
        const bal = parseNumeric(row[balCol]);
        const dr = debitCol ? parseNumeric(row[debitCol]) : 0;
        const cr = creditCol ? parseNumeric(row[creditCol]) : 0;
        if (bal !== 0) {
          const implied = bal - cr + dr;
          // If the entered value differs from implied by more than 10×, warn
          if (implied !== 0 && Math.abs(parsedBalance / implied) < 0.1) {
            setBalanceWarning(
              `The entered balance (${parsedBalance.toLocaleString()}) seems far from the expected value (${implied.toLocaleString()}). Please double-check.`
            );
          }
          break;
        }
      }
    }

    setError('');

    // If a bank is selected but has no rate record yet, auto-create it
    if (selectedBank && selectedBank.startsWith('new:')) {
      const bankName = selectedBank.replace('new:', '');
      const kenyaBank = KENYA_BANKS.find(b => b.name === bankName);
      await addBankRate({
        name: bankName,
        odAPR: parseFloat(nominalRate),
        currency,
        country: 'Kenya',
        aliases: [bankName],
        type: kenyaBank?.type || 'commercial',
      });
    }

    // If a template was matched, save updated column mapping back to the template
    if (matchedTemplate) {
      try {
        await saveBankTemplate({
          ...matchedTemplate,
          columnMapping,
          columnHeaders: headers,
        });
      } catch {
        // Non-blocking — template update is best-effort
      }
    }

    onConfirm({
      columnMapping,
      nominalRate: parseFloat(nominalRate),
      overdraftLimit: overdraftLimit ? parseFloat(overdraftLimit) : 0,
      currency,
      resolvedHeaders: headers,
      resolvedRows: rows,
      openingBalance: parsedBalance,
      periodStart,
      periodEnd,
      bankInterestCharged: bankInterestCharged ? parseNumeric(bankInterestCharged) : 0,
      matchedTemplate: matchedTemplate || null,
    });
  }

  // For the preview table, show a limited view
  const preambleRows = rawRows.slice(0, headerRowIdx);
  const previewDataRows = rows.slice(0, 10);
  const totalDataRows = rows.length;

  return (
    <div>
      <h3 style={{ marginBottom: '20px' }}>Preview &amp; Map Columns</h3>
      <p style={{ color: 'var(--color-text-light)', marginBottom: '16px', fontSize: 'var(--font-size-sm)' }}>
        The header row is highlighted in purple. Rows above it are statement preamble and will be excluded from the analysis. Adjust if needed.
      </p>

      {matchedTemplate && (
        <div className="alert alert-success" style={{ marginBottom: '16px' }}>
          Detected bank: <strong>{matchedTemplate.bankName}</strong> (template-matched)
          {matchedTemplate.transactionOrder === 'reverse_chronological' && ' — rows reversed to chronological order'}
        </div>
      )}

      {detectedBank && !matchedTemplate && (
        <div className="alert alert-success" style={{ marginBottom: '16px' }}>
          Detected bank: <strong>{detectedBank.name}</strong> — nominal OD rate pre-filled at {detectedBank.odAPR}%.
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {/* Header row selector */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        marginBottom: '16px', padding: '12px 16px',
        background: 'rgba(132, 88, 163, 0.06)', borderRadius: 'var(--radius-sm)',
        border: '1px solid rgba(132, 88, 163, 0.15)',
        fontSize: 'var(--font-size-sm)',
      }}>
        <span style={{ fontWeight: 600 }}>Data starts at row:</span>
        <button
          className="btn btn-sm btn-outline"
          disabled={headerRowIdx <= 0}
          onClick={() => setHeaderRowIdx(prev => Math.max(0, prev - 1))}
          style={{ padding: '2px 10px', fontSize: '0.8rem' }}
        >
          &uarr;
        </button>
        <span style={{ fontWeight: 700, minWidth: '24px', textAlign: 'center' }}>
          {headerRowIdx + 1}
        </span>
        <button
          className="btn btn-sm btn-outline"
          disabled={headerRowIdx >= rawRows.length - 2}
          onClick={() => setHeaderRowIdx(prev => Math.min(rawRows.length - 2, prev + 1))}
          style={{ padding: '2px 10px', fontSize: '0.8rem' }}
        >
          &darr;
        </button>
        <span style={{ color: 'var(--color-text-muted)' }}>
          ({totalDataRows} data rows below header)
        </span>
      </div>

      <div className="table-wrapper" style={{ marginBottom: '28px' }}>
        <table style={{ borderCollapse: 'collapse' }}>
          {/* Preamble rows — greyed out, no column mapping */}
          {preambleRows.length > 0 && (
            <tbody>
              {preambleRows.map((row, i) => (
                <tr
                  key={`pre-${i}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setHeaderRowIdx(i)}
                  title={`Click to set row ${i + 1} as the header row`}
                >
                  <td style={{
                    padding: '4px 8px', fontSize: '0.7rem', color: 'var(--color-text-muted)',
                    borderBottom: '1px solid var(--color-border)',
                    background: 'rgba(0,0,0,0.02)', fontWeight: 600, width: '30px', textAlign: 'center',
                  }}>
                    {i + 1}
                  </td>
                  {row.map((cell, ci) => (
                    <td key={ci} style={{
                      padding: '4px 10px', fontSize: 'var(--font-size-xs)',
                      color: 'var(--color-text-muted)', background: 'rgba(0,0,0,0.02)',
                      borderBottom: '1px solid var(--color-border)',
                      borderLeft: ci > 0 ? '1px solid var(--color-border)' : 'none',
                      fontStyle: 'italic',
                    }}>
                      {String(cell || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}

          {/* Header row — column mapping dropdowns */}
          <thead>
            <tr>
              <th style={{
                padding: '8px',
                borderBottom: '3px solid var(--color-primary)',
                background: 'rgba(132, 88, 163, 0.1)',
                fontSize: '0.7rem', fontWeight: 700, width: '30px', textAlign: 'center',
                verticalAlign: 'bottom',
              }}>
                {headerRowIdx + 1}
              </th>
              {headers.map((h, idx) => {
                const mapped = columnMapping[h] || 'ignore';
                const typeColor = mapped === 'date' ? '#8458a3'
                  : mapped === 'balance' ? '#2980b9'
                  : mapped === 'debit' ? '#e74c3c'
                  : mapped === 'credit' ? '#27ae60'
                  : mapped === 'description' ? '#f39c12'
                  : mapped === 'amount' ? '#2980b9'
                  : mapped === 'valueDate' ? '#8458a3'
                  : mapped === 'interest' ? '#e67e22'
                  : mapped === 'fees' ? '#e67e22'
                  : mapped === 'reference' ? '#95a5a6'
                  : mapped === 'chequeNo' ? '#95a5a6'
                  : mapped === 'transactionCode' ? '#95a5a6'
                  : mapped === 'serialNo' ? '#95a5a6'
                  : 'transparent';
                return (
                  <th key={idx} style={{
                    borderLeft: idx > 0 ? '1px solid var(--color-border)' : 'none',
                    borderBottom: `3px solid ${typeColor}`,
                    verticalAlign: 'bottom',
                    background: 'rgba(132, 88, 163, 0.1)',
                  }}>
                    <div style={{ marginBottom: '6px', fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>{h}</div>
                    <select
                      value={mapped}
                      onChange={(e) => handleMappingChange(h, e.target.value)}
                      className="form-input"
                      style={{
                        padding: '4px 8px',
                        fontSize: 'var(--font-size-xs)',
                        minWidth: '100px',
                        borderColor: typeColor !== 'transparent' ? typeColor : undefined,
                      }}
                    >
                      {COLUMN_TYPES.map(ct => (
                        <option key={ct.key} value={ct.key}>{ct.label}</option>
                      ))}
                    </select>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Data rows */}
          <tbody>
            {previewDataRows.map((row, i) => (
              <tr key={i}>
                <td style={{
                  padding: '4px 8px', fontSize: '0.7rem', color: 'var(--color-text-muted)',
                  borderBottom: '1px solid var(--color-border)',
                  textAlign: 'center', fontWeight: 600,
                }}>
                  {headerRowIdx + 2 + i}
                </td>
                {headers.map((h, idx) => (
                  <td key={idx} style={{
                    borderLeft: idx > 0 ? '1px solid var(--color-border)' : 'none',
                  }}>{row[h] != null ? String(row[h]) : ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)', marginTop: '-20px', marginBottom: '24px' }}>
        Showing {Math.min(10, totalDataRows)} of {totalDataRows} data rows. {preambleRows.length > 0 ? `${preambleRows.length} preamble row(s) excluded.` : ''}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="form-group">
          <label className="form-label">Bank</label>
          <select
            className="form-input"
            value={selectedBank}
            onChange={e => {
              const val = e.target.value;
              setSelectedBank(val);
              // If selecting an existing bank rate, pre-fill the OD rate
              if (val && !val.startsWith('new:')) {
                const rate = bankRates.find(r => r.id === val);
                if (rate) {
                  setNominalRate(String(rate.odAPR));
                  if (rate.currency) setCurrency(rate.currency);
                }
              }
            }}
          >
            <option value="">— Select bank (optional) —</option>
            {bankRates.length > 0 && (
              <optgroup label="Banks with OD rates">
                {bankRates.map(r => (
                  <option key={r.id} value={r.id}>{r.name} ({r.odAPR}%)</option>
                ))}
              </optgroup>
            )}
            <optgroup label="Add new bank">
              {KENYA_BANKS
                .filter(b => !bankRates.some(r => r.name === b.name))
                .map(b => (
                  <option key={b.name} value={`new:${b.name}`}>{b.name}</option>
                ))
              }
            </optgroup>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Nominal Interest Rate (%)</label>
          <input
            className="form-input"
            type="number"
            step="0.01"
            placeholder="e.g. 14.5"
            value={nominalRate}
            onChange={e => setNominalRate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Overdraft Limit</label>
          <input
            className="form-input"
            type="number"
            step="0.01"
            placeholder="e.g. 1000000"
            value={overdraftLimit}
            onChange={e => setOverdraftLimit(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Currency</label>
          <select
            className="form-input"
            value={currency}
            onChange={e => setCurrency(e.target.value)}
          >
            {Object.values(CURRENCIES).map(c => (
              <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Daily Interest Verification Inputs */}
      <div style={{
        padding: '20px', marginBottom: '24px',
        background: 'rgba(132, 88, 163, 0.04)',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid rgba(132, 88, 163, 0.12)',
      }}>
        <h4 style={{ marginBottom: '4px', fontSize: 'var(--font-size-sm)', fontWeight: 700 }}>
          Interest Verification Inputs
        </h4>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)', marginBottom: '16px' }}>
          Required for daily interest reconstruction. Period dates are auto-detected from the statement.
        </p>

        {availableMonths.length > 1 && (
          <div style={{
            padding: '12px 16px', marginBottom: '16px',
            background: 'rgba(230, 126, 34, 0.08)',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid rgba(230, 126, 34, 0.25)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: '#e67e22' }}>
                Multi-month statement detected
              </span>
              <select
                className="form-input"
                style={{ width: 'auto', minWidth: '160px' }}
                value={selectedMonth}
                onChange={e => handleMonthChange(e.target.value)}
              >
                {availableMonths.map(m => {
                  const [y, mo] = m.split('-');
                  const label = new Date(Number(y), Number(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                  return <option key={m} value={m}>{label}</option>;
                })}
              </select>
            </div>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '6px', marginBottom: 0 }}>
              This statement spans {availableMonths.length} months. Select which month to analyse.
              The opening balance will be automatically adjusted for transactions before the selected period.
            </p>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">Period Start Date</label>
            <input
              className="form-input"
              type="date"
              value={periodStart}
              onChange={e => setPeriodStart(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Period End Date</label>
            <input
              className="form-input"
              type="date"
              value={periodEnd}
              onChange={e => setPeriodEnd(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Opening Cleared Balance</label>
            <input
              className="form-input"
              type="text"
              inputMode="numeric"
              placeholder="e.g. -75,286,209.03"
              value={openingBalance}
              onChange={e => {
                setOpeningBalance(e.target.value);
                setAutoDetectedBalance(false);
                setBalanceWarning('');
              }}
            />
            {autoDetectedBalance && (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)', marginTop: '4px', display: 'block' }}>
                Auto-detected from statement. Verify this is correct.
              </span>
            )}
            {balanceWarning && (
              <span style={{ fontSize: 'var(--font-size-xs)', color: '#e67e22', marginTop: '4px', display: 'block' }}>
                {balanceWarning}
              </span>
            )}
            {!autoDetectedBalance && !balanceWarning && (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' }}>
                Enter as negative if overdrawn (e.g. -75,290,000)
              </span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Bank Interest Charged</label>
            <input
              className="form-input"
              type="number"
              step="0.01"
              placeholder="e.g. 1087813.65"
              value={bankInterestCharged}
              onChange={e => {
                setBankInterestCharged(e.target.value);
                setAutoDetectedInterest(false);
              }}
            />
            {autoDetectedInterest && (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)', marginTop: '4px', display: 'block' }}>
                Auto-detected from OD interest transactions. You can edit this value.
              </span>
            )}
          </div>
        </div>
      </div>

      {selectedBank && selectedBank.startsWith('new:') && nominalRate && (
        <div className="alert alert-success" style={{ marginBottom: '16px', fontSize: 'var(--font-size-sm)' }}>
          The OD rate for <strong>{selectedBank.replace('new:', '')}</strong> will be saved automatically when you run the analysis.
        </div>
      )}

      <button className="btn btn-primary" onClick={handleConfirm}>
        Continue to Confirmation
      </button>
    </div>
  );
}
