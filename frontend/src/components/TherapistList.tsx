import React, { useState, useEffect } from 'react';
import {
  Alert,
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Button,
  Avatar,
  CircularProgress,
  InputAdornment,
  Pagination,
  TableSortLabel,
  Select,
  MenuItem,
  SelectChangeEvent,
  FormControl,
  Tooltip
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useClinic } from '../contexts/ClinicContext';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format } from 'date-fns';
import DirectoryPageHeader from './DirectoryPageHeader';
import { useTherapistAppointments, useTherapistCounts, useTherapistRoster } from '../hooks/useTherapistReports';
import { buildTherapistRows, getTherapistReportPeriod, type TherapistFilterType, type TherapistRow } from '../utils/therapistReport';

const rowsPerPage = 10;

const TherapistList: React.FC = () => {
  const { currentClinic } = useClinic();
  const clinicId = currentClinic?.id;
  const [refresh, setRefresh] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [appointmentPage, setAppointmentPage] = useState(1);
  const [orderBy, setOrderBy] = useState<'name' | 'bookingCount'>('bookingCount');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [selection, setSelection] = useState<{ clinicId: string; name: string } | null>(null);
  const selectedTherapist = selection && selection.clinicId === clinicId ? selection.name : null;

  const [filterType, setFilterType] = useState<TherapistFilterType>('weekly');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [startDate, setStartDate] = useState<Date | null>(
    new Date(new Date().setDate(new Date().getDate() - 7))
  );
  const [endDate, setEndDate] = useState<Date | null>(new Date());

  const period = getTherapistReportPeriod({ filterType, selectedDate, customStartDate: startDate, customEndDate: endDate });
  const days = period ? { fromDay: format(period.startDate, 'yyyy-MM-dd'), toDay: format(period.endDate, 'yyyy-MM-dd') } : {};
  const roster = useTherapistRoster(refresh);
  const counts = useTherapistCounts(days, refresh);
  const appointmentReport = useTherapistAppointments({ ...days, name: selectedTherapist ?? undefined }, refresh);
  const therapists = roster.data ? buildTherapistRows(roster.data, counts.data) : [];
  const appointments = (appointmentReport.data ?? []).map(appointment => ({
    ...appointment,
    helperName: appointment.helperName || 'Unknown',
    service: appointment.service || 'Unknown',
    customer: appointment.customer || 'Unknown',
  }));

  useEffect(() => {
    setSelection(null);
    setPage(1);
    setAppointmentPage(1);
  }, [clinicId]);

  // Handler for date filter type change
  const handleFilterTypeChange = (event: SelectChangeEvent<TherapistFilterType>) => {
    const newFilterType = event.target.value as TherapistFilterType;
    setFilterType(newFilterType);
    setPage(1);
    setAppointmentPage(1);

    // Handle the case when switching to/from custom date range
    if (newFilterType === 'custom') {
      // Set default range to last 7 days when switching to custom
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 7);
      setStartDate(start);
      setEndDate(end);
    }
  };

  // Handler for single date selection
  const handleDateChange = (newDate: Date | null) => {
    if (newDate) {
      setSelectedDate(newDate);
      setPage(1);
      setAppointmentPage(1);
    }
  };

  // Handler for date range change
  const handleDateRangeChange = (isStart: boolean, newDate: Date | null) => {
    if (newDate) {
      setPage(1);
      setAppointmentPage(1);
      if (isStart) {
        setStartDate(newDate);
      } else {
        setEndDate(newDate);
      }
    }
  };

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleRequestSort = (property: 'name' | 'bookingCount') => {
    setOrder(orderBy === property && order === 'asc' ? 'desc' : 'asc');
    setOrderBy(property);
    setPage(1);
  };

  const handleSelectTherapist = (therapist: TherapistRow) => {
    setSelection(clinicId && selectedTherapist !== therapist.name ? { clinicId, name: therapist.name } : null);
    setAppointmentPage(1);
  };

  const search = searchTerm.trim().toLowerCase();
  const filteredTherapists = therapists.filter(therapist => therapist.name.toLowerCase().includes(search))
    .sort((left, right) => {
      const difference = orderBy === 'name'
        ? left.name.localeCompare(right.name)
        : (left.bookingCount ?? -1) - (right.bookingCount ?? -1);
      return (order === 'asc' ? difference : -difference) || left.name.localeCompare(right.name);
    });
  const therapistPages = Math.max(1, Math.ceil(filteredTherapists.length / rowsPerPage));
  const therapistPage = Math.min(page, therapistPages);
  const paginatedTherapists = filteredTherapists.slice((therapistPage - 1) * rowsPerPage, therapistPage * rowsPerPage);

  const filteredAppointments = appointments.filter(appointment =>
    [appointment.therapistName, appointment.helperName, appointment.service, appointment.customer]
      .some(value => value.toLowerCase().includes(search))
  );
  const appointmentPages = Math.max(1, Math.ceil(filteredAppointments.length / rowsPerPage));
  const currentAppointmentPage = Math.min(appointmentPage, appointmentPages);
  const paginatedAppointments = filteredAppointments.slice(
    (currentAppointmentPage - 1) * rowsPerPage, currentAppointmentPage * rowsPerPage,
  );

  // Function to convert data to CSV
  const convertToCSV = <T extends Record<string, any>>(data: T[], fields?: { [key: string]: string }): string => {
    if (!data || data.length === 0) return '';

    // Define headers - either use provided field mappings or object keys
    let headers: string[];
    let keys: string[];

    if (fields) {
      headers = Object.values(fields);
      keys = Object.keys(fields);
    } else {
      headers = Object.keys(data[0]);
      keys = headers;
    }

    // Format the header row
    const headerRow = headers.map(header => `"${header}"`).join(',');

    // Format data rows
    const rows = data.map(item => {
      return keys.map(key => {
        const value = item[key]?.toString() || '';
        // Escape quotes and wrap in quotes
        return `"${value.replace(/"/g, '""')}"`;
      }).join(',');
    });

    // Combine header and rows
    return [headerRow, ...rows].join('\n');
  };

  // Function to download CSV
  const downloadCSV = (data: string, filename: string) => {
    const blob = new Blob([data], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportTherapists = () => {
    const csv = convertToCSV(therapists, { name: 'Therapist Name', bookingCount: 'Appointment Count' });
    downloadCSV(csv, `therapist_list_${currentClinic?.code}_${format(new Date(), 'yyyy-MM-dd')}.csv`);
  };

  const handleExportAppointments = () => {
    const csv = convertToCSV(appointments, {
      therapistName: 'Therapist Name', helperName: 'Helper Name', service: 'Service',
      customer: 'Customer', date: 'Date & Time', bookingId: 'Booking ID',
    });
    const suffix = selectedTherapist ? `_therapist_${selectedTherapist.replace(/\s+/g, '_')}` : '';
    downloadCSV(csv, `appointments_${currentClinic?.code}${suffix}_${format(new Date(), 'yyyy-MM-dd')}.csv`);
  };

  return (
    <Box
      sx={{
        bgcolor: 'var(--background)',
        minHeight: '100vh',
        p: { xs: 2, md: 3 },
      }}
    >
      <DirectoryPageHeader
        title="Therapists"
        subtitle="Monitor therapist workload and inspect the appointments behind each total."
        count={roster.data ? filteredTherapists.length : undefined}
        countLabel={searchTerm ? 'matches' : 'therapists'}
        actions={
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => setRefresh(value => value + 1)}
            disabled={roster.loading || counts.loading || appointmentReport.loading || !clinicId}
            sx={{ color: 'var(--primary)', borderColor: 'var(--border)' }}
          >
            Refresh
          </Button>
        }
      />

      <Paper
        elevation={3}
        className="mb-6 p-4"
        sx={{
          bgcolor: 'var(--surface)',
          borderRadius: 2,
          color: 'var(--text-primary)'
        }}
      >
        <Box
          className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 flex-wrap"
        >
          <Box className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full md:w-auto">
            <TextField
              placeholder="Search therapists..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
                setAppointmentPage(1);
              }}
              variant="outlined"
              size="small"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: 'gray' }} />
                  </InputAdornment>
                ),
              }}
              sx={{
                width: { xs: '100%', sm: '250px' },
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'var(--surface-secondary)',
                  color: 'var(--text-primary)',
                  '& fieldset': {
                    borderColor: 'var(--border)',
                  },
                  '&:hover fieldset': {
                    borderColor: 'var(--primary)',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'var(--primary)',
                  },
                }
              }}
            />

            {/* Date Filter Controls */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                gap: 2,
                width: { xs: '100%', sm: 'auto' },
                alignItems: { xs: 'flex-start', sm: 'center' }
              }}
            >
              <FormControl
                size="small"
                sx={{
                  width: { xs: '100%', sm: '150px' },
                  bgcolor: 'var(--surface-secondary)',
                  '& .MuiOutlinedInput-root': {
                    color: 'var(--text-primary)',
                    '& fieldset': { borderColor: 'var(--border)' },
                    '&:hover fieldset': { borderColor: 'var(--primary)' },
                    '&.Mui-focused fieldset': { borderColor: 'var(--primary)' },
                  },
                  '& .MuiSvgIcon-root': { color: 'var(--text-primary)' }
                }}
              >
                <Select
                  value={filterType}
                  onChange={handleFilterTypeChange}
                  displayEmpty
                >
                  <MenuItem value="daily" sx={{ bgcolor: 'var(--surface-secondary)', color: 'var(--text-primary)' }}>Daily</MenuItem>
                  <MenuItem value="weekly" sx={{ bgcolor: 'var(--surface-secondary)', color: 'var(--text-primary)' }}>Weekly</MenuItem>
                  <MenuItem value="monthly" sx={{ bgcolor: 'var(--surface-secondary)', color: 'var(--text-primary)' }}>Monthly</MenuItem>
                  <MenuItem value="custom" sx={{ bgcolor: 'var(--surface-secondary)', color: 'var(--text-primary)' }}>Custom</MenuItem>
                </Select>
              </FormControl>

              <LocalizationProvider dateAdapter={AdapterDateFns}>
                {filterType !== 'custom' ? (
                  <DatePicker
                    value={selectedDate}
                    onChange={handleDateChange}
                    views={filterType === 'monthly' ? ['year', 'month'] : ['year', 'month', 'day']}
                    slotProps={{
                      textField: {
                        size: 'small',
                        sx: {
                          width: { xs: '100%', sm: '200px' },
                          bgcolor: 'var(--surface-secondary)',
                          '& .MuiOutlinedInput-root': {
                            color: 'var(--text-primary)',
                            '& fieldset': { borderColor: 'var(--border)' },
                            '&:hover fieldset': { borderColor: 'var(--primary)' },
                            '&.Mui-focused fieldset': { borderColor: 'var(--primary)' },
                          },
                          '& .MuiInputLabel-root': { color: 'var(--text-secondary)' },
                          '& .MuiSvgIcon-root': { color: 'var(--text-primary)' },
                        },
                      },
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 2,
                      flexDirection: { xs: 'column', sm: 'row' },
                      width: { xs: '100%', sm: 'auto' }
                    }}
                  >
                    <DatePicker
                      label="Start Date"
                      value={startDate}
                      onChange={(newValue) => handleDateRangeChange(true, newValue)}
                      slotProps={{
                        textField: {
                          size: 'small',
                          sx: {
                            width: { xs: '100%', sm: '160px' },
                            bgcolor: 'var(--surface-secondary)',
                            '& .MuiOutlinedInput-root': {
                              color: 'var(--text-primary)',
                              '& fieldset': { borderColor: 'var(--border)' },
                              '&:hover fieldset': { borderColor: 'var(--primary)' },
                              '&.Mui-focused fieldset': { borderColor: 'var(--primary)' },
                            },
                            '& .MuiInputLabel-root': { color: 'var(--text-secondary)' },
                            '& .MuiSvgIcon-root': { color: 'var(--text-primary)' },
                          },
                        },
                      }}
                    />
                    <DatePicker
                      label="End Date"
                      value={endDate}
                      onChange={(newValue) => handleDateRangeChange(false, newValue)}
                      slotProps={{
                        textField: {
                          size: 'small',
                          sx: {
                            width: { xs: '100%', sm: '160px' },
                            bgcolor: 'var(--surface-secondary)',
                            '& .MuiOutlinedInput-root': {
                              color: 'var(--text-primary)',
                              '& fieldset': { borderColor: 'var(--border)' },
                              '&:hover fieldset': { borderColor: 'var(--primary)' },
                              '&.Mui-focused fieldset': { borderColor: 'var(--primary)' },
                            },
                            '& .MuiInputLabel-root': { color: 'var(--text-secondary)' },
                            '& .MuiSvgIcon-root': { color: 'var(--text-primary)' },
                          },
                        },
                      }}
                    />
                  </Box>
                )}
              </LocalizationProvider>
            </Box>
          </Box>
        </Box>
      </Paper>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
            Therapist Summary · {filteredTherapists.length.toLocaleString()}
          </Typography>
          <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
            Appointment counts are for the selected dates. Therapists with no appointments show 0.
          </Typography>
        </Box>
        <Tooltip title="Export all therapists to CSV">
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportTherapists}
            disabled={!therapists.length || !counts.data}
            sx={{
              color: 'var(--text-primary)',
              borderColor: 'var(--primary)',
              '&:hover': {
                borderColor: 'white',
                backgroundColor: 'var(--primary-soft)'
              }
            }}
          >
            Export CSV
          </Button>
        </Tooltip>
      </Box>

      {counts.loading && <Typography sx={{ mb: 1.5, color: 'var(--text-secondary)' }}>Loading appointment counts…</Typography>}
      {counts.error && <Alert severity="error" sx={{ mb: 1.5 }}>{counts.error}</Alert>}
      {!period && <Alert severity="info" sx={{ mb: 1.5 }}>Choose a valid date range to see appointment activity.</Alert>}

      <Paper
        className="rounded-lg overflow-hidden w-full mb-6"
        sx={{
          bgcolor: 'var(--surface-secondary)',
          boxShadow: 'none',
          border: '1px solid var(--surface)',
          width: '100%',
          display: 'table',
          tableLayout: 'fixed'
        }}
      >
        {roster.loading ? (
          <Box className="flex justify-center items-center p-12" sx={{ bgcolor: 'var(--surface-secondary)' }}>
            <CircularProgress sx={{ color: 'var(--text-primary)' }} />
          </Box>
        ) : roster.error ? (
          <Box className="p-6" sx={{ bgcolor: 'var(--surface-secondary)' }}>
            <Typography className="text-red-400 text-center">
              {roster.error}
            </Typography>
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table aria-label="Therapist summary">
                <TableHead>
                  <TableRow sx={{ backgroundColor: 'var(--surface-secondary)' }}>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      <TableSortLabel
                        active={orderBy === 'name'}
                        direction={orderBy === 'name' ? order : 'asc'}
                        onClick={() => handleRequestSort('name')}
                        sx={{
                          color: 'var(--text-secondary) !important',
                          '&.Mui-active': { color: 'var(--primary) !important' },
                          '& .MuiTableSortLabel-icon': { color: 'var(--primary) !important' },
                        }}
                      >
                        Therapist Name
                      </TableSortLabel>
                    </TableCell>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      <TableSortLabel
                        active={orderBy === 'bookingCount'}
                        direction={orderBy === 'bookingCount' ? order : 'asc'}
                        onClick={() => handleRequestSort('bookingCount')}
                        sx={{
                          color: 'var(--text-secondary) !important',
                          '&.Mui-active': { color: 'var(--primary) !important' },
                          '& .MuiTableSortLabel-icon': { color: 'var(--primary) !important' },
                        }}
                      >
                        Appointment Count
                      </TableSortLabel>
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedTherapists.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ color: 'var(--text-primary)' }}>
                        No therapists found
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedTherapists.map((therapist) => (
                      <TableRow
                        key={therapist.id}
                        hover
                        sx={{
                          '&:hover': { backgroundColor: 'var(--surface-secondary) !important' },
                          cursor: 'pointer',
                          // Highlight selected therapist
                          ...(selectedTherapist === therapist.name && {
                            backgroundColor: 'var(--primary-soft) !important',
                            '&:hover': { backgroundColor: 'var(--primary-soft) !important' },
                          })
                        }}
                        onClick={() => handleSelectTherapist(therapist)}
                      >
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar
                              src={therapist.image || undefined}
                              alt={therapist.name}
                              sx={{ width: 38, height: 38, bgcolor: 'var(--primary)', fontSize: '0.9rem' }}
                            >
                              {therapist.name.charAt(0).toUpperCase()}
                            </Avatar>
                            <Button
                              variant="text"
                              aria-pressed={selectedTherapist === therapist.name}
                              onClick={(event) => {
                                event.stopPropagation();
                                handleSelectTherapist(therapist);
                              }}
                              sx={{ px: 0.5, color: 'var(--text-primary)', fontWeight: 650, textAlign: 'left' }}
                            >
                              {therapist.name}
                            </Button>
                            {therapist.status === 'INACTIVE' && (
                              <Typography variant="caption" color="text.secondary">Inactive</Typography>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {therapist.bookingCount?.toLocaleString() ?? '—'}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          <Button
                            component={RouterLink}
                            to={`/therapists/${encodeURIComponent(therapist.name)}`}
                            variant="outlined"
                            size="small"
                            aria-label={`View details for ${therapist.name}`}
                            onClick={(event) => event.stopPropagation()}
                            sx={{
                              color: 'var(--primary)',
                              borderColor: 'var(--primary)',
                              whiteSpace: 'nowrap',
                              '&:hover': { borderColor: 'var(--primary)', bgcolor: 'var(--primary-soft)' },
                            }}
                          >
                            View Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                padding: 2,
                borderTop: '1px solid var(--surface-secondary)',
                backgroundColor: 'var(--surface-secondary)'
              }}
            >
              <Pagination
                count={therapistPages}
                page={therapistPage}
                onChange={handleChangePage}
                color="primary"
                sx={{
                  '& .MuiPaginationItem-root': {
                    color: 'var(--text-primary)',
                  },
                  '& .Mui-selected': {
                    backgroundColor: 'var(--primary) !important',
                  },
                }}
              />
            </Box>
          </>
        )}
      </Paper>

      {/* Appointments Table */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, mt: 4 }}>
        <Typography variant="h6" sx={{ color: 'var(--text-primary)', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
          Appointment Details · {filteredAppointments.length.toLocaleString()}
          {selectedTherapist && (
            <>
              <span style={{ margin: '0 10px', color: 'var(--text-secondary)' }}>|</span>
              <span style={{ color: 'var(--primary)', fontWeight: 'normal', fontSize: '1rem' }}>
                Filtered by: {selectedTherapist}
              </span>
              <Button
                size="small"
                variant="text"
                onClick={() => {
                  setSelection(null);
                  setAppointmentPage(1);
                }}
                sx={{
                  ml: 2,
                  color: 'var(--text-secondary)',
                  '&:hover': { color: 'var(--text-primary)' }
                }}
              >
                Clear
              </Button>
            </>
          )}
        </Typography>
        <Tooltip title="Export all appointments to CSV">
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportAppointments}
            disabled={!appointments.length}
            sx={{
              color: 'var(--text-primary)',
              borderColor: 'var(--primary)',
              '&:hover': {
                borderColor: 'white',
                backgroundColor: 'var(--primary-soft)'
              }
            }}
          >
            Export CSV
          </Button>
        </Tooltip>
      </Box>

      <Paper
        className="rounded-lg overflow-hidden w-full"
        sx={{
          bgcolor: 'var(--surface-secondary)',
          boxShadow: 'none',
          border: '1px solid var(--surface)',
          width: '100%',
          display: 'table',
          tableLayout: 'fixed'
        }}
      >
        {appointmentReport.loading ? (
          <Box className="flex justify-center items-center p-12" sx={{ bgcolor: 'var(--surface-secondary)' }}>
            <CircularProgress sx={{ color: 'var(--text-primary)' }} />
          </Box>
        ) : appointmentReport.error ? (
          <Box className="p-6" sx={{ bgcolor: 'var(--surface-secondary)' }}>
            <Typography className="text-red-400 text-center">
              {appointmentReport.error}
            </Typography>
          </Box>
        ) : (
          <>
            <TableContainer sx={{ maxHeight: 'calc(100vh - 500px)' }}>
              <Table stickyHeader>
                <TableHead>
                  <TableRow sx={{ backgroundColor: 'var(--surface-secondary)' }}>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Therapist Name
                    </TableCell>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Helper Name
                    </TableCell>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Service
                    </TableCell>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Customer
                    </TableCell>
                    <TableCell
                      sx={{
                        backgroundColor: 'var(--surface-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: 'bold'
                      }}
                    >
                      Date
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedAppointments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ color: 'var(--text-primary)' }}>
                        No appointments found
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedAppointments.map((appointment, index) => (
                      <TableRow
                        key={`${appointment.bookingId}-${appointment.service}-${appointment.date}-${index}`}
                        hover
                        sx={{
                          '&:hover': { backgroundColor: 'var(--surface-secondary) !important' },
                        }}
                      >
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {appointment.therapistName}
                        </TableCell>
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {appointment.helperName}
                        </TableCell>
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {appointment.service}
                        </TableCell>
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {appointment.customer}
                        </TableCell>
                        <TableCell
                          sx={{
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--surface-secondary)'
                          }}
                        >
                          {appointment.date}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                padding: 2,
                borderTop: '1px solid var(--surface-secondary)',
                backgroundColor: 'var(--surface-secondary)'
              }}
            >
              <Pagination
                count={appointmentPages}
                page={currentAppointmentPage}
                onChange={(_event, newPage) => setAppointmentPage(newPage)}
                color="primary"
                sx={{
                  '& .MuiPaginationItem-root': {
                    color: 'var(--text-primary)',
                  },
                  '& .Mui-selected': {
                    backgroundColor: 'var(--primary) !important',
                  },
                }}
              />
            </Box>
          </>
        )}
      </Paper>
    </Box>
  );
};

export default TherapistList;
