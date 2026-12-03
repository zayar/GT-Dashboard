import React, { useState, useMemo } from 'react';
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
import { useCustomerWalletSummary, type CustomerWalletBalance as WalletAccount } from '../hooks/useWalletReports';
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
  const asOfDay = params.get('asOf') || walletToday();
  const { data, loading, error, retry: handleRetry } = useCustomerWalletSummary({ toDay: asOfDay });
  const walletAccounts = data ?? NO_ACCOUNTS;
  const [searchTerm, setSearchTerm] = useState('');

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
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(account => 
        account.name.toLowerCase().includes(term) ||
        (account.phoneNumber || '').toLowerCase().includes(term)
      );
    }
    
    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => 
        compareValues(sortConfig.key, a, b, sortConfig.direction)
      );
    }
    
    return filtered;
  }, [walletAccounts, searchTerm, sortConfig]);
  
  const handleSearchClear = () => {
    setSearchTerm('');
  };
  
  const historyPath = (account: WalletAccount) => {
    const query = new URLSearchParams({ customer: account.customerId, asOf: asOfDay });
    return `/wallet-transactions/${encodeURIComponent(account.name)}?${query}`;
  };

  const exportToExcel = () => writeFile(buildCustomerWalletWorkbook(filteredAccounts, asOfDay),
    `customer_wallet_summary_${currentClinic?.code}_${asOfDay}.xlsx`);

  const accountSummary = useMemo(
    () => summarizeWalletAccounts(filteredAccounts),
    [filteredAccounts],
  );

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
        component="h2" 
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
      <Typography variant="body2" color="text.secondary" sx={{ mt: -2, mb: 2 }}>
        Customer balances at the end of the selected Myanmar day. Today’s balances update as transactions arrive.
      </Typography>
      
      {error && (
        <Alert 
          severity="error"
          sx={{ 
            mb: 2,
            bgcolor: isDarkMode ? (
              error 
                ? alpha(theme.palette.warning.dark, 0.2) 
                : alpha(theme.palette.info.dark, 0.2)
            ) : undefined,
            color: isDarkMode ? theme.palette.common.white : undefined,
            '& .MuiAlert-icon': {
              color: isDarkMode ? (
                error 
                  ? theme.palette.warning.light 
                  : theme.palette.info.light
              ) : undefined
            }
          }}
          action={
            error ? (
              <Button 
                color="inherit" 
                size="small" 
                onClick={handleRetry}
                startIcon={<ReplayIcon />}
                sx={{
                  color: isDarkMode ? theme.palette.common.white : undefined,
                  '&:hover': {
                    bgcolor: isDarkMode ? alpha(theme.palette.common.white, 0.1) : undefined
                  }
                }}
              >
                Retry
              </Button>
            ) : undefined
          }
        >
          {error}
        </Alert>
      )}
      
      {/* Search Field */}
      <Box 
        sx={{ 
          display: 'flex', 
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 3,
          flexWrap: 'wrap',
          gap: 2
        }}
      >
        <TextField
          variant="outlined"
          placeholder="Search by name or phone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color={isDarkMode ? "primary" : undefined} />
              </InputAdornment>
            ),
            endAdornment: searchTerm ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={handleSearchClear}
                  edge="end"
                  color={isDarkMode ? "primary" : undefined}
                >
                  <ClearIcon />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
          size="small"
          sx={{
            width: { xs: '100%', sm: '300px' },
            '& .MuiOutlinedInput-root': {
              '& fieldset': {
                borderColor: isDarkMode ? alpha(theme.palette.primary.main, 0.3) : undefined,
              },
              '&:hover fieldset': {
                borderColor: isDarkMode ? alpha(theme.palette.primary.main, 0.5) : undefined,
              },
              '&.Mui-focused fieldset': {
                borderColor: isDarkMode ? theme.palette.primary.main : undefined,
              },
            },
            '& .MuiInputBase-input': {
              color: isDarkMode ? theme.palette.common.white : undefined,
            },
          }}
        />
        
        <TextField type="date" size="small" label="Balance as of (MMT)" value={asOfDay}
          inputProps={{ max: walletToday() }} InputLabelProps={{ shrink: true }}
          onChange={event => setParams({ asOf: event.target.value || walletToday() }, { replace: true })} />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          <Button variant="outlined" size="small" startIcon={<ReplayIcon />} onClick={handleRetry} disabled={loading}>
            Refresh
          </Button>
          <WalletReportSelector />
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileDownloadIcon />}
            onClick={exportToExcel}
            disabled={filteredAccounts.length === 0}
            sx={{
              color: isDarkMode ? theme.palette.primary.light : theme.palette.primary.main,
              borderColor: isDarkMode ? alpha(theme.palette.primary.light, 0.5) : undefined,
              '&:hover': {
                backgroundColor: isDarkMode ? alpha(theme.palette.primary.main, 0.1) : undefined,
                borderColor: isDarkMode ? theme.palette.primary.light : undefined
              }
            }}
          >
            Export Excel
          </Button>
        </Stack>
      </Box>

      {loading && <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>}
      {data && <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(5, 1fr)' },
          gap: 1.5,
          mb: 2,
        }}
      >
        {[
          { label: searchTerm ? 'Customer wallet liability (filtered)' : 'Customer wallet liability', value: formatMmk(accountSummary.invalidBalanceAccounts ? null : accountSummary.totalBalance), color: theme.palette.primary.main },
          { label: 'Customers', value: accountSummary.totalAccounts.toLocaleString() },
          { label: 'Customers with funds', value: accountSummary.fundedAccounts.toLocaleString(), color: theme.palette.success.main },
          { label: 'Zero-balance customers', value: accountSummary.zeroBalanceAccounts.toLocaleString(), color: theme.palette.text.secondary },
          { label: 'Needs review', value: accountSummary.needsReviewAccounts.toLocaleString(), color: theme.palette.warning.main },
        ].map(card => (
          <Paper
            key={card.label}
            variant="outlined"
            sx={{ p: 1.5, bgcolor: 'transparent', borderColor: alpha(theme.palette.divider, 0.6) }}
          >
            <Typography variant="caption" color="text.secondary">{card.label}</Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, color: card.color || 'text.primary' }}>
              {card.value}
            </Typography>
          </Paper>
        ))}
      </Box>

      {accountSummary.invalidBalanceAccounts > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {accountSummary.invalidBalanceAccounts} customers have an unknown balance. The total is unavailable.
        </Alert>
      )}
      
      <Box sx={{ mb: 1 }}>
        <Typography 
          variant="body2" 
          color={isDarkMode ? "rgba(255,255,255,0.7)" : "text.secondary"}
          sx={{ fontStyle: 'italic' }}
        >
          Showing {filteredAccounts.length} of {walletAccounts.length} customers
        </Typography>
      </Box>
      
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
