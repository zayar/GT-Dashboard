import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogDirectory from './CatalogDirectory';
import ServicesTable from './ServicesTable';
import TherapistDetails from './TherapistDetails';
import TherapistList from './TherapistList';

const section = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useReportSection', () => ({ useReportSection: section }));
vi.mock('../contexts/ClinicContext', () => ({
  useClinic: () => ({ currentClinic: { id: 'branch-a', code: 'A', name: 'Branch A', currency: 'USD' } }),
}));
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ getAccessToken: async () => 'fixture-token' }),
}));

const ready = (data: unknown) => ({ data, loading: false, error: null, retry: () => undefined });
const pending = { ...ready(null), loading: true };

describe('BI catalogue and therapist pages', () => {
  beforeEach(() => section.mockReset());

  it('shows the branch currency and an Excel export on each catalogue page', () => {
    section
      .mockReturnValueOnce(ready([{ id: 's1', name: 'Facial', description: '', price: 19.75, duration: 40, count: 0 }]))
      .mockReturnValueOnce(ready([{ id: 'p1', name: 'Serum', description: '', sku: '0002', barcode: '00123', price: 19.75, status: 'ACTIVE' }]))
      .mockReturnValueOnce(ready([{ id: 'starter', name: 'Starter', description: '', expiryDays: 0, price: 19.75, status: 'INACTIVE' }]));
    for (const [path, element, name] of [
      ['/services', <ServicesTable />, 'Facial'],
      ['/products', <CatalogDirectory kind="products" />, 'Serum'],
      ['/packages', <CatalogDirectory kind="packages" />, 'Starter'],
    ] as const) {
      const html = renderToStaticMarkup(<StaticRouter location={path}>{element}</StaticRouter>);
      expect(html).toContain('Export to Excel');
      expect(html).toContain(name);
      expect(html).toContain('19.75 USD');
      if (path === '/products') expect(html).toContain('00123');
      if (path === '/packages') {
        expect(html).toContain('Inactive');
        expect(html).toMatch(/>0<\/td>/);
      }
    }
  });

  it('keeps the roster and its outlined detail links visible while counts load', () => {
    section
      .mockReturnValueOnce(ready([{ id: 't1', name: 'Idle therapist', image: null, status: 'ACTIVE' }]))
      .mockReturnValueOnce(pending)
      .mockReturnValueOnce(ready([]));
    const html = renderToStaticMarkup(<StaticRouter location="/therapists"><TherapistList /></StaticRouter>);
    expect(html).toContain('Loading appointment counts');
    expect(html).toContain('Idle therapist');
    expect(html).toContain('MuiButton-outlined');
    expect(html).toContain('aria-label="View details for Idle therapist"');
    expect(html).toContain('href="/therapists/Idle%20therapist"');
  });

  it('renders a therapist profile with no activity through the existing details route', () => {
    section.mockReturnValue(ready({
      name: 'Idle therapist', image: null, total_services: 0, total_active_days: 0, unique_customers: 0,
      first_service_date: null, last_service_date: null, servicesByMonth: [], customersByMonth: [], serviceRecords: [],
    }));
    const html = renderToStaticMarkup(
      <StaticRouter location="/therapists/Idle%20therapist">
        <Routes><Route path="/therapists/:name" element={<TherapistDetails />} /></Routes>
      </StaticRouter>,
    );
    expect(html).toContain('Idle therapist');
    expect(html).toContain('No activity recorded');
    expect(html).not.toContain('Latest activity null');
    expect(section.mock.calls[0][0]).toBeTypeOf('function');
  });
});
