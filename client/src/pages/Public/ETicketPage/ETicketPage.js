import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { connect } from 'react-redux';
import PropTypes from 'prop-types';
import jsPDF from 'jspdf';
import {
  makeStyles,
  Container,
  Typography,
  Button,
  CircularProgress,
  Chip,
  Box
} from '@material-ui/core';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import GetAppIcon from '@material-ui/icons/GetApp';
import PrintIcon from '@material-ui/icons/Print';
import DashboardIcon from '@material-ui/icons/Dashboard';
import HomeIcon from '@material-ui/icons/Home';
import SmsIcon from '@material-ui/icons/Sms';
import ConfirmationNumberIcon from '@material-ui/icons/ConfirmationNumber';

const useStyles = makeStyles(theme => ({
  '@global': {
    '@media print': {
      'body *': { visibility: 'hidden !important' },
      '.eticket-printable, .eticket-printable *': { visibility: 'visible !important' },
      '.eticket-printable': {
        position: 'absolute !important',
        left: '0 !important',
        top: '0 !important',
        width: '100% !important',
        boxShadow: 'none !important'
      },
      '.eticket-no-print': { display: 'none !important' }
    }
  },
  root: {
    backgroundColor: '#0a0b1a',
    minHeight: '100vh',
    paddingTop: theme.spacing(12),
    paddingBottom: theme.spacing(8),
    color: '#fff',
    fontFamily: '"Montserrat", sans-serif'
  },
  centerBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '55vh',
    textAlign: 'center',
    gap: theme.spacing(2)
  },
  banner: {
    textAlign: 'center',
    marginBottom: theme.spacing(3)
  },
  checkIcon: {
    fontSize: 52,
    color: '#22c55e',
    marginBottom: theme.spacing(1)
  },
  bannerTitle: {
    fontWeight: 800,
    fontSize: '1.75rem',
    color: '#fff',
    marginBottom: theme.spacing(0.75)
  },
  smsNotice: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    backgroundColor: 'rgba(0, 198, 255, 0.12)',
    border: '1px solid rgba(0, 198, 255, 0.3)',
    color: '#9bdcff',
    padding: theme.spacing(0.75, 2),
    borderRadius: 999,
    fontSize: '0.85rem',
    fontWeight: 500,
    marginTop: theme.spacing(1)
  },
  ticketWrapper: {
    maxWidth: 780,
    margin: '0 auto',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)'
  },
  ticketHeader: {
    background: 'linear-gradient(135deg, #1b1846 0%, #2a265f 100%)',
    color: '#fff',
    padding: theme.spacing(2.5, 3.5),
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing(1.5)
  },
  brandWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5)
  },
  brandTitle: {
    fontWeight: 800,
    fontSize: '1.15rem',
    letterSpacing: '1px',
    textTransform: 'uppercase'
  },
  brandSub: {
    fontSize: '0.7rem',
    letterSpacing: '2px',
    color: '#f6b83f',
    textTransform: 'uppercase',
    fontWeight: 700
  },
  statusChipPaid: {
    backgroundColor: '#22c55e',
    color: '#fff',
    fontWeight: 700,
    letterSpacing: '0.5px'
  },
  statusChipOther: {
    backgroundColor: '#f59e0b',
    color: '#fff',
    fontWeight: 700,
    letterSpacing: '0.5px'
  },
  ticketBody: {
    display: 'flex',
    flexDirection: 'row',
    [theme.breakpoints.down('sm')]: {
      flexDirection: 'column'
    }
  },
  detailsCol: {
    flex: 1,
    padding: theme.spacing(3.5)
  },
  movieTitle: {
    fontSize: '1.5rem',
    fontWeight: 800,
    color: '#0f172a',
    textTransform: 'uppercase',
    marginBottom: theme.spacing(0.75)
  },
  movieMeta: {
    fontSize: '0.85rem',
    color: '#64748b',
    marginBottom: theme.spacing(2.5),
    fontWeight: 600
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(2.5)
  },
  infoLabel: {
    fontSize: '0.7rem',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
    marginBottom: 2
  },
  infoValue: {
    fontSize: '0.95rem',
    fontWeight: 700,
    color: '#0f172a'
  },
  seatsBanner: {
    backgroundColor: '#f1f5f9',
    border: '1.5px solid #cbd5e1',
    borderRadius: 10,
    padding: theme.spacing(1.5, 2),
    marginBottom: theme.spacing(2.5),
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing(1)
  },
  seatsValue: {
    fontSize: '1.25rem',
    fontWeight: 800,
    color: '#2a265f',
    letterSpacing: '1px'
  },
  priceSummary: {
    borderTop: '1px dashed #cbd5e1',
    paddingTop: theme.spacing(2)
  },
  priceRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
    color: '#475569',
    marginBottom: theme.spacing(0.75)
  },
  totalRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '1.05rem',
    fontWeight: 800,
    color: '#0f172a',
    marginTop: theme.spacing(1),
    paddingTop: theme.spacing(1),
    borderTop: '1px solid #e2e8f0'
  },
  qrCol: {
    width: 250,
    backgroundColor: '#f8fafc',
    borderLeft: '2px dashed #cbd5e1',
    padding: theme.spacing(3.5, 2.5),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    [theme.breakpoints.down('sm')]: {
      width: '100%',
      borderLeft: 'none',
      borderTop: '2px dashed #cbd5e1'
    }
  },
  qrImage: {
    width: 176,
    height: 176,
    borderRadius: 10,
    border: '1px solid #e2e8f0',
    backgroundColor: '#fff',
    padding: 8,
    marginBottom: theme.spacing(1.5)
  },
  refLabel: {
    fontSize: '0.7rem',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '1px'
  },
  refCode: {
    fontSize: '1.2rem',
    fontWeight: 800,
    color: '#2a265f',
    letterSpacing: '2px',
    marginBottom: theme.spacing(1)
  },
  scanHint: {
    fontSize: '0.75rem',
    color: '#64748b',
    lineHeight: 1.5
  },
  actions: {
    maxWidth: 780,
    margin: theme.spacing(3, 'auto', 0),
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing(1.5)
  },
  downloadBtn: {
    background: 'linear-gradient(135deg, #00C6FF 0%, #0072FF 100%)',
    color: '#fff',
    fontWeight: 700,
    textTransform: 'none',
    padding: theme.spacing(1.25, 3),
    borderRadius: 10,
    '&:hover': {
      opacity: 0.92
    }
  },
  secondaryBtn: {
    color: '#e2e8f0',
    borderColor: 'rgba(255,255,255,0.22)',
    fontWeight: 600,
    textTransform: 'none',
    padding: theme.spacing(1.2, 2.5),
    borderRadius: 10,
    '&:hover': {
      borderColor: '#00C6FF',
      backgroundColor: 'rgba(0,198,255,0.08)'
    }
  }
}));

const formatMoney = n =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

function ETicketPage({ match, user }) {
  const classes = useStyles();
  const reservationId = match.params.reservationId;
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadTicket = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/reservations/${reservationId}/ticket`);
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'E-Ticket not found.' : 'Failed to load e-ticket.');
        }
        const data = await res.json();
        if (active) setTicket(data);
      } catch (err) {
        if (active) setError(err.message || 'Could not load your e-ticket.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadTicket();
    return () => {
      active = false;
    };
  }, [reservationId]);

  const handleDownloadPdf = () => {
    if (!ticket) return;
    const { reservation, movie, cinema, seatLabels, bookingRef, qrCode } = ticket;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    // Top header banner
    doc.setFillColor(42, 38, 95);
    doc.rect(15, 15, 180, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('SKY LIGHTS CINEMA', 24, 28);
    doc.setTextColor(246, 184, 63);
    doc.setFontSize(10);
    doc.text('OFFICIAL E-TICKET', 24, 36);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text(`REF: ${bookingRef}`, 187, 30, { align: 'right' });

    // Ticket body frame
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.rect(15, 43, 180, 140);

    // Movie Title & Meta
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(String((movie && movie.title) || 'Movie Ticket').toUpperCase(), 24, 57);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    const metaLine = [
      reservation.format || '2D',
      movie && movie.language ? movie.language.toUpperCase() : null,
      movie && movie.duration ? `${movie.duration} mins` : null
    ]
      .filter(Boolean)
      .join('  |  ');
    doc.text(metaLine, 24, 64);

    // Details
    const dateStr = reservation.date
      ? new Date(reservation.date).toLocaleDateString('en-GB', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        })
      : '';
    const seatsText = seatLabels && seatLabels.length ? seatLabels.join(', ') : '-';

    const addField = (label, value, x, y) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(label, x, y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(String(value || '-'), x, y + 6);
    };

    addField('CINEMA', cinema ? `${cinema.name}${cinema.city ? `, ${cinema.city}` : ''}` : '-', 24, 76);
    addField('DATE', dateStr, 24, 92);
    addField('SHOWTIME', reservation.startAt || '-', 80, 92);
    addField('GUEST NAME', reservation.username || 'Guest', 24, 108);
    addField('PHONE', reservation.phone || '-', 80, 108);

    // Highlighted seats box
    doc.setFillColor(241, 245, 249);
    doc.rect(24, 122, 102, 18, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('SEAT(S)', 28, 128);
    doc.setFontSize(13);
    doc.setTextColor(42, 38, 95);
    doc.text(seatsText, 28, 136);

    // Price summary
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    let y = 151;
    if (reservation.subtotal != null) {
      doc.text('Ticket Subtotal:', 24, y);
      doc.text(`LKR ${formatMoney(reservation.subtotal)}`, 124, y, { align: 'right' });
      y += 6;
    }
    if (reservation.convenienceFee != null) {
      doc.text('Convenience Fee:', 24, y);
      doc.text(`LKR ${formatMoney(reservation.convenienceFee)}`, 124, y, { align: 'right' });
      y += 6;
    }
    if (reservation.vat != null) {
      doc.text('VAT:', 24, y);
      doc.text(`LKR ${formatMoney(reservation.vat)}`, 124, y, { align: 'right' });
      y += 6;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('TOTAL PAID:', 24, y + 2);
    doc.text(`LKR ${formatMoney(reservation.total)}`, 124, y + 2, { align: 'right' });

    // QR Code on the right
    if (qrCode) {
      doc.addImage(qrCode, 'PNG', 138, 68, 48, 48);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(42, 38, 95);
      doc.text(bookingRef, 162, 124, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Scan at cinema entrance', 162, 130, { align: 'center' });
    }

    // Footer note
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Please present this e-ticket (digital or printed) at the cinema entrance. Enjoy your movie!',
      105,
      194,
      { align: 'center' }
    );

    doc.save(`SkyLights-ETicket-${bookingRef}.pdf`);
  };

  if (loading) {
    return (
      <div className={classes.root}>
        <Container maxWidth="md" className={classes.centerBox}>
          <CircularProgress style={{ color: '#00C6FF' }} />
          <Typography variant="body1" style={{ color: '#94a3b8' }}>
            Loading your E-Ticket...
          </Typography>
        </Container>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className={classes.root}>
        <Container maxWidth="md" className={classes.centerBox}>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            {error || 'E-Ticket not found'}
          </Typography>
          <Button
            variant="outlined"
            className={classes.secondaryBtn}
            component={Link}
            to="/"
            startIcon={<HomeIcon />}>
            Back to Home
          </Button>
        </Container>
      </div>
    );
  }

  const { reservation, movie, cinema, seatLabels, bookingRef, qrCode } = ticket;
  const isPaid = reservation.paymentStatus === 'paid';
  const showDate = reservation.date
    ? new Date(reservation.date).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '-';
  const hasRealPhone = reservation.phone && !/^0+$/.test(String(reservation.phone).replace(/\D/g, ''));

  return (
    <div className={classes.root}>
      <Container maxWidth="md">
        <div className={`${classes.banner} eticket-no-print`}>
          <CheckCircleIcon className={classes.checkIcon} />
          <Typography className={classes.bannerTitle}>
            {isPaid ? 'Payment Successful! Your E-Ticket is Ready' : 'Booking E-Ticket'}
          </Typography>
          <Typography variant="body2" style={{ color: '#94a3b8' }}>
            Download your PDF e-ticket or show the QR code below at the cinema entrance.
          </Typography>
          {isPaid && hasRealPhone && (
            <div className={classes.smsNotice}>
              <SmsIcon style={{ fontSize: 18 }} />
              <span>
                Confirmation SMS with your e-ticket link sent to <strong>{reservation.phone}</strong>
              </span>
            </div>
          )}
        </div>

        <div className={`${classes.ticketWrapper} eticket-printable`}>
          <div className={classes.ticketHeader}>
            <div className={classes.brandWrap}>
              <ConfirmationNumberIcon style={{ fontSize: 30, color: '#f6b83f' }} />
              <div>
                <div className={classes.brandTitle}>Sky Lights Cinema</div>
                <div className={classes.brandSub}>Official E-Ticket</div>
              </div>
            </div>
            <Chip
              label={(reservation.paymentStatus || 'confirmed').toUpperCase()}
              size="small"
              className={isPaid ? classes.statusChipPaid : classes.statusChipOther}
            />
          </div>

          <div className={classes.ticketBody}>
            <div className={classes.detailsCol}>
              <Typography className={classes.movieTitle}>
                {(movie && movie.title) || 'Movie Ticket'}
              </Typography>
              <Typography className={classes.movieMeta}>
                {[
                  reservation.format || '2D',
                  movie && movie.language ? movie.language.toUpperCase() : null,
                  movie && movie.duration ? `${movie.duration} mins` : null
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </Typography>

              <div className={classes.infoGrid}>
                <div>
                  <div className={classes.infoLabel}>Cinema</div>
                  <div className={classes.infoValue}>
                    {cinema ? `${cinema.name}${cinema.city ? `, ${cinema.city}` : ''}` : '-'}
                  </div>
                </div>
                <div>
                  <div className={classes.infoLabel}>Date &amp; Time</div>
                  <div className={classes.infoValue}>
                    {showDate} · {reservation.startAt || '-'}
                  </div>
                </div>
                <div>
                  <div className={classes.infoLabel}>Guest</div>
                  <div className={classes.infoValue}>{reservation.username || 'Guest'}</div>
                </div>
                <div>
                  <div className={classes.infoLabel}>Phone</div>
                  <div className={classes.infoValue}>{reservation.phone || '-'}</div>
                </div>
              </div>

              <div className={classes.seatsBanner}>
                <div>
                  <div className={classes.infoLabel}>
                    Seat{(seatLabels || []).length > 1 ? 's' : ''} ({(seatLabels || []).length})
                  </div>
                  <div className={classes.seatsValue}>
                    {seatLabels && seatLabels.length ? seatLabels.join(', ') : '-'}
                  </div>
                </div>
                <Box textAlign="right">
                  <div className={classes.infoLabel}>Format</div>
                  <div className={classes.infoValue}>{reservation.format || '2D'}</div>
                </Box>
              </div>

              <div className={classes.priceSummary}>
                {reservation.subtotal != null && (
                  <div className={classes.priceRow}>
                    <span>Tickets Subtotal</span>
                    <span>LKR {formatMoney(reservation.subtotal)}</span>
                  </div>
                )}
                {reservation.convenienceFee != null && (
                  <div className={classes.priceRow}>
                    <span>Convenience Fee</span>
                    <span>LKR {formatMoney(reservation.convenienceFee)}</span>
                  </div>
                )}
                {reservation.vat != null && (
                  <div className={classes.priceRow}>
                    <span>VAT</span>
                    <span>LKR {formatMoney(reservation.vat)}</span>
                  </div>
                )}
                <div className={classes.totalRow}>
                  <span>Total Paid</span>
                  <span>LKR {formatMoney(reservation.total)}</span>
                </div>
              </div>
            </div>

            <div className={classes.qrCol}>
              {qrCode && <img src={qrCode} alt="E-Ticket QR Code" className={classes.qrImage} />}
              <div className={classes.refLabel}>Booking Reference</div>
              <div className={classes.refCode}>{bookingRef}</div>
              <div className={classes.scanHint}>
                Scan this QR code at the cinema entrance for express check-in.
              </div>
            </div>
          </div>
        </div>

        <div className={`${classes.actions} eticket-no-print`}>
          <Button
            className={classes.downloadBtn}
            startIcon={<GetAppIcon />}
            onClick={handleDownloadPdf}>
            Download E-Ticket (PDF)
          </Button>
          <Button
            variant="outlined"
            className={classes.secondaryBtn}
            startIcon={<PrintIcon />}
            onClick={() => window.print()}>
            Print Ticket
          </Button>
          {user ? (
            <Button
              variant="outlined"
              className={classes.secondaryBtn}
              component={Link}
              to="/mydashboard"
              startIcon={<DashboardIcon />}>
              My Dashboard
            </Button>
          ) : (
            <Button
              variant="outlined"
              className={classes.secondaryBtn}
              component={Link}
              to="/"
              startIcon={<HomeIcon />}>
              Back to Home
            </Button>
          )}
        </div>
      </Container>
    </div>
  );
}

ETicketPage.propTypes = {
  match: PropTypes.object.isRequired,
  user: PropTypes.object
};

const mapStateToProps = state => ({
  user: state.authState.user
});

export default connect(mapStateToProps)(ETicketPage);
