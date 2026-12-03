import { MenuItem, TextField } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';

export default function WalletReportSelector() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <TextField select size="small" label="Wallet liability report" value={pathname.replace(/\/+$/, '')}
      onChange={event => navigate(event.target.value)} sx={{ minWidth: 215 }}>
      <MenuItem value="/transactions">Wallet Transaction</MenuItem>
      <MenuItem value="/wallet">Customer Wallet Summary</MenuItem>
    </TextField>
  );
}
