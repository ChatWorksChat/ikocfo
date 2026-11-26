// Regression test for the daily OD interest engine.
// Run from the repo root:  npm test
//
// Fixture: every row of a real OD account from 1 Apr to mid Oct 2026 (posting
// date, value date, debit, credit, fees). Counterparty names are removed; only
// the bank's transaction-type text is kept. Negative credit = cheque returned
// unpaid. Negative fees = charge reversed.
// Targets: the OD interest the BANK actually debited each month-end.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateDailyInterest, detectBankInterestCharged } from '../../src/lib/dailyInterestCalculator.js';
import { classifyTransactions } from '../../src/lib/statementMapper.js';

const rows = JSON.parse(fs.readFileSync(new URL('../fixtures/od-statement-apr-oct-2026.json', import.meta.url)));
const all = classifyTransactions(rows);
const OPENING_31_MAR = -26762785.40; // ledger balance at close of 31 Mar 2026

function run(periodStart, periodEnd, nominalRate, extra = {}, txns = all, openingBalance = OPENING_31_MAR) {
  return calculateDailyInterest({
    transactions: txns, currency: 'KES', nominalRate, openingBalance, periodStart, periodEnd,
    bankInterestCharged: detectBankInterestCharged(txns, periodStart, periodEnd), ...extra,
  });
}
const cents = (n) => Math.round(n * 100) / 100;

test('April: rate change on 27 Apr (15.65% -> 13.5%) reproduces the bank charge', () => {
  const r = run('2026-04-01', '2026-04-30', 15.65, { rateChanges: [{ effectiveDate: '2026-04-27', rate: 13.5 }] });
  assert.equal(cents(r.expectedInterest), 426750.47);
  assert.equal(r.bankInterestCharged, 426750.47);
});

test('May: a reversed charge (negative fee) is credited back, not debited again', () => {
  const r = run('2026-05-01', '2026-05-31', 13.5);
  // 8.27 below the bank: a 22,357 credit posted 1 Jun but value-dated 31 May
  // that the bank did not give value for when it struck interest on 30 May.
  assert.equal(cents(r.expectedInterest), 384872.08);
  assert.equal(r.bankInterestCharged, 384880.35);
});

test('June: genuine bank variance of 1,834.85 is reported', () => {
  const r = run('2026-06-01', '2026-06-30', 13.5);
  assert.equal(cents(r.expectedInterest), 191013.01);
  assert.equal(r.bankInterestCharged, 192847.86); // only June's debit, not May's
  assert.equal(cents(r.variance), 1834.85);
});

test('July: cheque returns + unpaid-cheque charges reproduce the bank charge to the cent', () => {
  const r = run('2026-07-01', '2026-07-31', 13.5);
  assert.equal(cents(r.expectedInterest), 62635.26);
  assert.equal(r.bankInterestCharged, 62635.26);
});

test('July as a stand-alone monthly statement gives the same answer', () => {
  const july = all.filter(t => t.date >= '2026-07-01' && t.date <= '2026-07-31');
  const r = run('2026-07-01', '2026-07-31', 13.5, {}, july, -4996173.70);
  assert.equal(cents(r.expectedInterest), 62635.26);
  assert.equal(r.bankInterestCharged, 62635.26);
});

test('Statement that also holds the previous month-end interest row only counts this month', () => {
  const junEndToJul = all.filter(t => t.date >= '2026-06-30' && t.date <= '2026-07-31');
  assert.equal(detectBankInterestCharged(junEndToJul, '2026-07-01', '2026-07-31'), 62635.26);
});

test('July: manual method shows the spreadsheet timing variance', () => {
  const r = run('2026-07-01', '2026-07-31', 13.5);
  assert.equal(cents(r.manualMethodInterest), 61945.19);
  assert.equal(cents(r.manualMethodVariance), 690.07);
  assert.equal(r.reconciliation.length, 9);
  // The 3 largest contributors are Jul 28, Jul 16, Jul 19 (cheque clearing delays)
  assert.ok(r.reconciliation.some(d => d.date === '2026-07-16'));
  assert.ok(r.reconciliation.some(d => d.date === '2026-07-19'));
  assert.ok(r.reconciliation.some(d => d.date === '2026-07-28'));
});

test('August and September reproduce the bank charge to the cent', () => {
  assert.equal(cents(run('2026-08-01', '2026-08-31', 13.5).expectedInterest), 160249.01);
  assert.equal(cents(run('2026-09-01', '2026-09-30', 13.5).expectedInterest), 176573.47);
});
