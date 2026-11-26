// Daily interest calculation engine — rebuilds daily cleared balances
// from value-dated transactions and calculates expected overdraft interest.

import { getDaysInYear } from './dayCount.js';
import { parseNumeric, parseDate } from './formatters.js';

/**
 * Format a Date as YYYY-MM-DD string (local time).
 */
function toDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Add days to a Date, returning a new Date.
 */
function addDays(d, n) {
  const result = new Date(d);
  result.setDate(result.getDate() + n);
  return result;
}

/**
 * Auto-detect the total bank OD interest charged from classified transactions.
 * Looks for transactions classified as 'overdraft_interest' and sums their debit amounts.
 *
 * When periodStart/periodEnd are given, only the interest debit that belongs to
 * that period is counted. A month's interest is posted on the last day of the
 * month and value-dated the 1st of the next month, so a statement that starts on
 * the previous month-end row also carries the PREVIOUS month's interest debit.
 * Rule: take the later of posting date and value date; it must fall after
 * periodStart and no later than the day after periodEnd.
 */
export function detectBankInterestCharged(classifiedTransactions, periodStart, periodEnd) {
  const pStart = periodStart ? parseDate(periodStart) : null;
  const pEnd = periodEnd ? parseDate(periodEnd) : null;
  const windowEnd = pEnd ? addDays(pEnd, 1) : null;
  let total = 0;
  for (const tx of classifiedTransactions) {
    if (tx.classification === 'overdraft_interest') {
      if (pStart && windowEnd) {
        const posted = parseDate(tx.date);
        const valued = parseDate(tx.valueDate);
        const effective = posted && valued ? (valued > posted ? valued : posted) : (valued || posted);
        if (!effective || effective <= pStart || effective > windowEnd) continue;
      }
      // Interest debits appear as debit amounts. Use abs() because some PDFs
      // represent debits as negative values (e.g., BOA: "- 186,390.16").
      const debit = Math.abs(parseNumeric(tx.debit));
      if (debit > 0) {
        total += debit;
      } else {
        // Fallback: if no separate debit column, look at the absolute amount
        const amount = parseNumeric(tx.amount);
        if (amount !== 0) total += Math.abs(amount);
      }
    }
  }
  return total;
}

/**
 * Main daily interest calculation.
 *
 * @param {Object} params
 * @param {Array}  params.transactions - Mapped transaction rows (with date, valueDate, debit, credit, balance, description, classification)
 * @param {string} params.currency - Currency code (KES, USD, EUR, GBP)
 * @param {number} params.nominalRate - Stated nominal interest rate (% per annum)
 * @param {number} params.openingBalance - Opening cleared balance (negative if overdrawn)
 * @param {Date|string} params.periodStart - Start date of the analysis period
 * @param {Date|string} params.periodEnd - End date of the analysis period
 * @param {number} params.bankInterestCharged - Bank's stated OD interest charge for the period
 * @param {number} [params.tolerancePercent=5] - Tolerance % for matching determination
 * @param {Array}  [params.rateChanges] - Optional mid-period rate changes:
 *   [{ effectiveDate: Date|string, rate: number }]. nominalRate applies until the
 *   first effectiveDate; each entry applies from its effectiveDate onwards.
 * @returns {Object} Daily interest calculation results
 */
export function calculateDailyInterest({
  transactions,
  currency,
  nominalRate,
  openingBalance,
  periodStart,
  periodEnd,
  bankInterestCharged,
  tolerancePercent = 5,
  rateChanges = [],
}) {
  const pStart = parseDate(periodStart);
  const pEnd = parseDate(periodEnd);

  if (!pStart || !pEnd || pStart >= pEnd) {
    return { error: 'Invalid period dates. Start must be before end.' };
  }

  const rate = parseNumeric(nominalRate);
  if (rate <= 0) {
    return { error: 'Nominal rate must be greater than zero.' };
  }

  // Optional rate schedule (e.g. CBR change mid-month), sorted by effective date
  const rateSchedule = (rateChanges || [])
    .map(rc => ({ from: parseDate(rc.effectiveDate), rate: parseNumeric(rc.rate) }))
    .filter(rc => rc.from && rc.rate > 0)
    .sort((a, b) => a.from - b.from);
  const rateOn = (d) => {
    let r = rate;
    for (const rc of rateSchedule) {
      if (rc.from <= d) r = rc.rate;
      else break;
    }
    return r;
  };

  const daysInYear = getDaysInYear(currency);
  const dayCountBasis = currency === 'KES' ? 'Actual/365' : 'Actual/360';

  // Step 1: Parse transactions and determine effective value dates
  let missingValueDateCount = 0;
  let excludedFutureCount = 0;
  let backValuedAdjustment = 0;
  let adjustedOpeningBalance = parseNumeric(openingBalance);

  const parsedTxns = [];

  for (const tx of transactions) {
    const postingDate = parseDate(tx.date);
    if (!postingDate) continue;

    const valueDate = parseDate(tx.valueDate);
    let effectiveValueDate;

    if (valueDate) {
      effectiveValueDate = valueDate;
    } else {
      effectiveValueDate = postingDate;
      missingValueDateCount++;
    }

    // Parse debit — always positive
    const rawDebit = parseNumeric(tx.debit);
    const debit = Math.abs(rawDebit);

    // Parse credit — preserve sign: negative credit = cheque return (reversal)
    const rawCredit = parseNumeric(tx.credit);
    const credit = rawCredit >= 0 ? rawCredit : 0;
    const returnedAmount = rawCredit < 0 ? Math.abs(rawCredit) : 0;

    // Parse fees/charges — keep the sign: a positive value is a charge (debit),
    // a negative value is a charge REVERSAL/refund (credit). Never abs() this.
    const rawFees = parseNumeric(tx.fees);
    const fees = rawFees > 0 ? rawFees : 0;
    const feeReversal = rawFees < 0 ? -rawFees : 0;

    const isODInterest = tx.classification === 'overdraft_interest';

    // Principal (debit / credit / cheque return) follows the VALUE date.
    const hasPrincipal = debit !== 0 || rawCredit !== 0;
    // A charge that rides on a transaction row (RTGS fee, unpaid-cheque charge)
    // is debited when the row is POSTED — the row's value date belongs to the
    // principal. A charge on a row of its own, or on a row that is itself a bank
    // fee / interest entry (ledger fees + excise), follows that row's value date.
    const isFeeRow = tx.classification === 'fee' || isODInterest;
    const feeDate = hasPrincipal && !isFeeRow ? postingDate : effectiveValueDate;

    const movements = [];
    if (hasPrincipal) {
      movements.push({ date: effectiveValueDate, credit, debit, returnedAmount, fees: 0, feeReversal: 0, principal: true });
    }
    if (rawFees !== 0) {
      movements.push({ date: feeDate, credit: 0, debit: 0, returnedAmount: 0, fees, feeReversal, principal: false });
    }

    for (const mv of movements) {
      // Future-dated (after period end) — exclude
      if (mv.date > pEnd) {
        if (mv.principal || !hasPrincipal) excludedFutureCount++;
        continue;
      }

      // Back-valued (before period start) — adjust opening balance.
      // Credits and fee reversals increase the balance; debits, returns and fees reduce it.
      if (mv.date < pStart) {
        backValuedAdjustment += mv.credit + mv.feeReversal - mv.debit - mv.returnedAmount - mv.fees;
        continue;
      }

      parsedTxns.push({
        effectiveValueDate: mv.date,
        postingDate,
        debit: mv.debit,
        credit: mv.credit,
        returnedAmount: mv.returnedAmount,
        fees: mv.fees,
        feeReversal: mv.feeReversal,
        isODInterest,
        description: tx.description || '',
      });
    }
  }

  // Apply back-valued adjustment to opening balance
  adjustedOpeningBalance += backValuedAdjustment;

  // Step 2b: Build "leaked credits" map for manual-method reconciliation.
  // A future-valued credit (value date > posting date) appears in the available
  // balance on its value date but pollutes the PREVIOUS day's interest in a
  // row-by-row spreadsheet because the maturity fires before the interest formula.
  const leakedCredits = new Map(); // Map<YYYY-MM-DD, number>
  for (const tx of parsedTxns) {
    const vKey = toDateKey(tx.effectiveValueDate);
    const pKey = toDateKey(tx.postingDate);
    if (vKey > pKey) {
      // This credit matures after posting — it leaks into the day before value date
      const leakDay = toDateKey(addDays(tx.effectiveValueDate, -1));
      if (leakDay >= toDateKey(pStart) && leakDay <= toDateKey(pEnd)) {
        const net = tx.credit + tx.feeReversal - tx.returnedAmount - tx.fees;
        if (net !== 0) {
          leakedCredits.set(leakDay, (leakedCredits.get(leakDay) || 0) + net);
        }
      }
    }
  }

  // Step 2: Build daily movement map: Map<YYYY-MM-DD, { credits, debits }>
  const dailyMovements = new Map();

  for (const tx of parsedTxns) {
    const key = toDateKey(tx.effectiveValueDate);
    if (!dailyMovements.has(key)) {
      dailyMovements.set(key, { credits: 0, debits: 0, fees: 0, chequeReturns: 0 });
    }
    const entry = dailyMovements.get(key);
    entry.credits += tx.credit + tx.feeReversal;
    entry.debits += tx.debit + tx.returnedAmount + tx.fees;
    // Net charges for the day (a reversal shows as a negative charge)
    entry.fees += tx.fees - tx.feeReversal;
    entry.chequeReturns += tx.returnedAmount;
  }

  // Step 3: Iterate every calendar day, building daily schedule
  const dailySchedule = [];
  let runningBalance = adjustedOpeningBalance;
  let totalExpectedInterest = 0;
  let totalManualInterest = 0;
  let maxODBalance = 0;
  let daysInOverdraft = 0;
  let sumODBalance = 0;

  let totalFees = 0;
  let totalChequeReturns = 0;

  let currentDate = new Date(pStart);
  const endDate = new Date(pEnd);
  let totalDays = 0;

  while (currentDate <= endDate) {
    const key = toDateKey(currentDate);
    const movements = dailyMovements.get(key) || { credits: 0, debits: 0, fees: 0, chequeReturns: 0 };

    const dayOpeningBal = runningBalance;
    // Credits increase balance (make it less negative), debits decrease it (make it more negative)
    const closingBal = dayOpeningBal + movements.credits - movements.debits;

    // Overdraft balance is the absolute value when balance is negative
    const odBalance = Math.max(0, -closingBal);

    // Daily interest on the OD exposure
    const dayRate = rateOn(currentDate);
    const dailyInterest = odBalance * (dayRate / 100) / daysInYear;

    // Manual-method: OD balance as it would appear in a row-by-row spreadsheet
    // where next-day credit maturities leak into the current day's balance.
    const leaked = leakedCredits.get(key) || 0;
    const manualODBalance = Math.max(0, -(closingBal + leaked));
    const manualDailyInterest = manualODBalance * (dayRate / 100) / daysInYear;

    totalExpectedInterest += dailyInterest;
    totalManualInterest += manualDailyInterest;

    if (odBalance > 0) {
      daysInOverdraft++;
      sumODBalance += odBalance;
    }
    if (odBalance > maxODBalance) {
      maxODBalance = odBalance;
    }

    totalFees += movements.fees;
    totalChequeReturns += movements.chequeReturns;

    dailySchedule.push({
      date: key,
      openingBalance: dayOpeningBal,
      credits: movements.credits,
      debits: movements.debits,
      fees: movements.fees,
      chequeReturns: movements.chequeReturns,
      closingBalance: closingBal,
      odBalance,
      rate: dayRate,
      denominator: daysInYear,
      dailyInterest,
      manualODBalance,
      manualDailyInterest,
    });

    // Carry forward
    runningBalance = closingBal;
    currentDate = addDays(currentDate, 1);
    totalDays++;
  }

  // Step 4: Calculate average daily OD balance
  const avgDailyODBalance = totalDays > 0 ? sumODBalance / totalDays : 0;

  // Step 5: Compare with bank's charge
  const bankCharged = parseNumeric(bankInterestCharged);
  const variance = bankCharged - totalExpectedInterest;
  const variancePercent = totalExpectedInterest > 0
    ? (variance / totalExpectedInterest) * 100
    : (bankCharged > 0 ? 100 : 0);

  // Step 6: Determine status
  let status;
  const absVariancePct = Math.abs(variancePercent);
  if (absVariancePct <= tolerancePercent) {
    status = 'matches';
  } else if (absVariancePct <= tolerancePercent * 3) {
    status = 'review';
  } else {
    status = 'discrepancy';
  }

  // Reconciliation: days where value-date and manual methods differ
  const reconciliation = dailySchedule
    .filter(d => Math.abs(d.dailyInterest - d.manualDailyInterest) > 0.005)
    .map(d => ({
      date: d.date,
      valueDateInterest: d.dailyInterest,
      manualInterest: d.manualDailyInterest,
      difference: d.dailyInterest - d.manualDailyInterest,
      leakedAmount: leakedCredits.get(d.date) || 0,
    }));

  return {
    expectedInterest: totalExpectedInterest,
    bankInterestCharged: bankCharged,
    variance,
    variancePercent,
    avgDailyODBalance,
    maxODBalance,
    daysInOverdraft,
    totalDays,
    annualRate: rate,
    dayCountBasis,
    status,
    dailySchedule,
    adjustedOpeningBalance,
    missingValueDateCount,
    excludedFutureCount,
    backValuedAdjustment,
    totalFees,
    totalChequeReturns,
    manualMethodInterest: totalManualInterest,
    manualMethodVariance: totalExpectedInterest - totalManualInterest,
    reconciliation,
  };
}
