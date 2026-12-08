import { describe, expect, it, vi } from 'vitest';
import { fetchBiCatalog } from './biCatalog';

const graph = vi.hoisted(() => vi.fn());
vi.mock('./apicoreReports', () => ({ postApicoreGraphql: graph }));

describe('BI catalogue reads', () => {
  it('reads every page for the selected branch and keeps same-named SKUs separate', async () => {
    const firstPage = Array.from({ length: 500 }, (_, index) => ({
      id: `product-${index}`, name: 'Product', sku: `000${index}`,
    }));
    const last = { id: 'next', name: 'A product', sku: '00999' };
    graph.mockReset().mockResolvedValueOnce({ rows: firstPage }).mockResolvedValueOnce({ rows: [last] });
    const signal = new AbortController().signal;

    const products = await fetchBiCatalog('products', 'branch-a', 'fixture-token', signal);
    expect(products).toHaveLength(501);
    expect(products[0]).toEqual(last);
    expect(graph).toHaveBeenCalledTimes(2);
    expect(graph).toHaveBeenLastCalledWith(expect.objectContaining({
      query: expect.stringContaining('biProductCatalog'),
      variables: { clinicId: 'branch-a', first: 500, afterId: firstPage[499].id },
      accessToken: 'fixture-token',
      signal,
    }));
  });

  it('can finish a package list in one request and preserve expiry days of zero', async () => {
    const packageRow = { id: 'starter', name: 'Starter', expiryDays: 0, price: 0 };
    graph.mockReset().mockResolvedValue({ rows: [packageRow] });
    const packages = await fetchBiCatalog('packages', 'branch-b', 'fixture-token', new AbortController().signal);

    expect(packages).toEqual([packageRow]);
    expect(graph).toHaveBeenCalledTimes(1);
    expect(graph).toHaveBeenCalledWith(expect.objectContaining({
      query: expect.stringContaining('biPackageCatalog'),
      variables: expect.objectContaining({ clinicId: 'branch-b' }),
    }));
  });
});
