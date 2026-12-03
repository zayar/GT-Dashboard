import { Alert, Box, Button, Link, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { WalletBalanceOverview as Overview } from '../hooks/useWalletReports';
import { formatMmk, walletToday } from '../utils/walletTransactionReport';

interface Props {
  overview: Overview;
  asOfDay: string;
  refreshedAt: string | null;
  onViewCustomers: () => void;
}

export default function WalletBalanceOverview({ overview, asOfDay, refreshedAt, onViewCustomers }: Props) {
  const { customerLiability, clinicBalance, clinicWallets, totalBalance, otherWalletCount, otherBalance } = overview;
  return (
    <Box component="section" aria-labelledby="wallet-overview-heading" sx={{ mb: 3 }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
        <Typography id="wallet-overview-heading" component="h2" variant="h6">Wallet balance overview</Typography>
        <Typography variant="body2" color="text.secondary">
          {asOfDay === walletToday()
            ? (refreshedAt ? `Last refreshed ${refreshedAt} MMT` : `${asOfDay} · Today (MMT)`)
            : `${asOfDay} · End of day (MMT)`}
        </Typography>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5,
        '& > .MuiPaper-root': { p: 2, minWidth: 0 }, '& .MuiTypography-h6, & .MuiTypography-h5': { fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' } }}>
        <Paper variant="outlined">
          <Typography component="h3" variant="body2" color="text.secondary">Customer wallet liability</Typography>
          <Typography variant="h6" component="p" fontWeight={700}>{formatMmk(customerLiability)}</Typography>
          <Button size="small" onClick={onViewCustomers} sx={{ px: 0 }}>View customer balances</Button>
        </Paper>
        <Paper variant="outlined">
          <Typography component="h3" variant="body2" color="text.secondary">Clinic wallet balance</Typography>
          <Typography variant="h6" component="p" fontWeight={700}>{formatMmk(clinicBalance)}</Typography>
          {clinicWallets.length === 0 && <Typography variant="caption" color="text.secondary">No clinic wallet on this date</Typography>}
          {clinicWallets.map(wallet => (
            <Box key={wallet.accountId} sx={{ mt: 0.5, display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="body2">{wallet.name}{clinicWallets.length > 1 && ` · ${formatMmk(wallet.balance)}`}</Typography>
              <Link component={RouterLink} to={`/wallet/clinic/${encodeURIComponent(wallet.accountId)}?asOf=${encodeURIComponent(asOfDay)}`}
                aria-label={`View history for ${wallet.name}`} variant="body2" underline="hover">View history</Link>
            </Box>
          ))}
        </Paper>
        <Paper variant="outlined" sx={{ borderColor: 'primary.main', bgcolor: 'action.hover' }}>
          <Typography component="h3" variant="body2" color="text.primary" fontWeight={600}>Total wallet balance</Typography>
          <Typography component="p" variant="h5" color="primary.main" fontWeight={750}>{formatMmk(totalBalance)}</Typography>
          {otherWalletCount > 0 && <Typography variant="caption" color="text.secondary">
            {otherBalance === null ? 'Includes other wallets with an unknown balance' : `Includes ${formatMmk(otherBalance)} in other wallets`}
          </Typography>}
        </Paper>
      </Box>
      {totalBalance === null && <Alert severity="warning" sx={{ mt: 1.5 }}>A wallet has an unknown balance. Affected totals are unavailable.</Alert>}
    </Box>
  );
}
