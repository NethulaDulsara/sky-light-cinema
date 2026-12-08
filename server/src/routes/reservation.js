const express = require('express');
const crypto = require('crypto');
const auth = require('../middlewares/auth');
const Reservation = require('../models/reservation');
const Movie = require('../models/movie');
const Cinema = require('../models/cinema');
const Showtime = require('../models/showtime');
const Settings = require('../models/settings');
const SeatLock = require('../models/seatLock');
const userModeling = require('../utils/userModeling');
const generateQR = require('../utils/generateQRCode');
const { sendSMS, buildTicketSmsMessage } = require('../utils/sms');
const { calculatePrice } = require('../utils/pricing');
const { isRefundEligible } = require('../utils/refund');
const { seatKey, findSeatConflict } = require('../utils/seats');
const {
  PAYHERE_MERCHANT_ID,
  PAYHERE_SECRET,
  CLIENT_URL,
  SEAT_HOLD_MINUTES,
  POS_HOLD_MINUTES,
} = require('../config');

const router = new express.Router();

// Collect seats that are unavailable for a showtime (paid, or pending with an
// unexpired hold). Returns a Set of "row-col" keys.
const getTakenSeatKeys = async (showtimeId, excludeId) => {
  const reservations = await Reservation.findActiveForShowtime(showtimeId, excludeId);
  const keys = new Set();
  reservations.forEach(r =>
    (Array.isArray(r.seats) ? r.seats : []).forEach(s => keys.add(seatKey(s)))
  );
  return keys;
};

// Atomic seat claim shared by the online and counter (POS) flows. Inserts one
// SeatLock per seat tagged `res:<reservationId>`; the PostgreSQL UNIQUE
// constraint on (showtime_id, seat) ensures two simultaneous bookings cannot
// both claim the same seat.
const claimSeats = async ({ showtimeId, seats, reservationId, expiresAt, sessionId }) => {
  if (!showtimeId) return true;
  const seatKeys = seats.map(seatKey);
  await SeatLock.clearExpiredOrSession({ showtimeId, seats: seatKeys, sessionId });

  try {
    await SeatLock.insertMany(
      seatKeys.map(seat => ({
        showtimeId,
        seat,
        sessionId: `res:${reservationId}`,
        expiresAt,
      }))
    );
    return true;
  } catch (e) {
    // A concurrent booking claimed one of these seats first.
    await SeatLock.deleteBySession(`res:${reservationId}`);
    return false;
  }
};

// True if any requested seat has been frozen by an admin (hall-level or per-showtime).
const hitsFrozenSeat = async ({ cinemaId, showtimeId, seats }) => {
  const [cin, show] = await Promise.all([
    cinemaId ? Cinema.findById(cinemaId) : null,
    showtimeId ? Showtime.findById(showtimeId) : null,
  ]);
  const frozen = new Set([
    ...((cin && cin.frozenSeats) || []),
    ...((show && show.frozenSeats) || []),
  ]);
  if (!frozen.size) return false;
  return seats.some(s => frozen.has(seatKey(s)));
};

// Build an authoritative price quote for a set of seats at a showtime.
const quoteFor = async ({ cinemaId, seatCount, format, date, startAt }) => {
  const [cinema, settings] = await Promise.all([
    Cinema.findById(cinemaId),
    Settings.getSingleton(),
  ]);
  if (!cinema) throw new Error('Cinema not found');
  return calculatePrice(
    {
      basePrice: cinema.ticketPrice,
      seatCount,
      format: format || '2D',
      date,
      startAt,
    },
    settings
  );
};

// --- Price quote (no reservation created) -------------------------------------
router.post('/reservations/quote', async (req, res) => {
  try {
    const { cinemaId, seatCount, format, date, startAt } = req.body;
    const price = await quoteFor({ cinemaId, seatCount, format, date, startAt });
    res.send(price);
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// --- Create a reservation (pending, with a seat hold) -------------------------
router.post('/reservations', async (req, res) => {
  try {
    const { showtimeId, cinemaId, seats = [], format, date, startAt, sessionId } = req.body;

    if (!Array.isArray(seats) || seats.length === 0) {
      return res.status(400).send({ error: 'No seats selected.' });
    }

    if (await hitsFrozenSeat({ cinemaId, showtimeId, seats })) {
      return res
        .status(409)
        .send({ error: 'One or more selected seats are unavailable. Please pick again.' });
    }

    if (showtimeId) {
      const taken = await getTakenSeatKeys(showtimeId);
      const clash = findSeatConflict(taken, seats);
      if (clash) {
        return res
          .status(409)
          .send({ error: 'One or more selected seats were just taken. Please pick again.' });
      }
    }

    const price = await quoteFor({
      cinemaId,
      seatCount: seats.length,
      format,
      date,
      startAt,
    });

    const holdExpiresAt = new Date(Date.now() + SEAT_HOLD_MINUTES * 60 * 1000);
    const reservationId = Reservation.newId();

    // Atomic seat claim — the hard double-booking guard.
    if (showtimeId) {
      const claimed = await claimSeats({
        showtimeId,
        seats,
        reservationId,
        expiresAt: holdExpiresAt,
        sessionId,
      });
      if (!claimed) {
        return res
          .status(409)
          .send({ error: 'One or more selected seats were just taken. Please pick again.' });
      }
    }

    let reservation;
    try {
      reservation = await Reservation.create({
        _id: reservationId,
        date,
        startAt,
        seats,
        format: format || '2D',
        movieId: req.body.movieId,
        cinemaId,
        showtimeId,
        ticketPrice: price.perSeat,
        subtotal: price.subtotal,
        convenienceFee: price.convenienceFee,
        vat: price.vat,
        total: price.total,
        userId: req.body.userId || undefined,
        username: req.body.username || 'Guest',
        email: req.body.email,
        phone: req.body.phone || '0000000000',
        paymentStatus: 'pending',
        holdExpiresAt,
      });
    } catch (e) {
      await SeatLock.deleteBySession(`res:${reservationId}`);
      throw e;
    }

    const QRCode = await generateQR(`${CLIENT_URL}/#/checkin/${reservation._id}`);
    res.status(201).send({ reservation, QRCode });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not create reservation.' });
  }
});

// --- PayHere: generate secure hash using the SERVER-computed total ------------
router.post('/reservations/payhere/hash', async (req, res) => {
  try {
    const { order_id } = req.body;
    const reservation = await Reservation.findById(order_id);
    if (!reservation) return res.status(404).send({ error: 'Reservation not found' });

    const currency = 'LKR';
    const amountFormatted = Number(reservation.total).toFixed(2);
    const hashedSecret = crypto
      .createHash('md5')
      .update(PAYHERE_SECRET)
      .digest('hex')
      .toUpperCase();
    const hash = crypto
      .createHash('md5')
      .update(PAYHERE_MERCHANT_ID + order_id + amountFormatted + currency + hashedSecret)
      .digest('hex')
      .toUpperCase();

    res.send({ hash, merchant_id: PAYHERE_MERCHANT_ID, amount: amountFormatted, currency });
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

const formatSeatLabels = (seats, cinema) => {
  const rows = Array.isArray(cinema && cinema.seats) ? cinema.seats.length : 0;
  return (Array.isArray(seats) ? seats : []).map(coord => {
    if (!Array.isArray(coord) || coord.length < 2) return String(coord);
    const [r, c] = coord;
    if (rows > 0) {
      return `${String.fromCharCode(65 + Math.max(0, rows - 1 - r))}${c + 1}`;
    }
    return `R${r + 1}C${c + 1}`;
  });
};

const buildTicketPayload = async reservation => {
  const movieId =
    reservation.movieId && typeof reservation.movieId === 'object'
      ? reservation.movieId._id
      : reservation.movieId;
  const cinemaId =
    reservation.cinemaId && typeof reservation.cinemaId === 'object'
      ? reservation.cinemaId._id
      : reservation.cinemaId;

  const [movie, cinema, qrCode] = await Promise.all([
    movieId ? Movie.findById(movieId) : null,
    cinemaId ? Cinema.findById(cinemaId) : null,
    generateQR(`${CLIENT_URL}/#/checkin/${reservation._id}`),
  ]);

  const seatLabels = formatSeatLabels(reservation.seats, cinema);
  const bookingRef = String(reservation._id).slice(0, 8).toUpperCase();
  const ticketUrl = `${CLIENT_URL}/#/ticket/${reservation._id}`;

  return {
    reservation,
    movie: movie
      ? {
          _id: movie._id,
          title: movie.title,
          image: movie.image,
          language: movie.language,
          genre: movie.genre,
          duration: movie.duration,
        }
      : null,
    cinema: cinema
      ? {
          _id: cinema._id,
          name: cinema.name,
          city: cinema.city,
        }
      : null,
    seatLabels,
    bookingRef,
    qrCode,
    ticketUrl,
  };
};

const sendTicketConfirmationSms = async reservation => {
  try {
    const movieId =
      reservation.movieId && typeof reservation.movieId === 'object'
        ? reservation.movieId._id
        : reservation.movieId;
    const cinemaId =
      reservation.cinemaId && typeof reservation.cinemaId === 'object'
        ? reservation.cinemaId._id
        : reservation.cinemaId;
    const [movie, cinema] = await Promise.all([
      movieId ? Movie.findById(movieId) : null,
      cinemaId ? Cinema.findById(cinemaId) : null,
    ]);
    const seatLabels = formatSeatLabels(reservation.seats, cinema);
    const bookingRef = String(reservation._id).slice(0, 8).toUpperCase();
    const ticketUrl = `${CLIENT_URL}/#/ticket/${reservation._id}`;
    const message = buildTicketSmsMessage({
      movieTitle: movie && movie.title,
      cinemaName: cinema && cinema.name,
      date: reservation.date,
      startAt: reservation.startAt,
      seatLabels,
      bookingRef,
      ticketUrl,
    });
    return await sendSMS({ to: reservation.phone, message });
  } catch (err) {
    console.error('Failed to send ticket confirmation SMS:', err.message);
    return { sent: false, error: err.message };
  }
};

// Mark a reservation paid exactly once: confirm seats + decrement availability + send SMS.
const confirmPaid = async (reservation, paymentId, extraUpdates = {}) => {
  if (reservation.paymentStatus === 'paid') return reservation;

  const updated = await Reservation.updateById(reservation._id, {
    ...extraUpdates,
    paymentStatus: 'paid',
    holdExpiresAt: null,
    ...(paymentId ? { paymentId } : {}),
  });

  await Cinema.adjustSeatsAvailable(reservation.cinemaId, -reservation.seats.length);

  if (reservation.showtimeId) {
    const far = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    await SeatLock.extendExpiryBySession(`res:${reservation._id}`, far);
  }

  // Send SMS confirmation with the E-Ticket link (non-blocking failure).
  await sendTicketConfirmationSms(updated);

  return updated;
};

// --- PayHere: server-to-server notify webhook --------------------------------
router.post('/reservations/payhere/notify', async (req, res) => {
  const { merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig } = req.body;
  try {
    const hashedSecret = crypto
      .createHash('md5')
      .update(PAYHERE_SECRET)
      .digest('hex')
      .toUpperCase();
    const localSig = crypto
      .createHash('md5')
      .update(
        merchant_id + order_id + payhere_amount + payhere_currency + status_code + hashedSecret
      )
      .digest('hex')
      .toUpperCase();

    if (localSig !== md5sig) return res.status(400).send('Invalid signature');

    const reservation = await Reservation.findById(order_id);
    if (!reservation) return res.status(404).send();

    switch (String(status_code)) {
      case '2':
        await confirmPaid(reservation, req.body.payment_id);
        break;
      case '-1':
        await Reservation.updateById(reservation._id, { paymentStatus: 'cancelled' });
        break;
      case '-2':
      case '-3':
        await Reservation.updateById(reservation._id, { paymentStatus: 'failed' });
        break;
      default:
        break;
    }
    res.status(200).send();
  } catch (e) {
    console.error('PayHere notify error:', e.message);
    res.status(400).send();
  }
});

// --- Client-side verification fallback ---------------------------------------
// In development/sandbox (localhost), PayHere cannot reach notify_url, so the
// client calls this from onCompleted. In production (NODE_ENV=production),
// payments are ONLY confirmed via the MD5-signed /reservations/payhere/notify
// webhook so clients cannot forge payment confirmation.
router.post('/reservations/:id/verify', async (req, res) => {
  try {
    let reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.sendStatus(404);
    const allowClientConfirm =
      process.env.NODE_ENV !== 'production' || process.env.PAYHERE_SANDBOX === 'true';
    if (allowClientConfirm && reservation.paymentStatus === 'pending') {
      reservation = await confirmPaid(reservation, req.body.paymentId);
    }
    res.send(reservation);
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// --- Cancel / refund a reservation -------------------------------------------
router.post('/reservations/:id/cancel', async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.sendStatus(404);
    if (['refunded', 'cancelled', 'expired'].includes(reservation.paymentStatus)) {
      return res.status(400).send({ error: 'Reservation is already cancelled.' });
    }

    const settings = await Settings.getSingleton();
    const refundEligible = isRefundEligible(reservation.date, settings.refundWindowHours);

    const wasPaid = reservation.paymentStatus === 'paid';
    const nextStatus = wasPaid && refundEligible ? 'refunded' : 'cancelled';

    const updated = await Reservation.updateById(reservation._id, {
      paymentStatus: nextStatus,
      holdExpiresAt: null,
    });

    if (wasPaid) {
      await Cinema.adjustSeatsAvailable(reservation.cinemaId, reservation.seats.length);
    }
    if (reservation.showtimeId) {
      await SeatLock.deleteBySession(`res:${reservation._id}`);
    }

    res.send({
      reservation: updated,
      refunded: wasPaid && refundEligible,
      message:
        wasPaid && refundEligible
          ? 'Booking cancelled and refunded.'
          : wasPaid
          ? `Booking cancelled. No refund (within ${settings.refundWindowHours}h of showtime).`
          : 'Booking cancelled.',
    });
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// =============================================================================
// Box office (POS) — counter sales processed by cashier/admin staff
// =============================================================================

const buildCounterSale = async (req, { paid }) => {
  const {
    showtimeId,
    cinemaId,
    seats = [],
    format,
    date,
    startAt,
    movieId,
    customerName,
    customerPhone,
    paymentMethod = 'cash',
  } = req.body;

  if (!Array.isArray(seats) || seats.length === 0) {
    return { error: 'No seats selected.', code: 400 };
  }
  if (paid && !['cash', 'card'].includes(paymentMethod)) {
    return { error: 'Invalid payment method.', code: 400 };
  }
  if (await hitsFrozenSeat({ cinemaId, showtimeId, seats })) {
    return { error: 'One or more selected seats are unavailable. Please pick again.', code: 409 };
  }
  if (showtimeId) {
    const taken = await getTakenSeatKeys(showtimeId);
    if (findSeatConflict(taken, seats)) {
      return { error: 'One or more selected seats were just taken. Please pick again.', code: 409 };
    }
  }

  const price = await quoteFor({ cinemaId, seatCount: seats.length, format, date, startAt });

  const expiresAt = paid
    ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() + POS_HOLD_MINUTES * 60 * 1000);

  const reservationId = Reservation.newId();

  if (showtimeId) {
    const claimed = await claimSeats({
      showtimeId,
      seats,
      reservationId,
      expiresAt,
    });
    if (!claimed) {
      return { error: 'One or more selected seats were just taken. Please pick again.', code: 409 };
    }
  }

  let reservation;
  try {
    reservation = await Reservation.create({
      _id: reservationId,
      date,
      startAt,
      seats,
      format: format || '2D',
      movieId,
      cinemaId,
      showtimeId,
      ticketPrice: price.perSeat,
      subtotal: price.subtotal,
      convenienceFee: price.convenienceFee,
      vat: price.vat,
      total: price.total,
      username: (customerName && customerName.trim()) || 'Walk-in Customer',
      phone: (customerPhone && customerPhone.trim()) || '0000000000',
      paymentStatus: paid ? 'paid' : 'pending',
      channel: 'counter',
      paymentMethod: paid ? paymentMethod : paymentMethod || 'cash',
      cashierId: req.user._id,
      holdExpiresAt: paid ? null : expiresAt,
    });
  } catch (e) {
    await SeatLock.deleteBySession(`res:${reservationId}`);
    return { error: e.message || 'Could not save sale.', code: 400 };
  }

  if (paid) {
    await Cinema.adjustSeatsAvailable(cinemaId, -seats.length);
  }

  return { reservation };
};

// Create a confirmed counter sale in a single step (paid on the spot).
router.post('/pos/reservations', auth.staff, async (req, res) => {
  try {
    const result = await buildCounterSale(req, { paid: true });
    if (result.error) return res.status(result.code).send({ error: result.error });
    const QRCode = await generateQR(`${CLIENT_URL}/#/checkin/${result.reservation._id}`);
    res.status(201).send({ reservation: result.reservation, QRCode });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not create sale.' });
  }
});

// Park an order: hold the seats (pending) without taking payment.
router.post('/pos/reservations/hold', auth.staff, async (req, res) => {
  try {
    const result = await buildCounterSale(req, { paid: false });
    if (result.error) return res.status(result.code).send({ error: result.error });
    res.status(201).send({ reservation: result.reservation });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not hold order.' });
  }
});

// Held (parked) counter orders still within their hold window — the recall list.
router.get('/pos/reservations/held', auth.staff, async (req, res) => {
  try {
    const held = await Reservation.findHeldCounterOrders();
    res.send(held);
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// Settle a recalled hold: collect payment (cash/card) and confirm the booking.
router.post('/pos/reservations/:id/settle', auth.staff, async (req, res) => {
  try {
    const { paymentMethod } = req.body;
    if (!['cash', 'card'].includes(paymentMethod)) {
      return res.status(400).send({ error: 'Invalid payment method.' });
    }
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.sendStatus(404);
    if (reservation.channel !== 'counter') {
      return res.status(400).send({ error: 'Not a counter order.' });
    }
    if (reservation.paymentStatus === 'paid') {
      const QRCode = await generateQR(`${CLIENT_URL}/#/checkin/${reservation._id}`);
      return res.send({ reservation, QRCode });
    }
    if (reservation.paymentStatus !== 'pending') {
      return res.status(400).send({ error: 'This order can no longer be settled.' });
    }
    if (reservation.holdExpiresAt && new Date(reservation.holdExpiresAt) <= new Date()) {
      return res.status(409).send({ error: 'This hold has expired and its seats were released.' });
    }

    const updated = await confirmPaid(reservation, null, { paymentMethod });
    const QRCode = await generateQR(`${CLIENT_URL}/#/checkin/${updated._id}`);
    res.send({ reservation: updated, QRCode });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not settle order.' });
  }
});

// Cancel/discard a parked hold, releasing its seats.
router.post('/pos/reservations/:id/void', auth.staff, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.sendStatus(404);
    if (reservation.channel !== 'counter' || reservation.paymentStatus !== 'pending') {
      return res.status(400).send({ error: 'Only a parked (held) order can be discarded.' });
    }
    const updated = await Reservation.updateById(reservation._id, {
      paymentStatus: 'cancelled',
      holdExpiresAt: null,
    });
    if (reservation.showtimeId) {
      await SeatLock.deleteBySession(`res:${reservation._id}`);
    }
    res.send({ reservation: updated });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not discard order.' });
  }
});

// All completed counter sales, newest first, for the POS bookings table.
router.get('/pos/reservations', auth.staff, async (req, res) => {
  try {
    const reservations = await Reservation.findPaidCounterOrders(500);
    res.send(reservations);
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// --- Get all reservations (admin only) ---------------------------------------
router.get('/reservations', auth.enhance, async (req, res) => {
  try {
    const reservations = await Reservation.findAll();
    res.send(reservations);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// --- Get the signed-in user's own reservations -------------------------------
router.get('/reservations/mine', auth.simple, async (req, res) => {
  try {
    const reservations = await Reservation.findMine(req.user._id, req.user.username);
    res.send(reservations);
  } catch (e) {
    res.status(400).send({ error: e.message });
  }
});

// --- User modeling: suggested seats (must precede /reservations/:id) ---------
router.get('/reservations/usermodeling/:username', async (req, res) => {
  try {
    const suggestedSeats = await userModeling.reservationSeatsUserModeling(req.params.username);
    res.send(suggestedSeats);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// --- Public E-Ticket payload (reservation + movie + cinema + seat labels + QR) ---
router.get('/reservations/:id/ticket', async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.sendStatus(404);
    const payload = await buildTicketPayload(reservation);
    return res.send(payload);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// --- Get reservation by id ----------------------------------------------------
router.get('/reservations/:id', async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    return !reservation ? res.sendStatus(404) : res.send(reservation);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// --- Check in a reservation (staff only) -------------------------------------
router.patch('/reservations/:id/checkin', auth.staff, async (req, res) => {
  try {
    const reservation = await Reservation.updateById(req.params.id, { checkin: true });
    if (!reservation) return res.sendStatus(404);
    return res.send(reservation);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// --- Update reservation (guest contact details; staff can edit all fields) ---
router.patch('/reservations/:id', auth.optional, async (req, res) => {
  const updates = Object.keys(req.body);
  const isStaff =
    req.user && ['cashier', 'admin', 'superadmin'].includes(req.user.role);
  const allowedUpdates = isStaff
    ? [
        'date',
        'startAt',
        'seats',
        'ticketPrice',
        'total',
        'username',
        'email',
        'phone',
        'checkin',
      ]
    : ['username', 'email', 'phone'];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));
  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const existing = await Reservation.findById(req.params.id);
    if (!existing) return res.sendStatus(404);
    // Non-staff can only update contact details while the reservation is still pending.
    if (!isStaff && existing.paymentStatus !== 'pending') {
      return res.status(403).send({ error: 'Cannot modify a finalized reservation.' });
    }
    const reservation = await Reservation.updateById(req.params.id, req.body);
    return res.send(reservation);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// --- Delete reservation (admin) ----------------------------------------------
router.delete('/reservations/:id', auth.enhance, async (req, res) => {
  try {
    const reservation = await Reservation.deleteById(req.params.id);
    return !reservation ? res.sendStatus(404) : res.send(reservation);
  } catch (e) {
    return res.sendStatus(400);
  }
});

module.exports = router;
