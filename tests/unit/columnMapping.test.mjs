// Tests for column auto-detection and amount-type mapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { autoDetectColumns, applyMapping } from '../../src/lib/statementMapper.js';

// --- Auto-detection: Kenyan bank header formats ---

test('KCB format: Date, Narration, Val. Date, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Date', 'Narration', 'Val. Date', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Date'], 'date');
  assert.equal(m['Narration'], 'description');
  assert.equal(m['Val. Date'], 'valueDate');
  assert.equal(m['Debit'], 'debit');
  assert.equal(m['Credit'], 'credit');
  assert.equal(m['Balance'], 'balance');
});

test('Co-op format: Date, Ref, Particulars, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Date', 'Ref', 'Particulars', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Ref'], 'reference');
  assert.equal(m['Particulars'], 'description');
  assert.equal(m['Debit'], 'debit');
  assert.equal(m['Credit'], 'credit');
});

test('Stanbic format: Post Date, Value Date, Reference, Description, Dr Amount, Cr Amount, Balance', () => {
  const m = autoDetectColumns(['Post Date', 'Value Date', 'Reference', 'Description', 'Dr Amount', 'Cr Amount', 'Balance']);
  assert.equal(m['Post Date'], 'date');
  assert.equal(m['Value Date'], 'valueDate');
  assert.equal(m['Reference'], 'reference');
  assert.equal(m['Description'], 'description');
  assert.equal(m['Dr Amount'], 'debit');
  assert.equal(m['Cr Amount'], 'credit');
  assert.equal(m['Balance'], 'balance');
});

test('NCBA format: Date, Description, Cheque, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Date', 'Description', 'Cheque', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Cheque'], 'chequeNo');
  assert.equal(m['Description'], 'description');
});

test('Absa format: Date, Transaction Details, Reference, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Date', 'Transaction Details', 'Reference', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Transaction Details'], 'description');
  assert.equal(m['Reference'], 'reference');
});

test('Family Bank format: Date, Particulars, Cheque No, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Date', 'Particulars', 'Cheque No', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Cheque No'], 'chequeNo');
  assert.equal(m['Particulars'], 'description');
});

test('National Bank format: Post Date, Val Date, Reference No, Narration, Debit, Credit, Balance', () => {
  const m = autoDetectColumns(['Post Date', 'Val Date', 'Reference No', 'Narration', 'Debit', 'Credit', 'Balance']);
  assert.equal(m['Post Date'], 'date');
  assert.equal(m['Val Date'], 'valueDate');
  assert.equal(m['Reference No'], 'reference');
  assert.equal(m['Narration'], 'description');
});

test('Standard Chartered: Date, Description, Value Date, Amount(DR), Amount(CR), Balance', () => {
  const m = autoDetectColumns(['Date', 'Description', 'Value Date', 'Amount(DR)', 'Amount(CR)', 'Balance']);
  assert.equal(m['Amount(DR)'], 'debit');
  assert.equal(m['Amount(CR)'], 'credit');
  assert.equal(m['Value Date'], 'valueDate');
});

test('Serial number columns are detected: S/No, #, No.', () => {
  const m1 = autoDetectColumns(['S/No', 'Date', 'Description', 'Amount']);
  assert.equal(m1['S/No'], 'serialNo');
  const m2 = autoDetectColumns(['#', 'Date', 'Narration', 'DR', 'CR']);
  assert.equal(m2['#'], 'serialNo');
  const m3 = autoDetectColumns(['No.', 'Date', 'Particulars', 'Debit', 'Credit']);
  assert.equal(m3['No.'], 'serialNo');
});

test('Transaction type/code columns are detected', () => {
  const m = autoDetectColumns(['Date', 'Type', 'Description', 'Debit', 'Credit']);
  assert.equal(m['Type'], 'transactionCode');
  const m2 = autoDetectColumns(['Date', 'Txn Code', 'Narration', 'DR', 'CR']);
  assert.equal(m2['Txn Code'], 'transactionCode');
});

test('Single amount column is auto-detected', () => {
  const m = autoDetectColumns(['Date', 'Description', 'Amount', 'Balance']);
  assert.equal(m['Amount'], 'amount');
});

test('Amount column does not steal from explicit debit/credit', () => {
  const m = autoDetectColumns(['Date', 'Debit', 'Credit', 'Amount', 'Balance']);
  assert.equal(m['Debit'], 'debit');
  assert.equal(m['Credit'], 'credit');
  assert.equal(m['Amount'], 'amount');
});

// --- applyMapping: amount type splits into debit/credit ---

test('applyMapping splits negative amount to debit', () => {
  const rows = [{ 'Dt': '2026-07-01', 'Desc': 'Wire', 'Amt': '-50000' }];
  const mapping = { 'Dt': 'date', 'Desc': 'description', 'Amt': 'amount' };
  const result = applyMapping(rows, mapping);
  assert.equal(result[0].debit, '50000');
  assert.equal(result[0].credit, undefined);
});

test('applyMapping splits positive amount to credit', () => {
  const rows = [{ 'Dt': '2026-07-01', 'Desc': 'Deposit', 'Amt': '100000' }];
  const mapping = { 'Dt': 'date', 'Desc': 'description', 'Amt': 'amount' };
  const result = applyMapping(rows, mapping);
  assert.equal(result[0].credit, '100000');
  assert.equal(result[0].debit, undefined);
});

test('applyMapping: explicit debit/credit take priority over amount', () => {
  const rows = [{ 'Dt': '2026-07-01', 'Dr': '25000', 'Cr': '', 'Amt': '-25000' }];
  const mapping = { 'Dt': 'date', 'Dr': 'debit', 'Cr': 'credit', 'Amt': 'amount' };
  const result = applyMapping(rows, mapping);
  assert.equal(result[0].debit, '25000');
});

test('applyMapping skips informational types (reference, chequeNo, serialNo, transactionCode)', () => {
  const rows = [{ 'No': '1', 'Dt': '2026-07-01', 'Ref': 'TXN123', 'Chq': '001', 'Type': 'DR', 'Desc': 'Wire' }];
  const mapping = { 'No': 'serialNo', 'Dt': 'date', 'Ref': 'reference', 'Chq': 'chequeNo', 'Type': 'transactionCode', 'Desc': 'description' };
  const result = applyMapping(rows, mapping);
  assert.equal(result[0].date, '2026-07-01');
  assert.equal(result[0].description, 'Wire');
  assert.equal(result[0].serialNo, undefined);
  assert.equal(result[0].reference, undefined);
  assert.equal(result[0].chequeNo, undefined);
  assert.equal(result[0].transactionCode, undefined);
});
