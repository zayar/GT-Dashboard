import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Transaction from './Transaction';
import Wallet from './Wallet';
import WalletTransactionDetails from './WalletTransactionDetails';

const sources = vi.hoisted(() => ({ ledger: vi.fn(), balances: vi.fn(), report: vi.fn() }));
vi.mock('../hooks/useWalletReports', () => ({
  useWalletLedger: sources.ledger, useWalletHistoryBalance: sources.balances, useWalletBalanceReport: sources.report,
}));
vi.mock('../contexts/ClinicContext', () => ({ useClinic: () => ({ currentClinic: { id: 'clinic', code: 'C', name: 'Clinic' } }) }));

const customer = { customerId: 'one', name: 'Alex', phoneNumber: '091', balance: 0, transactionCount: 2, lastActivity: '2026-12-03 11:10:00', needsReview: false };
const report = { customers: [customer], clinicWallets: [{ accountId: 'issuer-id', name: 'Alex', balance: 100 }],
  clinicBalance: 100, customerLiability: 0, otherWalletCount: 0, otherBalance: 0, totalBalance: 100 };
const topup = { entryId: 'credit', transactionNumber: '001', type: 'Transfer', status: 'IN', amount: 970000,
  walletBalanceAfter: 970000, mainAccountID: 'w1', walletAccount: 'Alex', comment: 'Top-up', senderName: 'Clinic',
  senderPhone: null, recipientName: 'Alex', recipientPhone: '091', createddate_myanmar: '2026-12-03 11:09:00' };
const spend = { ...topup, entryId: 'debit', transactionNumber: '002', status: 'OUT', walletBalanceAfter: 0,
  comment: 'Payment', createddate_myanmar: '2026-12-03 11:10:00' };

function screen(path: string) {
  return renderToStaticMarkup(<StaticRouter location={path}><Routes>
    <Route path="/wallet" element={<Wallet />} />
    <Route path="/wallet/clinic/:clinicWalletId" element={<WalletTransactionDetails />} />
    <Route path="/transactions" element={<Transaction />} />
    <Route path="/wallet-transactions/:ownerName" element={<WalletTransactionDetails />} />
  </Routes></StaticRouter>);
}

describe('wallet report screens', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    sources.ledger.mockReset().mockReturnValue({ data: [spend, topup], loading: false, error: null });
    sources.balances.mockReset().mockReturnValue({ data: [customer], loading: false, error: null });
    sources.report.mockReset().mockReturnValue({ data: report, loading: false, error: null });
  });
  afterEach(() => { vi.useRealTimers(); });

  it('opens distinct customer histories with the selected closing date', () => {
    sources.report.mockReturnValue({ data: { ...report, customerLiability: 12345, totalBalance: 12445,
      customers: [customer, { ...customer, customerId: 'two', balance: 12345 }] }, loading: false });
    const html = screen('/wallet?asOf=2026-12-02');
    expect(sources.report).toHaveBeenCalledWith('2026-12-02');
    expect(html).toContain('Customer Wallet Summary');
    expect(html).toContain('12,345 MMK');
    expect(html).toContain('/wallet-transactions/Alex?customer=one&amp;asOf=2026-12-02');
    expect(html).toContain('/wallet-transactions/Alex?customer=two&amp;asOf=2026-12-02');
    expect(html).toContain('/wallet/clinic/issuer-id?asOf=2026-12-02');
    expect(html).toContain('12,445 MMK');
    expect(html).toContain('2026-12-02 · End of day (MMT)');
    expect(html).toContain('Export Excel');
  });

  it('shows the dated clinic wallet balance even with no ledger entries in view', () => {
    sources.ledger.mockReturnValue({ data: [], loading: false });
    sources.balances.mockReturnValue({ data: [{ name: 'Alex', balance: 100 }], loading: false });
    const html = screen('/wallet/clinic/issuer-id?asOf=2026-12-02&customer=one');
    expect(sources.ledger).toHaveBeenCalledWith({ clinicWalletId: 'issuer-id', fromDay: undefined, toDay: '2026-12-02' });
    expect(sources.balances).toHaveBeenCalledWith({ clinicWalletId: 'issuer-id', toDay: '2026-12-02' });
    expect(html).toContain('100 MMK');
    expect(html).toContain('Closing balance');
    expect(html).toContain('/wallet?asOf=2026-12-02');
  });

  it('shows other wallets in the combined total and withholds unavailable totals', () => {
    sources.report.mockReturnValue({ data: { ...report, totalBalance: null, otherWalletCount: 2, otherBalance: null }, loading: false });
    const html = screen('/wallet?asOf=2026-12-02');
    expect(html).toContain('Includes other wallets with an unknown balance');
    expect(html).toContain('Affected totals are unavailable');
    sources.report.mockReturnValue({ data: null, loading: false, error: 'Report unavailable' });
    const failed = screen('/wallet');
    expect(failed).toContain('Report unavailable');
    expect(failed).not.toContain('>0 MMK<');
  });

  it('uses today for a future-date link and shows when the report was refreshed in Myanmar', () => {
    sources.report.mockReturnValue({ data: report, updatedAt: new Date('2026-12-03T09:42:00Z') });
    const html = screen('/wallet?asOf=2099-01-01');
    expect(sources.report).toHaveBeenCalledWith('2026-12-03');
    expect(html).toContain('Last refreshed 3 Dec 2026, 16:12 MMT');
  });

  it.each(['/transactions', '/wallet-transactions/PreviousName?customer=one&asOf=2026-12-03'])(
    'renders each ledger balance on its own row at %s', path => {
      const html = screen(path);
      const rows = html.split('</tr>');
      expect(rows.find(row => row.includes('Top-up'))).toContain('>970,000 MMK<');
      expect(rows.find(row => row.includes('>Payment<'))).toContain('>0 MMK<');
      expect(html).toContain('Export Excel');
      if (path === '/transactions') expect(html).toContain('Wallet Transaction');
      else {
        expect(sources.ledger).toHaveBeenCalledWith({ customerId: 'one', fromDay: undefined, toDay: '2026-12-03' });
        expect(html).toContain('Wallet transactions for Alex');
      }
    },
  );

  it('keeps the selector available when a request fails and hides the financial totals', () => {
    sources.ledger.mockReturnValue({ data: null, error: 'Report unavailable', loading: false });
    const html = screen('/transactions');
    expect(html).toContain('Report unavailable');
    expect(html).toContain('Wallet liability report');
    expect(html).not.toContain('>0 MMK<');
  });
});
