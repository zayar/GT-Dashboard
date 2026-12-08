import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Pagination, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import { writeFile } from 'xlsx';
import { fetchBiCatalog, type CatalogItem, type CatalogKind } from '../api/biCatalog';
import { useAuth } from '../contexts/AuthContext';
import { useClinic } from '../contexts/ClinicContext';
import { useReportSection } from '../hooks/useReportSection';
import { formatCurrencyAmount, getCurrency } from '../utils/currency';
import { buildCatalogWorkbook } from '../utils/reportWorkbooks';
import DirectoryPageHeader from './DirectoryPageHeader';

interface Column {
  field: keyof CatalogItem;
  label: string;
  width: number;
  numeric?: boolean;
}

const description: Column = { field: 'description', label: 'Description', width: 56 };
const price: Column = { field: 'price', label: 'Price', width: 16, numeric: true };
const status: Column = { field: 'status', label: 'Status', width: 14 };
const directories: Record<CatalogKind, { title: string; columns: Column[] }> = {
  products: {
    title: 'Products',
    columns: [
      { field: 'name', label: 'Product', width: 35 },
      { field: 'sku', label: 'SKU', width: 18 },
      { field: 'barcode', label: 'Barcode', width: 21 },
      description, price, status,
    ],
  },
  packages: {
    title: 'Packages',
    columns: [
      { field: 'name', label: 'Package', width: 35 },
      description,
      { field: 'expiryDays', label: 'Expiry days', width: 14, numeric: true },
      price, status,
    ],
  },
};

const rowsPerPage = 10;

function catalogValue(item: CatalogItem, field: Column['field']) {
  if (field === 'status') return { ACTIVE: 'Active', INACTIVE: 'Inactive' }[item.status] ?? item.status;
  return item[field] ?? null;
}

export default function CatalogDirectory({ kind }: { kind: CatalogKind }) {
  const { currentClinic } = useClinic();
  const { getAccessToken } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const { title, columns } = directories[kind];
  const clinicId = currentClinic?.id;
  const load = useCallback(async (signal: AbortSignal) => {
    if (!clinicId) return [];
    const token = await getAccessToken();
    if (!token) throw new Error('Your session has expired. Please sign in again.');
    return fetchBiCatalog(kind, clinicId, token, signal);
  }, [clinicId, getAccessToken, kind]);
  const { data, loading, error, retry } = useReportSection(clinicId ? load : null);
  useEffect(() => { setPage(1); }, [clinicId]);

  const search = searchTerm.trim().toLowerCase();
  const rows = (data ?? []).filter(item =>
    [item.name, item.description, item.sku, item.barcode].some(value => value?.toLowerCase().includes(search)),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = rows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  const currency = getCurrency(currentClinic);

  const exportCatalog = () => {
    if (!currentClinic || !rows.length) return;
    const workbook = buildCatalogWorkbook(title, columns, rows.map(item =>
      columns.map(column => catalogValue(item, column.field)),
    ), currentClinic.name.trim(), currency);
    writeFile(workbook, `${kind}_${currentClinic.code}.xlsx`);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, bgcolor: 'var(--background)', minHeight: '100vh', color: 'var(--text-primary)' }}>
      <DirectoryPageHeader
        title={title}
        subtitle="Catalogue for the selected branch."
        count={data ? rows.length : undefined}
        countLabel={search ? 'matches' : kind}
        actions={<>
          <Button variant="outlined" startIcon={<FileDownloadIcon />} onClick={exportCatalog} disabled={!rows.length}>
            Export to Excel
          </Button>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={retry} disabled={loading || !clinicId}>
            Refresh
          </Button>
        </>}
      />
      <Paper variant="outlined" sx={{ p: 1, mb: 2.5, bgcolor: 'var(--surface)' }}>
        <TextField
          size="small"
          fullWidth
          value={searchTerm}
          placeholder={kind === 'products' ? 'Search products, SKUs or barcodes…' : 'Search packages…'}
          inputProps={{ 'aria-label': `Search ${kind}` }}
          InputProps={{ startAdornment: <SearchIcon sx={{ mr: 1, color: 'var(--text-secondary)' }} /> }}
          onChange={event => { setSearchTerm(event.target.value); setPage(1); }}
        />
      </Paper>
      {loading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress aria-label={`Loading ${kind}`} />
        </Box>
      ) : error ? (
        <Alert severity="error" action={<Button color="inherit" onClick={retry}>Retry</Button>}>{error}</Alert>
      ) : (
        <Paper variant="outlined" sx={{ overflow: 'hidden', bgcolor: 'var(--surface)' }}>
          <TableContainer>
            <Table aria-label={title} sx={{ minWidth: 700 }}>
              <TableHead>
                <TableRow>
                  {columns.map(column => (
                    <TableCell key={column.field} align={column.numeric ? 'right' : 'left'}
                      sx={{ bgcolor: 'var(--surface-secondary)', color: 'var(--text-secondary)', fontWeight: 700 }}>
                      {column.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleRows.map(item => (
                  <TableRow key={item.id} hover>
                    {columns.map(column => (
                      <TableCell key={column.field} align={column.numeric ? 'right' : 'left'}
                        sx={{ fontWeight: column.field === 'name' ? 650 : 400, color: 'var(--text-primary)' }}>
                        {column.field === 'price' ? formatCurrencyAmount(item.price, currency) : catalogValue(item, column.field) ?? '—'}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {!visibleRows.length && (
                  <TableRow>
                    <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">
                        {clinicId ? `No ${kind} found.` : 'Select a branch to view its catalogue.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 2, bgcolor: 'var(--surface-secondary)' }}>
              <Pagination count={totalPages} page={currentPage} onChange={(_event, value) => setPage(value)} color="primary" />
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
}
