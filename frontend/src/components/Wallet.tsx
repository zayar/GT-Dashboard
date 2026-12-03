import React, { useState, useMemo, useRef } from 'react';
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  CircularProgress,
  Box,
  Alert,
  TextField,
  InputAdornment,
  IconButton,
  useTheme,
  alpha,
  Button,
  Chip,
  Stack,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import ReplayIcon from '@mui/icons-material/Replay';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { writeFile } from 'xlsx';
import WalletReportSelector from './WalletReportSelector';
import WalletBalanceOverview from './WalletBalanceOverview';
import { useWalletBalanceReport, type CustomerWalletBalance as WalletAccount } from '../hooks/useWalletReports';
import { buildCustomerWalletWorkbook } from '../utils/walletWorkbooks';
import { useClinic } from '../contexts/ClinicContext';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { summarizeWalletAccounts } from '../utils/walletAccountReport';
import {
  formatMmk,
  formatMyanmarWalletDateTime,
  walletToday,
} from '../utils/walletTransactionReport';

const NO_ACCOUNTS: WalletAccount[] = [];

const Wallet: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const today = walletToday();
  const requestedDay = params.get('asOf');
  const asOfDay = requestedDay && requestedDay <= today ? requestedDay : today;
  const { data, loading, error, updatedAt, retry: handleRetry } = useWalletBalanceReport(asOfDay);
  const walletAccounts = data?.customers ?? NO_ACCOUNTS;
  const [searchTerm, setSearchTerm] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const search = searchTerm.trim().toLowerCase();
  const refreshedAt = updatedAt ? updatedAt.toLocaleString('en-GB', { timeZone: 'Asia/Yangon', dateStyle: 'medium', timeStyle: 'short' }) : null;

  // Sorting state
  const [sortConfig, setSortConfig] = useState<{
    key: keyof WalletAccount;
    direction: 'ascending' | 'descending';
  }>({
    key: 'balance',
    direction: 'descending', // Default: highest balance first
  });
  
  // Get current clinic from context
  const { currentClinic } = useClinic();
  
  const theme = useTheme();
  const isDarkMode = theme.palette.mode === 'dark';
  
  // Compare function for sorting
  const compareValues = (key: keyof WalletAccount, a: WalletAccount, b: WalletAccount, direction: 'ascending' | 'descending') => {
    let valueA, valueB;
    
    // Handle numeric vs string comparisons
    if (key === 'balance') {
      valueA = Number(a[key] ?? 0);
      valueB = Number(b[key] ?? 0);
    } else if (key === 'transactionCount') {
      valueA = a[key] || 0;
      valueB = b[key] || 0;
    } else {
      valueA = (a[key] || '').toString().toLowerCase();
      valueB = (b[key] || '').toString().toLowerCase();
    }
    
    // Compare based on type
    let result;
    if (typeof valueA === 'number' && typeof valueB === 'number') {
      result = valueA - valueB;
    } else {
      result = String(valueA).localeCompare(String(valueB));
    }
    
    return direction === 'ascending' ? result : -result;
  };
  
  // Request sort function
  const requestSort = (key: keyof WalletAccount) => {
    let direction: 'ascending' | 'descending' = 'ascending';
    
    if (sortConfig.key === key && sortConfig.direction === 'ascending') {
      direction = 'descending';
    }
    
    setSortConfig({ key, direction });
  };
  
  const filteredAccounts = useMemo(() => {
    let filtered = [...walletAccounts];
    
    // Apply search filter
    if (search) {
      filtered = filtered.filter(account => 
        account.name.toLowerCase().includes(search) ||
        (account.phoneNumber || '').toLowerCase().includes(search)
      );
    }
    
    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => 
        compareValues(sortConfig.key, a, b, sortConfig.direction)
      );
    }
    
    return filtered;
  }, [walletAccounts, search, sortConfig]);
  
  const handleSearchClear = () => {
    setSearchTerm('');
  };
  
  const historyPath = (account: WalletAccount) => {
    const query = new URLSearchParams({ customer: account.customerId, asOf: asOfDay });
    return `/wallet-transactions/${encodeURIComponent(account.name)}?${query}`;
  };

  const exportToExcel = () => {
    if (!data || !currentClinic) return;
    const book = buildCustomerWalletWorkbook(filteredAccounts, {
      overview: data, clinic: currentClinic.name, asOfDay, refreshedAt, search: searchTerm.trim(),
    });
    writeFile(book, `customer_wallet_summary_${currentClinic.code}_${asOfDay}.xlsx`);
  };

  const accountSummary = useMemo(() => summarizeWalletAccounts(walletAccounts), [walletAccounts]);
  const matchingSummary = useMemo(() => search ? summarizeWalletAccounts(filteredAccounts) : null, [search, filteredAccounts]);

  return (
    <Paper 
      sx={{ 
        p: 2, 
        display: 'flex', 
        flexDirection: 'column',
        bgcolor: isDarkMode ? alpha(theme.palette.background.paper, 0.7) : theme.palette.background.paper,
        borderRadius: 2,
        boxShadow: isDarkMode ? `0 4px 20px 0px ${alpha(theme.palette.common.black, 0.5)}` : theme.shadows[2],
        border: isDarkMode ? `1px solid ${alpha(theme.palette.divider, 0.1)}` : 'none',
      }}
    >
      <Typography 
        component="h1"
        variant="h6" 
        color={isDarkMode ? "primary.light" : "primary"} 
        gutterBottom
        sx={{ 
          mb: 3,
          textShadow: isDarkMode ? '0 2px 4px rgba(0,0,0,0.3)' : 'none',
          fontSize: '1.5rem',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: 1
        }}
      >
        <AccountBalanceWalletIcon fontSize="large" />
        Wallet Liability Account
        {currentClinic && (
          <Typography component="span" sx={{
            ml: 2,
            fontSize: '0.9rem',
            bgcolor: alpha(theme.palette.primary.main, 0.15),
            color: isDarkMode ? theme.palette.primary.light : theme.palette.primary.dark,
            px: 2,
            py: 0.5,
            borderRadius: 2,
            display: 'inline-flex',
            alignItems: 'center'
          }}>
            Clinic: {currentClinic.name}
          </Typography>
        )}
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <WalletReportSelector />
        <TextField type="date" size="small" label="Balance as of (MMT)" value={asOfDay}
          inputProps={{ max: today }} InputLabelProps={{ shrink: true }}
          onChange={event => {
            if (event.target.validity.valid) setParams({ asOf: event.target.value || walletToday() }, { replace: true });
          }} />
        <Button variant="outlined" size="small" startIcon={<ReplayIcon />} onClick={handleRetry} disabled={loading}
          sx={{ ml: { sm: 'auto' } }}>Refresh</Button>
        <Button variant="outlined" size="small" startIcon={<FileDownloadIcon />} onClick={exportToExcel}
          disabled={!data || !currentClinic}>Export Excel</Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={handleRetry}>Retry</Button>}>{error}</Alert>}
      {loading && <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label="Loading wallet balances" /></Box>}
      {data && <>
      <WalletBalanceOverview overview={data} asOfDay={asOfDay} refreshedAt={refreshedAt} onViewCustomers={() => searchInput.current?.focus()} />
      <Typography component="h2" variant="h6" sx={{ mb: 0.5 }}>Customer balances</Typography>
      <Stack direction="row" flexWrap="wrap" useFlexGap gap={2} sx={{ mb: 1.5 }}>
        {[
          ['Customers', accountSummary.totalAccounts], ['Customers with funds', accountSummary.fundedAccounts],
          ['Zero-balance customers', accountSummary.zeroBalanceAccounts], ['Needs review', accountSummary.needsReviewAccounts],
        ].map(([label, count]) => (
          <Typography key={label} variant="caption" color="text.secondary">
            {label} <Box component="strong" color="text.primary">{count.toLocaleString()}</Box>
          </Typography>
        ))}
      </Stack>
      <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" gap={1.5} sx={{ mb: 1 }}>
        <TextField
          inputRef={searchInput} size="small" placeholder="Search by name or phone..." inputProps={{ 'aria-label': 'Search customers by name or phone' }}
          value={searchTerm} onChange={event => setSearchTerm(event.target.value)} sx={{ width: { xs: '100%', sm: 300 } }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
            endAdornment: searchTerm ? <InputAdornment position="end"><IconButton size="small" aria-label="Clear customer search"
              onClick={handleSearchClear}><ClearIcon fontSize="small" /></IconButton></InputAdornment> : null,
          }}
        />
        <Typography variant="body2" color="text.secondary">Showing {filteredAccounts.length} of {walletAccounts.length} customers</Typography>
        {matchingSummary && <Typography variant="body2" role="status">
          Matching customers subtotal <strong>{formatMmk(matchingSummary.invalidBalanceAccounts ? null : matchingSummary.totalBalance)}</strong>
        </Typography>}
      </Stack>

      <TableContainer 
        sx={{ 
          maxHeight: '70vh',
          borderRadius: 1,
          border: isDarkMode ? `1px solid ${alpha(theme.palette.divider, 0.1)}` : 'none',
          '&::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: isDarkMode ? alpha(theme.palette.primary.dark, 0.6) : alpha(theme.palette.primary.main, 0.2),
            borderRadius: '4px',
            '&:hover': {
              backgroundColor: isDarkMode ? alpha(theme.palette.primary.main, 0.7) : alpha(theme.palette.primary.main, 0.3),
            }
          },
          '&::-webkit-scrollbar-track': {
            backgroundColor: isDarkMode ? alpha(theme.palette.common.black, 0.2) : alpha(theme.palette.grey[200], 0.5),
            borderRadius: '4px',
          },
        }}
      >
        <Table 
          size="medium" 
          stickyHeader 
          sx={{ 
            '& .MuiTableCell-root': {
              borderColor: isDarkMode ? alpha(theme.palette.divider, 0.2) : theme.palette.divider,
              padding: '16px',
              color: isDarkMode ? theme.palette.common.white : undefined,
            },
            '& .MuiTableCell-head': {
              backgroundColor: isDarkMode ? alpha(theme.palette.common.black, 0.4) : alpha(theme.palette.primary.light, 0.1),
              color: isDarkMode ? theme.palette.common.white : theme.palette.primary.dark,
              fontWeight: 'bold',
              textTransform: 'uppercase',
              fontSize: '0.75rem',
            },
            '& .MuiTableRow-root:hover': {
              backgroundColor: isDarkMode ? alpha(theme.palette.primary.dark, 0.15) : alpha(theme.palette.primary.light, 0.05),
            },
            '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(odd)': {
              backgroundColor: isDarkMode ? alpha(theme.palette.common.black, 0.1) : alpha(theme.palette.grey[100], 0.3),
            },
          }}
        >
          <TableHead>
            <TableRow>
              {/* Name column with sort indicator */}
              <TableCell 
                onClick={() => requestSort('name')}
                sx={{ 
                  cursor: 'pointer', 
                  '&:hover': { 
                    backgroundColor: isDarkMode 
                      ? alpha(theme.palette.primary.dark, 0.3) 
                      : alpha(theme.palette.primary.light, 0.3)
                  },
                  width: '24%'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  NAME
                  {sortConfig.key === 'name' && (
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ml: 0.5 }}>
                      {sortConfig.direction === 'ascending' 
                        ? <ArrowUpwardIcon fontSize="small" />
                        : <ArrowDownwardIcon fontSize="small" />
                      }
                    </Box>
                  )}
                </Box>
              </TableCell>
              
              {/* Phone Number column with sort indicator */}
              <TableCell 
                onClick={() => requestSort('phoneNumber')}
                sx={{ 
                  cursor: 'pointer', 
                  '&:hover': { 
                    backgroundColor: isDarkMode 
                      ? alpha(theme.palette.primary.dark, 0.3) 
                      : alpha(theme.palette.primary.light, 0.3)
                  },
                  width: '18%'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  PHONE NUMBER
                  {sortConfig.key === 'phoneNumber' && (
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ml: 0.5 }}>
                      {sortConfig.direction === 'ascending' 
                        ? <ArrowUpwardIcon fontSize="small" />
                        : <ArrowDownwardIcon fontSize="small" />
                      }
                    </Box>
                  )}
                </Box>
              </TableCell>
              
              {/* Balance column with sort indicator */}
              <TableCell 
                onClick={() => requestSort('balance')}
                sx={{ 
                  cursor: 'pointer', 
                  '&:hover': { 
                    backgroundColor: isDarkMode 
                      ? alpha(theme.palette.primary.dark, 0.3) 
                      : alpha(theme.palette.primary.light, 0.3)
                  },
                  width: '20%',
                  textAlign: 'right'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                  CLOSING BALANCE (MMK)
                  {sortConfig.key === 'balance' && (
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ml: 0.5 }}>
                      {sortConfig.direction === 'ascending' 
                        ? <ArrowUpwardIcon fontSize="small" />
                        : <ArrowDownwardIcon fontSize="small" />
                      }
                    </Box>
                  )}
                </Box>
              </TableCell>

              <TableCell
                onClick={() => requestSort('lastActivity')}
                sx={{ cursor: 'pointer', width: '18%' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  LAST ACTIVITY (MMT)
                  {sortConfig.key === 'lastActivity' && (
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ml: 0.5 }}>
                      {sortConfig.direction === 'ascending'
                        ? <ArrowUpwardIcon fontSize="small" />
                        : <ArrowDownwardIcon fontSize="small" />}
                    </Box>
                  )}
                </Box>
              </TableCell>
              
              {/* Transaction Count column with sort indicator */}
              <TableCell 
                onClick={() => requestSort('transactionCount')}
                sx={{ 
                  cursor: 'pointer', 
                  '&:hover': { 
                    backgroundColor: isDarkMode 
                      ? alpha(theme.palette.primary.dark, 0.3) 
                      : alpha(theme.palette.primary.light, 0.3)
                  },
                  width: '12%',
                  textAlign: 'center'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  TRANSACTIONS
                  {sortConfig.key === 'transactionCount' && (
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ml: 0.5 }}>
                      {sortConfig.direction === 'ascending' 
                        ? <ArrowUpwardIcon fontSize="small" />
                        : <ArrowDownwardIcon fontSize="small" />
                      }
                    </Box>
                  )}
                </Box>
              </TableCell>
              <TableCell align="right" sx={{ width: '8%' }}>ACTION</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredAccounts.length > 0 ? (
              filteredAccounts.map((account) => (
                <TableRow key={account.customerId}>
                  <TableCell sx={{ 
                    color: isDarkMode ? theme.palette.common.white : undefined,
                    fontWeight: 'medium',
                    width: '24%'
                  }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography sx={{ fontWeight: 600 }}>{account.name}</Typography>
                      <Chip
                        label={account.needsReview || account.balance === null
                          ? 'Needs review'
                          : account.balance > 0 ? 'Funded' : account.balance < 0 ? 'Negative balance' : 'Zero balance'}
                        size="small"
                        color={account.needsReview || account.balance === null
                          ? 'warning'
                          : Number(account.balance ?? 0) > 0 ? 'success' : 'default'}
                        variant="outlined"
                      />
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ 
                    color: isDarkMode ? theme.palette.common.white : undefined,
                    width: '18%',
                    fontFamily: 'monospace',
                  }}>
                    {account.phoneNumber || 'No phone'}
                  </TableCell>
                  <TableCell sx={{ 
                    color: Number(account.balance ?? 0) > 0
                      ? theme.palette.success.main
                      : theme.palette.text.secondary,
                    width: '20%',
                    textAlign: 'right'
                  }}>
                    <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatMmk(account.balance)}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ width: '18%', whiteSpace: 'nowrap' }}>
                    <Typography variant="body2">
                      {formatMyanmarWalletDateTime(account.lastActivity || '')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">MMT</Typography>
                  </TableCell>
                  <TableCell sx={{ 
                    color: isDarkMode ? theme.palette.common.white : undefined,
                    width: '12%',
                    textAlign: 'center'
                  }}>
                    <Chip
                      label={account.transactionCount}
                      color="primary"
                      variant={isDarkMode ? 'filled' : 'outlined'}
                      size="small"
                      sx={{
                        fontWeight: 'medium',
                        backgroundColor: isDarkMode ? alpha(theme.palette.primary.main, 0.9) : undefined,
                        color: isDarkMode ? theme.palette.common.white : undefined,
                      }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ width: '8%' }}>
                    <Button
                      size="small"
                      variant="text"
                      component={RouterLink}
                      to={historyPath(account)}
                    >
                      View history
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Box sx={{ py: 3, color: isDarkMode ? theme.palette.common.white : undefined }}>
                    {walletAccounts.length > 0 ? 
                      `No matches found. Try a different search term.` : 
                      `No wallet account data available`
                    }
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      </>}
    </Paper>
  );
};

export default Wallet;
