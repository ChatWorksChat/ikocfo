import { useState } from 'react';
import { formatPercent, formatCurrency, formatNumber, formatDate, formatDateRange } from '../lib/formatters.js';
import * as XLSX from 'xlsx';

/** Guard against CSV formula injection by prefixing dangerous leading characters with a single quote. */
function sanitizeCell(value) {
  if (typeof value !== 'string') return value;
  if (/^[=+\-@]/.test(value)) return "'" + value;
  return value;
}

function downloadAuditExcel(di, currency) {
  const rows = di.dailySchedule.map(day => ({
    'Value Date': sanitizeCell(day.date),
    'Opening Bal': day.openingBalance,
    'Credits': day.credits || 0,
    'Debits': day.debits || 0,
    'Charges': day.fees || 0,
    'Cheque Returns': day.chequeReturns || 0,
    'Closing Bal': day.closingBalance,
    'OD Balance': day.odBalance || 0,
    'Rate %': day.odBalance > 0 ? day.rate : '',
    'Denom': day.odBalance > 0 ? day.denominator : '',
    'Daily Interest': day.odBalance > 0 ? day.dailyInterest : 0,
    'Manual Int.': day.odBalance > 0 ? day.manualDailyInterest : 0,
    'Diff': Math.abs(day.dailyInterest - day.manualDailyInterest) > 0.005
      ? day.dailyInterest - day.manualDailyInterest : 0,
  }));
  rows.push({
    'Value Date': 'TOTALS',
    'Opening Bal': '',
    'Credits': di.dailySchedule.reduce((s, d) => s + d.credits, 0),
    'Debits': di.dailySchedule.reduce((s, d) => s + d.debits, 0),
    'Charges': di.dailySchedule.reduce((s, d) => s + (d.fees || 0), 0),
    'Cheque Returns': di.dailySchedule.reduce((s, d) => s + (d.chequeReturns || 0), 0),
    'Closing Bal': '',
    'OD Balance': '',
    'Rate %': '',
    'Denom': '',
    'Daily Interest': di.expectedInterest,
    'Manual Int.': di.manualMethodInterest || 0,
    'Diff': di.manualMethodVariance || 0,
  });

  const summaryRows = [
    { Metric: 'Expected OD Interest', Value: di.expectedInterest },
    { Metric: 'Bank Interest Charged', Value: di.bankInterestCharged },
    { Metric: 'Variance', Value: di.variance },
    { Metric: 'Variance %', Value: sanitizeCell(`${di.variancePercent >= 0 ? '+' : ''}${di.variancePercent.toFixed(2)}%`) },
    { Metric: 'Avg Daily OD Balance', Value: di.avgDailyODBalance },
    { Metric: 'Max Overdraft Used', Value: di.maxODBalance },
    { Metric: 'Days in Overdraft', Value: `${di.daysInOverdraft} / ${di.totalDays}` },
    { Metric: 'Annual Rate', Value: `${di.annualRate}%` },
    { Metric: 'Day Count Basis', Value: sanitizeCell(di.dayCountBasis) },
    { Metric: 'Status', Value: di.status.toUpperCase() },
  ];

  const wb = XLSX.utils.book_new();
  const wsSchedule = XLSX.utils.json_to_sheet(rows);
  wsSchedule['!cols'] = [
    { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
    { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 8 }, { wch: 6 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSchedule, 'Daily Audit Schedule');

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  XLSX.writeFile(wb, `Audit_Schedule_${di.dailySchedule[0]?.date || 'report'}.xlsx`);
}

/** Escape a string for safe injection into HTML templates. */
function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function downloadAuditPDF(di, currency, statusCfg) {
  const win = window.open('', '_blank');
  if (!win) { alert('Please allow popups to download the PDF.'); return; }

  const fc = (v) => {
    if (v == null || isNaN(v)) return '--';
    const abs = Math.abs(v);
    const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return v < 0 ? `-${formatted}` : formatted;
  };

  const scheduleRows = di.dailySchedule.map(day => {
    const hasOD = day.odBalance > 0;
    const bg = hasOD ? 'background:#fef2f2;' : '';
    const dayFees = (day.fees || 0) + (day.chequeReturns || 0);
    return `<tr style="${bg}">
      <td>${escapeHtml(day.date)}</td>
      <td class="r">${fc(day.openingBalance)}</td>
      <td class="r" style="color:${day.credits > 0 ? '#16a34a' : '#000'}">${day.credits > 0 ? fc(day.credits) : '--'}</td>
      <td class="r" style="color:${day.debits > 0 ? '#dc2626' : '#000'}">${day.debits > 0 ? fc(day.debits) : '--'}</td>
      <td class="r" style="color:${dayFees > 0 ? '#9333ea' : '#000'}">${dayFees > 0 ? fc(dayFees) : '--'}</td>
      <td class="r" style="font-weight:600">${fc(day.closingBalance)}</td>
      <td class="r" style="font-weight:${hasOD ? 700 : 400};color:${hasOD ? '#dc2626' : '#000'}">${hasOD ? fc(day.odBalance) : '--'}</td>
      <td class="r">${hasOD ? day.rate.toFixed(2) + '%' : '--'}</td>
      <td class="r">${hasOD ? day.denominator : '--'}</td>
      <td class="r" style="font-weight:${hasOD ? 600 : 400}">${hasOD ? fc(day.dailyInterest) : '--'}</td>
    </tr>`;
  }).join('\n');

  const totalCredits = fc(di.dailySchedule.reduce((s, d) => s + d.credits, 0));
  const totalDebits = fc(di.dailySchedule.reduce((s, d) => s + d.debits, 0));
  const totalCharges = fc(di.dailySchedule.reduce((s, d) => s + (d.fees || 0) + (d.chequeReturns || 0), 0));

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Audit Schedule</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: Arial, sans-serif; font-size: 9px; color: #111; margin: 0; padding: 16px; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  .meta { font-size: 10px; color: #555; margin-bottom: 12px; }
  .summary { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
  .scard { border: 1px solid #ddd; border-radius: 6px; padding: 8px 12px; min-width: 120px; }
  .scard .val { font-size: 14px; font-weight: 700; }
  .scard .lbl { font-size: 9px; color: #666; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5px; font-family: monospace; }
  th { background: #f3f4f6; text-align: left; padding: 4px 6px; border-bottom: 2px solid #d1d5db; font-size: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
  td { padding: 3px 6px; border-bottom: 1px solid #e5e7eb; }
  .r { text-align: right; }
  tfoot td { border-top: 2px solid #9ca3af; font-weight: 700; }
  .status { display: inline-block; padding: 3px 12px; border-radius: 12px; color: #fff; font-weight: 700; font-size: 10px; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>
<h1>Daily Audit Schedule</h1>
<div class="meta">Generated ${new Date().toLocaleDateString('en-GB')} &mdash; ${escapeHtml(currency)} &mdash; ${escapeHtml(di.dayCountBasis)}</div>

<div class="summary">
  <div class="scard"><div class="val">${fc(di.expectedInterest)}</div><div class="lbl">Expected OD Interest</div></div>
  <div class="scard"><div class="val">${fc(di.bankInterestCharged)}</div><div class="lbl">Bank Interest Charged</div></div>
  <div class="scard"><div class="val" style="color:${statusCfg.color}">${di.variance >= 0 ? '+' : ''}${fc(di.variance)} (${di.variancePercent >= 0 ? '+' : ''}${di.variancePercent.toFixed(2)}%)</div><div class="lbl">Variance</div></div>
  <div class="scard"><span class="status" style="background:${statusCfg.color}">${escapeHtml(statusCfg.label)}</span></div>
  <div class="scard"><div class="val">${fc(di.avgDailyODBalance)}</div><div class="lbl">Avg Daily OD Balance</div></div>
  <div class="scard"><div class="val">${di.daysInOverdraft} / ${di.totalDays}</div><div class="lbl">Days in Overdraft</div></div>
  <div class="scard"><div class="val">${di.annualRate.toFixed(2)}%</div><div class="lbl">Annual Rate</div></div>
</div>

<table>
<thead><tr>
  <th>Value Date</th><th class="r">Opening Bal</th><th class="r">Credits</th><th class="r">Debits</th><th class="r">Charges</th>
  <th class="r">Closing Bal</th><th class="r">OD Balance</th><th class="r">Rate %</th><th class="r">Denom</th><th class="r">Daily Interest</th>
</tr></thead>
<tbody>${scheduleRows}</tbody>
<tfoot><tr>
  <td>Totals</td><td></td><td class="r">${totalCredits}</td><td class="r">${totalDebits}</td><td class="r">${totalCharges}</td>
  <td></td><td></td><td></td><td></td><td class="r" style="color:#7c3aed">${fc(di.expectedInterest)}</td>
</tr></tfoot>
</table>

<script>window.onload=function(){window.print();};</script>
</body></html>`;

  win.document.write(html);
  win.document.close();
}

export const STATUS_CONFIG = {
  matches: {
    label: 'Matches',
    color: '#27ae60',
    bg: 'rgba(39, 174, 96, 0.08)',
    border: 'rgba(39, 174, 96, 0.3)',
    description: 'The bank\'s interest charge is consistent with the independently calculated amount.',
  },
  review: {
    label: 'Review',
    color: '#f39c12',
    bg: 'rgba(243, 156, 18, 0.08)',
    border: 'rgba(243, 156, 18, 0.3)',
    description: 'There is a moderate variance between the bank\'s charge and the calculated interest. Worth investigating.',
  },
  discrepancy: {
    label: 'Discrepancy',
    color: '#e74c3c',
    bg: 'rgba(231, 76, 60, 0.08)',
    border: 'rgba(231, 76, 60, 0.3)',
    description: 'A significant difference exists between the bank\'s charge and the independently calculated interest.',
  },
};

export default function CalculationResults({ results, showWorkings = false }) {
  const [showDailyTable, setShowDailyTable] = useState(false);
  const [showSecondary, setShowSecondary] = useState(false);

  if (!results || results.error) {
    return (
      <div className="alert alert-error">
        {results?.error || 'Calculation failed. Please check your data and try again.'}
      </div>
    );
  }

  const { dailyInterest, costRatio, xirr, nominalEAR, currency, nominalRate } = results;

  // If daily interest is available, show the verification view
  if (dailyInterest) {
    return (
      <DailyInterestView
        di={dailyInterest}
        currency={currency}
        nominalRate={nominalRate}
        nominalEAR={nominalEAR}
        costRatio={costRatio}
        xirr={xirr}
        showDailyTable={showDailyTable}
        setShowDailyTable={setShowDailyTable}
        showSecondary={showSecondary}
        setShowSecondary={setShowSecondary}
        showWorkings={showWorkings}
      />
    );
  }

  // Fallback: legacy cost-ratio view (when daily interest inputs were not provided)
  return <LegacyView results={results} />;
}

function DailyInterestView({
  di, currency, nominalRate, nominalEAR,
  costRatio, xirr,
  showDailyTable, setShowDailyTable,
  showSecondary, setShowSecondary,
  showWorkings,
}) {
  const statusCfg = STATUS_CONFIG[di.status] || STATUS_CONFIG.review;

  return (
    <div>
      {/* Hero section: Status badge */}
      <div className="result-hero glass-card" style={{
        borderLeft: `5px solid ${statusCfg.color}`,
        background: statusCfg.bg,
      }}>
        <div style={{
          display: 'inline-block',
          padding: '6px 18px',
          borderRadius: '20px',
          background: statusCfg.color,
          color: '#fff',
          fontWeight: 700,
          fontSize: 'var(--font-size-sm)',
          letterSpacing: '0.5px',
          marginBottom: '12px',
        }}>
          {statusCfg.label}
        </div>

        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginBottom: '16px' }}>
          {statusCfg.description}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'baseline' }}>
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '2px' }}>Variance</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: statusCfg.color, fontFamily: 'monospace' }}>
              {di.variance >= 0 ? '+' : ''}{formatCurrency(di.variance, currency)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '2px' }}>Variance %</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: statusCfg.color }}>
              {di.variancePercent >= 0 ? '+' : ''}{formatPercent(di.variancePercent)}
            </div>
          </div>
        </div>
      </div>

      {/* Overcharge CTA */}
      {di.status === 'discrepancy' && (
        <div className="glass-card" style={{
          padding: '24px',
          marginBottom: '24px',
          borderLeft: '5px solid var(--color-danger)',
          background: 'rgba(231, 76, 60, 0.06)',
        }}>
          <h3 style={{ color: 'var(--color-danger)', marginBottom: '8px' }}>Potential Overcharge Detected</h3>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginBottom: '16px' }}>
            Our analysis indicates a significant discrepancy between the interest your bank charged
            and the independently calculated amount. This could mean you have been overcharged.
            IKO CFO can conduct a detailed expert review and help you recover excess charges.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <a
              href="https://ikocfo.com"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              Get Expert Review
            </a>
            <a
              href={`mailto:info@ikocfo.com?subject=${encodeURIComponent('Overdraft Overcharge Review Request')}&body=${encodeURIComponent(`Hi IKO CFO,\n\nI ran an overdraft audit and detected a potential overcharge.\n\nVariance: ${di.variance >= 0 ? '+' : ''}${di.variance?.toFixed(2)} (${di.variancePercent >= 0 ? '+' : ''}${di.variancePercent?.toFixed(2)}%)\nExpected Interest: ${di.expectedInterest?.toFixed(2)}\nBank Interest Charged: ${di.bankInterestCharged?.toFixed(2)}\n\nI would like to request a detailed expert review.\n\nThank you.`)}`}
              className="btn btn-outline"
            >
              Email IKO CFO
            </a>
          </div>
        </div>
      )}

      {/* Breakdown cards */}
      <div className="breakdown-grid">
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatCurrency(di.expectedInterest, currency)}</div>
          <div className="breakdown-label">Expected OD Interest</div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
            Independently calculated
          </div>
        </div>
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatCurrency(di.bankInterestCharged, currency)}</div>
          <div className="breakdown-label">Bank Interest Charged</div>
        </div>
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatCurrency(di.avgDailyODBalance, currency)}</div>
          <div className="breakdown-label">Avg Daily OD Balance</div>
        </div>
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatCurrency(di.maxODBalance, currency)}</div>
          <div className="breakdown-label">Maximum Overdraft Used</div>
        </div>
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatNumber(di.daysInOverdraft)} / {formatNumber(di.totalDays)}</div>
          <div className="breakdown-label">Days in Overdraft</div>
        </div>
        <div className="breakdown-card glass-card">
          <div className="breakdown-value">{formatPercent(di.annualRate)}</div>
          <div className="breakdown-label">Annual Rate ({di.dayCountBasis})</div>
        </div>
      </div>

      {/* Reconciliation: Manual-method variance */}
      {di.reconciliation?.length > 0 && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px', borderLeft: '4px solid #f39c12' }}>
          <h3 style={{ marginBottom: '8px' }}>Reconciliation: Value-Date vs Manual Method</h3>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)', marginBottom: '16px' }}>
            The calculator uses value dates (matching the bank). Manual spreadsheets often
            include next-day credit maturities in the current day&apos;s balance, understating interest
            by {formatCurrency(di.manualMethodVariance, currency)}.
          </p>
          <div className="table-wrapper">
            <table style={{ fontSize: 'var(--font-size-xs)', whiteSpace: 'nowrap' }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Value-Date Interest</th>
                  <th style={{ textAlign: 'right' }}>Manual Interest</th>
                  <th style={{ textAlign: 'right' }}>Difference</th>
                  <th style={{ textAlign: 'right' }}>Leaked Credit</th>
                </tr>
              </thead>
              <tbody>
                {di.reconciliation.map(r => (
                  <tr key={r.date}>
                    <td style={{ fontFamily: 'monospace' }}>{r.date}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>{formatCurrency(r.valueDateInterest, currency)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>{formatCurrency(r.manualInterest, currency)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#e74c3c', fontWeight: 600 }}>{formatCurrency(r.difference, currency)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#f39c12' }}>{formatCurrency(r.leakedAmount, currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--color-border)', fontWeight: 700 }}>
                  <td>Total</td>
                  <td></td>
                  <td></td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#e74c3c' }}>
                    {formatCurrency(di.manualMethodVariance, currency)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Workings section */}
      {showWorkings && (
      <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ marginBottom: '16px' }}>Workings</h3>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginBottom: '16px' }}>
          Step-by-step derivation of the expected overdraft interest using daily balance reconstruction.
        </p>

        {/* Step 1: Opening balance */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary)' }}>
            Step 1 — Opening Balance
          </h4>
          <table style={{ width: '100%', fontSize: 'var(--font-size-sm)' }}>
            <tbody>
              <tr>
                <td style={{ padding: '4px 0', color: 'var(--color-text-light)' }}>User-entered opening balance</td>
                <td style={{ padding: '4px 0', textAlign: 'right', fontFamily: 'monospace' }}>
                  {formatCurrency(di.adjustedOpeningBalance - di.backValuedAdjustment, currency)}
                </td>
              </tr>
              {di.backValuedAdjustment !== 0 && (
                <tr>
                  <td style={{ padding: '4px 0', color: 'var(--color-text-light)' }}>Back-valued adjustment</td>
                  <td style={{ padding: '4px 0', textAlign: 'right', fontFamily: 'monospace' }}>
                    {di.backValuedAdjustment >= 0 ? '+' : ''}{formatCurrency(di.backValuedAdjustment, currency)}
                  </td>
                </tr>
              )}
              <tr style={{ borderTop: '1px solid var(--color-border)' }}>
                <td style={{ padding: '6px 0 0', fontWeight: 700 }}>Adjusted opening balance</td>
                <td style={{ padding: '6px 0 0', textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }}>
                  {formatCurrency(di.adjustedOpeningBalance, currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Step 2: Daily interest formula */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary)' }}>
            Step 2 — Daily Interest Formula
          </h4>
          <div style={{
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: '12px 16px',
            fontSize: 'var(--font-size-sm)',
            fontFamily: 'monospace',
            lineHeight: 1.9,
          }}>
            <div>For each day where closing balance is negative (overdrawn):</div>
            <div style={{ color: 'var(--color-text-light)' }}>
              {'  '}OD Balance = |Closing Balance|
            </div>
            <div style={{ color: 'var(--color-text-light)' }}>
              {'  '}Daily Interest = OD Balance &times; ({formatPercent(di.annualRate)} / 100) / {di.dailySchedule[0]?.denominator || 365}
            </div>
          </div>
        </div>

        {/* Step 3: Summation */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary)' }}>
            Step 3 — Summation
          </h4>
          <div style={{
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: '12px 16px',
            fontSize: 'var(--font-size-sm)',
            fontFamily: 'monospace',
            lineHeight: 1.9,
          }}>
            <div>Sum of daily interest over {formatNumber(di.totalDays)} days ({formatNumber(di.daysInOverdraft)} in overdraft):</div>
            <div style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
              {'  '}Expected Interest = {formatCurrency(di.expectedInterest, currency)}
            </div>
          </div>
        </div>

        {/* Step 4: Comparison */}
        <div>
          <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary)' }}>
            Step 4 — Comparison with Bank Charge
          </h4>
          <div style={{
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: '12px 16px',
            fontSize: 'var(--font-size-sm)',
            fontFamily: 'monospace',
            lineHeight: 1.9,
          }}>
            <div>Bank Interest Charged: {formatCurrency(di.bankInterestCharged, currency)}</div>
            <div>Expected Interest:{'     '}{formatCurrency(di.expectedInterest, currency)}</div>
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '4px', marginTop: '4px' }}>
              <span style={{ fontWeight: 700, color: STATUS_CONFIG[di.status]?.color }}>
                Variance: {di.variance >= 0 ? '+' : ''}{formatCurrency(di.variance, currency)} ({di.variancePercent >= 0 ? '+' : ''}{formatPercent(di.variancePercent)})
              </span>
            </div>
          </div>
        </div>

        {/* Data quality notes */}
        {(di.missingValueDateCount > 0 || di.excludedFutureCount > 0 || di.totalChequeReturns > 0 || di.totalFees !== 0) && (
          <div style={{ marginTop: '16px', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
            {di.missingValueDateCount > 0 && (
              <p>{formatNumber(di.missingValueDateCount)} transaction(s) had no value date — posting date was used instead.</p>
            )}
            {di.excludedFutureCount > 0 && (
              <p>{formatNumber(di.excludedFutureCount)} future-dated transaction(s) were excluded from the analysis.</p>
            )}
            {di.totalChequeReturns > 0 && (
              <p>Cheque returns detected ({formatCurrency(di.totalChequeReturns, currency)} total). These appeared as negative credits and were correctly treated as debits (balance reductions).</p>
            )}
            {di.totalFees !== 0 && (
              <p>Net bank charges of {formatCurrency(di.totalFees, currency)} were included in the daily balance reconstruction. A charge on a transaction row is applied on its posting date; a stand-alone fee row is applied on its value date; reversed charges are credited back.</p>
            )}
          </div>
        )}
      </div>
      )}

      {/* Daily Audit Table */}
      {showWorkings && (
      <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
        <div
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
          onClick={() => setShowDailyTable(!showDailyTable)}
        >
          <h3 style={{ marginBottom: 0 }}>Daily Audit Schedule</h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              className="btn btn-sm btn-outline"
              style={{ fontSize: 'var(--font-size-xs)' }}
              onClick={(e) => { e.stopPropagation(); downloadAuditExcel(di, currency); }}
            >
              Excel
            </button>
            <button
              className="btn btn-sm btn-outline"
              style={{ fontSize: 'var(--font-size-xs)' }}
              onClick={(e) => { e.stopPropagation(); downloadAuditPDF(di, currency, statusCfg); }}
            >
              PDF
            </button>
            <button
              className="btn btn-sm btn-outline"
              style={{ fontSize: 'var(--font-size-xs)' }}
            >
              {showDailyTable ? 'Collapse' : 'Expand'} ({formatNumber(di.dailySchedule.length)} days)
            </button>
          </div>
        </div>

        {showDailyTable && (
          <div className="table-wrapper" style={{ marginTop: '16px' }}>
            <table style={{ fontSize: 'var(--font-size-xs)', whiteSpace: 'nowrap' }}>
              <thead>
                <tr>
                  <th>Value Date</th>
                  <th style={{ textAlign: 'right' }}>Opening Bal</th>
                  <th style={{ textAlign: 'right' }}>Credits</th>
                  <th style={{ textAlign: 'right' }}>Debits</th>
                  <th style={{ textAlign: 'right' }}>Charges</th>
                  <th style={{ textAlign: 'right' }}>Closing Bal</th>
                  <th style={{ textAlign: 'right' }}>OD Balance</th>
                  <th style={{ textAlign: 'right' }}>Rate %</th>
                  <th style={{ textAlign: 'right' }}>Denom</th>
                  <th style={{ textAlign: 'right' }}>Daily Interest</th>
                  <th style={{ textAlign: 'right' }}>Manual Int.</th>
                  <th style={{ textAlign: 'right' }}>Diff</th>
                </tr>
              </thead>
              <tbody>
                {di.dailySchedule.map(day => {
                  const hasOD = day.odBalance > 0;
                  const rowStyle = hasOD ? { background: 'rgba(231, 76, 60, 0.04)' } : {};
                  return (
                    <tr key={day.date} style={rowStyle}>
                      <td style={{ fontFamily: 'monospace' }}>{day.date}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                        {formatCurrency(day.openingBalance, currency)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', color: day.credits > 0 ? '#27ae60' : undefined }}>
                        {day.credits > 0 ? formatCurrency(day.credits, currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', color: day.debits > 0 ? '#e74c3c' : undefined }}>
                        {day.debits > 0 ? formatCurrency(day.debits, currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', color: (day.fees || 0) + (day.chequeReturns || 0) > 0 ? '#9333ea' : undefined }}>
                        {(day.fees || 0) + (day.chequeReturns || 0) > 0 ? formatCurrency((day.fees || 0) + (day.chequeReturns || 0), currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>
                        {formatCurrency(day.closingBalance, currency)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: hasOD ? 700 : 400, color: hasOD ? '#e74c3c' : undefined }}>
                        {hasOD ? formatCurrency(day.odBalance, currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                        {hasOD ? formatPercent(day.rate) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                        {hasOD ? day.denominator : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: hasOD ? 600 : 400 }}>
                        {hasOD ? formatCurrency(day.dailyInterest, currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace',
                        color: Math.abs(day.dailyInterest - day.manualDailyInterest) > 0.005 ? '#f39c12' : undefined }}>
                        {hasOD ? formatCurrency(day.manualDailyInterest, currency) : '--'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace',
                        color: Math.abs(day.dailyInterest - day.manualDailyInterest) > 0.005 ? '#e74c3c' : undefined }}>
                        {hasOD && Math.abs(day.dailyInterest - day.manualDailyInterest) > 0.005
                          ? formatCurrency(day.dailyInterest - day.manualDailyInterest, currency) : '--'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--color-border)', fontWeight: 700 }}>
                  <td>Totals</td>
                  <td></td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                    {formatCurrency(di.dailySchedule.reduce((s, d) => s + d.credits, 0), currency)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                    {formatCurrency(di.dailySchedule.reduce((s, d) => s + d.debits, 0), currency)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#9333ea' }}>
                    {formatCurrency(di.dailySchedule.reduce((s, d) => s + (d.fees || 0) + (d.chequeReturns || 0), 0), currency)}
                  </td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                    {formatCurrency(di.expectedInterest, currency)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#f39c12' }}>
                    {formatCurrency(di.manualMethodInterest, currency)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#e74c3c' }}>
                    {di.manualMethodVariance > 0.005 ? formatCurrency(di.manualMethodVariance, currency) : '--'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Secondary methods (collapsible) */}
      {(costRatio || xirr) && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
          <div
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
            onClick={() => setShowSecondary(!showSecondary)}
          >
            <h3 style={{ marginBottom: 0 }}>
              Reference Methods
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', fontWeight: 400, marginLeft: '8px' }}>
                (Reference Only)
              </span>
            </h3>
            <button className="btn btn-sm btn-outline" style={{ fontSize: 'var(--font-size-xs)' }}>
              {showSecondary ? 'Collapse' : 'Expand'}
            </button>
          </div>

          {showSecondary && (
            <div style={{ marginTop: '16px' }}>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Method</th>
                      <th>Result</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Cost-Ratio Method</td>
                      <td>{costRatio ? formatPercent(costRatio.effectiveAPR) : '--'}</td>
                      <td>{costRatio ? 'Reference' : 'N/A'}</td>
                    </tr>
                    <tr>
                      <td>XIRR Method</td>
                      <td>{xirr?.rate != null ? formatPercent(xirr.rate) : '--'}</td>
                      <td>
                        {xirr
                          ? xirr.converged
                            ? 'Reference'
                            : xirr.error || 'Did not converge'
                          : 'Not included'}
                      </td>
                    </tr>
                    {nominalEAR && (
                      <tr>
                        <td>Nominal to EAR</td>
                        <td>{formatPercent(nominalEAR)}</td>
                        <td>Reference</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '8px' }}>
                These methods use different approaches and are provided for reference only.
                The daily interest reconstruction above is the primary verification method.
              </p>
            </div>
          )}
        </div>
      )}

      {/* CTA */}
      <div className="glass-card" style={{ padding: '28px', textAlign: 'center' }}>
        <h3 style={{ marginBottom: '8px' }}>Need Expert Analysis?</h3>
        <p style={{ color: 'var(--color-text-light)', marginBottom: '16px', fontSize: 'var(--font-size-sm)' }}>
          Book a consultation with IKO CFO for a detailed review of your overdraft costs
          and strategies to reduce them.
        </p>
        <a
          href="https://ikocfo.com"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary"
        >
          Book a Consultation
        </a>
      </div>
    </div>
  );
}

/**
 * Fallback legacy view when daily interest inputs are not available.
 */
function LegacyView({ results }) {
  const { costRatio, xirr, nominalEAR, currency, nominalRate } = results;
  const effectiveAPR = costRatio?.effectiveAPR;

  return (
    <div>
      {/* Primary metric */}
      <div className="result-hero glass-card">
        <div className="result-label">Effective Annual Rate (Cost-Ratio)</div>
        <div className="result-apr">{formatPercent(effectiveAPR)}</div>
        {nominalRate && (
          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginTop: '8px' }}>
            vs. Nominal Rate: {formatPercent(nominalRate)}
            {nominalEAR && ` (EAR: ${formatPercent(nominalEAR)})`}
          </div>
        )}
      </div>

      {/* Cost Breakdown */}
      {costRatio && (
        <div className="breakdown-grid">
          <div className="breakdown-card glass-card">
            <div className="breakdown-value">{formatCurrency(costRatio.overdraftInterest, currency)}</div>
            <div className="breakdown-label">Overdraft Interest</div>
          </div>
          <div className="breakdown-card glass-card">
            <div className="breakdown-value">{formatCurrency(costRatio.totalFees, currency)}</div>
            <div className="breakdown-label">Total Fees</div>
          </div>
          <div className="breakdown-card glass-card">
            <div className="breakdown-value">{formatCurrency(costRatio.totalCost, currency)}</div>
            <div className="breakdown-label">Total Cost</div>
          </div>
          <div className="breakdown-card glass-card">
            <div className="breakdown-value">{formatCurrency(costRatio.avgBalance, currency)}</div>
            <div className="breakdown-label">Avg. Outstanding Balance</div>
          </div>
        </div>
      )}

      {/* Methods table */}
      <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ marginBottom: '16px' }}>Calculation Methods</h3>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>Result</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Cost-Ratio Method</td>
                <td>{costRatio ? formatPercent(costRatio.effectiveAPR) : '--'}</td>
                <td>{costRatio ? 'Computed' : 'N/A'}</td>
              </tr>
              <tr>
                <td>XIRR Method</td>
                <td>{xirr?.rate != null ? formatPercent(xirr.rate) : '--'}</td>
                <td>
                  {xirr
                    ? xirr.converged
                      ? 'Converged'
                      : xirr.error || 'Did not converge'
                    : 'Not included'}
                </td>
              </tr>
              {nominalEAR && (
                <tr>
                  <td>Nominal to EAR</td>
                  <td>{formatPercent(nominalEAR)}</td>
                  <td>Reference</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CTA */}
      <div className="glass-card" style={{ padding: '28px', textAlign: 'center' }}>
        <h3 style={{ marginBottom: '8px' }}>Need Expert Analysis?</h3>
        <p style={{ color: 'var(--color-text-light)', marginBottom: '16px', fontSize: 'var(--font-size-sm)' }}>
          Book a consultation with IKO CFO for a detailed review of your overdraft costs
          and strategies to reduce them.
        </p>
        <a
          href="https://ikocfo.com"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary"
        >
          Book a Consultation
        </a>
      </div>
    </div>
  );
}
