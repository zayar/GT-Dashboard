import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Transaction from './Transaction';
import Wallet from './Wallet';
import WalletTransactionDetails from './WalletTransactionDetails';

const sources = vi.hoisted(() => ({ ledger: vi.fn(), customers: vi.fn() }));
vi.mock('../hooks/useWalletReports', () => ({ useWalletLedger: sources.ledger, useCustomerWalletSummary: sources.customers }));
vi.mock('../contexts/ClinicContext', () => ({ useClinic: () => ({ currentClinic: { id: 'clinic', code: 'C', name: 'Clinic' } }) }));

const customer = { customerId: 'one', name: 'Alex', phoneNumber: '091', balance: 0, transactionCount: 2, lastActivity: '2026-12-03 11:10:00', needsReview: false };
const topup = { entryId: 'credit', transactionNumber: '001', type: 'Transfer', status: 'IN', amount: 970000,
  walletBalanceAfter: 970000, mainAccountID: 'w1', walletAccount: 'Alex', comment: 'Top-up', senderName: 'Clinic',
  senderPhone: null, recipientName: 'Alex', recipientPhone: '091', createddate_myanmar: '2026-12-03 11:09:00' };
const spend = { ...topup, entryId: 'debit', transactionNumber: '002', status: 'OUT', walletBalanceAfter: 0,
  comment: 'Payment', createddate_myanmar: '2026-12-03 11:10:00' };

function screen(path: string) {
  return renderToStaticMarkup(<StaticRouter location={path}><Routes>
    <Route path="/wallet" element={<Wallet />} />
    <Route path="/transactions" element={<Transaction />} />
    <Route path="/wallet-transactions/:ownerName" element={<WalletTransactionDetails />} />
  </Routes></StaticRouter>);
}

describe('wallet report screens', () => {
  beforeEach(() => {
    sources.ledger.mockReset().mockReturnValue({ data: [spend, topup], loading: false, error: null });
    sources.customers.mockReset().mockReturnValue({ data: [customer], loading: false, error: null });
  });

  it('opens distinct customer histories with the selected closing date', () => {
    sources.customers.mockReturnValue({ data: [customer, { ...customer, customerId: 'two', balance: 12345 }], loading: false });
    const html = screen('/wallet?asOf=2026-12-02');
    expect(sources.customers).toHaveBeenCalledWith({ toDay: '2026-12-02' });
    expect(html).toContain('Customer Wallet Summary');
    expect(html).toContain('12,345 MMK');
    expect(html).toContain('/wallet-transactions/Alex?customer=one&amp;asOf=2026-12-02');
    expect(html).toContain('/wallet-transactions/Alex?customer=two&amp;asOf=2026-12-02');
    expect(html).toContain('Export Excel');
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
