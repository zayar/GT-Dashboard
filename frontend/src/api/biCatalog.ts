import { postApicoreGraphql } from './apicoreReports';

export type CatalogKind = 'products' | 'packages';

export interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  status: 'ACTIVE' | 'INACTIVE';
  sku?: string | null;
  barcode?: string | null;
  expiryDays?: number;
}

const queries = {
  products: `query BiProductCatalog($clinicId: String!, $first: Int!, $afterId: String) {
    rows: biProductCatalog(clinicId: $clinicId, first: $first, afterId: $afterId) {
      id name description price status sku barcode
    }
  }`,
  packages: `query BiPackageCatalog($clinicId: String!, $first: Int!, $afterId: String) {
    rows: biPackageCatalog(clinicId: $clinicId, first: $first, afterId: $afterId) {
      id name description price status expiryDays
    }
  }`,
};

export async function fetchBiCatalog(
  kind: CatalogKind, clinicId: string, accessToken: string, signal: AbortSignal,
) {
  const items: CatalogItem[] = [];
  const first = 500;
  let afterId: string | undefined;
  for (;;) {
    signal.throwIfAborted();
    const { rows } = await postApicoreGraphql<{ rows: CatalogItem[] }>({
      query: queries[kind], variables: { clinicId, first, afterId }, accessToken, signal,
    });
    items.push(...rows);
    if (rows.length < first) break;
    const lastId = rows[rows.length - 1].id;
    if (lastId === afterId) throw new Error('The catalogue could not be fully loaded. Please retry.');
    afterId = lastId;
  }
  return items.sort((left, right) => left.name.localeCompare(right.name));
}
